// src/constants.js
var PLUGIN_ID = "echo-download-manager";
var QUALITIES = [
  {
    id: "super",
    label: "DSD / 超清母带",
    short: "DSD",
    rank: 80,
    guessExt: "flac",
    note: "上游 level 7，通常是 DSD 或超高采样母带"
  },
  {
    id: "viper_atmos",
    label: "蝰蛇全景声",
    short: "VPA",
    rank: 70,
    guessExt: "m4a",
    note: "沉浸式声场，通常为多声道，体积最大"
  },
  {
    id: "viper_tape",
    label: "蝰蛇母带",
    short: "VPT",
    rank: 65,
    guessExt: "flac",
    note: "24bit 高采样母带"
  },
  {
    id: "viper_clear",
    label: "蝰蛇超清",
    short: "VPC",
    rank: 60,
    guessExt: "flac",
    note: "增强解析的超清版本"
  },
  {
    id: "high",
    label: "Hi-Res",
    short: "HR",
    rank: 50,
    guessExt: "flac",
    note: "高解析度"
  },
  { id: "flac", label: "无损", short: "SQ", rank: 40, guessExt: "flac", note: "CD 级无损" },
  { id: "320", label: "高品质", short: "HQ", rank: 30, guessExt: "mp3", note: "320 kbps MP3" },
  { id: "128", label: "标准", short: "SD", rank: 20, guessExt: "mp3", note: "128 kbps MP3" }
];
var QUALITY_BY_ID = Object.fromEntries(QUALITIES.map((q) => [q.id, q]));
var QUALITY_RANK = Object.fromEntries(QUALITIES.map((q) => [q.id, q.rank]));
var QUALITY_DESC = [...QUALITIES].sort((a, b) => b.rank - a.rank).map((q) => q.id);
var LEVEL_TO_QUALITY = {
  1: "128",
  2: "128",
  3: "128",
  4: "320",
  5: "flac",
  6: "high",
  7: "super"
};
var OUTPUT_FORMATS = [
  {
    id: "native",
    label: "原始格式（推荐）",
    desc: "按音源实际格式原样保存，无损音质零损耗，不需要任何外部程序",
    ext: null,
    needsFfmpeg: false
  },
  { id: "flac", label: "FLAC", desc: "无损压缩容器，源为 mp3 时需转码", ext: "flac", needsFfmpeg: true },
  { id: "wav", label: "WAV", desc: "未压缩 PCM，体积约为 FLAC 的 2 倍", ext: "wav", needsFfmpeg: true },
  { id: "alac", label: "ALAC (m4a)", desc: "Apple 无损，需 ffmpeg 编码", ext: "m4a", needsFfmpeg: true },
  { id: "aiff", label: "AIFF", desc: "Apple 未压缩 PCM", ext: "aiff", needsFfmpeg: true },
  {
    id: "dsd",
    label: "DSD (dsf)",
    desc: "1bit/2.8MHz 封装。由 PCM 升频而来，不增加信息量，体积极大",
    ext: "dsf",
    needsFfmpeg: true
  }
];
var FORMAT_BY_ID = Object.fromEntries(OUTPUT_FORMATS.map((f) => [f.id, f]));
var DEFAULT_SETTINGS = {
  /** 配置结构版本，用于一次性迁移旧默认值 */
  schemaVersion: 2,
  /** 默认下载目录授权 id */
  directoryId: "",
  directoryName: "",
  /** 记忆最近一次使用的目录（手动下载时优先） */
  lastDirectoryId: "",
  lastDirectoryName: "",
  /**
   * 优先音质顺序，从高到低尝试。
   * 必须按音质高低排列：早期版本把 flac 写在 high 前面，
   * 导致有声源时永远停在 SQ，永远拿不到 Hi-Res。
   */
  priority: [...QUALITY_DESC],
  /** 输出格式 id */
  outputFormat: "native",
  /** 文件名模板，不含扩展名 */
  nameTemplate: "{artist} - {title}",
  /** 子目录模板，空字符串表示平铺 */
  folderTemplate: "{artist}/{album}",
  /** 自动下载：关闭 / 播放时 / 播放时且仅收藏（收藏由主程序队列决定，这里简化为播放时） */
  autoMode: "off",
  /** 自动下载的最低音质，低于该档位不自动下载 */
  autoMinQuality: "128",
  /** 下载后写入同名 .lrc 歌词 */
  saveLyric: true,
  /** 校验策略：quick（大小+文件头）/ deep（分块 sha256，慢） */
  verifyMode: "quick",
  /** 同名文件处理：rename / replace / skip */
  conflict: "rename",
  /** 每个任务的失败重试次数 */
  maxRetries: 3,
  /** 播放触发自动下载的去抖窗口（毫秒） */
  autoDebounceMs: 5e3,
  /** 转码保留源文件 */
  keepSourceAfterTranscode: false,
  /** 是否已提示过 ffmpeg 安装 */
  ffmpegAcknowledged: false
};
function qualityLabelOf(id) {
  const key = String(id || "");
  if (!key) return "未标注音质";
  const meta = QUALITY_BY_ID[key];
  return meta?.label ? `${meta.label}（${key}）` : key;
}

// src/settings.js
var KEY = "settings:v1";
var CURRENT_SCHEMA = 3;
var SettingsStore = class {
  constructor(ctx) {
    this.ctx = ctx;
    this.value = { ...DEFAULT_SETTINGS };
    this.pending = null;
  }
  async load() {
    try {
      const saved = await this.ctx.storage.get(KEY);
      if (saved && typeof saved === "object") {
        this.value = sanitizeSettings(migrate({ ...DEFAULT_SETTINGS, ...saved }));
        if (Number(saved.schemaVersion ?? 1) < CURRENT_SCHEMA) {
          await this.flush();
        }
      }
    } catch (error) {
      console.warn("[echo-download] 读取设置失败，使用默认值", error?.message || error);
    }
    return this.value;
  }
  get() {
    return this.value;
  }
  async save(patch) {
    this.value = sanitizeSettings({ ...this.value, ...patch });
    if (this.pending) clearTimeout(this.pending);
    await this.flush();
    return this.value;
  }
  async flush() {
    try {
      await this.ctx.storage.set(KEY, this.value);
    } catch (error) {
      console.warn("[echo-download] 保存设置失败", error?.message || error);
    }
  }
};
function migrate(value) {
  const out = { ...value };
  const version = Number(out.schemaVersion ?? 1);
  if (version < CURRENT_SCHEMA) {
    let list = Array.isArray(out.priority) ? out.priority.filter((q) => QUALITY_BY_ID[q]) : [];
    if (list.some((q) => q.startsWith("viper_"))) {
      list = [.../* @__PURE__ */ new Set([...list, "viper_atmos", "viper_tape", "viper_clear"])];
    }
    out.priority = list.length ? [...new Set(list)].sort((a, b) => (QUALITY_RANK[b] ?? 0) - (QUALITY_RANK[a] ?? 0)) : [...QUALITY_DESC];
    out.schemaVersion = CURRENT_SCHEMA;
  }
  return out;
}
function sanitizeSettings(value) {
  const out = { ...DEFAULT_SETTINGS, ...value };
  if (!Array.isArray(out.priority) || out.priority.length === 0) {
    out.priority = [...DEFAULT_SETTINGS.priority];
  }
  out.priority = out.priority.filter((q) => typeof q === "string");
  if (!out.nameTemplate || typeof out.nameTemplate !== "string") out.nameTemplate = DEFAULT_SETTINGS.nameTemplate;
  if (typeof out.folderTemplate !== "string") out.folderTemplate = DEFAULT_SETTINGS.folderTemplate;
  if (!["off", "play"].includes(out.autoMode)) out.autoMode = "off";
  if (!["quick", "deep"].includes(out.verifyMode)) out.verifyMode = "quick";
  if (!["rename", "replace", "skip"].includes(out.conflict)) out.conflict = "rename";
  out.maxRetries = Math.min(5, Math.max(0, Number(out.maxRetries ?? 3)));
  return out;
}

// src/store.js
var SCHEMA = [
  {
    version: 1,
    sql: `
      CREATE TABLE IF NOT EXISTS downloads (
        fp            TEXT PRIMARY KEY,
        hash          TEXT,
        mix_song_id   TEXT,
        album_audio_id TEXT,
        album_id      TEXT,
        title         TEXT,
        artist        TEXT,
        album         TEXT,
        duration      INTEGER DEFAULT 0,
        quality       TEXT,
        format        TEXT,
        ext           TEXT,
        directory_id  TEXT,
        rel_path      TEXT,
        bytes         INTEGER DEFAULT 0,
        source_bytes  INTEGER DEFAULT 0,
        sha256        TEXT,
        lyric_path    TEXT,
        status        TEXT DEFAULT 'completed',
        attempts      INTEGER DEFAULT 0,
        error         TEXT,
        created_at    INTEGER,
        verified_at   INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_downloads_status ON downloads(status);
      CREATE INDEX IF NOT EXISTS idx_downloads_created ON downloads(created_at);
      CREATE INDEX IF NOT EXISTS idx_downloads_hash ON downloads(hash);
    `
  },
  {
    // v2：主键由 fp 改为 (fp, quality)，允许同一首歌保留多个音质版本
    version: 2,
    sql: `
      CREATE TABLE IF NOT EXISTS downloads_v2 (
        fp            TEXT NOT NULL,
        quality       TEXT NOT NULL DEFAULT 'unknown',
        hash          TEXT,
        mix_song_id   TEXT,
        album_audio_id TEXT,
        album_id      TEXT,
        title         TEXT,
        artist        TEXT,
        album         TEXT,
        duration      INTEGER DEFAULT 0,
        format        TEXT,
        ext           TEXT,
        directory_id  TEXT,
        rel_path      TEXT,
        bytes         INTEGER DEFAULT 0,
        source_bytes  INTEGER DEFAULT 0,
        sha256        TEXT,
        lyric_path    TEXT,
        status        TEXT DEFAULT 'completed',
        attempts      INTEGER DEFAULT 0,
        error         TEXT,
        created_at    INTEGER,
        verified_at   INTEGER,
        PRIMARY KEY (fp, quality)
      );
      INSERT OR REPLACE INTO downloads_v2
        (fp, quality, hash, mix_song_id, album_audio_id, album_id, title, artist, album,
         duration, format, ext, directory_id, rel_path, bytes, source_bytes, sha256,
         lyric_path, status, attempts, error, created_at, verified_at)
      SELECT fp, COALESCE(quality, 'unknown'), hash, mix_song_id, album_audio_id, album_id,
         title, artist, album, duration, format, ext, directory_id, rel_path, bytes,
         source_bytes, sha256, lyric_path, status, attempts, error, created_at, verified_at
      FROM downloads;
      DROP TABLE downloads;
      ALTER TABLE downloads_v2 RENAME TO downloads;
      CREATE INDEX IF NOT EXISTS idx_downloads_status ON downloads(status);
      CREATE INDEX IF NOT EXISTS idx_downloads_created ON downloads(created_at);
      CREATE INDEX IF NOT EXISTS idx_downloads_hash ON downloads(hash);
      CREATE INDEX IF NOT EXISTS idx_downloads_fp ON downloads(fp);
    `
  }
];
function rowsOf(res) {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.rows)) return res.rows;
  if (Array.isArray(res.data)) return res.data;
  return [];
}
function rowOf(res) {
  if (!res) return null;
  if (res.row && typeof res.row === "object") return res.row;
  if (Array.isArray(res)) return res[0] ?? null;
  if (Array.isArray(res.rows)) return res.rows[0] ?? null;
  if (res.ok === void 0 && !("rows" in res)) return res;
  return null;
}
function assertOk(res, what) {
  if (res && res.ok === false) {
    throw new Error(res.error?.message || `${what}失败`);
  }
  return res;
}
var QUALITY_KEY = (quality) => String(quality ?? "").trim() || "unknown";
var DownloadStore = class {
  constructor(ctx) {
    this.ctx = ctx;
    this.db = null;
    this.ready = false;
    this.cache = /* @__PURE__ */ new Map();
    this.countCache = 0;
  }
  async init() {
    const opened = await this.ctx.sqlite.open({ name: "downloads", migrations: SCHEMA });
    if (!opened || typeof opened.all !== "function") {
      const detail = opened?.error?.message || opened?.error || "未知原因";
      throw new Error(`索引库不可用：${detail}`);
    }
    this.db = opened;
    this.ready = true;
    await this.reloadCache();
    return this;
  }
  async reloadCache() {
    if (!this.ready) return 0;
    this.cache.clear();
    let offset = 0;
    const pageSize = 1e3;
    for (; ; ) {
      const rows = rowsOf(
        await this.db.all(
          `SELECT fp, quality, status, rel_path, bytes, ext, directory_id, sha256, title, artist, duration FROM downloads ORDER BY created_at DESC LIMIT ${pageSize} OFFSET ${offset}`,
          [],
          { limit: pageSize }
        )
      );
      if (!rows.length) break;
      for (const row of rows) this.indexRow(row);
      if (rows.length < pageSize) break;
      offset += pageSize;
      if (offset > 2e4) break;
    }
    this.countCache = this.count();
    return this.countCache;
  }
  indexRow(row) {
    const fp = row.fp;
    const quality = QUALITY_KEY(row.quality);
    let bucket = this.cache.get(fp);
    if (!bucket) {
      bucket = /* @__PURE__ */ new Map();
      this.cache.set(fp, bucket);
    }
    bucket.set(quality, {
      fp,
      quality,
      status: row.status,
      duration: Number(row.duration ?? 0),
      // 对比时用来算解码进度，也能挡住异常超长文件
      relPath: row.rel_path,
      bytes: Number(row.bytes ?? 0),
      ext: row.ext,
      directoryId: row.directory_id,
      sha256: row.sha256 ?? "",
      title: row.title,
      artist: row.artist
    });
  }
  count() {
    let n = 0;
    for (const bucket of this.cache.values()) n += bucket.size;
    return n;
  }
  /** 某首歌是否有记录（任意音质） */
  has(fp) {
    return this.cache.has(fp);
  }
  /** 某首歌的全部音质记录 */
  getMany(fp) {
    const bucket = this.cache.get(fp);
    return bucket ? [...bucket.values()] : [];
  }
  /** 指定音质的记录 */
  getCached(fp, quality) {
    const bucket = this.cache.get(fp);
    if (!bucket) return null;
    return bucket.get(QUALITY_KEY(quality)) ?? null;
  }
  async get(fp, quality) {
    if (!this.ready) return null;
    return rowOf(
      await this.db.get(`SELECT * FROM downloads WHERE fp = ? AND quality = ?`, [fp, QUALITY_KEY(quality)])
    );
  }
  async upsert(record) {
    const now = Date.now();
    const quality = QUALITY_KEY(record.quality);
    const patchCache = () => {
      this.indexRow({
        fp: record.fp,
        quality,
        status: record.status ?? "completed",
        rel_path: record.relPath,
        bytes: record.bytes,
        ext: record.ext,
        directory_id: record.directoryId,
        sha256: record.sha256,
        title: record.title,
        artist: record.artist
      });
      this.countCache = this.count();
    };
    if (!this.ready) {
      patchCache();
      return;
    }
    assertOk(
      await this.db.run(
        `INSERT INTO downloads
          (fp, quality, hash, mix_song_id, album_audio_id, album_id, title, artist, album, duration,
           format, ext, directory_id, rel_path, bytes, source_bytes, sha256,
           lyric_path, status, attempts, error, created_at, verified_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT(fp, quality) DO UPDATE SET
           format=excluded.format, ext=excluded.ext,
           directory_id=excluded.directory_id, rel_path=excluded.rel_path,
           bytes=excluded.bytes, source_bytes=excluded.source_bytes, sha256=excluded.sha256,
           lyric_path=excluded.lyric_path, status=excluded.status, error=excluded.error,
           attempts=excluded.attempts, verified_at=excluded.verified_at,
           title=excluded.title, artist=excluded.artist, album=excluded.album,
           duration=excluded.duration, album_audio_id=excluded.album_audio_id,
           album_id=excluded.album_id, hash=excluded.hash`,
        [
          record.fp,
          quality,
          record.hash ?? null,
          record.mixSongId ?? null,
          record.albumAudioId ?? null,
          record.albumId ?? null,
          record.title ?? null,
          record.artist ?? null,
          record.album ?? null,
          Number(record.duration ?? 0),
          record.format ?? "native",
          record.ext ?? null,
          record.directoryId ?? null,
          record.relPath ?? null,
          Number(record.bytes ?? 0),
          Number(record.sourceBytes ?? 0),
          record.sha256 ?? null,
          record.lyricPath ?? null,
          record.status ?? "completed",
          Number(record.attempts ?? 0),
          record.error ?? null,
          record.createdAt ?? now,
          record.verifiedAt ?? now
        ]
      ),
      "写入下载索引"
    );
    patchCache();
  }
  async setStatus(fp, quality, status, extra = {}) {
    const key = QUALITY_KEY(quality);
    const cached = this.getCached(fp, key);
    if (cached) cached.status = status;
    if (!this.ready) return;
    assertOk(
      await this.db.run(
        `UPDATE downloads SET status = ?, verified_at = ?, error = COALESCE(?, error) WHERE fp = ? AND quality = ?`,
        [status, Date.now(), extra.error ?? null, fp, key]
      ),
      "更新下载索引状态"
    );
  }
  /** 删除索引记录：不传 quality 时删除这首歌的全部音质记录 */
  async remove(fp, quality) {
    if (quality === void 0) {
      if (this.ready) assertOk(await this.db.run(`DELETE FROM downloads WHERE fp = ?`, [fp]), "删除索引");
      this.cache.delete(fp);
    } else {
      const key = QUALITY_KEY(quality);
      if (this.ready) {
        assertOk(await this.db.run(`DELETE FROM downloads WHERE fp = ? AND quality = ?`, [fp, key]), "删除索引");
      }
      const bucket = this.cache.get(fp);
      if (bucket) {
        bucket.delete(key);
        if (!bucket.size) this.cache.delete(fp);
      }
    }
    this.countCache = this.count();
  }
  async list({ offset = 0, limit = 50, status = "", keyword = "" } = {}) {
    if (!this.ready) return { rows: [], total: 0 };
    const where = [];
    const params = [];
    if (status) {
      where.push("status = ?");
      params.push(status);
    }
    if (keyword) {
      where.push("(title LIKE ? OR artist LIKE ? OR album LIKE ?)");
      const like = `%${keyword}%`;
      params.push(like, like, like);
    }
    const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const size = Math.min(200, Math.max(1, limit));
    const rows = rowsOf(
      await this.db.all(
        `SELECT * FROM downloads ${clause} ORDER BY created_at DESC LIMIT ${size} OFFSET ${Math.max(0, offset)}`,
        params,
        { limit: size }
      )
    );
    const countRow = rowOf(await this.db.get(`SELECT COUNT(*) AS n FROM downloads ${clause}`, params));
    return {
      rows,
      total: Number(countRow?.n ?? 0)
    };
  }
  async stats() {
    if (!this.ready) return { total: 0, bytes: 0, invalid: 0 };
    const row = rowOf(
      await this.db.get(
        `SELECT COUNT(*) AS total,
                  COALESCE(SUM(bytes),0) AS bytes,
                  SUM(CASE WHEN status='invalid' THEN 1 ELSE 0 END) AS invalid
           FROM downloads`
      )
    ) ?? {};
    return {
      total: Number(row.total ?? 0),
      bytes: Number(row.bytes ?? 0),
      invalid: Number(row.invalid ?? 0)
    };
  }
  async close() {
    this.ready = false;
    try {
      await this.db?.close?.();
    } catch {
    }
    this.db = null;
  }
  /** 找出某目录下仍在索引里的相对路径，用于判断"文件被外部删除" */
  async pathsUnder(directoryId) {
    if (!this.ready) return [];
    return rowsOf(
      await this.db.all(
        `SELECT fp, quality, rel_path FROM downloads WHERE directory_id = ? LIMIT 5000`,
        [directoryId],
        { limit: 5e3 }
      )
    );
  }
};

// src/directory.js
var DirectoryManager = class {
  constructor(ctx, getSettings, saveSettings) {
    this.ctx = ctx;
    this.getSettings = getSettings;
    this.saveSettings = saveSettings;
    this.grants = [];
  }
  async refresh() {
    try {
      const res = await this.ctx.fs.listDirectoryGrants();
      this.grants = Array.isArray(res) ? res : res?.grants ?? res?.directories ?? [];
    } catch (error) {
      console.warn("[echo-download] 读取目录授权失败", error?.message || error);
      this.grants = [];
    }
    return this.grants;
  }
  getGrants() {
    return this.grants;
  }
  findAvailable(id) {
    if (!id) return null;
    return this.grants.find((g) => g.id === id && g.available !== false) ?? null;
  }
  findAny(id) {
    if (!id) return null;
    return this.grants.find((g) => g.id === id) ?? null;
  }
  /** 当前生效的下载目录：默认目录 → 上次目录 → 任一可用目录 */
  async resolveTarget(preferredId = "") {
    if (!this.grants.length) await this.refresh();
    const settings = this.getSettings();
    const candidates = [preferredId, settings.lastDirectoryId, settings.directoryId].filter(Boolean);
    for (const id of candidates) {
      const hit = this.findAvailable(id);
      if (hit) return hit;
    }
    return this.grants.find((g) => g.available !== false) ?? null;
  }
  /** 弹系统选择器，成功后写入"默认目录"与"上次目录" */
  async pick({ purpose = "保存下载的音乐", makeDefault = true } = {}) {
    const res = await this.ctx.fs.requestDirectory({
      access: "read-write",
      purpose,
      persist: true
    });
    if (!res?.ok) {
      const error = new Error(res?.error?.message || "打开目录选择器失败");
      error.code = res?.error?.code;
      throw error;
    }
    if (res.canceled) return null;
    const dir = res.directory;
    this.grants = [...this.grants.filter((g) => g.id !== dir.id), dir];
    await this.saveSettings({
      lastDirectoryId: dir.id,
      lastDirectoryName: dir.name ?? "",
      ...makeDefault ? { directoryId: dir.id, directoryName: dir.name ?? "" } : {}
    });
    return dir;
  }
  /** 目录被撤销/移动后重新授权；同一路径会保留原 id */
  async reauthorize(id) {
    if (!this.grants.length) await this.refresh();
    const grant = this.findAny(id);
    if (!grant) throw new Error("该目录授权记录已不存在，请重新选择目录");
    const res = await this.ctx.fs.reauthorizeDirectoryGrant(id, {
      access: "read-write",
      purpose: "恢复下载目录访问"
    });
    if (!res?.ok) throw new Error(res?.error?.message || "重新授权失败");
    if (res.canceled) return null;
    await this.refresh();
    return res.directory ?? this.findAvailable(id);
  }
  /**
   * 把 DirectoryRef 转成绝对路径（仅在需要外部程序时使用）。
   * 宿主 displayPath 是展示用路径，这里只作为"尽力而为"的绝对路径，
   * 调用方必须对失败做降级处理。
   */
  absolutePathOf(dir, relativePath = "") {
    const base = dir?.displayPath || dir?.path || "";
    if (!base) return "";
    const sep = base.includes("\\") ? "\\" : "/";
    const normalizedBase = base.replace(/[\\/]+$/, "");
    const rel = String(relativePath || "").replace(/^[\\/]+/, "").replace(/\//g, sep);
    return rel ? `${normalizedBase}${sep}${rel}` : normalizedBase;
  }
  /** 目录可写性探测：建一个隐藏探针文件再删掉 */
  async probeWritable(dir) {
    if (!dir?.id) return false;
    const probe = {
      kind: "directory-file",
      directoryId: dir.id,
      relativePath: `.echo-download-probe-${Date.now()}.txt`
    };
    try {
      const res = await this.ctx.fs.writeFile(probe, new TextEncoder().encode("ok"), { overwrite: true });
      if (!res?.ok) return false;
      try {
        await this.ctx.fs.deleteFile(probe);
      } catch {
      }
      return true;
    } catch {
      return false;
    }
  }
};

// src/util.js
function formatBytes(n) {
  if (!Number.isFinite(n) || n <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}
function formatDuration(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}
function formatSpeed(bytesPerSecond) {
  if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) return "";
  return `${formatBytes(bytesPerSecond)}/s`;
}
function formatEta(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  if (seconds < 60) return `${Math.round(seconds)} 秒`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  if (m < 60) return `${m} 分 ${s} 秒`;
  return `${Math.floor(m / 60)} 小时 ${m % 60} 分`;
}
var WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
var ILLEGAL_CHARS = /[\\/:*?"<>|\u0000-\u001f]/g;
function sanitizeSegment(input, fallback = "未命名", maxLen = 80) {
  let s = String(input ?? "").replace(ILLEGAL_CHARS, "_").replace(/[／]/g, "_").replace(/\s+/g, " ").trim().replace(/[. ]+$/g, "").trim();
  if (!s) s = fallback;
  if (WINDOWS_RESERVED.test(s)) s = `_${s}`;
  if (s.length > maxLen) {
    const dot = s.lastIndexOf(".");
    if (dot > 0 && s.length - dot <= 8) {
      s = s.slice(0, maxLen - (s.length - dot)) + s.slice(dot);
    } else {
      s = s.slice(0, maxLen);
    }
    s = s.replace(/[. ]+$/g, "");
  }
  return s || fallback;
}
function sanitizeRelativePath(relPath, fallback = "未命名") {
  const segs = String(relPath ?? "").split(/[\\/]+/).map((s) => s.trim()).filter(Boolean).map((s) => sanitizeSegment(s, fallback));
  return segs.join("/") || sanitizeSegment(fallback, "未命名");
}
function renderTemplate(template, vars, fallbackKey = "title") {
  const raw = String(template ?? "").replace(/\{(\w+)\}/g, (m, key) => {
    const v = vars[key];
    return v === void 0 || v === null || v === "" ? "" : String(v);
  });
  const collapsed = raw.replace(/\s*\/\s*/g, "/").replace(/\s{2,}/g, " ").replace(/^[\s\-_.]+|[\s\-_.]+$/g, "").trim();
  return collapsed || String(vars[fallbackKey] ?? "未命名");
}
function buildTemplateVars(song, qualityId, qualityLabel) {
  const title = song.title || song.name || "未知歌曲";
  const artist = song.artist || (Array.isArray(song.artists) ? song.artists.map((a) => a.name).join("、") : "") || "未知歌手";
  const album = song.album || song.albumName || "未知专辑";
  return {
    title,
    artist,
    album,
    quality: qualityLabel || "",
    qualityShort: QUALITY_SHORT(qualityId),
    duration: formatDuration(song.duration),
    id: song.hash || song.mixSongId || ""
  };
}
function QUALITY_SHORT(id) {
  const map = {
    viper_atmos: "VPA",
    viper_tape: "VPT",
    viper_clear: "VPC",
    high: "HR",
    flac: "SQ",
    320: "HQ",
    128: "SD"
  };
  return map[id] || "";
}
function normalizeExt(ext, fallback = "flac") {
  const clean = String(ext ?? "").trim().toLowerCase().replace(/^\./, "");
  const alias = {
    mp3: "mp3",
    flac: "flac",
    m4a: "m4a",
    mp4: "m4a",
    aac: "m4a",
    ape: "ape",
    wav: "wav",
    ogg: "ogg",
    dsf: "dsf",
    dff: "dff",
    aiff: "aiff",
    aif: "aiff",
    alac: "m4a"
  };
  return alias[clean] || clean || fallback;
}
function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener?.("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal?.addEventListener?.("abort", onAbort, { once: true });
  });
}
function abortError(message = "已取消") {
  const err = new Error(message);
  err.name = "AbortError";
  err.code = "ABORTED";
  return err;
}
function messageOf(error) {
  if (!error) return "未知错误";
  if (typeof error === "string") return error;
  const code = error.code || error.name;
  const raw = error.message || String(error);
  const friendly = {
    QUEUE_FULL: "下载队列已满，稍后自动重试",
    FILE_EXISTS: "目标文件已存在",
    CHECKSUM_MISMATCH: "文件校验失败，内容与预期不符",
    SIZE_MISMATCH: "文件大小不符，可能下载不完整",
    SOURCE_CHANGED: "远端文件已变化，需要重新下载",
    SOURCE_AUTH_REQUIRED: "下载地址已过期，正在刷新",
    NETWORK_INTERRUPTED: "网络中断",
    HTTP_ERROR: "服务器返回错误",
    PATH_OUTSIDE_ROOT: "目标路径不合法",
    DIRECTORY_UNAVAILABLE: "目标目录不可用",
    TIMEOUT: "请求超时"
  };
  if (code && friendly[code]) return friendly[code];
  return raw.length > 160 ? `${raw.slice(0, 157)}...` : raw;
}
function isRetryable(error) {
  const code = error?.code || "";
  if (["ABORTED", "FILE_EXISTS", "PATH_OUTSIDE_ROOT", "DIRECTORY_UNAVAILABLE", "INVALID_ARGUMENT"].includes(code)) {
    return false;
  }
  if (code === "CHECKSUM_MISMATCH" || code === "SIZE_MISMATCH") return true;
  return true;
}
function shortId(prefix = "t") {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${rand}`;
}

// src/source.js
var HASH_PATTERN = /^[0-9a-f]{16,128}$/i;
var MAX_CANDIDATE_NODES = 64;
var MAX_CANDIDATE_DEPTH = 8;
function validHash(value) {
  const raw = String(value ?? "").trim();
  return HASH_PATTERN.test(raw) ? raw.toLowerCase() : "";
}
function collectQualityHashes(payload) {
  const found = /* @__PURE__ */ new Map();
  const queue = [];
  const seen = /* @__PURE__ */ new Set();
  const add = (node, depth) => {
    if (!node || typeof node !== "object" || seen.has(node) || queue.length >= MAX_CANDIDATE_NODES) return;
    seen.add(node);
    queue.push({ node, depth });
  };
  const push = (quality, hash) => {
    if (!quality || !hash) return;
    const list = found.get(quality) ?? [];
    if (!list.includes(hash)) list.push(hash);
    found.set(quality, list);
  };
  add(payload, 0);
  for (let i = 0; i < queue.length; i += 1) {
    const { node, depth } = queue[i];
    if (Array.isArray(node)) {
      if (depth < MAX_CANDIDATE_DEPTH) {
        for (let k = 0; k < node.length && queue.length < MAX_CANDIDATE_NODES; k += 1) add(node[k], depth + 1);
      }
      continue;
    }
    const pairQuality = normalizeQualityId(node.quality ?? node.audio_quality ?? node.audioQuality);
    const pairHash = validHash(node.hash ?? node.file_hash ?? node.fileHash);
    if (pairQuality && pairHash) push(pairQuality, pairHash);
    for (const quality of QUALITY_DESC) {
      const names = quality === "128" ? ["hash", "fileHash", "file_hash"] : [`${quality}Hash`, `${quality}_hash`, `hash${quality}`];
      for (const name of names) {
        const hash = validHash(node[name]);
        if (hash) push(quality, hash);
      }
    }
    if (depth < MAX_CANDIDATE_DEPTH) {
      for (const key of ["data", "relate_goods", "relateGoods", "list", "quality_vip", "qualityVip"]) {
        add(node[key], depth + 1);
      }
    }
  }
  return found;
}
function challengeOf(payload) {
  if (!payload || typeof payload !== "object") return "";
  for (const node of [payload, payload.data]) {
    if (!node || typeof node !== "object") continue;
    for (const key of ["ssaCode", "ssa_code", "eventId", "event_id"]) {
      const value = node[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }
  return "";
}
async function withVerification(ctx, run) {
  const first = await run();
  const challenge = challengeOf(first);
  if (!challenge) return first;
  const verify = ctx?.kugouVerification?.request;
  if (typeof verify !== "function") return first;
  console.info("[echo-download] 触发酷狗安全验证，交由宿主处理");
  try {
    const result = await verify(challenge);
    if (!result?.ok) return first;
  } catch {
    return first;
  }
  return run();
}
function extractUrls(payload, depth = 0) {
  if (!payload || depth > 5) return [];
  if (typeof payload === "string") {
    const s = payload.trim();
    return /^https?:\/\//i.test(s) ? [s] : [];
  }
  if (Array.isArray(payload)) {
    return payload.flatMap((item) => extractUrls(item, depth + 1));
  }
  if (typeof payload !== "object") return [];
  const out = [];
  const push = (value) => {
    if (typeof value === "string") {
      const s = value.trim();
      if (/^https?:\/\//i.test(s)) out.push(s);
    } else if (Array.isArray(value)) {
      value.forEach(push);
    }
  };
  push(payload.url);
  push(payload.play_url);
  push(payload.playUrl);
  push(payload.backup_url);
  push(payload.backupUrl);
  push(payload.backupUrls);
  push(payload.backupurl);
  if (out.length) return [...new Set(out)];
  if ("data" in payload) return extractUrls(payload.data, depth + 1);
  if ("info" in payload) return extractUrls(payload.info, depth + 1);
  if (Array.isArray(payload.list)) return extractUrls(payload.list, depth + 1);
  return [];
}
function pickNumber(...values) {
  for (const v of values) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return 0;
}
function pickString(...values) {
  for (const v of values) {
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}
function extractStreamMeta(payload) {
  const node = payload && typeof payload === "object" ? payload.data && typeof payload.data === "object" && !Array.isArray(payload.data) ? { ...payload, ...payload.data } : payload : {};
  return {
    size: pickNumber(node.fileSize, node.file_size, node.filesize, node.size),
    ext: normalizeExt(pickString(node.extName, node.extname, node.ext, node.format), ""),
    bitrate: pickNumber(node.bitrate, node.bit_rate),
    durationMs: pickNumber(node.timeLength, node.timelength, node.duration),
    hash: pickString(node.hash, node.hash_128)
  };
}
function describeFailure(payload) {
  const node = payload?.data && typeof payload.data === "object" ? { ...payload, ...payload.data } : payload ?? {};
  const status = Number(node.status ?? 0);
  const auth = node.auth_through ?? node.authThrough ?? {};
  const payType = Number(auth.pay_type ?? node.pay_type ?? 0);
  const goods = auth.goods_type ?? auth.goodsType ?? "";
  if (Number(auth.all_quality_free ?? 0) === 1) return "此音源需要额外的播放授权";
  if (goods === "album") return "需要购买专辑后才能获取该音质";
  if (payType & 1) return "该音质需要 VIP 权限";
  if (payType & 2) return "需要购买歌曲后才能获取该音质";
  if (status === 2) return "音源需要付费授权";
  return node.error || node.msg || "";
}
var SourceResolver = class {
  constructor(ctx, getSettings) {
    this.ctx = ctx;
    this.getSettings = getSettings;
    this.privilegeCache = /* @__PURE__ */ new Map();
    this.qualityProbe = /* @__PURE__ */ new Map();
  }
  /** 该档位当前是否已知不可用（短期封锁） */
  isBlocked(qualityId) {
    const probe = this.qualityProbe.get(qualityId);
    if (!probe) return false;
    if (probe.available) return false;
    return Date.now() < (probe.blockedUntil ?? 0);
  }
  /** 供 UI 显示：available / blocked / unknown */
  availabilityOf(qualityId) {
    const probe = this.qualityProbe.get(qualityId);
    if (!probe) return "unknown";
    if (probe.available) return "available";
    return Date.now() < (probe.blockedUntil ?? 0) ? "blocked" : "unknown";
  }
  noteQualityResult(qualityId, ok, reason = "") {
    const prev = this.qualityProbe.get(qualityId) ?? { available: false, failures: 0, blockedUntil: 0 };
    if (ok) {
      this.qualityProbe.set(qualityId, { available: true, failures: 0, blockedUntil: 0 });
      return;
    }
    if (!/VIP|会员|付费|购买|权限|授权/.test(String(reason))) return;
    const failures = prev.failures + 1;
    this.qualityProbe.set(qualityId, {
      available: false,
      failures,
      // 连续两首拿不到就短期跳过，10 分钟后自动重试
      blockedUntil: failures >= 2 ? Date.now() + 10 * 60 * 1e3 : 0
    });
  }
  get music() {
    const music = this.ctx.kugou?.music;
    if (!music) throw new Error("酷狗接口不可用，请确认插件已启用 kugouApi 能力并已登录");
    return music;
  }
  /**
   * 获取音质清单。返回按音质从高到低排序的数组：
   * [{ id, label, exists, obtainable, size, bitrate, ext, level, hash, needVip, reason }]
   *
   * 关键点：/privilege/lite 为每个音质返回**该音质专属的 hash**（relate_goods[].hash
   * 经服务端归一化后的 quality.hash），取流时必须用它而不是歌曲主 hash，
   * 否则 Hi-Res / 母带等档位会取不到。
   */
  async listQualities(song) {
    const hash = (song.hash || "").toLowerCase();
    if (!hash) return [];
    const albumId = song.albumId || song.album_id || 0;
    const cacheKey = `${hash}:${albumId}`;
    const cached = this.privilegeCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 5 * 60 * 1e3) return cached.list;
    let raw = null;
    try {
      raw = await withVerification(this.ctx, () => this.music.getSongPrivilegeLite(hash, albumId));
    } catch (error) {
      console.warn("[echo-download] privilege/lite 失败", error?.message || error);
    }
    const list = normalizePrivilegeList(raw);
    const extra = collectQualityHashes(raw);
    for (const item of list) {
      if (!item.hash) {
        const candidates = extra.get(item.id);
        if (candidates?.length) item.hash = candidates[0];
      }
    }
    for (const [qualityId, hashes] of extra) {
      if (!hashes.length) continue;
      if (list.some((item) => item.id === qualityId)) continue;
      list.push({
        id: qualityId,
        label: QUALITY_BY_ID[qualityId]?.label ?? qualityId,
        exists: true,
        obtainable: true,
        size: 0,
        sizeText: "",
        bitrate: 0,
        ext: "",
        level: 0,
        hash: hashes[0],
        needVip: false,
        reason: "",
        payType: -1,
        inferred: true
      });
    }
    list.sort((a, b) => (QUALITY_RANK[b.id] ?? 0) - (QUALITY_RANK[a.id] ?? 0));
    this.privilegeCache.set(cacheKey, { at: Date.now(), list });
    return list;
  }
  /** 取指定音质的直链；失败抛错并带上可读原因 */
  async resolveUrl(song, qualityId, qualityHash) {
    const hash = (qualityHash || song.hash || "").toLowerCase();
    if (!hash) throw new Error("歌曲缺少 hash，无法获取音源");
    const options = {};
    if (song.albumId) options.albumId = song.albumId;
    if (song.albumAudioId) options.albumAudioId = song.albumAudioId;
    const call = (useHash) => () => this.music.getSongUrl(useHash, qualityId, void 0, options);
    let response;
    try {
      response = await withVerification(this.ctx, call(hash));
    } catch (error) {
      if (qualityHash && qualityHash !== String(song.hash || "").toLowerCase()) {
        response = await withVerification(this.ctx, call(String(song.hash || "").toLowerCase()));
      } else {
        throw error;
      }
    }
    const urls = extractUrls(response);
    if (!urls.length) {
      const reason = describeFailure(response) || "该音质暂无可用音源";
      const error = new Error(reason);
      error.code = "NO_SOURCE";
      throw error;
    }
    const meta = extractStreamMeta(response);
    return {
      urls,
      size: meta.size,
      ext: meta.ext,
      bitrate: meta.bitrate,
      durationMs: meta.durationMs
    };
  }
  /**
   * 按优先音质顺序挑一个可用音源。
   * 返回 { quality, qualityHash, urls, size, ext, bitrate, attempts: [{quality, reason}] }
   */
  async pickSource(song, { priority, minQuality = "", pinned = "", skipProbe = false } = {}) {
    const priorityList = normalizePriority(priority);
    const minRank = minQuality ? QUALITY_RANK[minQuality] ?? 0 : 0;
    const effective = priorityList.filter((q) => (QUALITY_RANK[q] ?? 0) >= minRank);
    let order = effective.length ? effective : priorityList;
    if (pinned) order = [pinned, ...order.filter((q) => q !== pinned)];
    const qualities = skipProbe ? [] : await this.listQualities(song);
    const infoMap = new Map(qualities.map((q) => [q.id, q]));
    const attempts = [];
    const hasList = qualities.length > 0;
    const candidates = order.filter((q) => {
      const info = infoMap.get(q);
      if (hasList) {
        if (!info) return false;
        if (info.exists === false) return false;
      }
      return !this.isBlocked(q);
    });
    for (const qualityId of candidates) {
      const info = infoMap.get(qualityId);
      if (info && info.exists === false) {
        attempts.push({ quality: qualityId, reason: "该歌曲没有这个音质" });
        continue;
      }
      try {
        const url = await this.resolveUrl(song, qualityId, info?.hash);
        this.noteQualityResult(qualityId, true);
        const ext = url.ext || info?.ext || QUALITY_BY_ID[qualityId]?.guessExt || "flac";
        return {
          quality: qualityId,
          qualityHash: info?.hash || "",
          urls: url.urls,
          size: url.size || info?.size || 0,
          ext: normalizeExt(ext),
          bitrate: url.bitrate || info?.bitrate || 0,
          attempts
        };
      } catch (error2) {
        const reason = error2?.message || String(error2);
        this.noteQualityResult(qualityId, false, reason);
        attempts.push({ quality: qualityId, reason });
      }
    }
    const lastReason = attempts.length ? attempts[attempts.length - 1].reason : "没有可用音质";
    const error = new Error(
      attempts.some((a) => /VIP|付费|购买/.test(a.reason)) ? `没有可下载的音质：${attempts.filter((a) => /VIP|付费|购买/.test(a.reason))[0].reason}` : `所有音质均不可用：${lastReason}`
    );
    error.code = "NO_SOURCE";
    error.attempts = attempts;
    throw error;
  }
  /** 搜索并取回 LRC 文本（失败返回 null，不影响下载） */
  async fetchLyric(song) {
    const hash = (song.hash || "").toLowerCase();
    if (!hash) return null;
    try {
      const search = await this.music.searchLyric({
        hash,
        ...song.duration ? { duration: song.duration } : {},
        ...song.albumAudioId ? { albumAudioId: song.albumAudioId } : {}
      });
      const candidates = search?.candidates || search?.data?.candidates || [];
      const first = candidates[0];
      if (!first?.id || !first?.accesskey) return null;
      const detail = await this.music.getLyric(String(first.id), String(first.accesskey));
      const content = detail?.decodeContent || detail?.content || detail?.data?.decodeContent || detail?.data?.content || "";
      if (!content || typeof content !== "string") return null;
      return content.trim() ? content : null;
    } catch (error) {
      console.warn("[echo-download] 歌词获取失败", error?.message || error);
      return null;
    }
  }
};
function normalizePrivilegeList(payload) {
  const container = payload?.data ?? payload;
  const arr = Array.isArray(container) ? container : Array.isArray(container?.quality_vip) ? container.quality_vip : Array.isArray(container?.qualityVip) ? container.qualityVip : Array.isArray(container?.list) ? container.list : Array.isArray(payload?.quality_vip) ? payload.quality_vip : Array.isArray(payload?.list) ? payload.list : [];
  const out = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const rawQuality = String(item.quality ?? item.quality_id ?? "").trim();
    const level = Number(item.level ?? 0);
    const id = normalizeQualityId(rawQuality) || LEVEL_TO_QUALITY[level] || "";
    if (!id) continue;
    const existsRaw = item.exists ?? item.is_exists ?? Number(item.status ?? 1) === 1;
    const exists = existsRaw === true || Number(existsRaw) === 1;
    const obtainableRaw = item.obtainable ?? item.can_obtain;
    const obtainable = obtainableRaw === void 0 ? exists : obtainableRaw === true || Number(obtainableRaw) === 1;
    const needVip = Boolean(item.need_vip ?? item.needVip ?? false);
    out.push({
      id,
      label: QUALITY_BY_ID[id]?.label ?? id,
      exists,
      obtainable,
      size: pickNumber(item.size, item.filesize, item.file_size),
      sizeText: typeof item.size_text === "string" ? item.size_text : "",
      bitrate: pickNumber(item.bitrate),
      ext: normalizeExt(item.extname ?? item.ext ?? "", ""),
      level,
      // 该音质专属文件 hash，取流时必须用它
      hash: pickString(item.hash, item.hash_std),
      needVip,
      reason: pickString(item.msg, ""),
      payType: Number(item.pay_type ?? item.payType ?? -1)
    });
  }
  return out.sort((a, b) => (QUALITY_RANK[b.id] ?? 0) - (QUALITY_RANK[a.id] ?? 0));
}
function normalizeQualityId(raw) {
  if (!raw) return "";
  const key = raw.toLowerCase();
  if (QUALITY_BY_ID[key]) return key;
  if (key === "dsd") return "high";
  if (key === "hires" || key === "hi_res") return "high";
  if (key === "lossless") return "flac";
  if (key === "sq") return "flac";
  if (key === "hq") return "320";
  if (key === "sd") return "128";
  if (/^\d+$/.test(key)) {
    const n = Number(key);
    if (n >= 300) return "320";
    if (n > 0) return "128";
  }
  return "";
}
function normalizePriority(priority) {
  const list = Array.isArray(priority) ? priority.filter((q) => QUALITY_BY_ID[q]) : [];
  const unique = [...new Set(list)];
  if (!unique.length) return [...QUALITY_DESC];
  return unique.sort((a, b) => (QUALITY_RANK[b] ?? 0) - (QUALITY_RANK[a] ?? 0));
}

// src/pluginfs.js
function pluginDirOf(ctx) {
  const raw = String(ctx?.descriptor?.directory ?? "").trim();
  return raw.replace(/[\\/]+$/, "");
}
function absInPlugin(ctx, relPath) {
  const base = pluginDirOf(ctx);
  const rel = String(relPath || "").replace(/^[\\/]+/, "");
  if (!base) return rel;
  const sep = base.includes("\\") ? "\\" : "/";
  return rel ? `${base}${sep}${rel.replace(/\//g, sep)}` : base;
}
async function readBytes(ctx, target, options = {}) {
  try {
    const res = await ctx.fs.readFileBytes(target, options);
    if (!res || res.ok === false) {
      return { ok: false, reason: res?.error?.message || res?.error || "读取失败" };
    }
    return {
      ok: true,
      size: Number(res.size ?? 0),
      data: res.data,
      bytesRead: Number(res.bytesRead ?? 0),
      truncated: Boolean(res.truncated)
    };
  } catch (error) {
    return { ok: false, reason: error?.message || String(error) };
  }
}
async function fileSize(ctx, target) {
  if (target && typeof target === "object") {
    try {
      const stat = await ctx.fs.stat(target);
      return Number(stat?.size ?? 0);
    } catch {
      return 0;
    }
  }
  const res = await readBytes(ctx, target, { length: 1 });
  return res.ok ? res.size : 0;
}
async function readText(ctx, absPath, options = {}) {
  try {
    const res = await ctx.fs.readTextFile(absPath, { maxBytes: 64 * 1024, ...options });
    if (!res || res.ok === false) return "";
    return String(res.content ?? "");
  } catch {
    return "";
  }
}
async function probeExecutable(ctx, relPath) {
  const abs = absInPlugin(ctx, relPath);
  const res = await readBytes(ctx, abs, { length: 4 });
  if (!res.ok) return { ok: false, abs, reason: res.reason || "文件不存在或无法读取" };
  const size = res.size;
  if (!size) return { ok: false, abs, reason: "文件为空" };
  const head = toBytes(res.data);
  if (head && head.length >= 2) {
    const isPE = head[0] === 77 && head[1] === 90;
    const isElf = head[0] === 127 && head[1] === 69 && head[2] === 76 && head[3] === 70;
    if (!isPE && !isElf) {
      return { ok: false, abs, size, reason: "文件头不是可执行格式，可能只是占位文件" };
    }
  }
  return { ok: true, abs, size };
}
function toBytes(data) {
  if (!data) return null;
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (Array.isArray(data)) return Uint8Array.from(data);
  return null;
}

// src/transcode.js
var FFMPEG_CANDIDATES = typeof navigator !== "undefined" && /win/i.test(navigator.platform || "") ? ["bin/ffmpeg.exe", "bin/ffmpeg"] : ["bin/ffmpeg", "bin/ffmpeg.exe"];
var MIN_FFMPEG_BYTES = 512 * 1024;
var CODEC_ARGS = {
  wav: ["-c:a", "pcm_s24le", "-f", "wav"],
  aiff: ["-c:a", "pcm_s24be", "-f", "aiff"],
  flac: ["-c:a", "flac", "-compression_level", "8", "-f", "flac"],
  alac: ["-c:a", "alac", "-movflags", "+faststart", "-f", "ipod"],
  dsd: ["-c:a", "dsd_lsbf_planar", "-ar", "2822400", "-f", "dsf"]
};
var Transcoder = class {
  constructor(ctx) {
    this.ctx = ctx;
    this.ffmpegPath = "";
    this.probeDone = false;
    this.probeNotes = [];
    this.running = /* @__PURE__ */ new Map();
    this.pluginDir = String(ctx?.descriptor?.directory ?? "").replace(/[\\/]+$/, "");
  }
  /**
   * 探测插件目录内是否带 ffmpeg；结果缓存。
   *
   * 注意：不能用 ctx.fs.stat("bin/ffmpeg.exe")——字符串引用会被主进程拒绝，
   * 也不能用相对路径读文件（读接口按主进程 cwd 解析）。必须走绝对路径。
   */
  async detect(force = false) {
    if (this.probeDone && !force) return this.ffmpegPath;
    this.probeDone = true;
    this.ffmpegPath = "";
    this.probeNotes = [];
    if (!this.pluginDir) {
      this.probeNotes.push("拿不到插件目录路径（ctx.descriptor.directory 为空）");
      return "";
    }
    for (const candidate of FFMPEG_CANDIDATES) {
      const probe = await probeExecutable(this.ctx, candidate);
      if (!probe.ok) {
        this.probeNotes.push(`${candidate}: ${probe.reason}`);
        continue;
      }
      if (probe.size < MIN_FFMPEG_BYTES) {
        this.probeNotes.push(
          `${candidate}: 只有 ${formatBytes(probe.size)}，体积异常，可能是下载不完整或占位文件`
        );
        continue;
      }
      this.ffmpegPath = candidate;
      this.probeNotes.push(`${candidate}: 就绪（${formatBytes(probe.size)}）`);
      return candidate;
    }
    return "";
  }
  get available() {
    return Boolean(this.ffmpegPath);
  }
  /** 探测失败的完整原因，直接可展示给用户 */
  get detectReason() {
    return this.probeNotes.length ? this.probeNotes.join("；") : "插件目录内没有找到 ffmpeg";
  }
  /** 目标格式是否需要转码 */
  needsTranscode(formatId, sourceExt) {
    const fmt = FORMAT_BY_ID[formatId];
    if (!fmt || !fmt.needsFfmpeg) return false;
    return String(sourceExt || "").toLowerCase() !== String(fmt.ext || "").toLowerCase();
  }
  /**
   * 执行转码。成功返回 { ok:true, outputPath }；失败抛错。
   * onProgress(0..1, detailText)
   */
  async convert({ jobId, inputPath, outputPath, formatId, onProgress, signal }) {
    if (!await this.detect()) {
      const error = new Error("插件目录内未找到 FFmpeg，已在设置中保留原始格式");
      error.code = "FFMPEG_MISSING";
      throw error;
    }
    if (!inputPath || !outputPath) {
      const error = new Error("无法解析目标目录的绝对路径，已保留原始格式");
      error.code = "NO_ABS_PATH";
      throw error;
    }
    if (signal?.aborted) throw Object.assign(new Error("已取消"), { code: "ABORTED" });
    const args = [
      "-hide_banner",
      "-nostdin",
      "-y",
      "-i",
      inputPath,
      "-map",
      "0:a:0",
      "-map_metadata",
      "0",
      ...CODEC_ARGS[formatId] || CODEC_ARGS.flac,
      "-progress",
      this.progressAbsPath(jobId),
      "-nostats",
      outputPath
    ];
    const launched = await this.ctx.process.launch({
      executable: this.ffmpegPath,
      args
    });
    if (!launched?.ok) {
      const error = new Error(launched?.error || "启动 FFmpeg 失败");
      error.code = "FFMPEG_LAUNCH_FAILED";
      error.canceled = launched?.canceled;
      throw error;
    }
    this.running.set(jobId, { pid: launched.pid });
    try {
      const result = await this.waitForCompletion(jobId, outputPath, signal, onProgress);
      return result;
    } finally {
      this.running.delete(jobId);
      this.cleanupProgress(jobId);
    }
  }
  progressFileName(jobId) {
    const safe = String(jobId).replace(/[^\w.-]/g, "_").slice(-40);
    return `progress-${safe}.txt`;
  }
  /** ffmpeg 需要绝对路径；插件目录可由 ctx.descriptor.directory 得到 */
  progressAbsPath(jobId) {
    return absInPlugin(this.ctx, this.progressFileName(jobId));
  }
  /**
   * 双重判断结束：progress 文件出现 progress=end，或输出文件大小连续 1.5s 不变。
   * 两者都不成立时保持等待，直到超时上限。
   */
  async waitForCompletion(jobId, outputPath, signal, onProgress) {
    const started = Date.now();
    const maxWaitMs = 20 * 60 * 1e3;
    const startupGraceMs = 12e3;
    let lastSize = -1;
    let stableSince = Date.now();
    let lastProgressAt = 0;
    let sawProgressFile = false;
    let sawOutput = false;
    for (; ; ) {
      if (signal?.aborted) {
        await this.kill(jobId);
        throw Object.assign(new Error("已取消"), { code: "ABORTED" });
      }
      const elapsed = Date.now() - started;
      if (elapsed > maxWaitMs) {
        await this.kill(jobId);
        throw Object.assign(new Error("转码超时"), { code: "TRANSCODE_TIMEOUT" });
      }
      if (Date.now() - lastProgressAt > 400) {
        lastProgressAt = Date.now();
        const text = await this.readProgress(jobId);
        if (text) {
          sawProgressFile = true;
          const parsed = parseProgress(text);
          if (parsed.end) {
            const size2 = await this.sizeOf(outputPath);
            if (size2 > 0) return { ok: true, size: size2, outputPath };
          }
          if (parsed.percent !== null) onProgress?.(parsed.percent, parsed.detail);
          else if (parsed.outBytes) onProgress?.(null, `已写入 ${formatBytes(parsed.outBytes)}`);
        }
      }
      const size = await this.sizeOf(outputPath);
      if (size > 0) sawOutput = true;
      if (size !== lastSize) {
        lastSize = size;
        stableSince = Date.now();
      } else if (size > 0 && Date.now() - stableSince > 8e3) {
        return { ok: true, size, outputPath };
      }
      if (!sawProgressFile && !sawOutput && elapsed > startupGraceMs) {
        await this.kill(jobId);
        throw Object.assign(new Error("FFmpeg 启动后没有产生任何输出，请检查输入路径与编码器支持"), {
          code: "TRANSCODE_NO_OUTPUT"
        });
      }
      await sleep(250, signal).catch(() => {
      });
    }
  }
  async readProgress(jobId) {
    return readText(this.ctx, this.progressAbsPath(jobId), { maxBytes: 64 * 1024 });
  }
  async cleanupProgress(jobId) {
    try {
      await this.ctx.fs.deleteFile(this.progressFileName(jobId));
    } catch {
    }
  }
  async sizeOf(pathOrRef) {
    return fileSize(this.ctx, pathOrRef);
  }
  async kill(jobId) {
    const entry = this.running.get(jobId);
    if (!entry?.pid) return;
    try {
      await this.ctx.process.terminate(entry.pid);
    } catch {
    }
    this.running.delete(jobId);
  }
  async killAll() {
    for (const jobId of [...this.running.keys()]) {
      await this.kill(jobId);
    }
  }
};
function parseProgress(text) {
  const lines = String(text).split(/\r?\n/);
  const map = {};
  for (const line of lines) {
    const idx = line.indexOf("=");
    if (idx > 0) map[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  const outBytes = Number(map.total_size ?? 0) || 0;
  const outTimeMs = Number(map.out_time_ms ?? 0) || 0;
  const durationMs = Number(map.duration_ms ?? 0) || 0;
  const end = map.progress === "end";
  const percent = durationMs > 0 && outTimeMs > 0 ? Math.min(1, outTimeMs / durationMs) : null;
  return {
    end,
    outBytes,
    outTimeMs,
    percent,
    detail: outBytes ? `已写入 ${formatBytes(outBytes)}` : ""
  };
}

// src/naming.js
function renderName(template, vars) {
  return renderTemplate(template, vars).replace(/[\\/]+/g, "、").replace(/\s{2,}/g, " ").trim();
}
function buildRelativePath(song, options) {
  const { nameTemplate, folderTemplate, ext, qualityId, qualityLabel } = options;
  const vars = buildTemplateVars(song, qualityId, qualityLabel);
  const base = renderName(nameTemplate, vars) || "未命名";
  const fileName = `${sanitizeSegment(base, "未命名", 110)}.${ext}`;
  const folderRaw = String(folderTemplate ?? "").trim();
  if (!folderRaw) return fileName;
  const folder = sanitizeRelativePath(renderTemplate(folderRaw, vars), "未分类");
  return `${folder}/${fileName}`;
}

// src/verify.js
var MAGIC = {
  mp3: [["ID3"], [255, 251], [255, 243], [255, 242], [255, 250]],
  flac: [["fLaC"]],
  m4a: [["ftyp", 4]],
  wav: [["RIFF"]],
  aiff: [["FORM"]],
  ape: [["MAC "]],
  dsf: [["DSD "]],
  ogg: [["OggS"]],
  wv: [["wvpk"]]
};
function ascii(bytes, offset, len) {
  let s = "";
  for (let i = 0; i < len; i += 1) s += String.fromCharCode(bytes[offset + i] ?? 0);
  return s;
}
function toUint8(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (Array.isArray(data)) return Uint8Array.from(data);
  return null;
}
function matchesMagic(bytes, ext) {
  const rules = MAGIC[ext];
  if (!rules) return true;
  for (const rule of rules) {
    const [pattern, offset = 0] = rule;
    if (typeof pattern === "string") {
      if (ascii(bytes, offset, pattern.length) === pattern) return true;
    } else {
      let ok = true;
      for (let i = 0; i < pattern.length; i += 1) {
        if (bytes[offset + i] !== pattern[i]) {
          ok = false;
          break;
        }
      }
      if (ok) return true;
    }
  }
  if (ext === "wav") return ascii(bytes, 8, 4) === "WAVE";
  if (ext === "aiff") return ascii(bytes, 8, 4) === "AIFF";
  return false;
}
async function sha256Of(ctx, file) {
  const chunkSize = 4 * 1024 * 1024;
  const chunks = [];
  let offset = 0;
  for (; ; ) {
    const res = await ctx.fs.readFileBytes(file, { offset, length: chunkSize });
    if (!res?.ok) break;
    const bytes = toUint8(res.data);
    if (!bytes || bytes.byteLength === 0) break;
    chunks.push(bytes);
    offset += bytes.byteLength;
    if (res.truncated === false || bytes.byteLength < chunkSize) break;
    if (offset > 400 * 1024 * 1024) break;
  }
  if (!chunks.length) return "";
  const total = chunks.reduce((n, c) => n + c.byteLength, 0);
  const merged = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    merged.set(c, at);
    at += c.byteLength;
  }
  const digest = await crypto.subtle.digest("SHA-256", merged);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function verifyFile(ctx, record, { mode = "quick" } = {}) {
  if (!record?.directoryId || !record?.relPath) {
    return { ok: false, reason: "missing-ref" };
  }
  const file = {
    kind: "directory-file",
    directoryId: record.directoryId,
    relativePath: record.relPath
  };
  let stat;
  try {
    stat = await ctx.fs.stat(file);
  } catch (error) {
    if (error?.code === "FILE_MISSING" || /NOT_FOUND|ENOENT/i.test(error?.code || error?.message || "")) {
      return { ok: false, reason: "missing" };
    }
    return { ok: false, reason: "stat-failed", detail: error?.message };
  }
  if (!stat || stat.isDirectory) return { ok: false, reason: "missing" };
  const size = Number(stat.size ?? 0);
  if (size <= 0) return { ok: false, reason: "empty" };
  if (record.bytes && size !== Number(record.bytes)) {
    return { ok: false, reason: "size-mismatch", size };
  }
  try {
    const head = await ctx.fs.readFileBytes(file, { offset: 0, length: 64 });
    const bytes = toUint8(head?.data);
    if (bytes && bytes.byteLength >= 12 && !matchesMagic(bytes, String(record.ext || "").toLowerCase())) {
      return { ok: false, reason: "bad-format", size };
    }
  } catch {
  }
  if (mode === "deep" && record.sha256) {
    if (size > 64 * 1024 * 1024) {
      return { ok: true, size, warning: "文件超过 64 MB，已自动跳过深度校验" };
    }
    try {
      const actual = await sha256Of(ctx, file);
      if (!actual) {
        return { ok: true, size, warning: "无法计算文件哈希，已跳深度校验" };
      }
      if (actual !== record.sha256) {
        return { ok: false, reason: "hash-mismatch", size, sha256: actual };
      }
      return { ok: true, size, sha256: actual };
    } catch (error) {
      return { ok: true, size, warning: error?.message || "深度校验不可用" };
    }
  }
  return { ok: true, size };
}
var VERIFY_REASON_TEXT = {
  missing: "文件已不存在",
  empty: "文件为空",
  "size-mismatch": "文件大小与记录不符",
  "bad-format": "文件头与扩展名不符，可能已损坏",
  "hash-mismatch": "内容哈希不一致",
  "stat-failed": "无法读取文件信息",
  "missing-ref": "索引缺少文件位置"
};

// src/fingerprint.js
function fingerprintOf(song) {
  if (!song) return "";
  const mixRaw = song.mixSongId ?? song.albumAudioId ?? song.mixsongid ?? song.album_audio_id;
  const mix = normalizeId(mixRaw);
  if (mix && mix !== "0" && mix !== "null" && mix !== "undefined") return `mx:${mix}`;
  const hash = String(song.hash ?? "").trim().toLowerCase();
  if (/^[0-9a-f]{32}$/.test(hash)) return `hash:${hash}`;
  if (hash) return `hash:${hash}`;
  const id = String(song.id ?? "").trim();
  return id ? `id:${id}` : "";
}
function normalizeId(value) {
  const raw = String(value ?? "").trim();
  if (!raw || raw === "0" || raw === "null" || raw === "undefined") return "";
  if (/^\d+\.0+$/.test(raw)) return raw.replace(/\.0+$/, "");
  return raw;
}
function normalizeTrack(track) {
  if (!track || typeof track !== "object") return null;
  const hash = String(track.hash ?? "").toLowerCase();
  const mixSongId = track.mixSongId ?? track.mixsongid ?? track.albumAudioId ?? null;
  if (!hash && !mixSongId) return null;
  const artist = track.artist || (Array.isArray(track.artists) ? track.artists.map((a) => a?.name).filter(Boolean).join("、") : "") || (Array.isArray(track.singers) ? track.singers.map((a) => a?.name).filter(Boolean).join("、") : "") || "未知歌手";
  return {
    hash,
    mixSongId,
    albumAudioId: track.albumAudioId ?? track.album_audio_id ?? null,
    albumId: track.albumId ?? track.album_id ?? null,
    title: track.title || track.name || track.songName || "未知歌曲",
    artist,
    album: track.album || track.albumName || "",
    duration: Number(track.duration ?? 0),
    cover: track.cover || track.coverUrl || ""
  };
}

// src/downloader.js
var MAX_CONCURRENT = 2;
var MAX_QUEUE = 40;
var DownloadManager = class {
  constructor({ ctx, store, resolver, transcoder, directories, observer, getSettings }) {
    this.ctx = ctx;
    this.store = store;
    this.resolver = resolver;
    this.transcoder = transcoder;
    this.directories = directories;
    this.observer = observer ?? null;
    this.getSettings = getSettings;
    this.jobs = /* @__PURE__ */ new Map();
    this.order = [];
    this.backlog = [];
    this.active = 0;
    this.listeners = /* @__PURE__ */ new Set();
    this.emitTimer = null;
    this.pumping = false;
    this.stopped = false;
  }
  // ---------- 对外接口 ----------
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  snapshot() {
    return this.order.map((id) => this.jobs.get(id)).filter(Boolean).map(publicJob);
  }
  stats() {
    let queued = 0;
    let active = 0;
    let completed = 0;
    let failed = 0;
    for (const job of this.jobs.values()) {
      if (job.status === "queued") queued += 1;
      else if (["resolving", "downloading", "transcoding"].includes(job.status)) active += 1;
      else if (job.status === "completed") completed += 1;
      else if (job.status === "failed") failed += 1;
    }
    return { queued, active, completed, failed, total: this.jobs.size };
  }
  /** 入队，返回 job。重复入队同一指纹会复用在途任务 */
  enqueue(song, options = {}) {
    const fp = fingerprintOf(song);
    if (!fp) return null;
    const wantedQuality = options.quality || "";
    const existing = [...this.jobs.values()].find(
      (j) => j.fp === fp && (j.qualityHint || "") === wantedQuality && ["queued", "resolving", "downloading", "transcoding"].includes(j.status)
    );
    if (existing) return existing;
    if (this.pendingCount() >= MAX_QUEUE) {
      throw new Error("本地队列已满，请等待当前任务完成");
    }
    const job = {
      id: shortId("dl"),
      fp,
      song: normalizeSong(song),
      title: song.title || song.name || "未知歌曲",
      artist: song.artist || "未知歌手",
      album: song.album || song.albumName || "",
      duration: Number(song.duration ?? 0),
      status: "queued",
      progress: 0,
      received: 0,
      total: 0,
      speed: 0,
      eta: 0,
      quality: "",
      ext: "",
      relPath: "",
      bytes: 0,
      error: "",
      warning: "",
      source: options.source === "auto" ? "auto" : "manual",
      qualityHint: options.quality || "",
      directoryId: options.directoryId || "",
      repair: Boolean(options.repair),
      createdAt: Date.now(),
      finishedAt: 0,
      abort: new AbortController(),
      task: null,
      unsubscribe: null
    };
    this.jobs.set(job.id, job);
    this.order.unshift(job.id);
    if (this.order.length > 200) {
      const dropped = this.order.splice(200);
      for (const id of dropped) {
        const old = this.jobs.get(id);
        if (old && !["queued", "resolving", "downloading", "transcoding"].includes(old.status)) {
          this.jobs.delete(id);
        }
      }
    }
    this.scheduleEmit();
    this.pump();
    return job;
  }
  enqueueMany(songs, options = {}) {
    const created = [];
    let queuedLater = 0;
    for (const song of songs) {
      if (this.pendingCount() >= MAX_QUEUE - 1) {
        this.backlog.push({ song, options });
        queuedLater += 1;
        continue;
      }
      try {
        const job = this.enqueue(song, options);
        if (job) created.push(job);
      } catch (error) {
        console.warn("[echo-download] 入队失败", error?.message || error);
      }
    }
    if (queuedLater) this.scheduleEmit();
    return { created, queuedLater, total: songs.length };
  }
  /** 把待投递队列补进本地队列 */
  replenish() {
    if (this.stopped) return;
    while (this.backlog.length && this.pendingCount() < MAX_QUEUE - 1) {
      const next = this.backlog.shift();
      try {
        this.enqueue(next.song, next.options);
      } catch {
      }
    }
  }
  backlogSize() {
    return this.backlog.length;
  }
  cancel(id) {
    const job = this.jobs.get(id);
    if (!job) return false;
    if (job.status === "queued") {
      job.status = "canceled";
      job.finishedAt = Date.now();
      job.abort.abort();
      this.scheduleEmit();
      return true;
    }
    if (["resolving", "downloading", "transcoding"].includes(job.status)) {
      job.abort.abort();
      if (job.task) {
        Promise.resolve(job.task.cancel?.()).catch(() => {
        });
      }
      if (job.status === "transcoding") this.transcoder.kill(job.id).catch(() => {
      });
      return true;
    }
    return false;
  }
  retry(id) {
    const job = this.jobs.get(id);
    if (!job || !["failed", "canceled", "skipped"].includes(job.status)) return false;
    job.status = "queued";
    job.error = "";
    job.progress = 0;
    job.received = 0;
    job.total = 0;
    job.speed = 0;
    job.eta = 0;
    job.abort = new AbortController();
    job.finishedAt = 0;
    this.scheduleEmit();
    this.pump();
    return true;
  }
  remove(id) {
    const job = this.jobs.get(id);
    if (!job) return false;
    if (["resolving", "downloading", "transcoding", "queued"].includes(job.status)) return false;
    this.jobs.delete(id);
    this.order = this.order.filter((x) => x !== id);
    this.scheduleEmit();
    return true;
  }
  clearFinished() {
    for (const [id, job] of [...this.jobs.entries()]) {
      if (["completed", "failed", "canceled", "skipped"].includes(job.status)) {
        this.jobs.delete(id);
      }
    }
    this.order = this.order.filter((id) => this.jobs.has(id));
    this.scheduleEmit();
  }
  async stop() {
    this.stopped = true;
    this.backlog.length = 0;
    for (const job of this.jobs.values()) {
      if (["queued", "resolving", "downloading", "transcoding"].includes(job.status)) {
        this.cancel(job.id);
      }
    }
    await this.transcoder.killAll();
    if (this.emitTimer) {
      clearTimeout(this.emitTimer);
      this.emitTimer = null;
    }
    this.listeners.clear();
  }
  // ---------- 调度 ----------
  pendingCount() {
    let n = 0;
    for (const job of this.jobs.values()) {
      if (["queued", "resolving", "downloading", "transcoding"].includes(job.status)) n += 1;
    }
    return n;
  }
  async pump() {
    if (this.pumping || this.stopped) return;
    this.pumping = true;
    try {
      while (this.active < MAX_CONCURRENT) {
        const next = [...this.jobs.values()].filter((j) => j.status === "queued" && !j.abort.signal.aborted).sort((a, b) => a.createdAt - b.createdAt)[0];
        if (!next) break;
        this.active += 1;
        this.run(next).catch((error) => {
          console.error("[echo-download] 任务异常", error);
        }).finally(() => {
          this.active -= 1;
          this.scheduleEmit();
          this.pump();
        });
      }
    } finally {
      this.pumping = false;
    }
  }
  async run(job) {
    const settings = this.getSettings();
    const signal = job.abort.signal;
    let taskHandle = null;
    try {
      job.status = "resolving";
      this.scheduleEmit();
      const existing = await this.evaluateExisting(job, settings);
      if (existing.skip) {
        job.status = "skipped";
        job.relPath = existing.relPath || "";
        job.quality = existing.quality || "";
        job.bytes = existing.bytes || 0;
        job.finishedAt = Date.now();
        return;
      }
      if (existing.repair) job.repair = true;
      const dir = await this.directories.resolveTarget(job.directoryId || settings.lastDirectoryId);
      if (!dir) {
        const error = new Error("尚未授权下载目录，请先选择保存位置");
        error.code = "NO_DIRECTORY";
        throw error;
      }
      job.directoryId = dir.id;
      const source = await this.resolver.pickSource(job.song, {
        priority: settings.priority,
        pinned: job.qualityHint
      });
      if (signal.aborted) throw Object.assign(new Error("已取消"), { code: "ABORTED" });
      if (job.source === "auto" && settings.autoMinQuality) {
        const minRank = QUALITY_RANK[settings.autoMinQuality] ?? 0;
        const actualRank = QUALITY_RANK[source.quality] ?? 0;
        if (actualRank < minRank) {
          job.status = "skipped";
          job.warning = `可用音质为「${QUALITY_BY_ID[source.quality]?.label ?? source.quality}」，低于自动下载门槛`;
          job.finishedAt = Date.now();
          return;
        }
      }
      job.quality = source.quality;
      job.total = source.size || 0;
      const formatId = settings.outputFormat || "native";
      const fmt = FORMAT_BY_ID[formatId] || FORMAT_BY_ID.native;
      const willTranscode = fmt.needsFfmpeg && this.transcoder.needsTranscode(formatId, source.ext) && this.transcoder.available;
      const downloadExt = source.ext;
      const finalExt = willTranscode ? fmt.ext : downloadExt;
      const qualityLabel = QUALITY_BY_ID[source.quality]?.label || "";
      const relPath = buildRelativePath(job.song, {
        nameTemplate: settings.nameTemplate,
        folderTemplate: settings.folderTemplate,
        ext: downloadExt,
        qualityId: source.quality,
        qualityLabel
      });
      job.relPath = relPath;
      job.ext = finalExt;
      if (!this.store.getMany(job.fp).some((rec) => (rec.quality || "") === (job.quality || ""))) {
        const expectedSize = Number(source.size || 0);
        const adopted = await verifyFile(
          this.ctx,
          { directoryId: dir.id, relPath, bytes: 0, ext: downloadExt },
          { mode: "quick" }
        );
        const sizeMatches = expectedSize > 0 && Number(adopted.size ?? 0) === expectedSize;
        if (adopted.ok && sizeMatches) {
          await this.store.upsert({
            fp: job.fp,
            hash: job.song.hash,
            mixSongId: job.song.mixSongId,
            albumAudioId: job.song.albumAudioId,
            albumId: job.song.albumId,
            title: job.title,
            artist: job.artist,
            album: job.album,
            duration: job.duration,
            quality: job.quality,
            format: formatId,
            ext: downloadExt,
            directoryId: dir.id,
            relPath,
            bytes: adopted.size ?? 0,
            sourceBytes: adopted.size ?? 0,
            sha256: "",
            lyricPath: "",
            status: "completed",
            error: "",
            attempts: 0,
            createdAt: Date.now(),
            verifiedAt: Date.now()
          });
          job.status = "skipped";
          job.relPath = relPath;
          job.bytes = adopted.size ?? 0;
          job.warning = "磁盘上已有该音质文件，已直接接管（未重复下载）";
          job.finishedAt = Date.now();
          console.info(`[echo-download] 接管已存在的同音质文件：${relPath}`);
          return;
        }
      }
      job.status = "downloading";
      this.scheduleEmit();
      const result = await this.transfer(job, source, dir, relPath, signal, (handle) => {
        taskHandle = handle;
      });
      if (signal.aborted) throw Object.assign(new Error("已取消"), { code: "ABORTED" });
      if (result?.skipped) {
        job.status = "skipped";
        job.warning = "目标文件已存在，按设置跳过";
        job.finishedAt = Date.now();
        return;
      }
      const actualRel = result?.file?.relativePath || relPath;
      if (actualRel !== relPath) {
        console.info(`[echo-download] 同名文件已存在，实际保存为 ${actualRel}`);
      }
      job.received = Number(result.bytes ?? 0) || job.received;
      job.bytes = job.received;
      job.progress = 1;
      let lyricPath = "";
      if (settings.saveLyric) {
        lyricPath = await this.writeLyric(job, dir, actualRel).catch(() => "");
      }
      let finalRelPath = actualRel;
      let finalBytes = job.bytes;
      let finalSha = result.sha256 || "";
      let warning = "";
      if (willTranscode) {
        if (signal.aborted) throw Object.assign(new Error("已取消"), { code: "ABORTED" });
        job.status = "transcoding";
        job.progress = 0;
        job.speed = 0;
        job.eta = 0;
        this.scheduleEmit();
        try {
          const inputPath = this.directories.absolutePathOf(dir, actualRel);
          const outRel = actualRel.replace(/\.[^./]+$/, `.${fmt.ext}`);
          const outputPath = this.directories.absolutePathOf(dir, outRel);
          try {
            await this.ctx.fs.deleteFile({
              kind: "directory-file",
              directoryId: dir.id,
              relativePath: outRel
            });
          } catch {
          }
          const converted = await this.transcoder.convert({
            jobId: job.id,
            inputPath,
            outputPath,
            formatId,
            signal,
            onProgress: (percent, detail) => {
              job.progress = percent ?? 0;
              job.warning = detail || "";
              this.scheduleEmit();
            }
          });
          finalRelPath = outRel;
          finalBytes = converted.size || finalBytes;
          finalSha = "";
          if (!settings.keepSourceAfterTranscode && outRel !== actualRel) {
            try {
              await this.ctx.fs.deleteFile({
                kind: "directory-file",
                directoryId: dir.id,
                relativePath: actualRel
              });
            } catch {
              warning = "源文件删除失败，已同时保留原始文件";
            }
          }
        } catch (error) {
          if (error?.code === "ABORTED" || signal.aborted) throw error;
          warning = `${messageOf(error)}（已保留原始格式）`;
        }
      }
      if (signal.aborted) throw Object.assign(new Error("已取消"), { code: "ABORTED" });
      await this.store.upsert({
        fp: job.fp,
        hash: job.song.hash,
        mixSongId: job.song.mixSongId,
        albumAudioId: job.song.albumAudioId,
        albumId: job.song.albumId,
        title: job.title,
        artist: job.artist,
        album: job.album,
        duration: job.duration,
        quality: job.quality,
        format: formatId,
        ext: finalRelPath.split(".").pop(),
        directoryId: dir.id,
        relPath: finalRelPath,
        bytes: finalBytes,
        sourceBytes: job.bytes,
        sha256: finalSha,
        lyricPath,
        status: "completed",
        error: "",
        attempts: 0,
        createdAt: Date.now(),
        verifiedAt: Date.now()
      });
      job.relPath = finalRelPath;
      job.ext = finalRelPath.split(".").pop();
      job.bytes = finalBytes;
      job.warning = warning;
      job.status = "completed";
      job.progress = 1;
      job.eta = 0;
      job.speed = 0;
      job.finishedAt = Date.now();
    } catch (error) {
      const aborted = error?.code === "ABORTED" || signal.aborted || error?.name === "AbortError";
      job.status = aborted ? "canceled" : "failed";
      job.error = aborted ? "" : messageOf(error);
      if (!aborted && error?.code === "NO_SOURCE" && this.observer) {
        try {
          const observed = this.observer.bestQualityFor(job.song.hash);
          if (observed) {
            job.error += `｜播放器此前获取到「${observed}」，可先播放该曲目再重试下载`;
          }
        } catch {
        }
      }
      job.finishedAt = Date.now();
      job.speed = 0;
      job.eta = 0;
      if (!aborted) console.warn("[echo-download] 下载失败", job.title, error);
    } finally {
      if (taskHandle) {
        try {
          job.unsubscribe?.();
        } catch {
        }
      }
      job.task = null;
      job.unsubscribe = null;
      this.replenish();
      this.scheduleEmit();
    }
  }
  /**
   * 已下载判断（支持同一首歌多音质并存）。
   *
   * - 用户明确指定了音质：只有"该音质"已存在且文件有效才跳过；
   *   没有该音质记录、或文件已失效 → 继续下载（旧音质文件保留，新文件按 rename 自动加序号）。
   * - 自动模式：取已记录的最高音质校验一次，有效即跳过。
   */
  async evaluateExisting(job, settings) {
    const records = this.store.getMany(job.fp);
    if (!records.length) return { skip: false };
    const check = async (rec) => {
      const verdict = await verifyFile(
        this.ctx,
        {
          directoryId: rec.directoryId,
          relPath: rec.relPath,
          bytes: rec.bytes,
          ext: rec.ext,
          sha256: rec.sha256
        },
        { mode: settings.verifyMode }
      );
      if (verdict.ok) {
        if (rec.status !== "completed") {
          this.store.setStatus(job.fp, rec.quality, "completed").catch(() => {
          });
        }
        return { skip: true, relPath: rec.relPath, quality: rec.quality, bytes: verdict.size ?? rec.bytes };
      }
      const reason = VERIFY_REASON_TEXT[verdict.reason] || "文件校验未通过";
      await this.store.setStatus(job.fp, rec.quality, "invalid", { error: reason }).catch(() => {
      });
      console.info(`[echo-download] 索引命中但文件失效（${reason}），将重新下载：${job.title} [${rec.quality}]`);
      return null;
    };
    if (job.qualityHint) {
      const same = records.filter((rec) => rec.quality === String(job.qualityHint));
      for (const rec of same) {
        const hit = await check(rec);
        if (hit) return hit;
      }
      return { skip: false, repair: same.length > 0 };
    }
    const sorted = [...records].sort((a, b) => (QUALITY_RANK[b.quality] ?? 0) - (QUALITY_RANK[a.quality] ?? 0));
    for (const rec of sorted) {
      const hit = await check(rec);
      if (hit) return hit;
    }
    return { skip: false, repair: true };
  }
  /** 实际传输：多 URL 轮换 + 指数退避重试 */
  async transfer(job, source, dir, relPath, signal, onHandle) {
    const settings = this.getSettings();
    const urls = source.urls?.length ? source.urls : [];
    if (!urls.length) throw Object.assign(new Error("没有可用下载地址"), { code: "NO_SOURCE" });
    const maxRetries = Math.max(0, Number(settings.maxRetries ?? 3));
    const conflict = settings.conflict === "skip" ? "fail" : settings.conflict || "rename";
    const skipOnExists = settings.conflict === "skip";
    let lastError = null;
    let queueWaitMs = 0;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      if (signal.aborted) throw Object.assign(new Error("已取消"), { code: "ABORTED" });
      const url = urls[Math.min(attempt, urls.length - 1)];
      let task = null;
      let watchdog = null;
      let stalled = false;
      try {
        task = await this.ctx.net.download({
          url,
          target: { directoryId: dir.id, relativePath: relPath },
          name: job.title,
          sourceKey: job.fp,
          // 不传 idempotencyKey：宿主会按它复用旧任务记录，
          // 文件被用户删掉后重下会直接抛 FILE_MISSING「已下载的文件不存在」，
          // 根本走不到重新下载。去重由插件自己的指纹索引负责。
          ...source.size ? { expectedBytes: source.size } : {},
          conflict,
          resume: true,
          // 宿主默认 30s/60s 太长，下载直链卡住时用户会以为死机
          connectTimeoutMs: 12e3,
          idleTimeoutMs: 2e4
        });
        onHandle(task);
        job.task = task;
        let lastBytes = -1;
        let lastChangeAt = Date.now();
        watchdog = setInterval(() => {
          if (job.received > lastBytes) {
            lastBytes = job.received;
            lastChangeAt = Date.now();
            return;
          }
          if (!stalled && Date.now() - lastChangeAt > 45e3 && job.status === "downloading") {
            stalled = true;
            job.warning = "下载停滞，正在重试";
            try {
              task?.cancel?.();
            } catch {
            }
          }
        }, 2500);
        job.unsubscribe = task.subscribe((snap) => {
          job.status = "downloading";
          job.received = Number(snap.receivedBytes ?? 0);
          job.total = Number(snap.totalBytes ?? 0) || source.size || 0;
          job.speed = Number(snap.bytesPerSecond ?? 0);
          job.eta = Number(snap.remainingSeconds ?? 0);
          job.progress = job.total > 0 ? Math.min(1, job.received / job.total) : 0;
          if (snap.totalBytes === void 0) job.progress = 0;
          this.scheduleEmit();
        });
        const result = await this.awaitWithAbort(task, signal);
        job.unsubscribe?.();
        job.unsubscribe = null;
        return {
          ...result,
          bytes: Number(result?.bytes ?? 0) || job.received
        };
      } catch (error) {
        try {
          job.unsubscribe?.();
        } catch {
        }
        job.unsubscribe = null;
        job.task = null;
        if (signal.aborted) throw error;
        if (skipOnExists && (error?.code === "FILE_EXISTS" || /FILE_EXISTS|已存在/.test(String(error?.message || "")))) {
          return { skipped: true };
        }
        if (stalled) {
          lastError = Object.assign(new Error("下载停滞超过 45 秒"), { code: "STALL_TIMEOUT" });
          job.warning = `下载停滞，正在第 ${attempt + 1} 次重试`;
          this.scheduleEmit();
          await sleep(Math.min(6e3, 800 * 2 ** attempt), signal);
          continue;
        }
        if (error?.code === "ABORTED") throw error;
        lastError = error;
        if (error?.code === "QUEUE_FULL") {
          queueWaitMs += 1500;
          if (queueWaitMs > 12e4) {
            throw Object.assign(new Error("宿主下载队列持续繁忙，请稍后重试"), { code: "QUEUE_FULL_TIMEOUT" });
          }
          job.warning = "宿主下载队列繁忙，正在排队";
          this.scheduleEmit();
          await sleep(1500 + Math.random() * 1e3, signal);
          attempt -= 1;
          continue;
        }
        if (!isRetryable(error)) throw error;
        if (attempt < maxRetries) {
          const backoff = Math.min(8e3, 600 * 2 ** attempt);
          job.warning = `第 ${attempt + 1} 次尝试失败：${messageOf(error)}，${Math.round(backoff / 1e3)} 秒后重试`;
          this.scheduleEmit();
          await sleep(backoff, signal);
        }
      } finally {
        if (watchdog) clearInterval(watchdog);
      }
    }
    throw lastError ?? new Error("下载失败");
  }
  /**
   * 等待下载结束，同时让取消动作真正生效。
   * 宿主 wait() 是否响应 signal 在不同版本上不一致，这里用 race 兜底：
   * 取消时主动 cancel 任务并立即结束等待。
   */
  async awaitWithAbort(task, signal) {
    if (signal.aborted) {
      try {
        await task.cancel?.();
      } catch {
      }
      throw Object.assign(new Error("已取消"), { code: "ABORTED" });
    }
    let onAbort = null;
    const abortPromise = new Promise((_, reject) => {
      onAbort = () => {
        try {
          Promise.resolve(task.cancel?.()).catch(() => {
          });
        } catch {
        }
        reject(Object.assign(new Error("已取消"), { code: "ABORTED" }));
      };
      signal.addEventListener("abort", onAbort, { once: true });
    });
    abortPromise.catch(() => {
    });
    try {
      return await Promise.race([task.wait(), abortPromise]);
    } finally {
      if (onAbort) signal.removeEventListener("abort", onAbort);
    }
  }
  /** 写同名 .lrc */
  async writeLyric(job, dir, relPath) {
    const text = await this.resolver.fetchLyric(job.song);
    if (!text) return "";
    const lrcRel = `${relPath.replace(/\.[^./]+$/, "")}.lrc`;
    const res = await this.ctx.fs.writeFile(
      { kind: "directory-file", directoryId: dir.id, relativePath: lrcRel },
      new TextEncoder().encode(text),
      { overwrite: true }
    );
    return res?.ok ? lrcRel : "";
  }
  scheduleEmit() {
    if (this.emitTimer) return;
    this.emitTimer = setTimeout(() => {
      this.emitTimer = null;
      const snapshot = this.snapshot();
      for (const listener of this.listeners) {
        try {
          listener(snapshot, this.stats());
        } catch (error) {
          console.warn("[echo-download] 订阅者异常", error);
        }
      }
    }, 180);
  }
};
function publicJob(job) {
  return {
    id: job.id,
    fp: job.fp,
    title: job.title,
    artist: job.artist,
    album: job.album,
    duration: job.duration,
    status: job.status,
    progress: job.progress,
    received: job.received,
    total: job.total,
    speed: job.speed,
    eta: job.eta,
    quality: job.quality,
    ext: job.ext,
    relPath: job.relPath,
    bytes: job.bytes,
    error: job.error,
    warning: job.warning,
    source: job.source,
    repair: job.repair,
    createdAt: job.createdAt,
    finishedAt: job.finishedAt
  };
}
function normalizeSong(song) {
  return {
    hash: (song.hash || "").toLowerCase(),
    mixSongId: song.mixSongId ?? null,
    albumAudioId: song.albumAudioId ?? null,
    albumId: song.albumId ?? null,
    title: song.title || song.name || "",
    artist: song.artist || "",
    album: song.album || song.albumName || "",
    duration: Number(song.duration ?? 0)
  };
}

// src/observe.js
var STAGES = ["before-catalog", "catalog", "after-catalog", "cloud", "final-fallback"];
var MAX_ENTRIES = 80;
var URL_FRESH_MS = 10 * 60 * 1e3;
var SourceObserver = class {
  constructor(ctx) {
    this.ctx = ctx;
    this.recent = /* @__PURE__ */ new Map();
    this.trail = /* @__PURE__ */ new Map();
    this.seen = [];
  }
  get options() {
    return {
      id: "echo-download-observer",
      order: 900,
      // 只做 transform，不提供 resolve，永远不会接管播放
      transformStages: [...STAGES],
      match: ({ track } = {}) => {
        try {
          return Boolean(track && (track.hash || track.mixSongId));
        } catch {
          return false;
        }
      },
      transform: async ({ track, quality, source, stage } = {}) => {
        try {
          this.record(track, quality, source, stage);
        } catch {
        }
        return null;
      }
    };
  }
  record(track, quality, source, stage) {
    const hash = String(track?.hash ?? "").trim().toLowerCase();
    if (!hash) return;
    const url = firstUrl(source);
    const q = String(quality ?? "").trim();
    const entry = {
      hash,
      quality: q,
      url,
      ext: String(source?.ext || source?.extension || "").toLowerCase(),
      stage: String(stage || ""),
      title: String(track?.title ?? track?.name ?? ""),
      at: Date.now()
    };
    if (url) this.recent.set(hash, entry);
    const list = this.trail.get(hash) ?? [];
    list.push(entry);
    if (list.length > 12) list.shift();
    this.trail.set(hash, list);
    if (this.recent.size > MAX_ENTRIES) {
      const oldest = [...this.recent.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (oldest) this.recent.delete(oldest[0]);
    }
    this.seen.unshift(entry);
    if (this.seen.length > MAX_ENTRIES) this.seen.pop();
  }
  /** 取一条足够新的播放地址（10 分钟内），供下载复用 */
  freshSource(hash) {
    const entry = this.recent.get(String(hash ?? "").toLowerCase());
    if (!entry || !entry.url) return null;
    if (Date.now() - entry.at > URL_FRESH_MS) return null;
    return entry;
  }
  /** 同一首最近的所有阶段观测（新的在前），用于如实说明"播的是什么、按什么阶段拿到的" */
  trailFor(hash) {
    const list = this.trail.get(String(hash ?? "").toLowerCase()) ?? [];
    return [...list].reverse();
  }
  /** 播放器最近一次真正拿到的音质（不做新鲜度过滤，仅供对照显示） */
  playingQualityFor(hash) {
    const entry = this.recent.get(String(hash ?? "").toLowerCase());
    return entry ? { quality: entry.quality || "", at: entry.at, stage: entry.stage || "" } : null;
  }
  /** 诊断用：这台客户端最近一次为这首歌拿到的最高音质 */
  bestQualityFor(hash) {
    const target = String(hash ?? "").toLowerCase();
    const hits = this.seen.filter((item) => item.hash === target && item.quality);
    return hits[0]?.quality || "";
  }
  snapshot() {
    return {
      observed: this.seen.length,
      recent: this.seen.slice(0, 10).map((item) => ({
        title: item.title,
        hash: item.hash.slice(0, 8),
        quality: item.quality,
        ext: item.ext,
        stage: item.stage,
        at: new Date(item.at).toISOString()
      }))
    };
  }
};
function firstUrl(source) {
  if (!source || typeof source !== "object") return "";
  const direct = source.url;
  if (typeof direct === "string" && /^https?:/i.test(direct)) return direct;
  const list = source.urls;
  if (Array.isArray(list)) {
    const hit = list.find((u) => typeof u === "string" && /^https?:/i.test(u));
    if (hit) return hit;
  }
  return "";
}

// src/dsp.js
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = -2 * Math.PI / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < half; k += 1) {
        const a = i + k;
        const b = a + half;
        const xr = re[b] * cr - im[b] * ci;
        const xi = re[b] * ci + im[b] * cr;
        const ur = re[a];
        const ui = im[a];
        re[a] = ur + xr;
        im[a] = ui + xi;
        re[b] = ur - xr;
        im[b] = ui - xi;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}
function applyReference(spec, refDb) {
  if (Number.isFinite(refDb)) spec.refDb = refDb;
  return spec;
}
function relDb(spec, index) {
  const v = spec.db[index] - (Number.isFinite(spec.refDb) ? spec.refDb : spec.peak);
  return v < spec.floorDb ? spec.floorDb : v;
}
function hann(n) {
  const w = new Float32Array(n);
  for (let i = 0; i < n; i += 1) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1));
  return w;
}
function createSpectrogramAccumulator({ columns, fftSize, sampleRate, totalSamples, floorDb = -110 }) {
  const cols = Math.max(8, columns);
  const n = fftSize;
  const bins = n >> 1;
  const db = new Float32Array(cols * bins);
  const win = hann(n);
  const usable = Math.max(0, totalSamples);
  const hop = usable > n ? Math.max(1, Math.floor((usable - n) / Math.max(1, cols - 1))) : 1;
  const starts = new Float32Array(cols);
  for (let c = 0; c < cols; c += 1) {
    starts[c] = Math.min(Math.max(0, usable - n), c * hop);
  }
  let next = 0;
  let peak = -Infinity;
  let sumSquares = 0;
  let sampleCount = 0;
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  let carry = new Float32Array(0);
  let carryStart = 0;
  const compute = (start, buf, bufStart) => {
    const local = start - bufStart;
    for (let i = 0; i < n; i += 1) {
      const idx = local + i;
      re[i] = idx >= 0 && idx < buf.length ? buf[idx] * win[i] : 0;
      im[i] = 0;
    }
    fft(re, im);
    const base = next * bins;
    for (let k = 0; k < bins; k += 1) {
      const v = 10 * Math.log10(re[k] * re[k] + im[k] * im[k] + 1e-30);
      db[base + k] = v;
      if (v > peak) peak = v;
    }
  };
  return {
    get processed() {
      return next;
    },
    /** buf 覆盖绝对采样区间 [bufStart, bufStart + buf.length) */
    push(buf, bufStart) {
      for (let i = 0; i < buf.length; i += 1) sumSquares += buf[i] * buf[i];
      sampleCount += buf.length;
      let data = buf;
      let base = bufStart;
      if (carry.length) {
        data = new Float32Array(carry.length + buf.length);
        data.set(carry, 0);
        data.set(buf, carry.length);
        base = carryStart;
      }
      while (next < cols && starts[next] + n <= base + data.length) {
        compute(starts[next], data, base);
        next += 1;
      }
      const keepFrom = Math.max(base, base + data.length - (n - 1));
      const keepTo = base + data.length;
      if (keepTo > keepFrom) {
        carry = data.slice(keepFrom - base, keepTo - base);
        carryStart = keepFrom;
      } else {
        carry = new Float32Array(0);
        carryStart = keepTo;
      }
    },
    /** 收尾：剩余列用零补齐（音频比窗口短，或读取提前结束） */
    finish() {
      const empty2 = new Float32Array(0);
      while (next < cols) {
        compute(starts[next], empty2, 0);
        next += 1;
      }
      return {
        columns: cols,
        bins,
        db,
        sampleRate,
        fftSize: n,
        peak,
        floorDb,
        refDb: peak,
        seconds: usable / sampleRate,
        binHz: sampleRate / 2 / bins,
        // 整段 RMS（dBFS）：0 = 满刻度
        rmsDb: sampleCount ? 10 * Math.log10(sumSquares / sampleCount + 1e-20) : -Infinity
      };
    }
  };
}
function bandLevel(spectro, centerHz, widthHz) {
  const { db, bins, binHz } = spectro;
  if (!bins) return null;
  const lo = Math.max(0, Math.floor((centerHz - widthHz / 2) / binHz));
  const hi = Math.min(bins - 1, Math.ceil((centerHz + widthHz / 2) / binHz));
  if (hi < lo) return null;
  let sum = 0;
  let count = 0;
  for (let c = 0; c < spectro.columns; c += 1) {
    const base = c * bins;
    for (let k = lo; k <= hi; k += 1) {
      sum += Math.pow(10, relDb(spectro, base + k) / 10);
      count += 1;
    }
  }
  if (!count) return null;
  return 10 * Math.log10(sum / count + 1e-30);
}
function bandwidthOf(spectro, dropDb = 50) {
  const { db, bins, columns, binHz } = spectro;
  if (!bins) return 0;
  for (let k = bins - 1; k >= 0; k -= 1) {
    let ok = false;
    for (let c = 0; c < columns; c += 1) {
      if (relDb(spectro, c * bins + k) > -dropDb) {
        ok = true;
        break;
      }
    }
    if (ok) return Math.round(k * binHz);
  }
  return 0;
}
var COMPARE_BANDS = [
  { f: 1e3, w: 640, label: "1k" },
  { f: 4e3, w: 2400, label: "4k" },
  { f: 8e3, w: 4e3, label: "8k" },
  { f: 12e3, w: 3e3, label: "12k" },
  { f: 16e3, w: 3e3, label: "16k" },
  { f: 2e4, w: 3e3, label: "20k" },
  { f: 3e4, w: 4e3, label: "30k" },
  { f: 4e4, w: 4e3, label: "40k" }
];
function summarize(spectro) {
  const bands = COMPARE_BANDS.map((b) => ({ ...b, db: bandLevel(spectro, b.f, b.w) }));
  const mid = bands.filter((b) => b.f <= 4e3 && Number.isFinite(b.db)).map((b) => b.db);
  const high = bands.filter((b) => b.f >= 16e3 && Number.isFinite(b.db)).map((b) => b.db);
  const avg = (list) => list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
  const tilt = mid.length && high.length ? avg(high) - avg(mid) : null;
  return {
    bands,
    tilt,
    bandwidth: bandwidthOf(spectro),
    seconds: spectro.seconds,
    sampleRate: spectro.sampleRate
  };
}
function pcm16ToFloat(buf, out) {
  const view = new DataView(buf.buffer ?? buf, buf.byteOffset ?? 0, buf.byteLength ?? buf.length);
  const n = Math.floor(view.byteLength / 2);
  const dst = out && out.length >= n ? out : new Float32Array(n);
  for (let i = 0; i < n; i += 1) dst[i] = view.getInt16(i * 2, true) / 32768;
  return dst.length === n ? dst : dst.subarray(0, n);
}

// src/render.js
function defaultCanvasFactory() {
  if (typeof document === "undefined") return null;
  return (w, h2) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h2;
    return c;
  };
}
var STOPS = [
  [0, 10, 8, 28],
  [0.18, 46, 12, 78],
  [0.36, 96, 22, 104],
  [0.54, 158, 42, 92],
  [0.7, 214, 88, 56],
  [0.84, 246, 150, 40],
  [0.94, 252, 216, 120],
  [1, 255, 252, 232]
];
var LUT = (() => {
  const size = 256;
  const table = new Uint8Array(size * 3);
  for (let i = 0; i < size; i += 1) {
    const t = i / (size - 1);
    let a = STOPS[0];
    let b = STOPS[STOPS.length - 1];
    for (let s = 0; s < STOPS.length - 1; s += 1) {
      if (t >= STOPS[s][0] && t <= STOPS[s + 1][0]) {
        a = STOPS[s];
        b = STOPS[s + 1];
        break;
      }
    }
    const span = b[0] - a[0] || 1;
    const k = (t - a[0]) / span;
    table[i * 3] = Math.round(a[1] + (b[1] - a[1]) * k);
    table[i * 3 + 1] = Math.round(a[2] + (b[2] - a[2]) * k);
    table[i * 3 + 2] = Math.round(a[3] + (b[3] - a[3]) * k);
  }
  return table;
})();
function colorAt(t) {
  const i = Math.max(0, Math.min(255, Math.round(t * 255)));
  return [LUT[i * 3], LUT[i * 3 + 1], LUT[i * 3 + 2]];
}
function rasterize(spec, w, h2, refDb, freqMax) {
  const out = new Uint8ClampedArray(w * h2 * 4);
  if (!spec?.bins || !spec?.columns) return out;
  const floor = spec.floorDb;
  const span = -floor || 1;
  for (let py = 0; py < h2; py += 1) {
    const freq = (1 - (py + 0.5) / h2) * freqMax;
    let bin = Math.round(freq / spec.binHz);
    if (bin < 0) bin = 0;
    if (bin >= spec.bins) bin = spec.bins - 1;
    for (let px = 0; px < w; px += 1) {
      const col = Math.min(spec.columns - 1, Math.floor(px / w * spec.columns));
      const db = spec.db[col * spec.bins + bin] - refDb;
      let t = (db - floor) / span;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const [r, g, b] = colorAt(t);
      const o = (py * w + px) * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = 255;
    }
  }
  return out;
}
function paintPanel(ctx, spec, x, y, w, h2, refDb, freqMax) {
  if (!spec?.bins || !spec?.columns) return;
  const img = ctx.createImageData(w, h2);
  img.data.set(rasterize(spec, w, h2, refDb, freqMax));
  ctx.putImageData(img, x, y);
}
function drawGrid(ctx, x, y, w, h2, freqMax, seconds) {
  const marks = [0, 5e3, 1e4, 15e3, 2e4, 24e3, 3e4, 4e4, 48e3].filter(
    (f) => f <= freqMax * 1.0001
  );
  ctx.save();
  ctx.font = "10px ui-monospace, monospace";
  ctx.textBaseline = "middle";
  for (const f of marks) {
    const py = y + h2 - f / freqMax * h2;
    ctx.strokeStyle = f === 22050 || f === 24e3 ? "rgba(255,255,255,0.34)" : "rgba(255,255,255,0.13)";
    ctx.beginPath();
    ctx.moveTo(x, py + 0.5);
    ctx.lineTo(x + w, py + 0.5);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillText(f >= 1e3 ? `${(f / 1e3).toFixed(f % 1e3 ? 1 : 0)}k` : "0", x + w + 6, py);
  }
  const tMarks = 4;
  for (let i = 0; i <= tMarks; i += 1) {
    const px = x + w * i / tMarks;
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.beginPath();
    ctx.moveTo(px + 0.5, y);
    ctx.lineTo(px + 0.5, y + h2);
    ctx.stroke();
    if (i < tMarks) {
      ctx.fillStyle = "rgba(255,255,255,0.42)";
      ctx.fillText(`${Math.round(seconds * i / tMarks)}s`, px + 4, y + h2 + 10);
    }
  }
  ctx.restore();
}
function renderSpectrum(panels, options = {}) {
  const factory = options.canvasFactory || defaultCanvasFactory();
  if (!factory) return "";
  const list = (panels || []).filter((p) => p?.spec?.bins);
  if (!list.length) return "";
  const width = options.width ?? 1e3;
  const marginLeft = 10;
  const marginRight = 56;
  const plotWidth = width - marginLeft - marginRight;
  const headerHeight = options.headerHeight ?? 72;
  const panelHeight = options.panelHeight ?? (list.length > 1 ? 190 : 400);
  const gap = 34;
  const legendHeight = 30;
  const totalHeight = headerHeight + list.length * panelHeight + (list.length - 1) * gap + gap + legendHeight;
  const canvas = factory(width, totalHeight);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0b0b12";
  ctx.fillRect(0, 0, width, totalHeight);
  const freqMax = options.freqMax ?? Math.min(48e3, list[0].spec.sampleRate / 2);
  const refDb = Number.isFinite(options.refDb) ? options.refDb : Math.max(...list.map((p) => p.spec.peak));
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = "14px system-ui, sans-serif";
  ctx.fillText(options.title || "频谱", marginLeft, 24);
  ctx.font = "11px ui-monospace, monospace";
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.fillText(options.subtitle || `0–${(freqMax / 1e3).toFixed(0)}kHz · 相对峰值 dB`, marginLeft, 46);
  list.forEach((panel, index) => {
    const y = headerHeight + index * (panelHeight + gap);
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    const label = panel.label || `#${index + 1}`;
    ctx.fillText(label, marginLeft, y - 12);
    if (panel.sub) {
      const labelWidth = ctx.measureText(label).width;
      ctx.font = "10px ui-monospace, monospace";
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillText(panel.sub, marginLeft + labelWidth + 12, y - 12);
    }
    paintPanel(ctx, panel.spec, marginLeft, y, plotWidth, panelHeight, refDb, freqMax);
    drawGrid(ctx, marginLeft, y, plotWidth, panelHeight, freqMax, panel.spec.seconds);
  });
  const legendY = totalHeight - legendHeight + 6;
  const legendW = 180;
  for (let i = 0; i < legendW; i += 1) {
    const t = i / (legendW - 1);
    const [r, g, b] = colorAt(t);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(marginLeft + i, legendY, 1, 8);
  }
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.font = "10px ui-monospace, monospace";
  const floor = list[0].spec.floorDb;
  ctx.fillText(`${floor} dB`, marginLeft, legendY + 22);
  ctx.fillText("0 dB（峰值）", marginLeft + legendW - 62, legendY + 22);
  try {
    return canvas.toDataURL("image/png");
  } catch {
    return "";
  }
}

// src/pcm.js
var PCM_RATE = 96e3;
var CHUNK_SAMPLES = 2 * 1024 * 1024;
var POLL_MS = 200;
var STABLE_FALLBACK_MS = 3e3;
var MIN_BYTES = 4096;
function reporter(onProgress) {
  let last = -1;
  return (pct, text) => {
    if (!onProgress) return;
    if (text) {
      onProgress(text);
      return;
    }
    const v = Math.min(99, Math.max(0, Math.round(pct)));
    if (v !== last && (last < 0 || v - last >= 5 || v >= 99)) {
      last = v;
      onProgress(`正在解码 ${v}%`);
    }
  };
}
async function decodeToPcm({
  ctx,
  ffmpegPath,
  privateAbs,
  inputPath,
  expectedSeconds = 0,
  maxSeconds,
  timeoutMs,
  slot = 0,
  onProgress
}) {
  const rel = slot ? `pcm-analysis-${slot}.raw` : "pcm-analysis.raw";
  const abs = `${privateAbs}/${rel}`;
  const progRel = slot ? `pcm-progress-${slot}.txt` : "pcm-progress.txt";
  const progAbs = absInPlugin(ctx, progRel);
  const cap = Math.max(1, Math.round(maxSeconds));
  const token = `EDM_RUN=${Date.now().toString(36)}`;
  await Promise.resolve(
    ctx.fs.writeFile(progRel, new TextEncoder().encode(`${token}
`), { overwrite: true })
  ).catch(() => {
  });
  const report = reporter(onProgress);
  report(0, "正在解码音频…");
  const args = [
    "-y",
    "-hide_banner",
    "-v",
    "error",
    // 只有已知时长超过安全上限才截断；正常歌曲就是整首
    ...expectedSeconds > cap ? ["-t", String(cap)] : [],
    "-i",
    inputPath,
    "-ac",
    "1",
    "-ar",
    String(PCM_RATE),
    "-progress",
    progRel,
    "-nostats",
    "-f",
    "s16le",
    abs
  ];
  let launched = false;
  try {
    const res = await ctx.process.launch({ executable: ffmpegPath, args });
    launched = !(res && res.ok === false);
    if (!launched) console.warn("[echo-download] 启动 ffmpeg 失败", res?.error);
  } catch (error) {
    console.warn("[echo-download] 启动 ffmpeg 失败", error?.message || error);
  }
  if (!launched) throw new Error("解码失败：无法启动 ffmpeg");
  const expectedBytes = expectedSeconds > 0 ? Math.min(expectedSeconds, cap) * PCM_RATE * 2 : 0;
  const started = Date.now();
  let size = 0;
  let done = false;
  let stableSince = 0;
  let lastSize = -1;
  while (Date.now() - started < timeoutMs) {
    size = await fileSize(ctx, abs);
    const text = await readText(ctx, progAbs, { maxBytes: 64 * 1024 });
    const fresh = text && !text.includes(token);
    if (fresh && /progress=end/.test(text)) {
      done = true;
      break;
    }
    if (fresh) {
      const times = [...text.matchAll(/out_time_us=(\d+)/g)];
      if (times.length) {
        const seconds = Number(times[times.length - 1][1]) / 1e6;
        if (expectedSeconds > 0) report(seconds / Math.min(expectedSeconds, cap) * 100);
        else if (seconds > 0) report(0, `正在解码 ${seconds.toFixed(0)} 秒…`);
      }
    } else if (size > 0) {
      if (size === lastSize) {
        if (!stableSince) stableSince = Date.now();
        if (Date.now() - stableSince > STABLE_FALLBACK_MS) {
          console.warn("[echo-download] 没有 progress 输出，按大小稳定判定解码结束");
          done = true;
          break;
        }
      } else {
        lastSize = size;
        stableSince = 0;
      }
      if (expectedBytes) report(size / expectedBytes * 100);
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
  if (!done) console.warn("[echo-download] 解码等待超时，按已有数据继续");
  if (!size || size < MIN_BYTES) throw new Error("解码结果为空，可能是音源无法读取");
  return { abs, size, sampleRate: PCM_RATE, samples: Math.floor(size / 2) };
}
async function spectrogramOf({ ctx, pcm, columns, fftSize, onProgress }) {
  const accumulator = createSpectrogramAccumulator({
    columns,
    fftSize,
    sampleRate: pcm.sampleRate,
    totalSamples: pcm.samples
  });
  const chunkBytes = CHUNK_SAMPLES * 2;
  let scratch = new Float32Array(CHUNK_SAMPLES);
  let offset = 0;
  let lastReport = 0;
  while (offset < pcm.size) {
    const length = Math.min(chunkBytes, pcm.size - offset);
    const res = await readBytes(ctx, pcm.abs, { offset, length });
    if (!res.ok) throw new Error(`读取 PCM 失败：${res.reason}`);
    const bytes = toBytes(res.data);
    if (!bytes || !bytes.length) break;
    const even = bytes.length - bytes.length % 2;
    scratch = pcm16ToFloat(bytes.subarray(0, even), scratch);
    accumulator.push(scratch, Math.floor(offset / 2));
    offset += even;
    const pct = Math.round(offset / pcm.size * 100);
    if (pct - lastReport >= 10) {
      lastReport = pct;
      onProgress?.(`正在计算频谱 ${Math.min(99, pct)}%`);
    }
  }
  return accumulator.finish();
}
async function readAllBytes(ctx, absPath, size) {
  const chunk = 4 * 1024 * 1024;
  const out = new Uint8Array(size);
  let offset = 0;
  while (offset < size) {
    const length = Math.min(chunk, size - offset);
    const res = await readBytes(ctx, absPath, { offset, length });
    if (!res.ok) throw new Error(`读取 PCM 失败：${res.reason}`);
    const part = toBytes(res.data);
    if (!part || !part.length) break;
    out.set(part.subarray(0, Math.min(part.length, size - offset)), offset);
    offset += part.length;
  }
  return out.subarray(0, offset);
}
async function privateTarget(ctx, directories) {
  const priv = await ctx.fs.getPrivateDirectory({ kind: "cache" });
  return { privateAbs: directories.absolutePathOf(priv, "") };
}

// src/audioheader.js
var asciiz = (bytes, offset, len) => String.fromCharCode(...bytes.subarray(offset, offset + len));
function parseAudioHeader(bytes) {
  if (!bytes || bytes.length < 32) return null;
  const head = asciiz(bytes, 0, 4);
  if (head === "fLaC") return parseFlac(bytes);
  if (head === "RIFF" && asciiz(bytes, 8, 4) === "WAVE") return parseWav(bytes);
  if (asciiz(bytes, 4, 4) === "ftyp") return { container: "m4a", sampleRate: 0, bitsPerSample: 0, channels: 0, totalSamples: 0 };
  if (head.startsWith("ID3")) return { container: "mp3", sampleRate: 0, bitsPerSample: 0, channels: 0, totalSamples: 0 };
  return null;
}
function parseFlac(bytes) {
  if (bytes.length < 42) return null;
  const b = bytes.subarray(18, 26);
  const sampleRate = b[0] << 12 | b[1] << 4 | b[2] >> 4;
  const channels = (b[2] >> 1 & 7) + 1;
  const bitsPerSample = ((b[2] & 1) << 4 | b[3] >> 4) + 1;
  const totalSamples = (b[3] & 15) * 2 ** 32 + (b[4] << 24 >>> 0) + (b[5] << 16) + (b[6] << 8) + b[7];
  return { container: "flac", sampleRate, bitsPerSample, channels, totalSamples };
}
function parseWav(bytes) {
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = asciiz(bytes, offset, 4);
    const size = bytes[offset + 4] | bytes[offset + 5] << 8 | bytes[offset + 6] << 16 | bytes[offset + 7] << 24;
    if (id === "fmt " && offset + 24 <= bytes.length) {
      const p = offset + 8;
      return {
        container: "wav",
        channels: bytes[p + 2] | bytes[p + 3] << 8,
        sampleRate: bytes[p + 4] | bytes[p + 5] << 8 | bytes[p + 6] << 16 | bytes[p + 7] << 24,
        bitsPerSample: bytes[p + 14] | bytes[p + 15] << 8,
        totalSamples: 0
      };
    }
    offset += 8 + size + size % 2;
  }
  return { container: "wav", sampleRate: 0, bitsPerSample: 0, channels: 0, totalSamples: 0 };
}
function describeDeclared(declared) {
  if (!declared) return "";
  const { sampleRate, bitsPerSample, channels } = declared;
  if (!sampleRate) return declared.container ? `${declared.container}（未能读出规格）` : "";
  const khz = sampleRate % 1e3 === 0 ? `${sampleRate / 1e3}` : `${(sampleRate / 1e3).toFixed(1)}`;
  return `${khz} kHz · ${bitsPerSample || "?"} bit${channels ? ` · ${channels}ch` : ""}`;
}

// src/screening.js
var STEP_HZ = 100;
function profileOf(spec) {
  const { db, bins, columns, binHz } = spec;
  const pts = [];
  for (let hz = 0; hz < binHz * bins; hz += STEP_HZ) {
    const lo = Math.floor(hz / binHz);
    const hi = Math.min(bins - 1, Math.ceil((hz + STEP_HZ) / binHz) - 1);
    if (hi < lo) continue;
    const perColumn = new Float32Array(columns);
    for (let c = 0; c < columns; c += 1) {
      let peak = -Infinity;
      const base = c * bins;
      for (let k = lo; k <= hi; k += 1) {
        const v = db[base + k] - spec.refDb;
        if (v > peak) peak = v;
      }
      perColumn[c] = peak;
    }
    perColumn.sort();
    pts.push({ hz, db: perColumn[Math.floor(columns * 0.9)] });
  }
  return pts;
}
function median(pts, fromHz, toHz) {
  const list = [];
  for (const p of pts) if (p.hz >= fromHz && p.hz <= toHz) list.push(p.db);
  if (!list.length) return -Infinity;
  list.sort((a, b) => a - b);
  return list[Math.floor(list.length / 2)];
}
function screenSpectrum(spec, declared = null) {
  const pts = profileOf(spec);
  const nyquist = spec.binHz * spec.bins;
  const limit = Math.min(nyquist, 48e3);
  let cutoffHz = 0;
  let dropDb = 0;
  for (let hz = 1e4; hz <= Math.min(24500, limit - 1e3); hz += STEP_HZ) {
    const drop = median(pts, hz - 800, hz - 200) - median(pts, hz + 200, hz + 1e3);
    if (drop > dropDb) {
      dropDb = drop;
      cutoffHz = hz;
    }
  }
  const cliff = dropDb >= 20;
  const declaredRate = Number(declared?.sampleRate || 0);
  const highBand = median(pts, Math.max(24e3, limit * 0.5), limit);
  let verdict = "inconclusive";
  let note = "";
  if (cliff && cutoffHz < 19500) {
    verdict = "lossy";
    note = `在 ${(cutoffHz / 1e3).toFixed(1)}kHz 出现 ${dropDb.toFixed(0)}dB 陡降，符合有损编码带宽。`;
  } else if (cliff && declaredRate >= 88e3) {
    verdict = "upsampled";
    note = `声明 ${(declaredRate / 1e3).toFixed(1)}kHz，但 ${(cutoffHz / 1e3).toFixed(1)}kHz 以上断了——疑似上采样。`;
  } else if (cliff) {
    verdict = "expected";
    note = declaredRate ? `在 ${(cutoffHz / 1e3).toFixed(1)}kHz 截止，与声明的 ${(declaredRate / 1e3).toFixed(1)}kHz 相符。` : `在 ${(cutoffHz / 1e3).toFixed(1)}kHz 截止，属 CD/48k 级带宽。`;
  } else if (declaredRate >= 88e3) {
    verdict = "clean";
    note = "高频延伸到 Nyquist 附近，未见人工截止。";
  } else if (declaredRate > 0) {
    verdict = "expected";
    note = "未见陡降，属自然滚降，与声明带宽不矛盾。";
  } else if (highBand > -45) {
    verdict = "clean";
    note = "高频延伸自然，未见人工截止。";
  } else {
    verdict = "inconclusive";
    note = "高频本就很少（安静录音或老母带常见），无法据此判断来源。";
  }
  return { verdict, cutoffHz: cliff ? cutoffHz : 0, dropDb: cliff ? dropDb : 0, note };
}
var VERDICT_LABEL = {
  clean: "高频完整",
  expected: "符合声明",
  upsampled: "疑似上采样",
  lossy: "疑似有损转码",
  inconclusive: "无法判断"
};
var VERDICT_TONE = {
  clean: "ok",
  expected: "ok",
  upsampled: "danger",
  lossy: "danger",
  inconclusive: "mute"
};

// src/spectrum.js
var BANDS = [
  { f: 1e3, w: 640, label: "1k" },
  { f: 2e3, w: 1200, label: "2k" },
  { f: 4e3, w: 2400, label: "4k" },
  { f: 8e3, w: 4e3, label: "8k" },
  { f: 12e3, w: 3e3, label: "12k" },
  { f: 14e3, w: 3e3, label: "14k" },
  { f: 16e3, w: 3e3, label: "16k" },
  { f: 18e3, w: 3e3, label: "18k" },
  { f: 2e4, w: 3e3, label: "20k" }
];
var PCM_MAX_SECONDS = 900;
var DECODE_TIMEOUT_MS = 3e5;
var FFT_SIZE = 4096;
var COLUMNS = 640;
var CACHE_LIMIT = 4;
var HEADER_BYTES = 8192;
var SpectrumAnalyzer = class {
  constructor({ ctx, transcoder, directories, store, observer, resolver, getSettings, canvasFactory, pcmSeconds }) {
    this.ctx = ctx;
    this.transcoder = transcoder;
    this.directories = directories;
    this.store = store;
    this.observer = observer;
    this.resolver = resolver;
    this.getSettings = getSettings;
    this.running = false;
    this.canvasFactory = canvasFactory || null;
    this.columns = COLUMNS;
    this.specCache = /* @__PURE__ */ new Map();
    this.maxSeconds = Number(pcmSeconds) > 0 ? Number(pcmSeconds) : PCM_MAX_SECONDS;
    this.decodeTimeoutMs = DECODE_TIMEOUT_MS;
  }
  async available() {
    return Boolean(await this.transcoder.detect());
  }
  /** 已下载的本地文件里，该曲音质最高的那一份 */
  findLocal(track) {
    const fp = fingerprintOf(track);
    if (!fp) return null;
    const records = this.store.getMany(fp).filter((rec) => rec.status !== "invalid" && rec.relPath).sort((a, b) => (QUALITY_RANK[b.quality] ?? 0) - (QUALITY_RANK[a.quality] ?? 0));
    for (const rec of records) {
      const dir = this.directories.findAvailable(rec.directoryId);
      if (!dir) continue;
      const abs = this.directories.absolutePathOf(dir, rec.relPath);
      if (!abs) continue;
      return {
        kind: "file",
        path: abs,
        quality: rec.quality || "",
        source: "local",
        label: "已下载的本地文件",
        detail: `${rec.quality || "未知音质"} · ${formatBytes(rec.bytes)}`,
        relPath: rec.relPath
      };
    }
    return null;
  }
  /**
   * 选择分析对象。
   *
   * mode:
   *   - "best"  ：按下载用的同一套优先级，主动解析账号能拿到的最高音质（默认）
   *   - "player"：播放器此刻实际在播的那条流（用于"我听到的到底是什么"）
   *   - "local" ：只分析已下载的本地文件
   *
   * 返回的对象必须带上**确切音质**，不允许用"未知"糊过去——
   * 核验的价值就在于把"你听的这版是什么"说清楚。
   */
  async pickInput(track, mode = "best") {
    const wanted = ["best", "player", "local"].includes(mode) ? mode : "best";
    if (wanted === "local") {
      const local2 = this.findLocal(track);
      if (!local2) throw new Error("这首歌还没有下载到本地，无法按「本地文件」分析");
      return local2;
    }
    if (wanted === "player") {
      const hit2 = this.observer?.freshSource(track?.hash);
      if (!hit2?.url) {
        throw new Error("播放器还没有把这首歌的音源交出来：先播放几秒再点核验，或改用「最高可用」");
      }
      return {
        kind: "url",
        path: hit2.url,
        quality: hit2.quality || "",
        source: "player",
        label: "播放器当前使用的流",
        detail: `${hit2.quality || "未知音质"} · ${hit2.stage || "播放中"}`,
        at: hit2.at
      };
    }
    const settings = this.getSettings?.() ?? {};
    const priority = settings.priority ?? [];
    const topWanted = priority[0] || "";
    const local = this.findLocal(track);
    if (local && local.quality && local.quality === topWanted) {
      return { ...local, label: "本地文件（已是最高档）" };
    }
    if (this.resolver?.pickSource && track?.hash) {
      try {
        const picked = await this.resolver.pickSource(track, { priority });
        const url = picked.urls?.[0];
        if (url) {
          return {
            kind: "url",
            path: url,
            quality: picked.quality || "",
            qualityHash: picked.qualityHash || "",
            source: "api",
            label: "插件按最高优先级解析",
            detail: `${qualityLabelOf(picked.quality)}${picked.bitrate ? ` · ${Math.round(picked.bitrate / 1e3)}kbps` : ""}${picked.qualityHash ? ` · hash ${picked.qualityHash.slice(0, 8)}` : ""}`
          };
        }
      } catch (error) {
        const reason = error?.message || String(error);
        if (local) return { ...local, fallbackReason: reason };
        const hit2 = this.observer?.freshSource(track?.hash);
        if (hit2?.url) {
          return {
            kind: "url",
            path: hit2.url,
            quality: hit2.quality || "",
            source: "player",
            label: "播放器当前使用的流（最高音质取流失败）",
            detail: `${hit2.quality || "未知音质"} · 原因：${reason}`,
            at: hit2.at
          };
        }
        throw new Error(`取不到可分析的音源：${reason}`);
      }
    }
    if (local) return { ...local, label: "本地文件（未能解析在线音源）" };
    const hit = this.observer?.freshSource(track?.hash);
    if (hit?.url) {
      return {
        kind: "url",
        path: hit.url,
        quality: hit.quality || "",
        source: "player",
        label: "播放器当前使用的流",
        detail: hit.quality || "未知音质",
        at: hit.at
      };
    }
    throw new Error("找不到可分析的音源：请先播放这首歌，或先下载到本地");
  }
  /** 解码整首到 PCM（实现见 pcm.js） */
  async decodePcm(inputPath, onProgress, expectedSeconds = 0, slot = 0) {
    const { privateAbs } = await privateTarget(this.ctx, this.directories);
    if (!privateAbs) throw new Error("无法解析私有目录路径");
    return decodeToPcm({
      ctx: this.ctx,
      ffmpegPath: this.transcoder.ffmpegPath,
      privateAbs,
      inputPath,
      expectedSeconds,
      maxSeconds: this.maxSeconds,
      timeoutMs: this.decodeTimeoutMs,
      slot,
      onProgress
    });
  }
  /** 分块流式算频谱（实现见 pcm.js） */
  async computeStream(pcm, onProgress) {
    return spectrogramOf({
      ctx: this.ctx,
      pcm,
      columns: this.columns,
      fftSize: FFT_SIZE,
      onProgress
    });
  }
  /** 按块读完整文件（测试用） */
  async readAll(absPath, size) {
    return readAllBytes(this.ctx, absPath, size);
  }
  renderSingle(spec, input, track) {
    return renderSpectrum(
      [
        {
          spec,
          label: `${track?.title || "当前曲目"}${input.quality ? ` · ${qualityLabelOf(input.quality)}` : ""}`,
          sub: input.label || ""
        }
      ],
      {
        title: "频谱",
        subtitle: `0–${Math.round(Math.min(48e3, spec.sampleRate / 2) / 1e3)}kHz · ${Math.round(
          spec.seconds
        )}s · 相对峰值 dB`,
        canvasFactory: this.canvasFactory
      }
    );
  }
  /** 缓存：同一文件（路径 + 字节数）不必反复解码 */
  cacheGet(key) {
    const hit = this.specCache.get(key);
    if (!hit) return null;
    this.specCache.delete(key);
    this.specCache.set(key, hit);
    return hit;
  }
  cachePut(key, value) {
    this.specCache.set(key, value);
    while (this.specCache.size > CACHE_LIMIT) {
      const oldest = this.specCache.keys().next().value;
      this.specCache.delete(oldest);
    }
  }
  /** 读文件头拿声明规格（仅本地文件；URL 读不了，返回 null） */
  async readHeader(input) {
    if (input?.kind !== "file" || !input.path) return null;
    const res = await readBytes(this.ctx, input.path, { maxBytes: HEADER_BYTES });
    if (!res.ok) return null;
    const bytes = toBytes(res.data);
    return bytes ? parseAudioHeader(bytes) : null;
  }
  /**
   * 解码 + 计算。缓存命中时**连解码都跳过**：
   * 本地文件可以直接取大小当键（换文件必换大小），URL 只能解码后才知道大小。
   */
  async analyzeInput(input, track, onProgress) {
    const srcSize = input?.kind === "file" ? await fileSize(this.ctx, input.path) : 0;
    if (srcSize) {
      const hit2 = this.cacheGet(`${input.path}|${srcSize}`);
      if (hit2) return { ...hit2, cacheHit: true };
    }
    const pcm = await this.decodePcm(input.path, onProgress, Number(track?.duration || 0));
    const key = `${input.path}|${srcSize || pcm.size}`;
    const hit = this.cacheGet(key);
    if (hit) return { ...hit, cacheHit: true };
    const spec = await this.computeStream(pcm, onProgress);
    const declared = await this.readHeader(input);
    const entry = {
      spec,
      summary: summarize(spec),
      bands: BANDS.map((b) => ({ ...b, db: bandLevel(spec, b.f, b.w) })),
      declared,
      declaredText: describeDeclared(declared),
      screening: screenSpectrum(spec, declared)
    };
    this.cachePut(key, entry);
    return { ...entry, cacheHit: false };
  }
  /** 只出数据不出图：整库扫描用它，避免为每首歌都渲染一张 PNG */
  async inspectFile({ path, quality = "", duration = 0 }) {
    if (!await this.transcoder.detect()) {
      throw new Error(`没有可用的 ffmpeg。${this.transcoder.detectReason}`);
    }
    const data = await this.analyzeInput({ kind: "file", path, quality, label: "本地文件" }, { duration }, null);
    return {
      declared: data.declared,
      declaredText: data.declaredText,
      screening: data.screening,
      summary: data.summary,
      seconds: data.spec.seconds,
      cacheHit: data.cacheHit
    };
  }
  async analyze(track, onProgress, options = {}) {
    if (this.running) throw new Error("上一个分析还没结束");
    this.running = true;
    try {
      if (!await this.transcoder.detect()) {
        throw new Error(`没有可用的 ffmpeg，无法分析。${this.transcoder.detectReason}`);
      }
      const mode = options.mode || "best";
      const input = options.input || await this.pickInput(track, mode);
      const data = await this.analyzeInput(input, track, onProgress);
      const playing = this.observer?.playingQualityFor?.(track?.hash) ?? null;
      return {
        input,
        mode,
        playing,
        sameAsPlaying: Boolean(playing?.quality && playing.quality === input.quality),
        trail: this.observer?.trailFor?.(track?.hash)?.slice(0, 5) ?? [],
        imageUrl: this.renderSingle(data.spec, input, track),
        bands: data.bands,
        summary: data.summary,
        declared: data.declared,
        declaredText: data.declaredText,
        screening: data.screening,
        spectro: data.spec,
        pcmSeconds: data.spec.seconds,
        cacheHit: data.cacheHit,
        verdict: verdictOf(data.bands),
        at: Date.now(),
        track: { title: track?.title || "", artist: track?.artist || "" }
      };
    } finally {
      this.running = false;
    }
  }
  /**
   * 多版本对比：同一首歌在本地有多个音质文件时，
   * 用**同一个 dB 基准、同一条频率轴**画进一张图。
   *
   * 两处关键设计：
   * - **并行解码**：每个版本写自己的 PCM 文件，解码阶段重叠执行；
   * - **响度对齐**：默认按整段 RMS 拉平响度，否则"更响"会被误读成"更好"。
   */
  async compareRecords(records, onProgress, options = {}) {
    if (this.running) throw new Error("上一个分析还没结束");
    const normalize = (rec) => ({
      ...rec,
      rel_path: rec?.rel_path ?? rec?.relPath ?? "",
      directory_id: rec?.directory_id ?? rec?.directoryId ?? ""
    });
    const list = (records || []).map(normalize).filter((r) => r.rel_path && r.directory_id);
    if (list.length < 2) throw new Error("至少需要两个本地文件才能对比");
    this.running = true;
    try {
      if (!await this.transcoder.detect()) {
        throw new Error(`没有可用的 ffmpeg，无法分析。${this.transcoder.detectReason}`);
      }
      const files = list.slice(0, 6).map((rec) => {
        const dir = this.directories.findAvailable(rec.directory_id);
        const abs = dir ? this.directories.absolutePathOf(dir, rec.rel_path) : "";
        if (!abs) throw new Error(`找不到文件：${rec.rel_path}`);
        return { rec, abs };
      });
      onProgress?.(`解码 ${files.length} 个版本…`);
      const pcms = await Promise.all(
        files.map((f, index) => this.decodePcm(f.abs, null, Number(f.rec.duration || 0), index))
      );
      const items = [];
      for (let i = 0; i < files.length; i += 1) {
        const { rec, abs } = files[i];
        const key = `${abs}|${pcms[i].size}`;
        let data = this.cacheGet(key);
        if (!data) {
          onProgress?.(`分析 ${i + 1}/${files.length}：${qualityLabelOf(rec.quality)}`);
          const spec = await this.computeStream(pcms[i], null);
          const declared = await this.readHeader({ kind: "file", path: abs });
          this.cachePut(key, {
            spec,
            summary: summarize(spec),
            declared,
            declaredText: describeDeclared(declared),
            screening: screenSpectrum(spec, declared)
          });
          data = this.cacheGet(key);
        }
        items.push({ rec, abs, ...data, spec: { ...data.spec } });
      }
      const sharedPeak = Math.max(...items.map((i) => i.spec.peak));
      const maxRms = Math.max(...items.map((i) => i.spec.rmsDb));
      const align = options.alignLoudness !== false;
      for (const item of items) {
        item.loudnessShift = align ? Math.max(0, maxRms - item.spec.rmsDb) : 0;
        applyReference(item.spec, sharedPeak - item.loudnessShift);
        item.alignedSummary = summarize(item.spec);
      }
      const panels = items.map((item) => ({
        spec: item.spec,
        label: qualityLabelOf(item.rec.quality),
        sub: `${formatBytes(item.rec.bytes)}${item.declaredText ? ` · ${item.declaredText}` : ""} · 带宽 ${(item.alignedSummary.bandwidth / 1e3).toFixed(1)}kHz`,
        summary: item.alignedSummary,
        row: item.rec
      }));
      const imageUrl = renderSpectrum(panels, {
        title: "同曲多音质对比",
        subtitle: align ? "同一频率轴、同一 dB 基准；已按响度对齐（RMS 差已补偿）" : "同一频率轴、同一 dB 基准；未做响度对齐",
        panelHeight: 190,
        canvasFactory: this.canvasFactory,
        refDb: sharedPeak
      });
      return {
        imageUrl,
        sharedPeak,
        alignLoudness: align,
        versions: items.map((item) => ({
          quality: item.rec.quality,
          qualityLabel: qualityLabelOf(item.rec.quality),
          bytes: Number(item.rec.bytes || 0),
          relPath: item.rec.rel_path,
          declared: item.declared,
          declaredText: item.declaredText,
          screening: item.screening,
          rmsDb: item.spec.rmsDb,
          loudnessShift: item.loudnessShift,
          bandwidth: item.alignedSummary.bandwidth,
          tilt: item.alignedSummary.tilt,
          bands: item.alignedSummary.bands
        })),
        at: Date.now()
      };
    } finally {
      this.running = false;
    }
  }
};
function verdictOf(bands) {
  const valid = bands.filter((b) => Number.isFinite(b.db));
  if (!valid.length) {
    return {
      level: "unknown",
      title: "无法分析",
      detail: "没有取到有效的音频样本，可能是音源无法解码或地址已过期。"
    };
  }
  const peak = Math.max(...valid.map((b) => b.db));
  const threshold = peak - 50;
  const audible = valid.filter((b) => b.db > threshold);
  const bandwidth = audible.length ? audible[audible.length - 1].label : valid[0].label;
  let maxDrop = 0;
  let dropTo = "";
  for (let i = 1; i < valid.length; i += 1) {
    const d = valid[i - 1].db - valid[i].db;
    if (d > maxDrop) {
      maxDrop = d;
      dropTo = valid[i].label;
    }
  }
  const mid = average(valid.filter((b) => b.f <= 4e3));
  const high = average(valid.filter((b) => b.f >= 14e3));
  const tilt = Number.isFinite(mid) && Number.isFinite(high) ? high - mid : null;
  const stats = { maxDrop, bandwidth, tilt };
  if (maxDrop >= 15 && dropTo) {
    return {
      level: "warn",
      title: `在 ${dropTo} 处出现 ${maxDrop.toFixed(1)} dB 陡降`,
      detail: `相邻频段落差过大，常见于带宽截断或低码率源。有效带宽约 ${bandwidth}。可以对照同曲的更高音质版本再确认。`,
      stats
    };
  }
  return {
    level: "ok",
    title: "未检测到明显频段截断",
    detail: `有效带宽约 ${bandwidth}；14k 以上比中频低 ${tilt === null ? "未知" : `${Math.abs(tilt).toFixed(1)} dB`}（自然音乐通常在 15 dB 以上，数值越小听感越亮）。`,
    stats
  };
}
function average(list) {
  const nums = list.map((b) => b.db).filter((n) => Number.isFinite(n));
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

// src/batch.js
var DRAWER_NAME = "BatchActionDrawer";
var BUTTON_FLAG = "data-edm-batch";
var MAX_WALK = 4e3;
var BatchActionBridge = class {
  constructor({ ctx, ui, actions }) {
    this.ctx = ctx;
    this.ui = ui;
    this.actions = actions;
    this.observer = null;
    this.timer = null;
    this.enabled = true;
    this.pending = /* @__PURE__ */ new Set();
  }
  start() {
    if (this.observer || typeof MutationObserver === "undefined") return false;
    this.observer = new MutationObserver(() => this.schedule());
    this.observer.observe(document.body, { childList: true, subtree: true });
    this.schedule();
    return true;
  }
  stop() {
    try {
      this.observer?.disconnect();
    } catch {
    }
    this.observer = null;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    for (const el of document.querySelectorAll(`[${BUTTON_FLAG}]`)) {
      el.remove();
    }
    this.pending.clear();
  }
  schedule() {
    if (this.timer || !this.enabled) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.scan();
    }, 220);
  }
  scan() {
    let hosts = [];
    try {
      hosts = [...document.querySelectorAll(".batch-actions")];
    } catch {
      return;
    }
    for (const host of hosts) {
      if (host.querySelector(`[${BUTTON_FLAG}]`)) continue;
      this.inject(host);
    }
  }
  inject(host) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "edm-batch-action";
    button.setAttribute(BUTTON_FLAG, "1");
    button.title = "下载当前列表";
    button.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v11"/><path d="m7.5 9.5 4.5 4.5 4.5-4.5"/><path d="M4 17v1.5A2.5 2.5 0 0 0 6.5 21h11A2.5 2.5 0 0 0 20 18.5V17"/></svg><span>下载</span>';
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.handle(host, button);
    });
    const danger = host.querySelector(".batch-action.danger");
    if (danger && danger.parentElement === host) host.insertBefore(button, danger);
    else host.appendChild(button);
  }
  async handle(host, button) {
    const original = button.innerHTML;
    button.disabled = true;
    button.innerHTML = "<span>读取中…</span>";
    try {
      const result = this.collect(host);
      if (!result.songs.length) {
        this.ctx.toast?.warning?.("没有读到可下载的歌曲");
        return;
      }
      await this.actions.openBatchDialog(result.songs, result.scopeLabel);
    } catch (error) {
      console.warn("[echo-download] 批量读取失败", error?.message || error);
      this.ctx.toast?.danger?.("读取批量列表失败，请改用下载页的「导入播放队列」");
    } finally {
      button.disabled = false;
      button.innerHTML = original;
    }
  }
  /** 从抽屉里取出歌曲列表与选中范围 */
  collect(host) {
    const drawer = findDrawerInstance();
    const all = Array.isArray(drawer?.props?.songs) ? drawer.props.songs : [];
    if (!all.length) return { songs: [], scopeLabel: "" };
    const selectAll = host.parentElement?.querySelector?.('.batch-selection input[type="checkbox"]');
    const fullySelected = Boolean(selectAll && selectAll.checked && !selectAll.indeterminate);
    if (fullySelected) {
      return { songs: all, scopeLabel: `列表全部 ${all.length} 首` };
    }
    const selected = matchSelectedRows(host, all);
    if (selected.length > 0 && selected.length < all.length) {
      return { songs: selected, scopeLabel: `已勾选 ${selected.length} 首（可见范围）` };
    }
    if (selected.length === all.length) {
      return { songs: all, scopeLabel: `列表全部 ${all.length} 首` };
    }
    return { songs: all, scopeLabel: `列表全部 ${all.length} 首（未识别到勾选）` };
  }
};
function findDrawerInstance() {
  const roots = [];
  for (const el of [document.querySelector("#app"), document.body]) {
    const app = el?.__vue_app__;
    const instance = app?._instance;
    if (instance) roots.push(instance);
  }
  let visited = 0;
  const seen = /* @__PURE__ */ new Set();
  const walk = (instance) => {
    if (!instance || visited > MAX_WALK || seen.has(instance)) return null;
    seen.add(instance);
    visited += 1;
    const type = instance.type;
    if (type && (type.__name === DRAWER_NAME || type.name === DRAWER_NAME)) return instance;
    const found = walkVNode(instance.subTree);
    return found;
  };
  const walkVNode = (vnode) => {
    if (!vnode || visited > MAX_WALK) return null;
    if (vnode.component) return walk(vnode.component);
    const children = vnode.children;
    if (Array.isArray(children)) {
      for (const child of children) {
        if (child && typeof child === "object") {
          const found = walkVNode(child);
          if (found) return found;
        }
      }
    }
    return null;
  };
  for (const root of roots) {
    const found = walk(root);
    if (found) return found;
  }
  return null;
}
function matchSelectedRows(host, all) {
  const rows = [...host.ownerDocument.querySelectorAll(".batch-row.is-selected")];
  if (!rows.length) return [];
  const titles = rows.map((row) => normalizeText(row.textContent || "")).filter(Boolean);
  if (!titles.length) return [];
  const matched = [];
  const used = /* @__PURE__ */ new Set();
  for (const song of all) {
    const title = normalizeText(song?.title || song?.name || "");
    if (!title) continue;
    const index = titles.findIndex((text, i) => !used.has(i) && text.includes(title));
    if (index >= 0) {
      used.add(index);
      matched.push(song);
    }
  }
  return matched;
}
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, "").trim();
}

// src/ui/runtime.js
var V = null;
var Fragment = null;
function setVue(vue) {
  V = vue;
  Fragment = vue.Fragment ?? "fragment";
}
function getVue() {
  if (!V) throw new Error("Vue 运行时尚未注入，插件初始化未完成");
  return V;
}
function h(...args) {
  if (!V) throw new Error("Vue 运行时尚未注入，插件初始化未完成");
  return V.h(...args);
}
function createUIState() {
  const { reactive } = getVue();
  return reactive({
    dialog: {
      open: false,
      mode: "single",
      // single | batch
      song: null,
      songs: [],
      count: 0,
      scopeLabel: "",
      loading: false,
      qualities: [],
      selectedQuality: "",
      /** 单曲模式可多选音质，一次排入多个任务 */
      selectedQualities: [],
      directoryId: "",
      directoryName: "",
      note: "",
      busy: false
    },
    spectrum: {
      open: false,
      loading: false,
      progress: "",
      error: "",
      result: null,
      // 分析对象：best=插件按最高优先级解析 / player=播放器当前流 / local=已下载文件
      mode: "best",
      // 展示形态：bars=分频段强度（默认） / map=强度-频率-时间彩色地图
      view: "bars",
      // 多版本对比（同一首歌的多个本地音质）
      compare: {
        ready: false,
        imageUrl: "",
        versions: [],
        error: ""
      }
    },
    // 整库核验：逐条跑，可中途取消
    scan: {
      open: false,
      running: false,
      cancel: false,
      done: 0,
      total: 0,
      items: [],
      error: ""
    },
    // 删除某一行下载记录时的二次确认（带"同时删除本地文件"复选框）
    rowDelete: {
      open: false,
      row: null,
      removeFile: false,
      busy: false,
      error: ""
    },
    toast: "",
    ffmpeg: { available: false, checked: false, reason: "" }
  });
}

// src/ui/DownloadPage.jsx
var STATUS_TEXT = {
  queued: "排队中",
  resolving: "解析音源",
  downloading: "下载中",
  transcoding: "转码中",
  completed: "已完成",
  failed: "失败",
  canceled: "已取消",
  skipped: "已存在"
};
var STATUS_TONE = {
  queued: "muted",
  resolving: "info",
  downloading: "info",
  transcoding: "info",
  completed: "ok",
  failed: "danger",
  canceled: "muted",
  skipped: "ok"
};
function createDownloadPage(deps) {
  const { manager, store, directories, settingsStore, ui, actions, settingsComponent } = deps;
  const vue = getVue();
  const { defineComponent, ref, computed, onMounted, onUnmounted } = vue;
  return defineComponent({
    name: "EchoDownloadPage",
    setup() {
      const jobs = ref([]);
      const stats = ref({ queued: 0, active: 0, completed: 0, failed: 0 });
      const tab = ref("active");
      const view = ref("list");
      const library = ref({ rows: [], total: 0 });
      const page = ref(0);
      const pageSize = 30;
      const keyword = ref("");
      const dirLabel = ref("");
      const storeStats = ref({ total: 0, bytes: 0, invalid: 0 });
      const busy = ref(false);
      let unsubscribe = null;
      let refreshTimer = null;
      const loadDir = async () => {
        const dir = await directories.resolveTarget();
        dirLabel.value = dir ? `${dir.name || "已授权目录"}${dir.displayPath ? ` · ${dir.displayPath}` : ""}` : "";
      };
      const loadLibrary = async () => {
        try {
          const res = await store.list({ offset: page.value * pageSize, limit: pageSize, keyword: keyword.value.trim() });
          library.value = { rows: res.rows, total: res.total };
          storeStats.value = await store.stats();
        } catch (error) {
          console.warn("[echo-download] 读取索引失败", error?.message || error);
        }
      };
      const refreshAll = async () => {
        await Promise.all([loadDir(), loadLibrary()]);
      };
      onMounted(() => {
        unsubscribe = manager.subscribe((snapshot, s) => {
          jobs.value = snapshot;
          stats.value = s;
          if (tab.value === "library") {
            if (refreshTimer) clearTimeout(refreshTimer);
            refreshTimer = setTimeout(loadLibrary, 500);
          }
        });
        jobs.value = manager.snapshot();
        stats.value = manager.stats();
        void refreshAll();
      });
      onUnmounted(() => {
        unsubscribe?.();
        if (refreshTimer) clearTimeout(refreshTimer);
      });
      const activeJobs = computed(() => jobs.value.filter((j) => j.status !== "completed" && j.status !== "skipped"));
      const activeCount = computed(() => activeJobs.value.length);
      const pickDirectory = async () => {
        busy.value = true;
        try {
          const dir = await actions.pickDirectory();
          if (dir) {
            await loadDir();
            ui.toast = `下载目录已设为：${dir.name || dir.displayPath || "已选目录"}`;
          }
        } catch (error) {
          ui.toast = error?.message || "选择目录失败";
        } finally {
          busy.value = false;
        }
      };
      const switchTab = (next) => {
        tab.value = next;
        if (next === "library") void loadLibrary();
      };
      const doSearch = async () => {
        page.value = 0;
        await loadLibrary();
      };
      const changePage = async (delta) => {
        const maxPage = Math.max(0, Math.ceil(library.value.total / pageSize) - 1);
        const next = Math.min(maxPage, Math.max(0, page.value + delta));
        if (next === page.value) return;
        page.value = next;
        await loadLibrary();
      };
      const redownload = async (row) => {
        await store.remove(row.fp, row.quality);
        const job = manager.enqueue(
          {
            hash: row.hash,
            mixSongId: row.mix_song_id,
            albumAudioId: row.album_audio_id,
            albumId: row.album_id,
            title: row.title,
            artist: row.artist,
            album: row.album,
            duration: row.duration
          },
          { source: "manual", quality: row.quality || "", directoryId: row.directory_id || "" }
        );
        if (job) tab.value = "active";
        await loadLibrary();
      };
      const renderRow = (job) => {
        const percent = Math.round((job.progress || 0) * 100);
        const quality = QUALITY_BY_ID[job.quality];
        const meta = [
          job.artist,
          job.total ? `${formatBytes(job.received)} / ${formatBytes(job.total)}` : job.received ? formatBytes(job.received) : "",
          job.speed ? formatSpeed(job.speed) : "",
          job.eta ? `剩 ${formatEta(job.eta)}` : ""
        ].filter(Boolean).join(" · ");
        return h("div", { class: ["edm-row", `is-${job.status}`], key: job.id }, [
          h("div", { class: "edm-thumb" }, quality ? quality.short : "♪"),
          h("div", { class: "edm-main" }, [
            h("div", { class: "edm-titleline" }, [
              h("span", { class: "edm-title", title: job.title }, job.title),
              quality ? h("span", { class: "edm-chip" }, quality.label) : null,
              job.source === "auto" ? h("span", { class: "edm-chip ghost" }, "自动") : null,
              job.repair ? h("span", { class: "edm-chip warn" }, "失效重下") : null,
              h("span", { class: ["edm-badge", `tone-${STATUS_TONE[job.status] || "muted"}`] }, STATUS_TEXT[job.status] || job.status)
            ]),
            h("div", { class: "edm-meta" }, job.error ? h("span", { class: "edm-error" }, job.error) : meta || job.warning || job.relPath || ""),
            h("div", { class: ["edm-bar", job.status === "transcoding" ? "indeterminate" : ""] }, [
              h("i", { style: { width: `${job.status === "transcoding" && !job.progress ? 100 : percent}%` } })
            ])
          ]),
          h("div", { class: "edm-side" }, [
            h("div", { class: "edm-pct" }, job.status === "downloading" ? `${percent}%` : "")
          ]),
          h("div", { class: "edm-ops" }, [
            ["resolving", "downloading", "transcoding", "queued"].includes(job.status) ? h("button", { class: "edm-btn", onClick: () => manager.cancel(job.id) }, "取消") : null,
            ["failed", "canceled", "skipped"].includes(job.status) ? h("button", { class: "edm-btn", onClick: () => manager.retry(job.id) }, "重试") : null,
            ["completed", "failed", "canceled", "skipped"].includes(job.status) ? h("button", { class: "edm-btn ghost", onClick: () => manager.remove(job.id) }, "移除") : null
          ])
        ]);
      };
      const renderLibraryRow = (row) => h("div", { class: "edm-row", key: `${row.fp}|${row.quality}` }, [
        h("div", { class: "edm-thumb" }, QUALITY_BY_ID[row.quality]?.short || "♪"),
        h("div", { class: "edm-main" }, [
          h("div", { class: "edm-titleline" }, [
            h("span", { class: "edm-title" }, row.title || "未知歌曲"),
            h("span", { class: "edm-chip" }, QUALITY_BY_ID[row.quality]?.label || row.quality || "—"),
            row.status === "invalid" ? h("span", { class: "edm-badge tone-danger" }, "文件失效") : null
          ]),
          h("div", { class: "edm-meta", title: row.rel_path }, `${row.artist || "未知歌手"} · ${formatBytes(row.bytes)} · ${row.rel_path || ""}`)
        ]),
        h("div", { class: "edm-side" }, [h("div", { class: "edm-pct" }, formatDuration(row.duration))]),
        h("div", { class: "edm-ops" }, [
          h("button", { class: "edm-btn ghost", onClick: () => actions.analyzeRow(row) }, "音质检测"),
          h("button", { class: "edm-btn ghost", onClick: () => actions.compareRow(row) }, "对比"),
          h("button", { class: "edm-btn ghost", onClick: () => redownload(row) }, "重新下载"),
          h("button", { class: "edm-btn ghost danger", onClick: () => actions.openRowDelete(row) }, "删除")
        ])
      ]);
      return () => {
        if (view.value === "settings") {
          return h("div", { class: "edm-settings-view" }, [
            h("div", { class: "edm-crumb" }, [
              h(
                "button",
                { class: "edm-btn ghost tiny", onClick: () => view.value = "list" },
                "← 返回下载管理"
              )
            ]),
            h(settingsComponent)
          ]);
        }
        return h("div", { class: "edm-page" }, [
          h("header", { class: "edm-head" }, [
            h("div", {}, [
              h("h2", {}, "下载管理"),
              h("p", { class: "edm-sub" }, dirLabel.value ? `保存到：${dirLabel.value}` : "尚未选择保存目录，点击右侧「选择目录」开始")
            ]),
            h("div", { class: "edm-head-ops" }, [
              h("button", { class: "edm-btn", onClick: () => actions.importQueue() }, "导入播放队列"),
              h("button", { class: "edm-btn primary", disabled: busy.value, onClick: pickDirectory }, busy.value ? "处理中…" : "选择目录"),
              h("button", { class: "edm-btn ghost", onClick: () => actions.scanLibrary() }, "全库核验"),
              h("button", { class: "edm-btn ghost", onClick: () => view.value = "settings" }, "下载设置")
            ])
          ]),
          h("section", { class: "edm-cards" }, [
            card("进行中", String(stats.value.queued + stats.value.active), "个任务"),
            card("已完成", String(storeStats.value.total), "个文件"),
            card("占用空间", formatBytes(storeStats.value.bytes), "本插件下载"),
            card("失败", String(stats.value.failed), stats.value.failed ? "可重试" : "无异常")
          ]),
          h("div", { class: "edm-tabs" }, [
            h("button", { class: ["edm-tab", tab.value === "active" ? "active" : ""], onClick: () => switchTab("active") }, `进行中${activeCount.value ? ` (${activeCount.value})` : ""}`),
            h("button", { class: ["edm-tab", tab.value === "library" ? "active" : ""], onClick: () => switchTab("library") }, `已下载 (${storeStats.value.total})`),
            h("div", { class: "edm-spacer" }),
            tab.value === "library" ? h("div", { class: "edm-search" }, [
              h("input", {
                class: "edm-input",
                placeholder: "搜索标题 / 歌手 / 专辑",
                value: keyword.value,
                onInput: (e) => keyword.value = e.target.value,
                onKeydown: (e) => {
                  if (e.key === "Enter") void doSearch();
                }
              }),
              h("button", { class: "edm-btn", onClick: doSearch }, "搜索")
            ]) : h("button", { class: "edm-btn ghost", onClick: () => manager.clearFinished() }, "清空列表")
          ]),
          h("div", { class: "edm-list" }, [
            tab.value === "active" ? activeJobs.value.length ? activeJobs.value.map(renderRow) : empty("暂无下载任务", "在歌曲上右键选择「下载到本地」，或在设置中开启「播放时自动下载」") : library.value.rows.length ? library.value.rows.map(renderLibraryRow) : empty("索引为空", "下载完成的歌曲会出现在这里，用于去重与失效检测")
          ]),
          tab.value === "library" && library.value.total > pageSize ? h("div", { class: "edm-pager" }, [
            h("button", { class: "edm-btn ghost", disabled: page.value === 0, onClick: () => changePage(-1) }, "上一页"),
            h("span", {}, `${page.value + 1} / ${Math.max(1, Math.ceil(library.value.total / pageSize))}`),
            h("button", {
              class: "edm-btn ghost",
              disabled: (page.value + 1) * pageSize >= library.value.total,
              onClick: () => changePage(1)
            }, "下一页")
          ]) : null
        ]);
      };
    }
  });
}
function card(label, value, hint) {
  return h("div", { class: "edm-card" }, [
    h("div", { class: "edm-card-label" }, label),
    h("div", { class: "edm-card-value" }, value),
    h("div", { class: "edm-card-hint" }, hint)
  ]);
}
function empty(title, desc) {
  return h("div", { class: "edm-empty" }, [h("div", { class: "edm-empty-title" }, title), h("div", { class: "edm-empty-desc" }, desc)]);
}

// src/ui/SettingsPage.jsx
function createSettingsPage(deps) {
  const { settingsStore, directories, ui, actions } = deps;
  const vue = getVue();
  const { defineComponent, ref, computed, onMounted, onUnmounted } = vue;
  return defineComponent({
    name: "EchoDownloadSettings",
    setup() {
      const draft = ref({ ...settingsStore.get() });
      const dirLabel = ref("");
      const ffmpeg = ref({ available: false, checked: false });
      const sample = ref("");
      const saving = ref(false);
      let saveTimer = null;
      const persist = async (patch) => {
        Object.assign(draft.value, patch);
        clearTimeout(saveTimer);
        saveTimer = setTimeout(async () => {
          saving.value = true;
          await settingsStore.save(patch);
          saving.value = false;
          refreshSample();
        }, 250);
      };
      const refreshSample = () => {
        const fake = {
          title: "以父之名",
          artist: "周杰伦",
          album: "叶惠美",
          duration: 327,
          hash: "abc"
        };
        const fmt = OUTPUT_FORMATS.find((f) => f.id === draft.value.outputFormat) || OUTPUT_FORMATS[0];
        sample.value = buildRelativePath(fake, {
          nameTemplate: draft.value.nameTemplate,
          folderTemplate: draft.value.folderTemplate,
          ext: fmt.ext || "flac",
          qualityId: draft.value.priority?.[0] || "flac",
          qualityLabel: QUALITY_BY_ID[draft.value.priority?.[0]]?.label
        });
      };
      onUnmounted(() => {
        if (saveTimer) clearTimeout(saveTimer);
      });
      onMounted(async () => {
        const dir = await directories.resolveTarget();
        dirLabel.value = dir ? `${dir.name || "已授权目录"}${dir.displayPath ? ` · ${dir.displayPath}` : ""}` : "";
        ffmpeg.value = await actions.checkFfmpeg();
        refreshSample();
      });
      const pickDirectory = async () => {
        try {
          const dir = await actions.pickDirectory();
          if (dir) {
            dirLabel.value = `${dir.name || "已授权目录"}${dir.displayPath ? ` · ${dir.displayPath}` : ""}`;
            draft.value.directoryId = dir.id;
            ui.toast = "默认下载目录已更新";
          }
        } catch (error) {
          ui.toast = error?.message || "选择目录失败";
        }
      };
      const toggleQuality = (id) => {
        const list = new Set(draft.value.priority);
        if (list.has(id)) {
          if (list.size === 1) {
            ui.toast = "至少保留一个可用音质";
            return;
          }
          list.delete(id);
        } else {
          list.add(id);
        }
        const ordered = QUALITIES.filter((q) => list.has(q.id)).map((q) => q.id);
        void persist({ priority: ordered });
      };
      const row = (label, hint, control, extra) => h("div", { class: "edm-field" }, [
        h("div", { class: "edm-field-main" }, [
          h("div", { class: "edm-field-label" }, label),
          hint ? h("div", { class: "edm-field-hint" }, hint) : null,
          extra || null
        ]),
        h("div", { class: "edm-field-control" }, control)
      ]);
      const sw = (checked, onChange) => h("button", {
        class: ["edm-switch", checked ? "on" : ""],
        role: "switch",
        "aria-checked": String(checked),
        onClick: () => onChange(!checked)
      }, h("i", {}));
      const select = (value, options, onChange) => h("select", {
        class: "edm-select",
        value,
        onChange: (e) => onChange(e.target.value)
      }, options.map((o) => h("option", { value: o.value, selected: o.value === value }, o.label)));
      return () => h("div", { class: "edm-page edm-settings" }, [
        h("header", { class: "edm-head" }, [
          h("div", {}, [
            h("h2", {}, "下载设置"),
            h("p", { class: "edm-sub" }, saving.value ? "正在保存…" : "修改后自动保存")
          ])
        ]),
        h("section", { class: "edm-group" }, [
          h("h3", { class: "edm-group-title" }, "保存位置"),
          row(
            "默认下载目录",
            dirLabel.value || "尚未授权目录",
            h("button", { class: "edm-btn", onClick: pickDirectory }, "更改目录")
          ),
          row(
            "子目录结构",
            "留空表示平铺。可用变量：{artist} {album} {title} {quality}",
            h("input", {
              class: "edm-input",
              value: draft.value.folderTemplate,
              placeholder: "例如 {artist}/{album}",
              onInput: (e) => {
                draft.value.folderTemplate = e.target.value;
                refreshSample();
              },
              onChange: (e) => void persist({ folderTemplate: e.target.value.trim() })
            })
          ),
          row(
            "文件名模板",
            "不含扩展名。可用变量：{title} {artist} {album} {quality} {duration}",
            h("input", {
              class: "edm-input",
              value: draft.value.nameTemplate,
              onInput: (e) => {
                draft.value.nameTemplate = e.target.value;
                refreshSample();
              },
              onChange: (e) => void persist({ nameTemplate: e.target.value.trim() || "{artist} - {title}" })
            }),
            h("div", { class: "edm-preview" }, `预览：${sample.value}`)
          )
        ]),
        h("section", { class: "edm-group" }, [
          h("div", { class: "edm-group-head" }, [
            h("h3", { class: "edm-group-title" }, "音质"),
            h("button", {
              class: "edm-btn tiny ghost",
              onClick: () => {
                void persist({ priority: [...QUALITY_DESC] });
                ui.toast = "已启用全部音质档位";
              }
            }, "全部启用")
          ]),
          h(
            "p",
            { class: "edm-field-hint" },
            "下载时按音质从高到低尝试，取第一个当前账号能拿到的档位。关闭某项表示不使用该档位；顺序固定按音质高低，不能手改（避免低音质挡住高音质）。"
          ),
          // 状态行：一眼看出"高音质是否已经全开"，避免以为存在一个隐藏的上限开关
          h("div", { class: "edm-quality-status" }, [
            h("strong", {}, `已启用 ${draft.value.priority.length} / ${QUALITIES.length} 档`),
            h(
              "span",
              {},
              draft.value.priority.length === QUALITIES.length ? `最高优先：${QUALITY_BY_ID[draft.value.priority[0]]?.label || draft.value.priority[0]}（全部档位已打开，无上限限制）` : `最高优先：${QUALITY_BY_ID[draft.value.priority[0]]?.label || draft.value.priority[0]} · 还有档位未启用`
            )
          ]),
          h("div", { class: "edm-quality-list" }, QUALITIES.map((q) => {
            const enabled = draft.value.priority.includes(q.id);
            const rank = draft.value.priority.filter((id) => (QUALITY_BY_ID[id]?.rank ?? 0) >= q.rank).length;
            return h("div", { class: ["edm-quality-row", enabled ? "" : "off"] }, [
              h("span", { class: "edm-quality-rank" }, enabled ? String(rank) : "—"),
              h("span", { class: "edm-quality-name" }, q.label),
              h("span", { class: "edm-quality-short" }, q.short),
              h("span", { class: "edm-quality-note" }, q.note),
              h("span", { class: "edm-quality-ops" }, [
                h("button", { class: "edm-btn tiny ghost", onClick: () => toggleQuality(q.id) }, enabled ? "停用" : "启用")
              ])
            ]);
          })),
          h(
            "p",
            { class: "edm-field-hint" },
            "提示：能否拿到 Hi-Res / 母带取决于账号权限。若始终只拿到无损，先确认客户端播放该曲时能切到 Hi-Res。"
          )
        ]),
        h("section", { class: "edm-group" }, [
          h("h3", { class: "edm-group-title" }, "格式"),
          row(
            "保存格式",
            OUTPUT_FORMATS.find((f) => f.id === draft.value.outputFormat)?.desc || "",
            select(
              draft.value.outputFormat,
              OUTPUT_FORMATS.map((f) => ({ value: f.id, label: f.needsFfmpeg ? `${f.label}（需 FFmpeg）` : f.label })),
              (v) => void persist({ outputFormat: v })
            )
          ),
          row(
            "转码后保留源文件",
            "关闭时，转码成功会删除原始文件；转码失败始终保留原始文件",
            sw(draft.value.keepSourceAfterTranscode, (v) => void persist({ keepSourceAfterTranscode: v }))
          ),
          h("div", { class: "edm-ffmpeg" }, [
            h("strong", {}, ffmpeg.value.available ? "FFmpeg：已就绪" : "FFmpeg：未安装"),
            h("p", {}, ffmpeg.value.available ? "已检测到插件目录内的 bin/ffmpeg，可输出 WAV / ALAC / AIFF / DSD，也可用于「音质核验」。" : "WAV / ALAC / AIFF / DSD 与「音质核验」都需要 FFmpeg。请下载 Windows 版 ffmpeg.exe 放到插件的 bin 目录（与 manifest.json 同级目录下的 bin 文件夹），然后点击下方按钮重新检测。原始格式下载不需要 FFmpeg。"),
            !ffmpeg.value.available && ffmpeg.value.reason ? h("p", { class: "edm-ffmpeg-why" }, `检测结果：${ffmpeg.value.reason}`) : null,
            h("div", { class: "edm-ffmpeg-ops" }, [
              h("button", {
                class: "edm-btn",
                onClick: async () => {
                  ffmpeg.value = await actions.checkFfmpeg(true);
                  ui.toast = ffmpeg.value.available ? "已检测到 FFmpeg" : "仍未检测到可用的 ffmpeg";
                }
              }, "重新检测"),
              h("button", { class: "edm-btn ghost", onClick: () => actions.openFfmpegHelp() }, "查看获取方式")
            ])
          ])
        ]),
        h("section", { class: "edm-group" }, [
          h("h3", { class: "edm-group-title" }, "自动下载"),
          row(
            "播放时自动下载",
            "播放一首歌时自动下载。已下载且文件有效的歌曲会被跳过；文件失效会自动重新下载",
            sw(draft.value.autoMode === "play", (v) => void persist({ autoMode: v ? "play" : "off" }))
          ),
          row(
            "自动下载的最低音质",
            "实际可用音质低于该档位时，自动模式会跳过这首歌",
            select(
              draft.value.autoMinQuality,
              QUALITIES.map((q) => ({ value: q.id, label: q.label })),
              (v) => void persist({ autoMinQuality: v })
            )
          ),
          row(
            "同时保存歌词",
            "下载时尝试获取同名 .lrc 歌词文件",
            sw(draft.value.saveLyric, (v) => void persist({ saveLyric: v }))
          )
        ]),
        h("section", { class: "edm-group" }, [
          h("h3", { class: "edm-group-title" }, "文件与校验"),
          row(
            "同名文件处理",
            "目标位置已存在同名文件时的行为",
            select(
              draft.value.conflict,
              [
                { value: "rename", label: "自动重命名（推荐）" },
                { value: "replace", label: "覆盖旧文件" },
                { value: "skip", label: "跳过不下载" }
              ],
              (v) => void persist({ conflict: v })
            )
          ),
          row(
            "失效检测强度",
            "快速：存在性 + 体积 + 文件头；深度：整文件 SHA-256（较慢，适合存储不可靠时）",
            select(
              draft.value.verifyMode,
              [
                { value: "quick", label: "快速（推荐）" },
                { value: "deep", label: "深度（SHA-256）" }
              ],
              (v) => void persist({ verifyMode: v })
            )
          ),
          row(
            "失败重试次数",
            "单曲下载失败后的重试上限",
            select(
              String(draft.value.maxRetries),
              ["0", "1", "2", "3", "4", "5"].map((v) => ({ value: v, label: `${v} 次` })),
              (v) => void persist({ maxRetries: Number(v) })
            )
          )
        ]),
        h("section", { class: "edm-group" }, [
          h("h3", { class: "edm-group-title" }, "关于"),
          h("p", { class: "edm-field-hint" }, "下载的音源来自你当前登录的酷狗账号，受账号权限限制；本插件不提供任何绕过付费的能力。请遵守平台服务条款，仅用于个人合法备份。")
        ])
      ]);
    }
  });
}

// src/ui/DownloadDialog.jsx
function createDownloadDialog(deps) {
  const { ui, actions, resolver, directories } = deps;
  const vue = getVue();
  const { defineComponent, ref, watch } = vue;
  return defineComponent({
    name: "EchoDownloadDialog",
    setup() {
      const dirLabel = ref("");
      const d = ui.dialog;
      const refreshDir = async (preferred) => {
        const dir = await directories.resolveTarget(preferred || d.directoryId || "");
        if (!dir) {
          dirLabel.value = "";
          return null;
        }
        d.directoryId = dir.id;
        d.directoryName = dir.name || "";
        dirLabel.value = `${dir.name || "已授权目录"}${dir.displayPath ? ` · ${dir.displayPath}` : ""}`;
        return dir;
      };
      watch(
        () => d.open,
        async (open) => {
          if (!open) return;
          if (d.mode === "batch") {
            d.loading = true;
            d.note = "";
            try {
              await refreshDir(d.directoryId);
            } catch (error) {
              d.note = error?.message || "读取下载目录失败";
            } finally {
              d.loading = false;
            }
            return;
          }
          if (!d.song) return;
          d.loading = true;
          d.note = "";
          d.qualities = [];
          try {
            const list = await resolver.listQualities(d.song).catch(() => []);
            await refreshDir(d.directoryId);
            d.qualities = list.length ? list : actions.fallbackQualities().map((q) => ({ ...q, exists: true, size: 0, ext: "" }));
            const preferred = d.qualities.find((q) => q.exists !== false);
            d.selectedQuality = preferred?.id || d.qualities[0]?.id || "";
            d.selectedQualities = d.selectedQuality ? [d.selectedQuality] : [];
          } catch (error) {
            d.note = error?.message || "读取音质信息失败";
          } finally {
            d.loading = false;
          }
        }
      );
      const pickDir = async () => {
        try {
          const dir = await actions.pickDirectory();
          if (dir) {
            d.directoryId = dir.id;
            d.directoryName = dir.name || "";
            dirLabel.value = `${dir.name || "已授权目录"}${dir.displayPath ? ` · ${dir.displayPath}` : ""}`;
          }
        } catch (error) {
          d.note = error?.message || "选择目录失败";
        }
      };
      const close = () => {
        if (d.busy) return;
        d.open = false;
        d.song = null;
        d.songs = [];
        d.mode = "single";
      };
      const start = async () => {
        if (!d.directoryId) {
          d.note = "请先选择下载目录";
          return;
        }
        d.busy = true;
        try {
          if (d.mode === "batch") {
            await actions.startBatchDownload([...d.songs], d.selectedQuality, d.directoryId);
          } else {
            if (!d.song) return;
            const picks = d.selectedQualities.length ? d.selectedQualities : [d.selectedQuality];
            for (const quality of picks) {
              await actions.startManualDownload(d.song, quality, d.directoryId);
            }
          }
          d.busy = false;
          close();
        } catch (error) {
          d.note = error?.message || "加入下载队列失败";
          d.busy = false;
        }
      };
      const isBatchMode = () => d.mode === "batch";
      const isPicked = (id) => isBatchMode() ? d.selectedQuality === id : d.selectedQualities.includes(id);
      const togglePick = (id, disabled) => {
        if (disabled) return;
        if (isBatchMode()) {
          d.selectedQuality = id;
          return;
        }
        const next = new Set(d.selectedQualities);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        d.selectedQualities = [...next];
        d.selectedQuality = d.selectedQualities.includes(d.selectedQuality) ? d.selectedQuality : d.selectedQualities[0] || "";
      };
      const renderQualityCard = (q, sizeText, disabled, extraClass = "", title = "") => h("button", {
        class: ["edm-quality-card", isPicked(q.id) ? "active" : "", disabled ? "disabled" : "", extraClass],
        title,
        onClick: () => togglePick(q.id, disabled)
      }, [
        h("span", { class: "edm-quality-card-name" }, QUALITY_BY_ID[q.id]?.label || q.label || q.id),
        h("span", { class: "edm-quality-card-short" }, QUALITY_BY_ID[q.id]?.short || q.short || ""),
        h("span", { class: "edm-quality-card-size" }, sizeText)
      ]);
      const renderSingleBody = () => d.loading ? h("div", { class: "edm-dialog-loading" }, "正在读取可用音质…") : h("div", { class: "edm-quality-pick" }, d.qualities.map((q) => {
        const unavailable = q.exists === false;
        const state = resolver.availabilityOf?.(q.id) || "unknown";
        const blocked = state === "blocked";
        const member = !unavailable && !blocked && state !== "available" && (q.needVip || q.obtainable === false);
        const sizeText = unavailable ? "不可用" : q.size ? formatBytes(q.size) : q.ext ? `.${q.ext}` : "大小未知";
        const hint = blocked ? "近期请求被拒绝，10 分钟后会自动重试" : member ? "会员音质，需要对应会员权限；仍可尝试" : q.note || "";
        return renderQualityCard(
          q,
          blocked ? "近期不可用" : member ? `${sizeText} · 会员` : sizeText,
          unavailable,
          blocked ? "blocked" : member ? "vip" : "",
          hint
        );
      }));
      const renderBatchBody = () => h("div", { class: "edm-quality-pick" }, QUALITIES.map((q) => renderQualityCard(q, q.short, false, "", q.note)));
      return () => {
        if (!d.open) return null;
        const isBatch = d.mode === "batch";
        const song = d.song || {};
        return h("div", { class: "edm-overlay", onClick: (e) => e.target === e.currentTarget && close() }, [
          h("div", { class: "edm-dialog" }, [
            h("div", { class: "edm-dialog-head" }, [
              h("div", {}, [
                h("div", { class: "edm-dialog-title" }, isBatch ? "批量下载" : "下载到本地"),
                h(
                  "div",
                  { class: "edm-dialog-sub" },
                  isBatch ? `${d.scopeLabel || `共 ${d.count} 首`} · 队列自动分批` : `${song.title || "未知歌曲"} · ${song.artist || "未知歌手"}`
                )
              ]),
              h("button", { class: "edm-btn ghost tiny", onClick: close }, "✕")
            ]),
            h("div", { class: "edm-dialog-body" }, [
              h("div", { class: "edm-dialog-label" }, isBatch ? "目标音质（优先使用，不可用时自动降级）" : "选择音质（可多选，分别下载）"),
              isBatch ? renderBatchBody() : renderSingleBody(),
              h("div", { class: "edm-dialog-label" }, "保存位置"),
              h("div", { class: "edm-dialog-dir" }, [
                h("span", { class: "edm-dialog-dir-text", title: dirLabel.value }, dirLabel.value || "尚未选择目录"),
                h("button", { class: "edm-btn tiny", onClick: pickDir }, "更改")
              ]),
              d.note ? h("div", { class: "edm-dialog-note" }, d.note) : null
            ]),
            h("div", { class: "edm-dialog-foot" }, [
              h(
                "span",
                { class: "edm-dialog-tip" },
                isBatch ? "已下载且文件有效的歌曲会自动跳过；文件失效会自动重新下载" : "下载使用当前账号权限，付费歌曲可能只能获取试听片段"
              ),
              h("div", { class: "edm-dialog-actions" }, [
                h("button", { class: "edm-btn ghost", onClick: close }, "取消"),
                h(
                  "button",
                  {
                    class: "edm-btn primary",
                    disabled: d.busy || (isBatch ? !d.selectedQuality || !d.songs?.length : !d.selectedQualities.length),
                    onClick: start
                  },
                  d.busy ? "处理中…" : isBatch ? `开始下载 ${d.count} 首` : d.selectedQualities.length > 1 ? `下载选中 ${d.selectedQualities.length} 个音质` : "开始下载"
                )
              ])
            ])
          ])
        ]);
      };
    }
  });
}

// src/ui/SpectrumDialog.jsx
var MODES = [
  { id: "best", label: "最高可用", hint: "按下载优先级解析账号能拿到的最高音质" },
  { id: "player", label: "当前播放", hint: "播放器此刻实际使用的那条音源" },
  { id: "local", label: "本地文件", hint: "已下载到本地的文件（取其中最高音质）" },
  { id: "compare", label: "多版本对比", hint: "把这首歌在本地各音质版本画进同一坐标系" }
];
function qualityText(id) {
  const key = String(id || "");
  if (!key) return "未标注";
  const meta = QUALITY_BY_ID[key];
  return meta ? `${meta.label} · ${meta.short}` : key;
}
function createSpectrumDialog({ ctx, ui, analyzer, onAnalyze, onExportImage, onExportCompare }) {
  const vue = getVue();
  const { defineComponent } = vue;
  const d = ui.spectrum;
  const close = () => {
    if (d.loading) return;
    d.open = false;
    d.result = null;
    d.error = "";
    d.progress = "";
    d.view = "bars";
    d.compare = { ready: false, imageUrl: "", versions: [], error: "" };
  };
  const hasImage = () => Boolean(d.result?.imageUrl);
  const toggleView = () => {
    if (!d.result) return;
    d.view = d.view === "map" ? "bars" : "map";
  };
  const bar = (band, minDb, maxDb) => {
    const span = Math.max(1, maxDb - minDb);
    const ratio = Number.isFinite(band.db) ? Math.max(0, Math.min(1, (band.db - minDb) / span)) : 0;
    return h("div", { class: "edm-band-row", key: band.label }, [
      h("span", { class: "edm-band-label" }, band.label),
      h("span", { class: "edm-band-track" }, [h("i", { style: { width: `${Math.round(ratio * 100)}%` } })]),
      h("span", { class: "edm-band-db" }, Number.isFinite(band.db) ? `${band.db.toFixed(1)}` : "—")
    ]);
  };
  const compareRow = (result) => {
    if (!result?.input) return null;
    const analyzed = qualityText(result.input.quality);
    const playing = result.playing?.quality ? qualityText(result.playing.quality) : "";
    const same = result.sameAsPlaying;
    return h("div", { class: ["edm-compare", same ? "is-same" : "is-diff"] }, [
      h("div", { class: "edm-compare-line" }, [
        h("span", { class: "edm-compare-key" }, "本次分析"),
        h("span", { class: "edm-compare-val" }, analyzed),
        h("span", { class: "edm-compare-src" }, result.input.label || "")
      ]),
      playing ? h("div", { class: "edm-compare-line" }, [
        h("span", { class: "edm-compare-key" }, "播放器音质"),
        h("span", { class: "edm-compare-val" }, playing),
        h("span", { class: "edm-compare-src" }, same ? "与本次分析一致" : "与本次分析不同")
      ]) : h("div", { class: "edm-compare-line" }, [
        h("span", { class: "edm-compare-key" }, "播放器音质"),
        h("span", { class: "edm-compare-val" }, "未观测到"),
        h("span", { class: "edm-compare-src" }, "本轮没播放过这首；点「当前播放」可看实际音源")
      ]),
      !same && playing ? h(
        "div",
        { class: "edm-compare-note" },
        "两者不是同一档：播放器可能停在较低音质，或先拿了别的档位再降级。想听最高档请在播放器里手动切换，或直接用本插件下载那一档。"
      ) : null,
      Array.isArray(result.trail) && result.trail.length ? h(
        "div",
        { class: "edm-trail" },
        `播放链路（新→旧）：${result.trail.slice(0, 4).map((t) => `${t.stage || "?"}→${t.quality || "?"}`).join("  ")}`
      ) : null
    ]);
  };
  const screenRow = (result) => {
    if (!result?.screening) return null;
    const tone = VERDICT_TONE[result.screening.verdict] || "mute";
    return h("div", { class: ["edm-screen", `is-${tone}`] }, [
      h("span", { class: "edm-screen-badge" }, VERDICT_LABEL[result.screening.verdict] || result.screening.verdict),
      h("span", { class: "edm-screen-text" }, result.screening.note),
      result.declaredText ? h("span", { class: "edm-screen-decl" }, `声明 ${result.declaredText}`) : null
    ]);
  };
  const compareView = () => {
    const c = d.compare || {};
    if (!c.ready && !d.loading) {
      return c.error ? h("div", { class: "edm-dialog-note" }, c.error) : null;
    }
    return h("div", { class: "edm-compare-view" }, [
      c.imageUrl ? h("img", { class: "edm-spectrum-img", src: c.imageUrl, alt: "多版本对比" }) : null,
      Array.isArray(c.versions) && c.versions.length ? h("div", { class: "edm-compare-table" }, [
        h("div", { class: "edm-compare-tr head" }, [
          h("span", {}, "音质 / 结论"),
          h("span", {}, "声明"),
          h("span", {}, "体积"),
          h("span", {}, "带宽"),
          h("span", {}, "落差")
        ]),
        ...c.versions.map(
          (v) => h("div", { class: "edm-compare-tr", key: `${v.quality}-${v.relPath}` }, [
            h("span", { class: "edm-compare-quality" }, [
              v.qualityLabel || v.quality || "—",
              v.screening ? h(
                "em",
                { class: `edm-chip tone-${VERDICT_TONE[v.screening.verdict] || "mute"}`, title: v.screening.note },
                VERDICT_LABEL[v.screening.verdict] || v.screening.verdict
              ) : null
            ]),
            h("span", { class: "edm-scan-mono" }, v.declaredText || "—"),
            h("span", {}, v.bytes ? formatBytes(v.bytes) : "—"),
            h("span", {}, v.bandwidth ? `${(v.bandwidth / 1e3).toFixed(1)}k` : "—"),
            h("span", {}, v.tilt === null || v.tilt === void 0 ? "—" : `${v.tilt.toFixed(1)}`)
          ])
        )
      ]) : null,
      h(
        "div",
        { class: "edm-map-legend" },
        `所有版本共用同一条频率轴与同一个 dB 基准。${d.compare?.alignLoudness === false ? "未做响度对齐。" : "已按整段 RMS 对齐响度，避免把“更响”误读成“更好”。"}有效带宽 = 相对峰值下降不超过 50 dB 的最高频率；落差 = 16k 以上相对 1–4k 的差值。`
      )
    ]);
  };
  return defineComponent({
    name: "EchoSpectrumDialog",
    setup() {
      return () => {
        if (!d.open) return null;
        const isCompare = d.mode === "compare";
        const result = d.result;
        const bars = result?.bands?.filter((b) => Number.isFinite(b.db)) ?? [];
        const minDb = bars.length ? Math.min(...bars.map((b) => b.db)) - 2 : -80;
        const maxDb = bars.length ? Math.max(...bars.map((b) => b.db)) + 2 : 0;
        const verdict = result?.verdict;
        const isMap = d.view === "map" && hasImage();
        return h("div", { class: "edm-overlay", onClick: (e) => e.target === e.currentTarget && close() }, [
          h("div", { class: "edm-dialog edm-spectrum" }, [
            h("div", { class: "edm-dialog-head" }, [
              h("div", { class: "edm-spectrum-head-text" }, [
                h(
                  "div",
                  { class: "edm-dialog-title" },
                  isCompare ? "同曲多版本对比" : d.mode === "local" ? "音质核验" : "取流核验"
                ),
                h(
                  "div",
                  { class: "edm-dialog-sub" },
                  d.loading ? d.progress || "正在分析…" : isCompare ? "同曲多版本对比" : result ? `${result.track.title || "当前曲目"}${result.track.artist ? ` — ${result.track.artist}` : ""}` : "准备中"
                )
              ]),
              h("button", { class: "edm-btn ghost tiny", onClick: close }, "✕")
            ]),
            h("div", { class: "edm-mode-bar" }, [
              ...MODES.map(
                (m) => h(
                  "button",
                  {
                    class: ["edm-mode-btn", d.mode === m.id ? "active" : ""],
                    title: m.hint,
                    disabled: d.loading,
                    onClick: () => {
                      if (d.loading || d.mode === m.id) return;
                      d.mode = m.id;
                      if (m.id === "compare") d.view = "map";
                      void onAnalyze?.(m.id);
                    }
                  },
                  m.label
                )
              ),
              h("span", { class: "edm-mode-hint" }, MODES.find((m) => m.id === d.mode)?.hint || "")
            ]),
            h("div", { class: "edm-dialog-body" }, [
              d.loading ? h("div", { class: "edm-dialog-loading" }, [
                h("div", {}, d.progress || "正在分析…"),
                h("div", { class: "edm-bar indeterminate", style: "margin-top:10px" }, [h("i", {})])
              ]) : null,
              d.error ? h("div", { class: "edm-dialog-note" }, d.error) : null,
              !isCompare ? compareRow(result) : null,
              !isCompare ? screenRow(result) : null,
              !isCompare && result ? h("div", { class: "edm-view-bar" }, [
                h("span", { class: "edm-view-title" }, isMap ? "频谱图（强度-频率-时间）" : "分频段强度"),
                h("div", { class: "edm-view-ops" }, [
                  h("button", { class: "edm-btn tiny ghost", onClick: toggleView }, "←"),
                  h("span", { class: "edm-view-index" }, isMap ? "2 / 2" : "1 / 2"),
                  h("button", { class: "edm-btn tiny ghost", onClick: toggleView }, "→")
                ])
              ]) : null,
              isCompare ? compareView() : isMap ? h("div", { class: "edm-map-wrap" }, [
                h("img", { class: "edm-spectrum-img", src: result.imageUrl, alt: "频谱图" }),
                h(
                  "div",
                  { class: "edm-map-legend" },
                  "纵轴 0–48kHz 线性刻度，横轴为整首歌的时间（不是播放到的位置），颜色越亮能量越强。升频或截断会在某个频率处留下一条清晰的水平边界。"
                )
              ]) : bars.length ? h("div", { class: "edm-bands" }, bars.map((b) => bar(b, minDb, maxDb))) : null,
              !isCompare && verdict ? h("div", { class: ["edm-verdict", `is-${verdict.level}`] }, [
                h("div", { class: "edm-verdict-title" }, verdict.title),
                h("div", { class: "edm-verdict-detail" }, verdict.detail)
              ]) : null
            ]),
            h("div", { class: "edm-dialog-foot" }, [
              h(
                "span",
                { class: "edm-dialog-tip" },
                isCompare ? "对比基于本地文件：ffmpeg 只做解码，FFT 与上色由插件自己完成，多版本共用同一套基准。" : result?.input ? `分析对象：${result.input.label}${result.input.detail ? ` · ${result.input.detail}` : ""}` : "柱状图为各频段能量；频谱图为同一份数据的可视化。"
              ),
              h("div", { class: "edm-dialog-actions" }, [
                isCompare && d.compare?.versions?.length ? h("button", { class: "edm-btn ghost", onClick: () => onExportCompare?.(d.compare, result?.track?.title) }, "导出 CSV") : result?.imageUrl ? h("button", { class: "edm-btn ghost", onClick: () => onExportImage?.(result, result.track?.title) }, "导出图片") : null,
                h("button", { class: "edm-btn ghost", onClick: close }, "关闭")
              ])
            ])
          ])
        ]);
      };
    }
  });
}

// src/exporter.js
function triggerDownload(filename, href, revoke) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (revoke) setTimeout(() => URL.revokeObjectURL(href), 1e3);
}
function saveDataUrl(filename, dataUrl) {
  if (!dataUrl) throw new Error("没有可导出的图片");
  triggerDownload(filename, dataUrl, false);
}
function toCsv(header, rows) {
  const esc = (v) => {
    const text = String(v ?? "");
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [header.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
}
function saveCsv(filename, header, rows) {
  const blob = new Blob([`\uFEFF${toCsv(header, rows)}`], { type: "text/csv;charset=utf-8" });
  triggerDownload(filename, URL.createObjectURL(blob), true);
}
function safeName(text, fallback = "export") {
  const base = String(text || "").replace(/[\\:*?"<>|]/g, "_").trim();
  return base || fallback;
}

// src/spectrumActions.js
function createSpectrumActions({ ctx, ui, store, directories, analyzer }) {
  const readCurrentTrack = () => {
    const raw = ctx.player?.currentTrack;
    const value = raw && typeof raw === "object" && "value" in raw ? raw.value : raw;
    return value && typeof value === "object" ? value : null;
  };
  const runCompare = async (track, exactFp) => {
    ui.spectrum.mode = "compare";
    ui.spectrum.loading = true;
    ui.spectrum.error = "";
    ui.spectrum.progress = "准备中…";
    ui.spectrum.compare = { ready: false, imageUrl: "", versions: [], error: "" };
    const fp = exactFp || (track ? fingerprintOf(track) : "");
    const records = fp ? store.getMany(fp).filter((rec) => (rec.relPath || rec.rel_path) && rec.status !== "invalid") : [];
    if (records.length < 2) {
      ui.spectrum.loading = false;
      ui.spectrum.error = records.length === 1 ? "这首歌本地只有一个音质，无法对比。先用不同音质各下载一次再来。" : "这首歌在本地的记录不足两个：请先用不同音质各下载一次。";
      return;
    }
    try {
      const result = await analyzer.compareRecords(records, (message) => {
        ui.spectrum.progress = message || "分析中…";
      });
      ui.spectrum.compare = {
        ready: true,
        imageUrl: result.imageUrl,
        versions: result.versions,
        alignLoudness: result.alignLoudness,
        error: ""
      };
    } catch (error) {
      ui.spectrum.error = error?.message || "对比分析失败";
    } finally {
      ui.spectrum.loading = false;
    }
  };
  const runSpectrum = async (mode, options = {}) => {
    const target = mode || ui.spectrum.mode || "best";
    ui.spectrum.mode = target;
    ui.spectrum.loading = true;
    ui.spectrum.error = "";
    ui.spectrum.result = null;
    ui.spectrum.progress = "准备中…";
    const track = options.track || normalizeTrack(readCurrentTrack());
    if (!track) {
      ui.spectrum.loading = false;
      ui.spectrum.error = "没有正在播放的歌曲";
      return;
    }
    if (target === "compare") {
      await runCompare(track);
      return;
    }
    try {
      const result = await analyzer.analyze(
        track,
        ({ done, total, band }) => {
          ui.spectrum.progress = `分析中 ${done}/${total}${band ? ` · ${band}` : ""}`;
        },
        { mode: target, input: options.input }
      );
      ui.spectrum.result = result;
      ui.spectrum.view = "bars";
    } catch (error) {
      ui.spectrum.error = error?.message || "分析失败";
    } finally {
      ui.spectrum.loading = false;
    }
  };
  const analyzeRow = async (row) => {
    ui.spectrum.open = true;
    ui.spectrum.view = "bars";
    ui.spectrum.mode = "local";
    const dir = directories.findAvailable(row?.directory_id);
    const abs = dir && row?.rel_path ? directories.absolutePathOf(dir, row.rel_path) : "";
    if (!abs) {
      ui.spectrum.loading = false;
      ui.spectrum.result = null;
      ui.spectrum.progress = "";
      ui.spectrum.error = "找不到这条记录的保存位置：目录授权可能已失效，请重新授权目录后再试。";
      return;
    }
    const size = await fileSize(ctx, abs);
    if (!size) {
      ui.spectrum.loading = false;
      ui.spectrum.result = null;
      ui.spectrum.progress = "";
      ui.spectrum.error = `文件已不存在：${row.rel_path}。可能被移动或删除了，可以点「重新下载」重新获取。`;
      return;
    }
    await runSpectrum("local", {
      input: {
        kind: "file",
        path: abs,
        quality: row.quality || "",
        source: "local",
        label: "下载列表中的文件",
        detail: `${QUALITY_BY_ID[row.quality]?.label || row.quality || "未标注音质"} · ${formatBytes(size)}`,
        relPath: row.rel_path
      },
      track: {
        hash: row.hash,
        mixSongId: row.mix_song_id,
        albumAudioId: row.album_audio_id,
        albumId: row.album_id,
        title: row.title,
        artist: row.artist,
        album: row.album,
        duration: row.duration
      }
    });
  };
  const deleteRow = async (row, removeFile = false) => {
    if (!row?.fp) throw new Error("这条记录缺少指纹，无法删除");
    if (removeFile) {
      const dir = directories.findAvailable(row.directory_id);
      if (dir) {
        const targets = [row.rel_path, row.lyric_path].filter(Boolean);
        for (const relPath of targets) {
          try {
            await ctx.fs.deleteFile({ kind: "directory-file", directoryId: dir.id, relativePath: relPath });
          } catch (error) {
            const code = error?.code || "";
            if (code === "FILE_MISSING" || /NOT_FOUND|ENOENT/i.test(`${code} ${error?.message || ""}`)) continue;
            const name = relPath.split(/[\\/]/).pop();
            throw new Error(
              `删除文件失败（${name}）：${error?.message || code || "未知原因"}。可能正被其他程序占用；可以取消勾选「同时删除本地文件」后只移除索引。`
            );
          }
        }
      }
    }
    await store.remove(row.fp, row.quality);
  };
  const openSpectrum = async () => {
    const track = normalizeTrack(readCurrentTrack());
    if (!track) {
      ctx.toast?.info?.("先播放一首歌，再点「音质核验」");
      return;
    }
    ui.spectrum.open = true;
    ui.spectrum.view = "bars";
    ui.spectrum.compare = { ready: false, imageUrl: "", versions: [], error: "" };
    await runSpectrum(ui.spectrum.mode || "best");
  };
  const scanLibrary = async () => {
    ui.scan = { open: true, running: true, cancel: false, done: 0, total: 0, items: [], error: "" };
    const rows = (await store.list({ limit: 1e3 })).rows.filter(
      (row) => row.rel_path && row.status !== "invalid"
    );
    ui.scan.total = rows.length;
    if (!rows.length) {
      ui.scan.running = false;
      ui.scan.error = "索引里还没有可核验的文件，先下载几首吧。";
      return;
    }
    for (const row of rows) {
      if (ui.scan.cancel) break;
      const dir = directories.findAvailable(row.directory_id);
      const abs = dir ? directories.absolutePathOf(dir, row.rel_path) : "";
      const base = {
        title: row.title || "未知歌曲",
        quality: row.quality,
        relPath: row.rel_path,
        bytes: Number(row.bytes || 0)
      };
      try {
        if (!abs) throw new Error("目录授权已失效");
        const info = await analyzer.inspectFile({ path: abs, quality: row.quality, duration: row.duration });
        ui.scan.items.push({
          ...base,
          ok: true,
          declaredText: info.declaredText,
          verdict: info.screening.verdict,
          verdictLabel: VERDICT_LABEL[info.screening.verdict] || info.screening.verdict,
          note: info.screening.note,
          bandwidth: info.summary.bandwidth,
          cacheHit: info.cacheHit
        });
      } catch (error) {
        ui.scan.items.push({ ...base, ok: false, error: error?.message || String(error) });
      }
      ui.scan.done += 1;
    }
    ui.scan.running = false;
  };
  const exportActions = {
    exportImage(result, title) {
      try {
        saveDataUrl(`${safeName(title)}-频谱.png`, result?.imageUrl);
        ctx.toast?.success?.("图片已保存到下载目录");
      } catch (error) {
        ctx.toast?.warning?.(error?.message || "导出失败");
      }
    },
    exportCompare(compare, title) {
      const versions = compare?.versions || [];
      if (!versions.length) return;
      saveCsv(
        `${safeName(title)}-对比.csv`,
        ["音质", "体积(MB)", "声明规格", "筛查结论", "有效带宽(kHz)", "高频落差(dB)", "响度补偿(dB)", "文件"],
        versions.map((v) => [
          v.qualityLabel || v.quality,
          (v.bytes / 1048576).toFixed(1),
          v.declaredText || "未知",
          VERDICT_LABEL[v.screening?.verdict] || "—",
          (v.bandwidth / 1e3).toFixed(1),
          v.tilt === null || v.tilt === void 0 ? "" : v.tilt.toFixed(1),
          (v.loudnessShift || 0).toFixed(1),
          v.relPath || ""
        ])
      );
    },
    exportScan() {
      const items = ui.scan?.items || [];
      if (!items.length) return;
      saveCsv(
        "全库核验.csv",
        ["歌曲", "音质", "体积(MB)", "声明规格", "筛查结论", "有效带宽(kHz)", "说明", "文件"],
        items.map((it) => [
          it.title,
          QUALITY_BY_ID[it.quality]?.label || it.quality || "",
          (it.bytes / 1048576).toFixed(1),
          it.declaredText || "",
          it.ok ? VERDICT_LABEL[it.verdict] || it.verdict : "无法分析",
          it.ok ? (it.bandwidth / 1e3).toFixed(1) : "",
          it.ok ? it.note : it.error,
          it.relPath
        ])
      );
    }
  };
  return {
    ...exportActions,
    openSpectrum,
    scanLibrary,
    closeScan: () => {
      ui.scan.open = false;
      ui.scan.cancel = true;
    },
    analyzeSpectrum: runSpectrum,
    analyzeRow,
    deleteRow,
    compareRow: async (row) => {
      ui.spectrum.open = true;
      ui.spectrum.view = "map";
      ui.spectrum.error = "";
      await runCompare(
        {
          hash: row.hash,
          mixSongId: row.mix_song_id,
          albumAudioId: row.album_audio_id,
          albumId: row.album_id,
          title: row.title,
          artist: row.artist,
          album: row.album,
          duration: row.duration
        },
        row.fp
      );
    },
    openRowDelete(row) {
      ui.rowDelete.row = row;
      ui.rowDelete.removeFile = false;
      ui.rowDelete.error = "";
      ui.rowDelete.busy = false;
      ui.rowDelete.open = true;
    }
  };
}

// src/ui/DeleteDialog.jsx
function qualityText2(id) {
  const key = String(id || "");
  if (!key) return "未标注";
  const meta = QUALITY_BY_ID[key];
  return meta ? `${meta.label} · ${meta.short}` : key;
}
function createDeleteDialog({ ctx, ui, actions }) {
  const vue = getVue();
  const { defineComponent } = vue;
  const d = ui.rowDelete;
  const close = () => {
    if (d.busy) return;
    d.open = false;
    d.row = null;
    d.removeFile = false;
    d.error = "";
  };
  const submit = async () => {
    if (d.busy || !d.row) return;
    d.busy = true;
    d.error = "";
    try {
      await actions.deleteRow(d.row, d.removeFile);
      d.open = false;
      d.row = null;
      d.removeFile = false;
    } catch (error) {
      d.error = error?.message || String(error);
    } finally {
      d.busy = false;
    }
  };
  return defineComponent({
    name: "EchoDeleteDialog",
    setup() {
      return () => {
        if (!d.open || !d.row) return null;
        const row = d.row;
        const hasFile = Boolean(row.rel_path);
        const hasLyric = Boolean(row.lyric_path);
        return h("div", { class: "edm-overlay", onClick: (e) => e.target === e.currentTarget && close() }, [
          h("div", { class: "edm-dialog edm-delete-dialog" }, [
            h("div", { class: "edm-dialog-head" }, [
              h("div", {}, [
                h("div", { class: "edm-dialog-title" }, "删除这条下载记录"),
                h("div", { class: "edm-dialog-sub" }, row.title || "未命名")
              ]),
              h("button", { class: "edm-btn ghost tiny", onClick: close }, "✕")
            ]),
            h("div", { class: "edm-dialog-body" }, [
              h("div", { class: "edm-delete-meta" }, [
                h("span", {}, qualityText2(row.quality)),
                h("span", {}, row.bytes ? formatBytes(row.bytes) : "大小未知"),
                h("span", { class: "edm-delete-path" }, row.rel_path || "（无文件路径）")
              ]),
              h(
                "label",
                { class: ["edm-check", !hasFile ? "disabled" : ""] },
                [
                  h("input", {
                    type: "checkbox",
                    checked: d.removeFile,
                    disabled: !hasFile || d.busy,
                    onChange: (e) => {
                      d.removeFile = Boolean(e.target.checked);
                    }
                  }),
                  h("span", {}, "同时删除本地文件")
                ]
              ),
              h(
                "p",
                { class: "edm-delete-hint" },
                d.removeFile ? `将删除磁盘上的文件${hasLyric ? "，以及同时保存的歌词文件（.lrc）" : ""}。此操作不可撤销，文件不进回收站。` : "只移除索引，磁盘文件保留。下次下载同一音质时会重新落到同一个文件名，这条记录会再次出现。"
              ),
              d.error ? h("div", { class: "edm-dialog-note" }, d.error) : null
            ]),
            h("div", { class: "edm-dialog-foot" }, [
              h("span", { class: "edm-dialog-tip" }, "按音质分别管理：删掉一个音质不影响同一首歌的其他音质。"),
              h("div", { class: "edm-dialog-actions" }, [
                h("button", { class: "edm-btn ghost", onClick: close, disabled: d.busy }, "取消"),
                h(
                  "button",
                  {
                    class: ["edm-btn", d.removeFile ? "danger" : ""],
                    disabled: d.busy,
                    onClick: submit
                  },
                  d.busy ? "处理中…" : d.removeFile ? "删除文件并移除记录" : "移除索引"
                )
              ])
            ])
          ])
        ]);
      };
    }
  });
}

// src/ui/ScanDialog.jsx
function createScanDialog({ ctx, ui, actions }) {
  const vue = getVue();
  const { defineComponent } = vue;
  const s = ui.scan;
  const close = () => {
    s.open = false;
    s.cancel = true;
  };
  return defineComponent({
    name: "EchoScanDialog",
    setup() {
      return () => {
        if (!s.open) return null;
        const items = s.items || [];
        const flagged = items.filter((i) => i.ok && (i.verdict === "upsampled" || i.verdict === "lossy")).length;
        const percent = s.total ? Math.round(s.done / s.total * 100) : 0;
        return h("div", { class: "edm-overlay", onClick: (e) => e.target === e.currentTarget && close() }, [
          h("div", { class: "edm-dialog edm-scan" }, [
            h("div", { class: "edm-dialog-head" }, [
              h("div", {}, [
                h("div", { class: "edm-dialog-title" }, "全库核验"),
                h("div", { class: "edm-dialog-sub" }, s.running ? `进行中 ${s.done}/${s.total}` : `已完成 ${s.done}/${s.total}`)
              ]),
              h("button", { class: "edm-btn ghost tiny", onClick: close }, "✕")
            ]),
            h("div", { class: "edm-dialog-body" }, [
              s.running ? h("div", { class: "edm-bar", style: "margin-bottom:10px" }, [h("i", { style: `width:${percent}%` })]) : null,
              s.error ? h("div", { class: "edm-dialog-note" }, s.error) : null,
              items.length ? h("div", { class: "edm-scan-summary" }, [
                h("span", {}, `共 ${items.length} 个文件`),
                h("span", { class: flagged ? "edm-scan-flag" : "" }, `可疑 ${flagged} 个`)
              ]) : null,
              items.length ? h("div", { class: "edm-compare-table edm-scan-table" }, [
                h("div", { class: "edm-compare-tr head" }, [
                  h("span", {}, "歌曲"),
                  h("span", {}, "声明"),
                  h("span", {}, "结论"),
                  h("span", {}, "带宽")
                ]),
                ...items.map(
                  (it) => h(
                    "div",
                    { class: "edm-compare-tr", key: `${it.relPath}` },
                    [
                      h("span", { class: "edm-compare-quality", title: it.relPath }, [
                        it.title,
                        h("em", { class: "edm-scan-quality" }, ` ${it.quality || ""}`)
                      ]),
                      h("span", { class: "edm-scan-mono" }, it.declaredText || "—"),
                      it.ok ? h("span", { class: `edm-chip tone-${VERDICT_TONE[it.verdict] || "mute"}`, title: it.note }, VERDICT_LABEL[it.verdict] || it.verdict) : h("span", { class: "edm-chip tone-danger", title: it.error }, "无法分析"),
                      h("span", { class: "edm-scan-mono" }, it.ok && it.bandwidth ? `${(it.bandwidth / 1e3).toFixed(1)}k` : "—")
                    ]
                  )
                )
              ]) : null
            ]),
            h("div", { class: "edm-dialog-foot" }, [
              h("span", { class: "edm-dialog-tip" }, "结论基于频谱断崖与声明规格，「疑似」不等于证据，需结合来源判断。"),
              h("div", { class: "edm-dialog-actions" }, [
                items.length ? h("button", { class: "edm-btn ghost", onClick: () => actions.exportScan() }, "导出 CSV") : null,
                s.running ? h("button", { class: "edm-btn ghost danger", onClick: close }, "中止") : h("button", { class: "edm-btn", onClick: close }, "关闭")
              ])
            ])
          ])
        ]);
      };
    }
  });
}

// src/index.js
var runtime = null;
async function activate(ctx) {
  setVue(ctx.vue);
  const ui = createUIState();
  const settingsStore = new SettingsStore(ctx);
  await settingsStore.load();
  const store = new DownloadStore(ctx);
  try {
    await store.init();
  } catch (error) {
    console.error("[echo-download] 索引库初始化失败", error);
    ctx.toast?.danger?.("下载索引初始化失败，去重与失效检测将不可用");
  }
  const directories = new DirectoryManager(
    ctx,
    () => settingsStore.get(),
    (patch) => settingsStore.save(patch)
  );
  await directories.refresh();
  const resolver = new SourceResolver(ctx, () => settingsStore.get());
  const transcoder = new Transcoder(ctx);
  await transcoder.detect();
  const observer = new SourceObserver(ctx);
  try {
    ctx.player?.audioSource?.register(observer.options);
  } catch (error) {
    console.warn("[echo-download] 音源观察器注册失败（不影响下载）", error?.message || error);
  }
  const analyzer = new SpectrumAnalyzer({
    ctx,
    transcoder,
    directories,
    store,
    observer,
    resolver,
    getSettings: () => settingsStore.get()
  });
  const manager = new DownloadManager({
    ctx,
    store,
    resolver,
    transcoder,
    directories,
    observer,
    getSettings: () => settingsStore.get()
  });
  if (transcoder.available) {
    ui.ffmpeg = { available: true, checked: true };
  }
  const openDownloadsPage = () => {
    try {
      ctx.router.push(`/main/plugin/${ctx.id}/downloads`);
    } catch (error) {
      ctx.toast?.warning?.("请从侧边栏「下载管理」打开");
    }
  };
  const openSettings = () => {
    try {
      ctx.router.push(`/main/plugin/${ctx.id}/downloads`);
      ctx.toast?.info?.("已打开下载管理，点右上角「下载设置」");
    } catch {
      ctx.toast?.info?.("请从侧边栏打开「下载管理」，点右上角「下载设置」");
    }
  };
  const openExternal = (url) => {
    try {
      window.open(url, "_blank");
    } catch {
      ctx.toast?.info?.(url);
    }
  };
  const spectrumActions = createSpectrumActions({ ctx, ui, store, directories, analyzer });
  const actions = {
    ...spectrumActions,
    async pickDirectory() {
      return directories.pick({ purpose: "保存下载的音乐", makeDefault: true });
    },
    openSettings,
    openDownloadsPage,
    /** 把当前播放队列整队加入下载队列（批量下载入口） */
    async importQueue() {
      const songs = safeQueueSongs(ctx);
      if (!songs.length) {
        ctx.toast?.info?.("当前播放队列为空");
        return 0;
      }
      return this.openBatchDialog(songs, `播放队列 ${songs.length} 首`);
    },
    /** 打开批量下载对话框（原生批量操作栏、播放队列导入共用） */
    async openBatchDialog(songs, scopeLabel = "") {
      const tracks = (Array.isArray(songs) ? songs : []).map((song) => normalizeTrack(song)).filter(Boolean);
      if (!tracks.length) {
        ctx.toast?.warning?.("没有可下载的歌曲（可能缺少 hash）");
        return 0;
      }
      const settings = settingsStore.get();
      ui.dialog.mode = "batch";
      ui.dialog.song = null;
      ui.dialog.songs = tracks;
      ui.dialog.count = tracks.length;
      ui.dialog.scopeLabel = scopeLabel || `共 ${tracks.length} 首`;
      ui.dialog.selectedQuality = settings.priority?.[0] || "high";
      ui.dialog.qualities = QUALITIES.map((q) => ({ id: q.id, label: q.label, short: q.short, exists: true, size: 0, ext: "" }));
      ui.dialog.directoryId = settings.lastDirectoryId || settings.directoryId || "";
      ui.dialog.directoryName = settings.lastDirectoryName || settings.directoryName || "";
      ui.dialog.note = "";
      ui.dialog.busy = false;
      ui.dialog.open = true;
      return tracks.length;
    },
    /** 批量入队：超出本地队列的部分自动排队续投 */
    async startBatchDownload(songs, quality, directoryId) {
      const tracks = (Array.isArray(songs) ? songs : []).map((song) => normalizeTrack(song)).filter(Boolean);
      if (!tracks.length) throw new Error("没有可下载的歌曲");
      const result = manager.enqueueMany(tracks, { source: "manual", quality, directoryId });
      const parts = [`已加入 ${result.created.length} 首`];
      if (result.queuedLater) parts.push(`另有 ${result.queuedLater} 首排队待投递`);
      ctx.toast?.success?.(parts.join("，"));
      return result;
    },
    fallbackQualities() {
      return QUALITIES.map((q) => ({ id: q.id, label: q.label, short: q.short, exists: true, size: 0, ext: "" }));
    },
    async confirm({ title, message, confirmText = "确定" }) {
      try {
        const ok = window.confirm(`${title}

${message}`);
        return ok;
      } catch {
        return true;
      }
    },
    async checkFfmpeg(force = false) {
      const path = await transcoder.detect(force);
      ui.ffmpeg = {
        available: Boolean(path),
        checked: true,
        // 失败时把探测过程一并带出，用户能直接看到卡在哪一步，而不是只有一句"未安装"
        reason: path ? "" : transcoder.detectReason
      };
      return ui.ffmpeg;
    },
    openFfmpegHelp() {
      openExternal("https://github.com/BtbN/FFmpeg-Builds/releases");
    },
    async startManualDownload(song, quality, directoryId) {
      const track = normalizeTrack(song) || song;
      const job = manager.enqueue(track, { source: "manual", quality, directoryId });
      if (!job) throw new Error("这首歌缺少必要的标识，无法下载");
      ctx.toast?.success?.(`已加入下载队列：${job.title}`);
      return job;
    },
    ui
  };
  const deps = { ctx, manager, store, directories, settingsStore, resolver, transcoder, ui, actions };
  const settingsComponent = withErrorBoundary(createSettingsPage(deps), "下载设置");
  deps.settingsComponent = settingsComponent;
  ctx.ui.addPage({
    id: "downloads",
    title: "下载管理",
    icon: "tabler:download",
    order: 60,
    component: withErrorBoundary(createDownloadPage(deps), "下载页"),
    sidebar: { section: "plugins", sectionTitle: "插件", order: 60 }
  });
  ctx.ui.settings.define({
    title: "下载设置",
    description: "下载目录、优先音质、自动下载与格式转换",
    component: settingsComponent
  });
  ctx.ui.teleport(createDownloadDialog(deps), { id: "edm-dialog" });
  const openDialog = async (song) => {
    const track = normalizeTrack(song);
    if (!track) {
      ctx.toast?.warning?.("这首歌缺少 hash，无法下载");
      return;
    }
    const settings = settingsStore.get();
    ui.dialog.mode = "single";
    ui.dialog.songs = [];
    ui.dialog.count = 1;
    ui.dialog.scopeLabel = "";
    ui.dialog.song = track;
    ui.dialog.directoryId = settings.lastDirectoryId || settings.directoryId || "";
    ui.dialog.open = true;
  };
  ctx.ui.addSongContextMenuItem({
    id: "edm-download",
    label: "下载到本地…",
    order: 300,
    onSelect: openDialog
  });
  ctx.ui.addSongContextMenuItem({
    id: "edm-download-quick",
    label: "按默认音质加入下载队列",
    order: 301,
    onSelect: (song) => {
      const track = normalizeTrack(song);
      if (!track) {
        ctx.toast?.warning?.("这首歌缺少 hash，无法下载");
        return;
      }
      try {
        const job = manager.enqueue(track, { source: "manual" });
        if (job) ctx.toast?.success?.(`已加入下载队列：${job.title}`);
      } catch (error) {
        ctx.toast?.danger?.(error?.message || "加入队列失败");
      }
    }
  });
  ctx.ui.playerbar.register({
    id: "edm-open",
    title: "下载管理",
    icon: "tabler:download",
    defaultPlacement: "more",
    onClick: openDownloadsPage
  });
  ctx.ui.playerbar.register({
    id: "edm-spectrum",
    title: "音质核验",
    icon: "tabler:wave-sine",
    defaultPlacement: "right",
    onClick: () => spectrumActions.openSpectrum()
  });
  ctx.ui.teleport(
    createSpectrumDialog({
      ctx,
      ui,
      analyzer,
      onAnalyze: spectrumActions.analyzeSpectrum,
      onExportImage: spectrumActions.exportImage,
      onExportCompare: spectrumActions.exportCompare
    }),
    {
      id: "edm-spectrum-dialog"
    }
  );
  ctx.ui.teleport(createDeleteDialog({ ctx, ui, actions }), { id: "edm-delete-dialog" });
  ctx.ui.teleport(createScanDialog({ ctx, ui, actions }), { id: "edm-scan-dialog" });
  const batchBridge = new BatchActionBridge({ ctx, ui, actions });
  try {
    batchBridge.start();
  } catch (error) {
    console.warn("[echo-download] 批量操作栏接入失败", error?.message || error);
  }
  ctx.dispose?.(() => {
    try {
      batchBridge.stop();
    } catch {
    }
  });
  const seenAt = /* @__PURE__ */ new Map();
  const offTrackChange = ctx.events.onTrackChange((track) => {
    try {
      const settings = settingsStore.get();
      if (settings.autoMode !== "play") return;
      const song = normalizeTrack(track);
      if (!song) return;
      const now = Date.now();
      const last = seenAt.get(song.hash || song.mixSongId);
      if (last && now - last < (settings.autoDebounceMs || 5e3)) return;
      seenAt.set(song.hash || song.mixSongId, now);
      if (seenAt.size > 500) seenAt.clear();
      const job = manager.enqueue(song, { source: "auto" });
      if (job && job.status === "queued") {
        ctx.toast?.info?.(`已加入下载队列：${job.title}`);
      }
    } catch (error) {
      console.warn("[echo-download] 自动下载跳过", error?.message || error);
    }
  });
  ctx.dispose?.(() => {
    try {
      offTrackChange?.();
    } catch {
    }
  });
  runtime = { manager, store, directories, settingsStore, resolver, transcoder, ui, observer, batchBridge, analyzer, actions };
  const target = await directories.resolveTarget();
  if (!target) {
    ctx.toast?.info?.("下载插件已启用，请先在「下载管理」中选择保存目录");
  } else if (!transcoder.available && settingsStore.get().outputFormat !== "native") {
    ctx.toast?.warning?.("当前格式需要 FFmpeg，已临时按原始格式保存");
  }
  await writeActivationRecord(ctx, {
    at: (/* @__PURE__ */ new Date()).toISOString(),
    version: ctx.manifest?.version || "",
    echoMusicVersion: ctx.electron?.appVersion || "",
    directory: target ? { id: target.id, name: target.name, path: target.displayPath } : null,
    ffmpeg: transcoder.available,
    indexed: store.countCache,
    autoMode: settingsStore.get().autoMode,
    priority: settingsStore.get().priority,
    observed: observer.snapshot()
  });
  console.info(`[${PLUGIN_ID}] activated`, {
    directory: target?.name ?? null,
    ffmpeg: transcoder.available,
    autoMode: settingsStore.get().autoMode
  });
}
function withErrorBoundary(component, label) {
  const vue = getVue();
  const { defineComponent, ref, onErrorCaptured } = vue;
  return defineComponent({
    name: `EdmBoundary${label}`,
    setup() {
      const message = ref("");
      onErrorCaptured((error) => {
        message.value = String(error?.message || error || "未知错误");
        console.error(`[echo-download] ${label}渲染异常`, error);
        return false;
      });
      return () => message.value ? h("div", { class: "edm-page" }, [
        h("div", { class: "edm-empty" }, [
          h("div", { class: "edm-empty-title" }, `${label}渲染出错`),
          h("div", { class: "edm-empty-desc" }, message.value),
          h("div", { class: "edm-empty-desc" }, "可在插件管理中停用后重新启用；若持续出现请把此信息反馈给作者。")
        ])
      ]) : h(component);
    }
  });
}
function safeQueueSongs(ctx) {
  try {
    const list = ctx.playlist?.getQueueSongs?.() ?? ctx.playlist?.getQueueSongs?.(null) ?? [];
    if (Array.isArray(list)) return list;
    if (Array.isArray(list?.songs)) return list.songs;
    const store = ctx.playlist?.activeQueue?.songs;
    return Array.isArray(store) ? store : [];
  } catch (error) {
    console.warn("[echo-download] 读取播放队列失败", error?.message || error);
    return [];
  }
}
async function writeActivationRecord(ctx, payload) {
  try {
    const body = new TextEncoder().encode(JSON.stringify(payload, null, 2));
    await ctx.fs.writeFile(".last-activation.json", body, { overwrite: true });
  } catch {
  }
}
async function deactivate(ctx) {
  try {
    await runtime?.manager?.stop();
  } catch (error) {
    console.warn("[echo-download] 停止下载失败", error?.message || error);
  }
  try {
    await runtime?.store?.close();
  } catch (error) {
    console.warn("[echo-download] 关闭索引库失败", error?.message || error);
  }
  runtime = null;
}
function getRuntime() {
  return runtime;
}
export {
  activate,
  deactivate,
  getRuntime
};
