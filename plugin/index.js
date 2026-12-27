var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/@eshaz/web-worker/cjs/browser.js
var require_browser = __commonJS({
  "node_modules/@eshaz/web-worker/cjs/browser.js"(exports, module) {
    module.exports = Worker;
  }
});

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
  /** 记忆最近一次选择的音质（批量/单曲弹窗默认勾选） */
  lastQuality: "",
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
  const version2 = Number(out.schemaVersion ?? 1);
  if (version2 < CURRENT_SCHEMA) {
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
  out.lastQuality = typeof out.lastQuality === "string" && QUALITY_BY_ID[out.lastQuality] ? out.lastQuality : "";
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
  },
  {
    // v3：在线匹配结果（歌手 / 专辑 / 封面 / 歌词），按指纹存一份，同一首歌的不同音质共用
    version: 3,
    sql: `
      CREATE TABLE IF NOT EXISTS matches (
        fp          TEXT PRIMARY KEY,
        data        TEXT,
        updated_at  INTEGER
      );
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
    this.matchCache = /* @__PURE__ */ new Map();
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
    await this.reloadMatches();
    return this;
  }
  async reloadMatches() {
    this.matchCache.clear();
    if (!this.ready) return 0;
    try {
      const rows = rowsOf(await this.db.all(`SELECT fp, data FROM matches`, [], { limit: 5e3 }));
      for (const row of rows) {
        if (!row?.fp || !row?.data) continue;
        try {
          const parsed = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
          if (parsed && typeof parsed === "object") this.matchCache.set(String(row.fp), parsed);
        } catch {
        }
      }
    } catch (error) {
      console.warn("[echo-download] 读取匹配信息失败", error?.message || error);
    }
    return this.matchCache.size;
  }
  getMatch(fp) {
    const key = String(fp ?? "");
    return key ? this.matchCache.get(key) || null : null;
  }
  async setMatch(fp, match) {
    const key = String(fp ?? "");
    if (!key) return null;
    if (!match) {
      this.matchCache.delete(key);
      if (this.ready) {
        try {
          await this.db.run(`DELETE FROM matches WHERE fp = ?`, [key]);
        } catch {
        }
      }
      return null;
    }
    const value = { ...match, fp: key };
    this.matchCache.set(key, value);
    if (this.ready) {
      assertOk(
        await this.db.run(
          `INSERT INTO matches (fp, data, updated_at) VALUES (?,?,?)
           ON CONFLICT(fp) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
          [key, JSON.stringify(value), Date.now()]
        ),
        "保存匹配信息"
      );
    }
    return value;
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
    for (const row of rows) {
      const fp = String(row.fp ?? "");
      if (fp && this.matchCache.has(fp)) row.match = this.matchCache.get(fp);
    }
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
function toBytes(data3) {
  if (!data3) return null;
  if (data3 instanceof Uint8Array) return data3;
  if (data3 instanceof ArrayBuffer) return new Uint8Array(data3);
  if (ArrayBuffer.isView(data3)) return new Uint8Array(data3.buffer, data3.byteOffset, data3.byteLength);
  if (Array.isArray(data3)) return Uint8Array.from(data3);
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
function toUint8(data3) {
  if (data3 instanceof Uint8Array) return data3;
  if (data3 instanceof ArrayBuffer) return new Uint8Array(data3);
  if (ArrayBuffer.isView(data3)) return new Uint8Array(data3.buffer, data3.byteOffset, data3.byteLength);
  if (Array.isArray(data3)) return Uint8Array.from(data3);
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
  const total2 = chunks.reduce((n, c) => n + c.byteLength, 0);
  const merged = new Uint8Array(total2);
  let at = 0;
  for (const c of chunks) {
    merged.set(c, at);
    at += c.byteLength;
  }
  const digest = await crypto.subtle.digest("SHA-256", merged);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function verifyFile(ctx, record, { mode: mode2 = "quick" } = {}) {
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
  if (mode2 === "deep" && record.sha256) {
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
    cover: track.cover || track.coverUrl || "",
    // 本地曲目/已下载曲目在播放页核验时需要这些字段：
    // filePath/audioUrl 用来定位正在播放的本地文件，edm* 是插件播放已下载文件时带上的原曲身份。
    filePath: String(track.filePath || track.localPath || "").trim(),
    audioUrl: String(track.audioUrl || "").trim(),
    source: String(track.source || ""),
    localTrack: Boolean(track.localTrack),
    edmSourceHash: String(track.edmSourceHash || track.originalHash || "").trim().toLowerCase(),
    edmMixSongId: track.edmMixSongId ?? null,
    edmAlbumAudioId: track.edmAlbumAudioId ?? null,
    edmAlbumId: track.edmAlbumId ?? null,
    edmQuality: String(track.edmQuality || ""),
    edmRelPath: String(track.edmRelPath || "")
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
function createSpectrogramAccumulator({ columns, fftSize, sampleRate: sampleRate2, totalSamples: totalSamples3, floorDb = -110 }) {
  const cols = Math.max(8, columns);
  const n = fftSize;
  const bins = n >> 1;
  const db = new Float32Array(cols * bins);
  const win = hann(n);
  const usable = Math.max(0, totalSamples3);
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
      let data3 = buf;
      let base = bufStart;
      if (carry.length) {
        data3 = new Float32Array(carry.length + buf.length);
        data3.set(carry, 0);
        data3.set(buf, carry.length);
        base = carryStart;
      }
      while (next < cols && starts[next] + n <= base + data3.length) {
        compute(starts[next], data3, base);
        next += 1;
      }
      const keepFrom = Math.max(base, base + data3.length - (n - 1));
      const keepTo = base + data3.length;
      if (keepTo > keepFrom) {
        carry = data3.slice(keepFrom - base, keepTo - base);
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
        sampleRate: sampleRate2,
        fftSize: n,
        peak,
        floorDb,
        refDb: peak,
        seconds: usable / sampleRate2,
        binHz: sampleRate2 / 2 / bins,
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
  const bands2 = COMPARE_BANDS.map((b) => ({ ...b, db: bandLevel(spectro, b.f, b.w) }));
  const mid = bands2.filter((b) => b.f <= 4e3 && Number.isFinite(b.db)).map((b) => b.db);
  const high = bands2.filter((b) => b.f >= 16e3 && Number.isFinite(b.db)).map((b) => b.db);
  const avg = (list) => list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
  const tilt = mid.length && high.length ? avg(high) - avg(mid) : null;
  return {
    bands: bands2,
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

// node_modules/simple-yenc/dist/esm.js
var t = (t2, n = 4294967295, e2 = 79764919) => {
  const r = new Int32Array(256);
  let o, s, i, c = n;
  for (o = 0; o < 256; o++) {
    for (i = o << 24, s = 8; s > 0; --s) i = 2147483648 & i ? i << 1 ^ e2 : i << 1;
    r[o] = i;
  }
  for (o = 0; o < t2.length; o++) c = c << 8 ^ r[255 & (c >> 24 ^ t2[o])];
  return c;
};
var e = (n, e2 = t) => {
  const r = (t2) => new Uint8Array(t2.length / 2).map(((n2, e3) => parseInt(t2.substring(2 * e3, 2 * (e3 + 1)), 16))), o = (t2) => r(t2)[0], s = /* @__PURE__ */ new Map();
  [, 8364, , 8218, 402, 8222, 8230, 8224, 8225, 710, 8240, 352, 8249, 338, , 381, , , 8216, 8217, 8220, 8221, 8226, 8211, 8212, 732, 8482, 353, 8250, 339, , 382, 376].forEach(((t2, n2) => s.set(t2, n2)));
  const i = new Uint8Array(n.length);
  let c, a, l, f = false, g = 0, h2 = 42, p = n.length > 13 && "dynEncode" === n.substring(0, 9), u = 0;
  p && (u = 11, a = o(n.substring(9, u)), a <= 1 && (u += 2, h2 = o(n.substring(11, u))), 1 === a && (u += 8, l = ((t2) => new DataView(r(t2).buffer).getInt32(0, true))(n.substring(13, u))));
  const d = 256 - h2;
  for (let t2 = u; t2 < n.length; t2++) if (c = n.charCodeAt(t2), 61 !== c || f) {
    if (92 === c && t2 < n.length - 5 && p) {
      const e3 = n.charCodeAt(t2 + 1);
      117 !== e3 && 85 !== e3 || (c = parseInt(n.substring(t2 + 2, t2 + 6), 16), t2 += 5);
    }
    if (c > 255) {
      const t3 = s.get(c);
      t3 && (c = t3 + 127);
    }
    f && (f = false, c -= 64), i[g++] = c < h2 && c > 0 ? c + d : c - h2;
  } else f = true;
  const m = i.subarray(0, g);
  if (p && 1 === a) {
    const t2 = e2(m);
    if (t2 !== l) {
      const n2 = "Decode failed crc32 validation";
      throw console.error("`simple-yenc`\n", n2 + "\n", "Expected: " + l + "; Got: " + t2 + "\n", "Visit https://github.com/eshaz/simple-yenc for more information"), Error(n2);
    }
  }
  return m;
};

// node_modules/@wasm-audio-decoders/common/src/WASMAudioDecoderCommon.js
function WASMAudioDecoderCommon() {
  const uint8Array2 = Uint8Array;
  const float32Array = Float32Array;
  if (!WASMAudioDecoderCommon.modules) {
    Object.defineProperties(WASMAudioDecoderCommon, {
      modules: {
        value: /* @__PURE__ */ new WeakMap()
      },
      setModule: {
        value(Ref, module) {
          WASMAudioDecoderCommon.modules.set(Ref, Promise.resolve(module));
        }
      },
      getModule: {
        value(Ref, wasmString) {
          let module = WASMAudioDecoderCommon.modules.get(Ref);
          if (!module) {
            if (!wasmString) {
              wasmString = Ref.wasm;
              module = WASMAudioDecoderCommon.inflateDynEncodeString(
                wasmString
              ).then((data3) => WebAssembly.compile(data3));
            } else {
              module = WebAssembly.compile(e(wasmString));
            }
            WASMAudioDecoderCommon.modules.set(Ref, module);
          }
          return module;
        }
      },
      concatFloat32: {
        value(buffers, length2) {
          let ret = new float32Array(length2), i = 0, offset = 0;
          while (i < buffers.length) {
            ret.set(buffers[i], offset);
            offset += buffers[i++].length;
          }
          return ret;
        }
      },
      getDecodedAudio: {
        value: (errors, channelData, samplesDecoded, sampleRate2, bitDepth2) => ({
          errors,
          channelData,
          samplesDecoded,
          sampleRate: sampleRate2,
          bitDepth: bitDepth2
        })
      },
      getDecodedAudioMultiChannel: {
        value(errors, input, channelsDecoded, samplesDecoded, sampleRate2, bitDepth2) {
          let channelData = [], i, j;
          for (i = 0; i < channelsDecoded; i++) {
            const channel2 = [];
            for (j = 0; j < input.length; ) channel2.push(input[j++][i] || []);
            channelData.push(
              WASMAudioDecoderCommon.concatFloat32(channel2, samplesDecoded)
            );
          }
          return WASMAudioDecoderCommon.getDecodedAudio(
            errors,
            channelData,
            samplesDecoded,
            sampleRate2,
            bitDepth2
          );
        }
      },
      /*
       ******************
       * Compression Code
       ******************
       */
      inflateDynEncodeString: {
        value(source) {
          source = e(source);
          return new Promise((resolve) => {
            const puffString = String.raw`dynEncode012804c7886d()((()>+*§§)§,§§§§)§+§§§)§+.-()(*)-+)(.7*§)i¸¸,3§(i¸¸,3/G+.¡*(,(,3+)2å:-),§H(P*DI*H(P*@I++hH)H*r,hH(H(P*<J,i)^*<H,H(P*4U((I-H(H*i0J,^*DH+H-H*I+H,I*4)33H(H*H)^*DH(H+H)^*@H+i§H)i§3æ*).§K(iHI/+§H,iHn,§H+i(H+i(rCJ0I,H*I-+hH,,hH(H-V)(i)J.H.W)(i)c)(H,i)I,H-i*I-4)33i(I.*hH(V)(H+n5(H(i*I-i(I,i)I.+hH,i*J+iHn,hi(I-i*I,+hH,H/H-c)(H,iFn,hi(I,+hH,H0n5-H*V)(J(,hH/H(i)J(H(V)(J(i)c)(H)H(i)H,c)(3H*i*I*H,i)I,4(3(-H(H,W)(H-I-H,i*I,4)3(3(3H,H-I1H+I,H.i)H1V)(J.i(v5(33H.-H(H,i(c)(H,i*I,4)333)-§i*I*+§H*iHn,hi73H,H(i)8(H+J+H)P*(H*V)(J-r,§H)P*,H.i)H+H,i)V)(-H*i*I*H+i)I+H-H.I.H,H-i)I,4)333Ã+)-§iø7i(^*(iü7I,*h+hH+iDn,h*hilI+i)I,+hH+,hH+iô7H,c)(i)H+i´8W)(H,I,H+i*I+4)-+hH(H)8*J-i(p5.*h*h*hH-i')u,hH(P*(J+,hH(P*0J,H(P*,n50H+H,H-b((3H(P*0i)I.4)3H-i¨*n5*H-iÅ*s,hi73H-i)J+V)&+I,H(H+V)æ,8(I.H(H*8*J-i(p51H-i)J+i¸7V)(H(H+iø7V)(8(J/H(P*0J+s,hi73H+H,H.J,I.H(P*(m5(H.H(P*,s5.+hH,m5*H(P*(J.H+H.H+H/U((b((H(H(P*0i)J+^*0H,i)I,4(3(3H(H.^*03H-i¨*o5)33i(73(3(3-H,H+i)c)(H,i*I,H+i)I+4)33i)I-3H-3!2)0§K(i2J,L(H,H(^*(H,H*^*4H,i(^*0H,i(^*DH,j(_*<H,H)P*(^*,H,H+P*(^*8*h*h+hH,i)8(I3i§I**h*h*h*h*h*h*hH,i*8(6+(),03H,j(_*@i*I-H,P*<J.i,J(H,P*8J/s50H,H.i+J0^*<i¦I*H.H,P*4J1J.U(*H.U((J2i')o5/H.U()I.H,H(^*<H0H1U((H.i0J.i§i0i')o5/H/H.H2J*H(J.q50H,P*0J/H*I-H,P*(J0,hH,P*,H-q,hi)I-423+hH*m5+H/H0H(H1U((b((H/i)I/H(i)I(H*i)I*4(3(3H,H.^*<H,H-^*04*3iØ1U((5+i(I(i¨7i1^*(i$6iè1^*(i°7iè6^*(i¬7iÈ6^*(+hH(iÈ*n,hiÈ*I(+hH(i¨,n,hi¨,I(+hH(iØ,n,hiØ,I(+hH(iè,o,hH,i-H(i0c)(H(i*I(4)33iè1i1H,i-iÈ*8)Bi(I(+hH(ido,hH,i-H(i-c)(H(i*I(4)33iÈ6iè6H,i-iF8)BiØ1i)b((41-H,i-H(i/c)(H(i*I(4)3(3(-H,i-H(i1c)(H(i*I(4)3(3(-H,i-H(i0c)(H(i*I(4)3(3(3H,H/^*0H,H(^*<3i(I*4*3H,H,i¸)^*TH,H,iø-^*PH,H,iX^*LH,H,i(^*HH,i-8(I(H,i-8(I-i¥I*H,i,8(I.H(iErH-iEr5)H(i©*I1H-i)I0i(i;H.i,J(i(H(i(rCJ(J*H*i;sCI*i¨1I-H(I/+hH/,hH,i-H-V)(i)H,i+8(c)(H/i)I/H-i*I-H*i)I*4)-H(i)i¨1I/+hH(H*o,hH,i-H/V)(i)i(c)(H/i*I/H(i)I(4)33i¤I*H,iø-H,i¸)H,i-i;8)5+H0H1I2i(I-+hH-H2p,hH,H,iP8*J*i(p5-H*i7u,hH,i-H-i)H*c)(H-i)I-4*3i(I/i+I.i+I(*h*h*hH*i86*(*)3H-m,hi£I*403H-i)H,W)-I/i*I(4)3i3I.i/I(3H2H,H(8(H.J(H-J.p,hi¢I*4.3H,i-H-i)I*+hH(,hH*H/c)(H*i*I*H(i)I(4)-H.I-4+3(3(33H,W)1m,hiI*4,3H,iø-H,i¸)H,i-H18)J(,hi¡I*H(i(p5,H1H,V)ú-H,V)ø-o5,3H,i(H,iXH,i-H1i)H08)J(,hi I*H(i(p5,H0H,V)H,V)o5,3H,H,iPH,iH8+I*4+3(3(3H,i$6i¬78+I*3H*H3m5(3i)I-H*i(r5)3H)H,P*0^*(H+H,P*<^*(H*I-3H,i2L(H-33Á)+(i¨03b+(,(-(.(/(0(1(2(3(5(7(9(;(?(C(G(K(S([(c(k({(((«(Ë(ë((*)(iø03O)()()()(*(*(*(*(+(+(+(+(,(,(,(,(-(-(-(-(i¨13M8(9(:(((0(/(1(.(2(-(3(,(4(+(5(*(6()(7(T7*S7US0U `;
            WASMAudioDecoderCommon.getModule(WASMAudioDecoderCommon, puffString).then((wasm) => WebAssembly.instantiate(wasm, {})).then(({ exports }) => {
              const instanceExports = new Map(Object.entries(exports));
              const puff = instanceExports.get("puff");
              const memory = instanceExports.get("memory")["buffer"];
              const dataArray = new uint8Array2(memory);
              const heapView = new DataView(memory);
              let heapPos = instanceExports.get("__heap_base");
              const sourceLength = source.length;
              const sourceLengthPtr = heapPos;
              heapPos += 4;
              heapView.setInt32(sourceLengthPtr, sourceLength, true);
              const sourcePtr = heapPos;
              heapPos += sourceLength;
              dataArray.set(source, sourcePtr);
              const destLengthPtr = heapPos;
              heapPos += 4;
              heapView.setInt32(
                destLengthPtr,
                dataArray.byteLength - heapPos,
                true
              );
              puff(heapPos, destLengthPtr, sourcePtr, sourceLengthPtr);
              resolve(
                dataArray.slice(
                  heapPos,
                  heapPos + heapView.getInt32(destLengthPtr, true)
                )
              );
            });
          });
        }
      }
    });
  }
  Object.defineProperty(this, "wasm", {
    enumerable: true,
    get: () => this._wasm
  });
  this.getOutputChannels = (outputData, channelsDecoded, samplesDecoded) => {
    let output = [], i = 0;
    while (i < channelsDecoded)
      output.push(
        outputData.slice(
          i * samplesDecoded,
          i++ * samplesDecoded + samplesDecoded
        )
      );
    return output;
  };
  this.allocateTypedArray = (len, TypedArray, setPointer = true) => {
    const ptr = this._wasm.malloc(TypedArray.BYTES_PER_ELEMENT * len);
    if (setPointer) this._pointers.add(ptr);
    return {
      ptr,
      len,
      buf: new TypedArray(this._wasm.HEAP, ptr, len)
    };
  };
  this.free = () => {
    this._pointers.forEach((ptr) => {
      this._wasm.free(ptr);
    });
    this._pointers.clear();
  };
  this.codeToString = (ptr) => {
    const characters = [], heap = new Uint8Array(this._wasm.HEAP);
    for (let character = heap[ptr]; character !== 0; character = heap[++ptr])
      characters.push(character);
    return String.fromCharCode.apply(null, characters);
  };
  this.addError = (errors, message, frameLength2, frameNumber2, inputBytes, outputSamples) => {
    errors.push({
      message,
      frameLength: frameLength2,
      frameNumber: frameNumber2,
      inputBytes,
      outputSamples
    });
  };
  this.instantiate = (_EmscriptenWASM, _module) => {
    if (_module) WASMAudioDecoderCommon.setModule(_EmscriptenWASM, _module);
    this._wasm = new _EmscriptenWASM(WASMAudioDecoderCommon).instantiate();
    this._pointers = /* @__PURE__ */ new Set();
    return this._wasm.ready.then(() => this);
  };
}

// node_modules/@wasm-audio-decoders/common/src/WASMAudioDecoderWorker.js
var import_web_worker = __toESM(require_browser(), 1);
var getWorker = () => globalThis.Worker || import_web_worker.default;
var WASMAudioDecoderWorker = class extends getWorker() {
  constructor(options, name, Decoder, EmscriptenWASM3) {
    if (!WASMAudioDecoderCommon.modules) new WASMAudioDecoderCommon();
    let source = WASMAudioDecoderCommon.modules.get(Decoder);
    if (!source) {
      let type = "text/javascript", isNode, webworkerSourceCode = `'use strict';(${((_Decoder, _WASMAudioDecoderCommon, _EmscriptenWASM) => {
        let decoder, moduleResolve, modulePromise = new Promise((resolve) => {
          moduleResolve = resolve;
        });
        self.onmessage = ({ data: { id, command, data: data3 } }) => {
          let messagePromise = modulePromise, messagePayload = { id }, transferList;
          if (command === "init") {
            Object.defineProperties(_Decoder, {
              WASMAudioDecoderCommon: { value: _WASMAudioDecoderCommon },
              EmscriptenWASM: { value: _EmscriptenWASM },
              module: { value: data3.module },
              isWebWorker: { value: true }
            });
            decoder = new _Decoder(data3.options);
            moduleResolve();
          } else if (command === "free") {
            decoder.free();
          } else if (command === "ready") {
            messagePromise = messagePromise.then(() => decoder.ready);
          } else if (command === "reset") {
            messagePromise = messagePromise.then(() => decoder.reset());
          } else {
            Object.assign(
              messagePayload,
              decoder[command](
                // detach buffers
                Array.isArray(data3) ? data3.map((data4) => new Uint8Array(data4)) : new Uint8Array(data3)
              )
            );
            transferList = messagePayload.channelData ? messagePayload.channelData.map((channel2) => channel2.buffer) : [];
          }
          messagePromise.then(
            () => self.postMessage(messagePayload, transferList)
          );
        };
      }).toString()})(${Decoder}, ${WASMAudioDecoderCommon}, ${EmscriptenWASM3})`;
      try {
        isNode = typeof process.versions.node !== "undefined";
      } catch {
      }
      source = isNode ? `data:${type};base64,${Buffer.from(webworkerSourceCode).toString(
        "base64"
      )}` : URL.createObjectURL(new Blob([webworkerSourceCode], { type }));
      WASMAudioDecoderCommon.modules.set(Decoder, source);
    }
    super(source, { name });
    this._id = Number.MIN_SAFE_INTEGER;
    this._enqueuedOperations = /* @__PURE__ */ new Map();
    this.onmessage = ({ data: data3 }) => {
      const { id, ...rest } = data3;
      this._enqueuedOperations.get(id)(rest);
      this._enqueuedOperations.delete(id);
    };
    new EmscriptenWASM3(WASMAudioDecoderCommon).getModule().then((module) => {
      this.postToDecoder("init", { module, options });
    });
  }
  async postToDecoder(command, data3) {
    return new Promise((resolve) => {
      this.postMessage({
        command,
        id: this._id,
        data: data3
      });
      this._enqueuedOperations.set(this._id++, resolve);
    });
  }
  get ready() {
    return this.postToDecoder("ready");
  }
  async free() {
    await this.postToDecoder("free").finally(() => {
      this.terminate();
    });
  }
  async reset() {
    await this.postToDecoder("reset");
  }
};

// node_modules/@wasm-audio-decoders/common/src/utilities.js
var assignNames = (Class, name) => {
  Object.defineProperty(Class, "name", { value: name });
};

// node_modules/codec-parser/src/constants.js
var symbol = Symbol;
var mappingJoin = ", ";
var channelMappings = (() => {
  const front = "front";
  const side = "side";
  const rear = "rear";
  const left = "left";
  const center = "center";
  const right = "right";
  return ["", front + " ", side + " ", rear + " "].map(
    (x) => [
      [left, right],
      [left, right, center],
      [left, center, right],
      [center, left, right],
      [center]
    ].flatMap((y) => y.map((z) => x + z).join(mappingJoin))
  );
})();
var lfe = "LFE";
var monophonic = "monophonic (mono)";
var stereo = "stereo";
var surround = "surround";
var getChannelMapping = (channelCount, ...mappings) => `${[
  monophonic,
  stereo,
  `linear ${surround}`,
  "quadraphonic",
  `5.0 ${surround}`,
  `5.1 ${surround}`,
  `6.1 ${surround}`,
  `7.1 ${surround}`
][channelCount - 1]} (${mappings.join(mappingJoin)})`;
var vorbisOpusChannelMapping = [
  monophonic,
  getChannelMapping(2, channelMappings[0][0]),
  getChannelMapping(3, channelMappings[0][2]),
  getChannelMapping(4, channelMappings[1][0], channelMappings[3][0]),
  getChannelMapping(5, channelMappings[1][2], channelMappings[3][0]),
  getChannelMapping(6, channelMappings[1][2], channelMappings[3][0], lfe),
  getChannelMapping(7, channelMappings[1][2], channelMappings[2][0], channelMappings[3][4], lfe),
  getChannelMapping(8, channelMappings[1][2], channelMappings[2][0], channelMappings[3][0], lfe)
];
var rate192000 = 192e3;
var rate176400 = 176400;
var rate96000 = 96e3;
var rate88200 = 88200;
var rate64000 = 64e3;
var rate48000 = 48e3;
var rate44100 = 44100;
var rate32000 = 32e3;
var rate24000 = 24e3;
var rate22050 = 22050;
var rate16000 = 16e3;
var rate12000 = 12e3;
var rate11025 = 11025;
var rate8000 = 8e3;
var rate7350 = 7350;
var absoluteGranulePosition = "absoluteGranulePosition";
var bandwidth = "bandwidth";
var bitDepth = "bitDepth";
var bitrate = "bitrate";
var bitrateMaximum = bitrate + "Maximum";
var bitrateMinimum = bitrate + "Minimum";
var bitrateNominal = bitrate + "Nominal";
var buffer = "buffer";
var bufferFullness = buffer + "Fullness";
var codec = "codec";
var codecFrames = codec + "Frames";
var coupledStreamCount = "coupledStreamCount";
var crc = "crc";
var crc16 = crc + "16";
var crc32 = crc + "32";
var data = "data";
var description = "description";
var duration = "duration";
var emphasis = "emphasis";
var hasOpusPadding = "hasOpusPadding";
var header = "header";
var isContinuedPacket = "isContinuedPacket";
var isCopyrighted = "isCopyrighted";
var isFirstPage = "isFirstPage";
var isHome = "isHome";
var isLastPage = "isLastPage";
var isOriginal = "isOriginal";
var isPrivate = "isPrivate";
var isVbr = "isVbr";
var layer = "layer";
var length = "length";
var mode = "mode";
var modeExtension = mode + "Extension";
var mpeg = "mpeg";
var mpegVersion = mpeg + "Version";
var numberAACFrames = "numberAACFrames";
var outputGain = "outputGain";
var preSkip = "preSkip";
var profile = "profile";
var profileBits = symbol();
var protection = "protection";
var rawData = "rawData";
var segments = "segments";
var subarray = "subarray";
var version = "version";
var vorbis = "vorbis";
var vorbisComments = vorbis + "Comments";
var vorbisSetup = vorbis + "Setup";
var block = "block";
var blockingStrategy = block + "ingStrategy";
var blockingStrategyBits = symbol();
var blockSize = block + "Size";
var blocksize0 = block + "size0";
var blocksize1 = block + "size1";
var blockSizeBits = symbol();
var channel = "channel";
var channelMappingFamily = channel + "MappingFamily";
var channelMappingTable = channel + "MappingTable";
var channelMode = channel + "Mode";
var channelModeBits = symbol();
var channels = channel + "s";
var copyright = "copyright";
var copyrightId = copyright + "Id";
var copyrightIdStart = copyright + "IdStart";
var frame = "frame";
var frameCount = frame + "Count";
var frameLength = frame + "Length";
var Number2 = "Number";
var frameNumber = frame + Number2;
var framePadding = frame + "Padding";
var frameSize = frame + "Size";
var Rate = "Rate";
var inputSampleRate = "inputSample" + Rate;
var page = "page";
var pageChecksum = page + "Checksum";
var pageSegmentBytes = symbol();
var pageSegmentTable = page + "SegmentTable";
var pageSequenceNumber = page + "Sequence" + Number2;
var sample = "sample";
var sampleNumber = sample + Number2;
var sampleRate = sample + Rate;
var sampleRateBits = symbol();
var samples = sample + "s";
var stream = "stream";
var streamCount = stream + "Count";
var streamInfo = stream + "Info";
var streamSerialNumber = stream + "Serial" + Number2;
var streamStructureVersion = stream + "StructureVersion";
var total = "total";
var totalBytesOut = total + "BytesOut";
var totalDuration = total + "Duration";
var totalSamples = total + "Samples";
var readRawData = symbol();
var incrementRawData = symbol();
var mapCodecFrameStats = symbol();
var mapFrameStats = symbol();
var logWarning = symbol();
var logError2 = symbol();
var syncFrame = symbol();
var fixedLengthFrameSync = symbol();
var getHeader = symbol();
var setHeader = symbol();
var getFrame = symbol();
var parseFrame = symbol();
var parseOggPage = symbol();
var checkCodecUpdate = symbol();
var reset = symbol();
var enable = symbol();
var getHeaderFromUint8Array = symbol();
var checkFrameFooterCrc16 = symbol();
var uint8Array = Uint8Array;
var dataView = DataView;
var reserved = "reserved";
var bad = "bad";
var free = "free";
var none = "none";
var sixteenBitCRC = "16bit CRC";

// node_modules/codec-parser/src/utilities.js
var getCrcTable = (crcTable, crcInitialValueFunction, crcFunction) => {
  for (let byte = 0; byte < crcTable[length]; byte++) {
    let crc2 = crcInitialValueFunction(byte);
    for (let bit = 8; bit > 0; bit--) crc2 = crcFunction(crc2);
    crcTable[byte] = crc2;
  }
  return crcTable;
};
var crc8Table = getCrcTable(
  new uint8Array(256),
  (b) => b,
  (crc2) => crc2 & 128 ? 7 ^ crc2 << 1 : crc2 << 1
);
var flacCrc16Table = [
  getCrcTable(
    new Uint16Array(256),
    (b) => b << 8,
    (crc2) => crc2 << 1 ^ (crc2 & 1 << 15 ? 32773 : 0)
  )
];
var crc32Table = [
  getCrcTable(
    new Uint32Array(256),
    (b) => b,
    (crc2) => crc2 >>> 1 ^ (crc2 & 1) * 3988292384
  )
];
for (let i = 0; i < 15; i++) {
  flacCrc16Table.push(new Uint16Array(256));
  crc32Table.push(new Uint32Array(256));
  for (let j = 0; j <= 255; j++) {
    flacCrc16Table[i + 1][j] = flacCrc16Table[0][flacCrc16Table[i][j] >>> 8] ^ flacCrc16Table[i][j] << 8;
    crc32Table[i + 1][j] = crc32Table[i][j] >>> 8 ^ crc32Table[0][crc32Table[i][j] & 255];
  }
}
var crc8 = (data3) => {
  let crc2 = 0;
  const dataLength = data3[length];
  for (let i = 0; i !== dataLength; i++) crc2 = crc8Table[crc2 ^ data3[i]];
  return crc2;
};
var flacCrc16 = (data3) => {
  const dataLength = data3[length];
  const crcChunkSize = dataLength - 16;
  let crc2 = 0;
  let i = 0;
  while (i <= crcChunkSize) {
    crc2 ^= data3[i++] << 8 | data3[i++];
    crc2 = flacCrc16Table[15][crc2 >> 8] ^ flacCrc16Table[14][crc2 & 255] ^ flacCrc16Table[13][data3[i++]] ^ flacCrc16Table[12][data3[i++]] ^ flacCrc16Table[11][data3[i++]] ^ flacCrc16Table[10][data3[i++]] ^ flacCrc16Table[9][data3[i++]] ^ flacCrc16Table[8][data3[i++]] ^ flacCrc16Table[7][data3[i++]] ^ flacCrc16Table[6][data3[i++]] ^ flacCrc16Table[5][data3[i++]] ^ flacCrc16Table[4][data3[i++]] ^ flacCrc16Table[3][data3[i++]] ^ flacCrc16Table[2][data3[i++]] ^ flacCrc16Table[1][data3[i++]] ^ flacCrc16Table[0][data3[i++]];
  }
  while (i !== dataLength)
    crc2 = (crc2 & 255) << 8 ^ flacCrc16Table[0][crc2 >> 8 ^ data3[i++]];
  return crc2;
};
var crc32Function = (data3) => {
  const dataLength = data3[length];
  const crcChunkSize = dataLength - 16;
  let crc2 = 0;
  let i = 0;
  while (i <= crcChunkSize)
    crc2 = crc32Table[15][(data3[i++] ^ crc2) & 255] ^ crc32Table[14][(data3[i++] ^ crc2 >>> 8) & 255] ^ crc32Table[13][(data3[i++] ^ crc2 >>> 16) & 255] ^ crc32Table[12][data3[i++] ^ crc2 >>> 24] ^ crc32Table[11][data3[i++]] ^ crc32Table[10][data3[i++]] ^ crc32Table[9][data3[i++]] ^ crc32Table[8][data3[i++]] ^ crc32Table[7][data3[i++]] ^ crc32Table[6][data3[i++]] ^ crc32Table[5][data3[i++]] ^ crc32Table[4][data3[i++]] ^ crc32Table[3][data3[i++]] ^ crc32Table[2][data3[i++]] ^ crc32Table[1][data3[i++]] ^ crc32Table[0][data3[i++]];
  while (i !== dataLength)
    crc2 = crc32Table[0][(crc2 ^ data3[i++]) & 255] ^ crc2 >>> 8;
  return crc2 ^ -1;
};
var concatBuffers = (...buffers) => {
  const buffer2 = new uint8Array(
    buffers.reduce((acc, buf) => acc + buf[length], 0)
  );
  buffers.reduce((offset, buf) => {
    buffer2.set(buf, offset);
    return offset + buf[length];
  }, 0);
  return buffer2;
};
var bytesToString = (bytes) => String.fromCharCode(...bytes);
var reverseTable = [0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15];
var reverse = (val) => reverseTable[val & 15] << 4 | reverseTable[val >> 4];
var BitReader = class {
  constructor(data3) {
    this._data = data3;
    this._pos = data3[length] * 8;
  }
  set position(position) {
    this._pos = position;
  }
  get position() {
    return this._pos;
  }
  read(bits) {
    const byte = Math.floor(this._pos / 8);
    const bit = this._pos % 8;
    this._pos -= bits;
    const window2 = (reverse(this._data[byte - 1]) << 8) + reverse(this._data[byte]);
    return window2 >> 7 - bit & 255;
  }
};
var readInt64le = (view, offset) => {
  try {
    return view.getBigInt64(offset, true);
  } catch {
    const sign = view.getUint8(offset + 7) & 128 ? -1 : 1;
    let firstPart = view.getUint32(offset, true);
    let secondPart = view.getUint32(offset + 4, true);
    if (sign === -1) {
      firstPart = ~firstPart + 1;
      secondPart = ~secondPart + 1;
    }
    if (secondPart > 1048575) {
      console.warn("This platform does not support BigInt");
    }
    return sign * (firstPart + secondPart * 2 ** 32);
  }
};

// node_modules/codec-parser/src/codecs/HeaderCache.js
var HeaderCache = class {
  constructor(onCodecHeader, onCodecUpdate) {
    this._onCodecHeader = onCodecHeader;
    this._onCodecUpdate = onCodecUpdate;
    this[reset]();
  }
  [enable]() {
    this._isEnabled = true;
  }
  [reset]() {
    this._headerCache = /* @__PURE__ */ new Map();
    this._codecUpdateData = /* @__PURE__ */ new WeakMap();
    this._codecHeaderSent = false;
    this._codecShouldUpdate = false;
    this._bitrate = null;
    this._isEnabled = false;
  }
  [checkCodecUpdate](bitrate2, totalDuration2) {
    if (this._onCodecUpdate) {
      if (this._bitrate !== bitrate2) {
        this._bitrate = bitrate2;
        this._codecShouldUpdate = true;
      }
      const codecData = this._codecUpdateData.get(
        this._headerCache.get(this._currentHeader)
      );
      if (this._codecShouldUpdate && codecData) {
        this._onCodecUpdate(
          {
            bitrate: bitrate2,
            ...codecData
          },
          totalDuration2
        );
      }
      this._codecShouldUpdate = false;
    }
  }
  [getHeader](key) {
    const header2 = this._headerCache.get(key);
    if (header2) {
      this._updateCurrentHeader(key);
    }
    return header2;
  }
  [setHeader](key, header2, codecUpdateFields) {
    if (this._isEnabled) {
      if (!this._codecHeaderSent) {
        this._onCodecHeader({ ...header2 });
        this._codecHeaderSent = true;
      }
      this._updateCurrentHeader(key);
      this._headerCache.set(key, header2);
      this._codecUpdateData.set(header2, codecUpdateFields);
    }
  }
  _updateCurrentHeader(key) {
    if (this._onCodecUpdate && key !== this._currentHeader) {
      this._codecShouldUpdate = true;
      this._currentHeader = key;
    }
  }
};

// node_modules/codec-parser/src/globals.js
var headerStore = /* @__PURE__ */ new WeakMap();
var frameStore = /* @__PURE__ */ new WeakMap();

// node_modules/codec-parser/src/codecs/Parser.js
var Parser = class {
  constructor(codecParser, headerCache) {
    this._codecParser = codecParser;
    this._headerCache = headerCache;
  }
  *[syncFrame]() {
    let frameData;
    do {
      frameData = yield* this.Frame[getFrame](
        this._codecParser,
        this._headerCache,
        0
      );
      if (frameData) return frameData;
      this._codecParser[incrementRawData](1);
    } while (true);
  }
  /**
   * @description Searches for Frames within bytes containing a sequence of known codec frames.
   * @param {boolean} ignoreNextFrame Set to true to return frames even if the next frame may not exist at the expected location
   * @returns {Frame}
   */
  *[fixedLengthFrameSync](ignoreNextFrame) {
    let frameData = yield* this[syncFrame]();
    const frameLength2 = frameStore.get(frameData)[length];
    if (ignoreNextFrame || this._codecParser._flushing || // check if there is a frame right after this one
    (yield* this.Header[getHeader](
      this._codecParser,
      this._headerCache,
      frameLength2
    ))) {
      this._headerCache[enable]();
      this._codecParser[incrementRawData](frameLength2);
      this._codecParser[mapFrameStats](frameData);
      return frameData;
    }
    this._codecParser[logWarning](
      `Missing ${frame} at ${frameLength2} bytes from current position.`,
      `Dropping current ${frame} and trying again.`
    );
    this._headerCache[reset]();
    this._codecParser[incrementRawData](1);
  }
};

// node_modules/codec-parser/src/containers/Frame.js
var Frame = class {
  constructor(headerValue, dataValue) {
    frameStore.set(this, { [header]: headerValue });
    this[data] = dataValue;
  }
};

// node_modules/codec-parser/src/codecs/CodecFrame.js
var CodecFrame = class extends Frame {
  static *[getFrame](Header, Frame2, codecParser, headerCache, readOffset) {
    const headerValue = yield* Header[getHeader](
      codecParser,
      headerCache,
      readOffset
    );
    if (headerValue) {
      const frameLengthValue = headerStore.get(headerValue)[frameLength];
      const samplesValue = headerStore.get(headerValue)[samples];
      const frame2 = (yield* codecParser[readRawData](
        frameLengthValue,
        readOffset
      ))[subarray](0, frameLengthValue);
      return new Frame2(headerValue, frame2, samplesValue);
    } else {
      return null;
    }
  }
  constructor(headerValue, dataValue, samplesValue) {
    super(headerValue, dataValue);
    this[header] = headerValue;
    this[samples] = samplesValue;
    this[duration] = samplesValue / headerValue[sampleRate] * 1e3;
    this[frameNumber] = null;
    this[totalBytesOut] = null;
    this[totalSamples] = null;
    this[totalDuration] = null;
    frameStore.get(this)[length] = dataValue[length];
  }
};

// node_modules/codec-parser/src/metadata/ID3v2.js
var unsynchronizationFlag = "unsynchronizationFlag";
var extendedHeaderFlag = "extendedHeaderFlag";
var experimentalFlag = "experimentalFlag";
var footerPresent = "footerPresent";
var ID3v2 = class _ID3v2 {
  static *getID3v2Header(codecParser, headerCache, readOffset) {
    const headerLength = 10;
    const header2 = {};
    let data3 = yield* codecParser[readRawData](3, readOffset);
    if (data3[0] !== 73 || data3[1] !== 68 || data3[2] !== 51) return null;
    data3 = yield* codecParser[readRawData](headerLength, readOffset);
    header2[version] = `id3v2.${data3[3]}.${data3[4]}`;
    if (data3[5] & 15) return null;
    header2[unsynchronizationFlag] = !!(data3[5] & 128);
    header2[extendedHeaderFlag] = !!(data3[5] & 64);
    header2[experimentalFlag] = !!(data3[5] & 32);
    header2[footerPresent] = !!(data3[5] & 16);
    if (data3[6] & 128 || data3[7] & 128 || data3[8] & 128 || data3[9] & 128)
      return null;
    const dataLength = data3[6] << 21 | data3[7] << 14 | data3[8] << 7 | data3[9];
    header2[length] = headerLength + dataLength;
    return new _ID3v2(header2);
  }
  constructor(header2) {
    this[version] = header2[version];
    this[unsynchronizationFlag] = header2[unsynchronizationFlag];
    this[extendedHeaderFlag] = header2[extendedHeaderFlag];
    this[experimentalFlag] = header2[experimentalFlag];
    this[footerPresent] = header2[footerPresent];
    this[length] = header2[length];
  }
};

// node_modules/codec-parser/src/codecs/CodecHeader.js
var CodecHeader = class {
  /**
   * @private
   */
  constructor(header2) {
    headerStore.set(this, header2);
    this[bitDepth] = header2[bitDepth];
    this[bitrate] = null;
    this[channels] = header2[channels];
    this[channelMode] = header2[channelMode];
    this[sampleRate] = header2[sampleRate];
  }
};

// node_modules/codec-parser/src/codecs/mpeg/MPEGHeader.js
var bitrateMatrix = {
  // bits | V1,L1 | V1,L2 | V1,L3 | V2,L1 | V2,L2 & L3
  0: [free, free, free, free, free],
  16: [32, 32, 32, 32, 8],
  // 0b00100000: [64,   48,  40,  48,  16,],
  // 0b00110000: [96,   56,  48,  56,  24,],
  // 0b01000000: [128,  64,  56,  64,  32,],
  // 0b01010000: [160,  80,  64,  80,  40,],
  // 0b01100000: [192,  96,  80,  96,  48,],
  // 0b01110000: [224, 112,  96, 112,  56,],
  // 0b10000000: [256, 128, 112, 128,  64,],
  // 0b10010000: [288, 160, 128, 144,  80,],
  // 0b10100000: [320, 192, 160, 160,  96,],
  // 0b10110000: [352, 224, 192, 176, 112,],
  // 0b11000000: [384, 256, 224, 192, 128,],
  // 0b11010000: [416, 320, 256, 224, 144,],
  // 0b11100000: [448, 384, 320, 256, 160,],
  240: [bad, bad, bad, bad, bad]
};
var calcBitrate = (idx, interval, intervalOffset) => 8 * ((idx + intervalOffset) % interval + interval) * (1 << (idx + intervalOffset) / interval) - 8 * interval * (interval / 8 | 0);
for (let i = 2; i < 15; i++)
  bitrateMatrix[i << 4] = [
    i * 32,
    //                V1,L1
    calcBitrate(i, 4, 0),
    //  V1,L2
    calcBitrate(i, 4, -1),
    // V1,L3
    calcBitrate(i, 8, 4),
    //  V2,L1
    calcBitrate(i, 8, 0)
    //  V2,L2 & L3
  ];
var v1Layer1 = 0;
var v1Layer2 = 1;
var v1Layer3 = 2;
var v2Layer1 = 3;
var v2Layer23 = 4;
var bands = "bands ";
var to31 = " to 31";
var layer12ModeExtensions = {
  0: bands + 4 + to31,
  16: bands + 8 + to31,
  32: bands + 12 + to31,
  48: bands + 16 + to31
};
var bitrateIndex = "bitrateIndex";
var v2 = "v2";
var v1 = "v1";
var intensityStereo = "Intensity stereo ";
var msStereo = ", MS stereo ";
var on = "on";
var off = "off";
var layer3ModeExtensions = {
  0: intensityStereo + off + msStereo + off,
  16: intensityStereo + on + msStereo + off,
  32: intensityStereo + off + msStereo + on,
  48: intensityStereo + on + msStereo + on
};
var layersValues = {
  0: { [description]: reserved },
  2: {
    [description]: "Layer III",
    [framePadding]: 1,
    [modeExtension]: layer3ModeExtensions,
    [v1]: {
      [bitrateIndex]: v1Layer3,
      [samples]: 1152
    },
    [v2]: {
      [bitrateIndex]: v2Layer23,
      [samples]: 576
    }
  },
  4: {
    [description]: "Layer II",
    [framePadding]: 1,
    [modeExtension]: layer12ModeExtensions,
    [samples]: 1152,
    [v1]: {
      [bitrateIndex]: v1Layer2
    },
    [v2]: {
      [bitrateIndex]: v2Layer23
    }
  },
  6: {
    [description]: "Layer I",
    [framePadding]: 4,
    [modeExtension]: layer12ModeExtensions,
    [samples]: 384,
    [v1]: {
      [bitrateIndex]: v1Layer1
    },
    [v2]: {
      [bitrateIndex]: v2Layer1
    }
  }
};
var mpegVersionDescription = "MPEG Version ";
var isoIec = "ISO/IEC ";
var mpegVersions = {
  0: {
    [description]: `${mpegVersionDescription}2.5 (later extension of MPEG 2)`,
    [layer]: v2,
    [sampleRate]: {
      0: rate11025,
      4: rate12000,
      8: rate8000,
      12: reserved
    }
  },
  8: { [description]: reserved },
  16: {
    [description]: `${mpegVersionDescription}2 (${isoIec}13818-3)`,
    [layer]: v2,
    [sampleRate]: {
      0: rate22050,
      4: rate24000,
      8: rate16000,
      12: reserved
    }
  },
  24: {
    [description]: `${mpegVersionDescription}1 (${isoIec}11172-3)`,
    [layer]: v1,
    [sampleRate]: {
      0: rate44100,
      4: rate48000,
      8: rate32000,
      12: reserved
    }
  },
  length
};
var protectionValues = {
  0: sixteenBitCRC,
  1: none
};
var emphasisValues = {
  0: none,
  1: "50/15 ms",
  2: reserved,
  3: "CCIT J.17"
};
var channelModes = {
  0: { [channels]: 2, [description]: stereo },
  64: { [channels]: 2, [description]: "joint " + stereo },
  128: { [channels]: 2, [description]: "dual channel" },
  192: { [channels]: 1, [description]: monophonic }
};
var MPEGHeader = class _MPEGHeader extends CodecHeader {
  static *[getHeader](codecParser, headerCache, readOffset) {
    const header2 = {};
    const id3v2Header = yield* ID3v2.getID3v2Header(
      codecParser,
      headerCache,
      readOffset
    );
    if (id3v2Header) {
      yield* codecParser[readRawData](id3v2Header[length], readOffset);
      codecParser[incrementRawData](id3v2Header[length]);
    }
    const data3 = yield* codecParser[readRawData](4, readOffset);
    const key = bytesToString(data3[subarray](0, 4));
    const cachedHeader = headerCache[getHeader](key);
    if (cachedHeader) return new _MPEGHeader(cachedHeader);
    if (data3[0] !== 255 || data3[1] < 224) return null;
    const mpegVersionValues2 = mpegVersions[data3[1] & 24];
    if (mpegVersionValues2[description] === reserved) return null;
    const layerBits = data3[1] & 6;
    if (layersValues[layerBits][description] === reserved) return null;
    const layerValues2 = {
      ...layersValues[layerBits],
      ...layersValues[layerBits][mpegVersionValues2[layer]]
    };
    header2[mpegVersion] = mpegVersionValues2[description];
    header2[layer] = layerValues2[description];
    header2[samples] = layerValues2[samples];
    header2[protection] = protectionValues[data3[1] & 1];
    header2[length] = 4;
    header2[bitrate] = bitrateMatrix[data3[2] & 240][layerValues2[bitrateIndex]];
    if (header2[bitrate] === bad) return null;
    header2[sampleRate] = mpegVersionValues2[sampleRate][data3[2] & 12];
    if (header2[sampleRate] === reserved) return null;
    header2[framePadding] = data3[2] & 2 && layerValues2[framePadding];
    header2[isPrivate] = !!(data3[2] & 1);
    header2[frameLength] = Math.floor(
      125 * header2[bitrate] * header2[samples] / header2[sampleRate] + header2[framePadding]
    );
    if (!header2[frameLength]) return null;
    const channelModeBits2 = data3[3] & 192;
    header2[channelMode] = channelModes[channelModeBits2][description];
    header2[channels] = channelModes[channelModeBits2][channels];
    header2[modeExtension] = layerValues2[modeExtension][data3[3] & 48];
    header2[isCopyrighted] = !!(data3[3] & 8);
    header2[isOriginal] = !!(data3[3] & 4);
    header2[emphasis] = emphasisValues[data3[3] & 3];
    if (header2[emphasis] === reserved) return null;
    header2[bitDepth] = 16;
    {
      const { length: length2, frameLength: frameLength2, samples: samples2, ...codecUpdateFields } = header2;
      headerCache[setHeader](key, header2, codecUpdateFields);
    }
    return new _MPEGHeader(header2);
  }
  /**
   * @private
   * Call MPEGHeader.getHeader(Array<Uint8>) to get instance
   */
  constructor(header2) {
    super(header2);
    this[bitrate] = header2[bitrate];
    this[emphasis] = header2[emphasis];
    this[framePadding] = header2[framePadding];
    this[isCopyrighted] = header2[isCopyrighted];
    this[isOriginal] = header2[isOriginal];
    this[isPrivate] = header2[isPrivate];
    this[layer] = header2[layer];
    this[modeExtension] = header2[modeExtension];
    this[mpegVersion] = header2[mpegVersion];
    this[protection] = header2[protection];
  }
};

// node_modules/codec-parser/src/codecs/mpeg/MPEGFrame.js
var MPEGFrame = class _MPEGFrame extends CodecFrame {
  static *[getFrame](codecParser, headerCache, readOffset) {
    return yield* super[getFrame](
      MPEGHeader,
      _MPEGFrame,
      codecParser,
      headerCache,
      readOffset
    );
  }
  constructor(header2, frame2, samples2) {
    super(header2, frame2, samples2);
  }
};

// node_modules/codec-parser/src/codecs/mpeg/MPEGParser.js
var MPEGParser = class extends Parser {
  constructor(codecParser, headerCache, onCodec) {
    super(codecParser, headerCache);
    this.Frame = MPEGFrame;
    this.Header = MPEGHeader;
    onCodec(this[codec]);
  }
  get [codec]() {
    return mpeg;
  }
  *[parseFrame]() {
    return yield* this[fixedLengthFrameSync]();
  }
};

// node_modules/codec-parser/src/codecs/aac/AACHeader.js
var mpegVersionValues = {
  0: "MPEG-4",
  8: "MPEG-2"
};
var layerValues = {
  0: "valid",
  2: bad,
  4: bad,
  6: bad
};
var protectionValues2 = {
  0: sixteenBitCRC,
  1: none
};
var profileValues = {
  0: "AAC Main",
  64: "AAC LC (Low Complexity)",
  128: "AAC SSR (Scalable Sample Rate)",
  192: "AAC LTP (Long Term Prediction)"
};
var sampleRates = {
  0: rate96000,
  4: rate88200,
  8: rate64000,
  12: rate48000,
  16: rate44100,
  20: rate32000,
  24: rate24000,
  28: rate22050,
  32: rate16000,
  36: rate12000,
  40: rate11025,
  44: rate8000,
  48: rate7350,
  52: reserved,
  56: reserved,
  60: "frequency is written explicitly"
};
var channelModeValues = {
  0: { [channels]: 0, [description]: "Defined in AOT Specific Config" },
  /*
  'monophonic (mono)'
  'stereo (left, right)'
  'linear surround (front center, front left, front right)'
  'quadraphonic (front center, front left, front right, rear center)'
  '5.0 surround (front center, front left, front right, rear left, rear right)'
  '5.1 surround (front center, front left, front right, rear left, rear right, LFE)'
  '7.1 surround (front center, front left, front right, side left, side right, rear left, rear right, LFE)'
  */
  64: { [channels]: 1, [description]: monophonic },
  128: { [channels]: 2, [description]: getChannelMapping(2, channelMappings[0][0]) },
  192: { [channels]: 3, [description]: getChannelMapping(3, channelMappings[1][3]) },
  256: { [channels]: 4, [description]: getChannelMapping(4, channelMappings[1][3], channelMappings[3][4]) },
  320: { [channels]: 5, [description]: getChannelMapping(5, channelMappings[1][3], channelMappings[3][0]) },
  384: { [channels]: 6, [description]: getChannelMapping(6, channelMappings[1][3], channelMappings[3][0], lfe) },
  448: { [channels]: 8, [description]: getChannelMapping(8, channelMappings[1][3], channelMappings[2][0], channelMappings[3][0], lfe) }
};
var AACHeader = class _AACHeader extends CodecHeader {
  static *[getHeader](codecParser, headerCache, readOffset) {
    const header2 = {};
    const data3 = yield* codecParser[readRawData](7, readOffset);
    const key = bytesToString([
      data3[0],
      data3[1],
      data3[2],
      data3[3] & 252 | data3[6] & 3
      // frame length, buffer fullness varies so don't cache it
    ]);
    const cachedHeader = headerCache[getHeader](key);
    if (!cachedHeader) {
      if (data3[0] !== 255 || data3[1] < 240) return null;
      header2[mpegVersion] = mpegVersionValues[data3[1] & 8];
      header2[layer] = layerValues[data3[1] & 6];
      if (header2[layer] === bad) return null;
      const protectionBit = data3[1] & 1;
      header2[protection] = protectionValues2[protectionBit];
      header2[length] = protectionBit ? 7 : 9;
      header2[profileBits] = data3[2] & 192;
      header2[sampleRateBits] = data3[2] & 60;
      const privateBit = data3[2] & 2;
      header2[profile] = profileValues[header2[profileBits]];
      header2[sampleRate] = sampleRates[header2[sampleRateBits]];
      if (header2[sampleRate] === reserved) return null;
      header2[isPrivate] = !!privateBit;
      header2[channelModeBits] = (data3[2] << 8 | data3[3]) & 448;
      header2[channelMode] = channelModeValues[header2[channelModeBits]][description];
      header2[channels] = channelModeValues[header2[channelModeBits]][channels];
      header2[isOriginal] = !!(data3[3] & 32);
      header2[isHome] = !!(data3[3] & 8);
      header2[copyrightId] = !!(data3[3] & 8);
      header2[copyrightIdStart] = !!(data3[3] & 4);
      header2[bitDepth] = 16;
      header2[samples] = 1024;
      header2[numberAACFrames] = data3[6] & 3;
      {
        const {
          length: length2,
          channelModeBits: channelModeBits2,
          profileBits: profileBits2,
          sampleRateBits: sampleRateBits2,
          frameLength: frameLength2,
          samples: samples2,
          numberAACFrames: numberAACFrames2,
          ...codecUpdateFields
        } = header2;
        headerCache[setHeader](key, header2, codecUpdateFields);
      }
    } else {
      Object.assign(header2, cachedHeader);
    }
    header2[frameLength] = (data3[3] << 11 | data3[4] << 3 | data3[5] >> 5) & 8191;
    if (!header2[frameLength]) return null;
    const bufferFullnessBits = (data3[5] << 6 | data3[6] >> 2) & 2047;
    header2[bufferFullness] = bufferFullnessBits === 2047 ? "VBR" : bufferFullnessBits;
    return new _AACHeader(header2);
  }
  /**
   * @private
   * Call AACHeader.getHeader(Array<Uint8>) to get instance
   */
  constructor(header2) {
    super(header2);
    this[copyrightId] = header2[copyrightId];
    this[copyrightIdStart] = header2[copyrightIdStart];
    this[bufferFullness] = header2[bufferFullness];
    this[isHome] = header2[isHome];
    this[isOriginal] = header2[isOriginal];
    this[isPrivate] = header2[isPrivate];
    this[layer] = header2[layer];
    this[length] = header2[length];
    this[mpegVersion] = header2[mpegVersion];
    this[numberAACFrames] = header2[numberAACFrames];
    this[profile] = header2[profile];
    this[protection] = header2[protection];
  }
  get audioSpecificConfig() {
    const header2 = headerStore.get(this);
    const audioSpecificConfig = header2[profileBits] + 64 << 5 | header2[sampleRateBits] << 5 | header2[channelModeBits] >> 3;
    const bytes = new uint8Array(2);
    new dataView(bytes[buffer]).setUint16(0, audioSpecificConfig, false);
    return bytes;
  }
};

// node_modules/codec-parser/src/codecs/aac/AACFrame.js
var AACFrame = class _AACFrame extends CodecFrame {
  static *[getFrame](codecParser, headerCache, readOffset) {
    return yield* super[getFrame](
      AACHeader,
      _AACFrame,
      codecParser,
      headerCache,
      readOffset
    );
  }
  constructor(header2, frame2, samples2) {
    super(header2, frame2, samples2);
  }
};

// node_modules/codec-parser/src/codecs/aac/AACParser.js
var AACParser = class extends Parser {
  constructor(codecParser, headerCache, onCodec) {
    super(codecParser, headerCache);
    this.Frame = AACFrame;
    this.Header = AACHeader;
    onCodec(this[codec]);
  }
  get [codec]() {
    return "aac";
  }
  *[parseFrame]() {
    return yield* this[fixedLengthFrameSync]();
  }
};

// node_modules/codec-parser/src/codecs/flac/FLACFrame.js
var FLACFrame = class _FLACFrame extends CodecFrame {
  static _getFrameFooterCrc16(data3) {
    return (data3[data3[length] - 2] << 8) + data3[data3[length] - 1];
  }
  // check frame footer crc
  // https://xiph.org/flac/format.html#frame_footer
  static [checkFrameFooterCrc16](data3) {
    const expectedCrc16 = _FLACFrame._getFrameFooterCrc16(data3);
    const actualCrc16 = flacCrc16(data3[subarray](0, -2));
    return expectedCrc16 === actualCrc16;
  }
  constructor(data3, header2, streamInfoValue) {
    header2[streamInfo] = streamInfoValue;
    header2[crc16] = _FLACFrame._getFrameFooterCrc16(data3);
    super(header2, data3, headerStore.get(header2)[samples]);
  }
};

// node_modules/codec-parser/src/codecs/flac/FLACHeader.js
var getFromStreamInfo = "get from STREAMINFO metadata block";
var blockingStrategyValues = {
  0: "Fixed",
  1: "Variable"
};
var blockSizeValues = {
  0: reserved,
  16: 192
  // 0b00100000: 576,
  // 0b00110000: 1152,
  // 0b01000000: 2304,
  // 0b01010000: 4608,
  // 0b01100000: "8-bit (blocksize-1) from end of header",
  // 0b01110000: "16-bit (blocksize-1) from end of header",
  // 0b10000000: 256,
  // 0b10010000: 512,
  // 0b10100000: 1024,
  // 0b10110000: 2048,
  // 0b11000000: 4096,
  // 0b11010000: 8192,
  // 0b11100000: 16384,
  // 0b11110000: 32768,
};
for (let i = 2; i < 16; i++)
  blockSizeValues[i << 4] = i < 6 ? 576 * 2 ** (i - 2) : 2 ** i;
var sampleRateValues = {
  0: getFromStreamInfo,
  1: rate88200,
  2: rate176400,
  3: rate192000,
  4: rate8000,
  5: rate16000,
  6: rate22050,
  7: rate24000,
  8: rate32000,
  9: rate44100,
  10: rate48000,
  11: rate96000,
  // 0b00001100: "8-bit sample rate (in kHz) from end of header",
  // 0b00001101: "16-bit sample rate (in Hz) from end of header",
  // 0b00001110: "16-bit sample rate (in tens of Hz) from end of header",
  15: bad
};
var channelAssignments = {
  /*'
  'monophonic (mono)'
  'stereo (left, right)'
  'linear surround (left, right, center)'
  'quadraphonic (front left, front right, rear left, rear right)'
  '5.0 surround (front left, front right, front center, rear left, rear right)'
  '5.1 surround (front left, front right, front center, LFE, rear left, rear right)'
  '6.1 surround (front left, front right, front center, LFE, rear center, side left, side right)'
  '7.1 surround (front left, front right, front center, LFE, rear left, rear right, side left, side right)'
  */
  0: { [channels]: 1, [description]: monophonic },
  16: { [channels]: 2, [description]: getChannelMapping(2, channelMappings[0][0]) },
  32: { [channels]: 3, [description]: getChannelMapping(3, channelMappings[0][1]) },
  48: { [channels]: 4, [description]: getChannelMapping(4, channelMappings[1][0], channelMappings[3][0]) },
  64: { [channels]: 5, [description]: getChannelMapping(5, channelMappings[1][1], channelMappings[3][0]) },
  80: { [channels]: 6, [description]: getChannelMapping(6, channelMappings[1][1], lfe, channelMappings[3][0]) },
  96: { [channels]: 7, [description]: getChannelMapping(7, channelMappings[1][1], lfe, channelMappings[3][4], channelMappings[2][0]) },
  112: { [channels]: 8, [description]: getChannelMapping(8, channelMappings[1][1], lfe, channelMappings[3][0], channelMappings[2][0]) },
  128: { [channels]: 2, [description]: `${stereo} (left, diff)` },
  144: { [channels]: 2, [description]: `${stereo} (diff, right)` },
  160: { [channels]: 2, [description]: `${stereo} (avg, diff)` },
  176: reserved,
  192: reserved,
  208: reserved,
  224: reserved,
  240: reserved
};
var bitDepthValues = {
  0: getFromStreamInfo,
  2: 8,
  4: 12,
  6: reserved,
  8: 16,
  10: 20,
  12: 24,
  14: reserved
};
var FLACHeader = class _FLACHeader extends CodecHeader {
  // https://datatracker.ietf.org/doc/html/rfc3629#section-3
  //    Char. number range  |        UTF-8 octet sequence
  //    (hexadecimal)    |              (binary)
  // --------------------+---------------------------------------------
  // 0000 0000-0000 007F | 0xxxxxxx
  // 0000 0080-0000 07FF | 110xxxxx 10xxxxxx
  // 0000 0800-0000 FFFF | 1110xxxx 10xxxxxx 10xxxxxx
  // 0001 0000-0010 FFFF | 11110xxx 10xxxxxx 10xxxxxx 10xxxxxx
  static _decodeUTF8Int(data3) {
    if (data3[0] > 254) {
      return null;
    }
    if (data3[0] < 128) return { value: data3[0], length: 1 };
    let length2 = 1;
    for (let zeroMask = 64; zeroMask & data3[0]; zeroMask >>= 1) length2++;
    let idx = length2 - 1, value = 0, shift = 0;
    for (; idx > 0; shift += 6, idx--) {
      if ((data3[idx] & 192) !== 128) {
        return null;
      }
      value |= (data3[idx] & 63) << shift;
    }
    value |= (data3[idx] & 127 >> length2) << shift;
    return { value, length: length2 };
  }
  static [getHeaderFromUint8Array](data3, headerCache) {
    const codecParserStub = {
      [readRawData]: function* () {
        return data3;
      }
    };
    return _FLACHeader[getHeader](codecParserStub, headerCache, 0).next().value;
  }
  static *[getHeader](codecParser, headerCache, readOffset) {
    let data3 = yield* codecParser[readRawData](6, readOffset);
    if (data3[0] !== 255 || !(data3[1] === 248 || data3[1] === 249)) {
      return null;
    }
    const header2 = {};
    const key = bytesToString(data3[subarray](0, 4));
    const cachedHeader = headerCache[getHeader](key);
    if (!cachedHeader) {
      header2[blockingStrategyBits] = data3[1] & 1;
      header2[blockingStrategy] = blockingStrategyValues[header2[blockingStrategyBits]];
      header2[blockSizeBits] = data3[2] & 240;
      header2[sampleRateBits] = data3[2] & 15;
      header2[blockSize] = blockSizeValues[header2[blockSizeBits]];
      if (header2[blockSize] === reserved) {
        return null;
      }
      header2[sampleRate] = sampleRateValues[header2[sampleRateBits]];
      if (header2[sampleRate] === bad) {
        return null;
      }
      if (data3[3] & 1) {
        return null;
      }
      const channelAssignment = channelAssignments[data3[3] & 240];
      if (channelAssignment === reserved) {
        return null;
      }
      header2[channels] = channelAssignment[channels];
      header2[channelMode] = channelAssignment[description];
      header2[bitDepth] = bitDepthValues[data3[3] & 14];
      if (header2[bitDepth] === reserved) {
        return null;
      }
    } else {
      Object.assign(header2, cachedHeader);
    }
    header2[length] = 5;
    data3 = yield* codecParser[readRawData](header2[length] + 8, readOffset);
    const decodedUtf8 = _FLACHeader._decodeUTF8Int(data3[subarray](4));
    if (!decodedUtf8) {
      return null;
    }
    if (header2[blockingStrategyBits]) {
      header2[sampleNumber] = decodedUtf8.value;
    } else {
      header2[frameNumber] = decodedUtf8.value;
    }
    header2[length] += decodedUtf8[length];
    if (header2[blockSizeBits] === 96) {
      if (data3[length] < header2[length])
        data3 = yield* codecParser[readRawData](header2[length], readOffset);
      header2[blockSize] = data3[header2[length] - 1] + 1;
      header2[length] += 1;
    } else if (header2[blockSizeBits] === 112) {
      if (data3[length] < header2[length])
        data3 = yield* codecParser[readRawData](header2[length], readOffset);
      header2[blockSize] = (data3[header2[length] - 1] << 8) + data3[header2[length]] + 1;
      header2[length] += 2;
    }
    header2[samples] = header2[blockSize];
    if (header2[sampleRateBits] === 12) {
      if (data3[length] < header2[length])
        data3 = yield* codecParser[readRawData](header2[length], readOffset);
      header2[sampleRate] = data3[header2[length] - 1] * 1e3;
      header2[length] += 1;
    } else if (header2[sampleRateBits] === 13) {
      if (data3[length] < header2[length])
        data3 = yield* codecParser[readRawData](header2[length], readOffset);
      header2[sampleRate] = (data3[header2[length] - 1] << 8) + data3[header2[length]];
      header2[length] += 2;
    } else if (header2[sampleRateBits] === 14) {
      if (data3[length] < header2[length])
        data3 = yield* codecParser[readRawData](header2[length], readOffset);
      header2[sampleRate] = ((data3[header2[length] - 1] << 8) + data3[header2[length]]) * 10;
      header2[length] += 2;
    }
    if (data3[length] < header2[length])
      data3 = yield* codecParser[readRawData](header2[length], readOffset);
    header2[crc] = data3[header2[length] - 1];
    if (header2[crc] !== crc8(data3[subarray](0, header2[length] - 1))) {
      return null;
    }
    {
      if (!cachedHeader) {
        const {
          blockingStrategyBits: blockingStrategyBits2,
          frameNumber: frameNumber2,
          sampleNumber: sampleNumber2,
          samples: samples2,
          sampleRateBits: sampleRateBits2,
          blockSizeBits: blockSizeBits2,
          crc: crc2,
          length: length2,
          ...codecUpdateFields
        } = header2;
        headerCache[setHeader](key, header2, codecUpdateFields);
      }
    }
    return new _FLACHeader(header2);
  }
  /**
   * @private
   * Call FLACHeader.getHeader(Array<Uint8>) to get instance
   */
  constructor(header2) {
    super(header2);
    this[crc16] = null;
    this[blockingStrategy] = header2[blockingStrategy];
    this[blockSize] = header2[blockSize];
    this[frameNumber] = header2[frameNumber];
    this[sampleNumber] = header2[sampleNumber];
    this[streamInfo] = null;
  }
};

// node_modules/codec-parser/src/codecs/flac/FLACParser.js
var MIN_FLAC_FRAME_SIZE = 2;
var MAX_FLAC_FRAME_SIZE = 512 * 1024;
var FLACParser = class extends Parser {
  constructor(codecParser, headerCache, onCodec) {
    super(codecParser, headerCache);
    this.Frame = FLACFrame;
    this.Header = FLACHeader;
    onCodec(this[codec]);
  }
  get [codec]() {
    return "flac";
  }
  *_getNextFrameSyncOffset(offset) {
    const data3 = yield* this._codecParser[readRawData](2, 0);
    const dataLength = data3[length] - 2;
    while (offset < dataLength) {
      const firstByte = data3[offset];
      if (firstByte === 255) {
        const secondByte = data3[offset + 1];
        if (secondByte === 248 || secondByte === 249) break;
        if (secondByte !== 255) offset++;
      }
      offset++;
    }
    return offset;
  }
  *[parseFrame]() {
    do {
      const header2 = yield* FLACHeader[getHeader](
        this._codecParser,
        this._headerCache,
        0
      );
      if (header2) {
        let nextHeaderOffset = headerStore.get(header2)[length] + MIN_FLAC_FRAME_SIZE;
        while (nextHeaderOffset <= MAX_FLAC_FRAME_SIZE) {
          if (this._codecParser._flushing || (yield* FLACHeader[getHeader](
            this._codecParser,
            this._headerCache,
            nextHeaderOffset
          ))) {
            let frameData = yield* this._codecParser[readRawData](nextHeaderOffset);
            if (!this._codecParser._flushing)
              frameData = frameData[subarray](0, nextHeaderOffset);
            if (FLACFrame[checkFrameFooterCrc16](frameData)) {
              const frame2 = new FLACFrame(frameData, header2);
              this._headerCache[enable]();
              this._codecParser[incrementRawData](nextHeaderOffset);
              this._codecParser[mapFrameStats](frame2);
              return frame2;
            }
          }
          nextHeaderOffset = yield* this._getNextFrameSyncOffset(
            nextHeaderOffset + 1
          );
        }
        this._codecParser[logWarning](
          `Unable to sync FLAC frame after searching ${nextHeaderOffset} bytes.`
        );
        this._codecParser[incrementRawData](nextHeaderOffset);
      } else {
        this._codecParser[incrementRawData](
          yield* this._getNextFrameSyncOffset(1)
        );
      }
    } while (true);
  }
  [parseOggPage](oggPage) {
    if (oggPage[pageSequenceNumber] === 0) {
      this._headerCache[enable]();
      this._streamInfo = oggPage[data][subarray](13);
    } else if (oggPage[pageSequenceNumber] === 1) {
    } else {
      oggPage[codecFrames] = frameStore.get(oggPage)[segments].map((segment) => {
        const header2 = FLACHeader[getHeaderFromUint8Array](
          segment,
          this._headerCache
        );
        if (header2) {
          return new FLACFrame(segment, header2, this._streamInfo);
        } else {
          this._codecParser[logWarning](
            "Failed to parse Ogg FLAC frame",
            "Skipping invalid FLAC frame"
          );
        }
      }).filter((frame2) => !!frame2);
    }
    return oggPage;
  }
};

// node_modules/codec-parser/src/containers/ogg/OggPageHeader.js
var OggPageHeader = class _OggPageHeader {
  static *[getHeader](codecParser, headerCache, readOffset) {
    const header2 = {};
    let data3 = yield* codecParser[readRawData](28, readOffset);
    if (data3[0] !== 79 || // O
    data3[1] !== 103 || // g
    data3[2] !== 103 || // g
    data3[3] !== 83) {
      return null;
    }
    header2[streamStructureVersion] = data3[4];
    const zeros = data3[5] & 248;
    if (zeros) return null;
    header2[isLastPage] = !!(data3[5] & 4);
    header2[isFirstPage] = !!(data3[5] & 2);
    header2[isContinuedPacket] = !!(data3[5] & 1);
    const view = new dataView(uint8Array.from(data3[subarray](0, 28))[buffer]);
    header2[absoluteGranulePosition] = readInt64le(view, 6);
    header2[streamSerialNumber] = view.getInt32(14, true);
    header2[pageSequenceNumber] = view.getInt32(18, true);
    header2[pageChecksum] = view.getInt32(22, true);
    const pageSegmentTableLength = data3[26];
    header2[length] = pageSegmentTableLength + 27;
    data3 = yield* codecParser[readRawData](header2[length], readOffset);
    header2[frameLength] = 0;
    header2[pageSegmentTable] = [];
    header2[pageSegmentBytes] = uint8Array.from(
      data3[subarray](27, header2[length])
    );
    for (let i = 0, segmentLength = 0; i < pageSegmentTableLength; i++) {
      const segmentByte = header2[pageSegmentBytes][i];
      header2[frameLength] += segmentByte;
      segmentLength += segmentByte;
      if (segmentByte !== 255 || i === pageSegmentTableLength - 1) {
        header2[pageSegmentTable].push(segmentLength);
        segmentLength = 0;
      }
    }
    return new _OggPageHeader(header2);
  }
  /**
   * @private
   * Call OggPageHeader.getHeader(Array<Uint8>) to get instance
   */
  constructor(header2) {
    headerStore.set(this, header2);
    this[absoluteGranulePosition] = header2[absoluteGranulePosition];
    this[isContinuedPacket] = header2[isContinuedPacket];
    this[isFirstPage] = header2[isFirstPage];
    this[isLastPage] = header2[isLastPage];
    this[pageSegmentTable] = header2[pageSegmentTable];
    this[pageSequenceNumber] = header2[pageSequenceNumber];
    this[pageChecksum] = header2[pageChecksum];
    this[streamSerialNumber] = header2[streamSerialNumber];
  }
};

// node_modules/codec-parser/src/containers/ogg/OggPage.js
var OggPage = class _OggPage extends Frame {
  static *[getFrame](codecParser, headerCache, readOffset) {
    const header2 = yield* OggPageHeader[getHeader](
      codecParser,
      headerCache,
      readOffset
    );
    if (header2) {
      const frameLengthValue = headerStore.get(header2)[frameLength];
      const headerLength = headerStore.get(header2)[length];
      const totalLength = headerLength + frameLengthValue;
      const rawDataValue = (yield* codecParser[readRawData](totalLength, 0))[subarray](0, totalLength);
      const frame2 = rawDataValue[subarray](headerLength, totalLength);
      return new _OggPage(header2, frame2, rawDataValue);
    } else {
      return null;
    }
  }
  constructor(header2, frame2, rawDataValue) {
    super(header2, frame2);
    frameStore.get(this)[length] = rawDataValue[length];
    this[codecFrames] = [];
    this[rawData] = rawDataValue;
    this[absoluteGranulePosition] = header2[absoluteGranulePosition];
    this[crc32] = header2[pageChecksum];
    this[duration] = 0;
    this[isContinuedPacket] = header2[isContinuedPacket];
    this[isFirstPage] = header2[isFirstPage];
    this[isLastPage] = header2[isLastPage];
    this[pageSequenceNumber] = header2[pageSequenceNumber];
    this[samples] = 0;
    this[streamSerialNumber] = header2[streamSerialNumber];
  }
};

// node_modules/codec-parser/src/codecs/opus/OpusFrame.js
var OpusFrame = class extends CodecFrame {
  constructor(data3, header2, samples2) {
    super(header2, data3, samples2);
  }
};

// node_modules/codec-parser/src/codecs/opus/OpusHeader.js
var channelMappingFamilies = {
  0: vorbisOpusChannelMapping.slice(0, 2),
  /*
  0: "monophonic (mono)"
  1: "stereo (left, right)"
  */
  1: vorbisOpusChannelMapping
  /*
  0: "monophonic (mono)"
  1: "stereo (left, right)"
  2: "linear surround (left, center, right)"
  3: "quadraphonic (front left, front right, rear left, rear right)"
  4: "5.0 surround (front left, front center, front right, rear left, rear right)"
  5: "5.1 surround (front left, front center, front right, rear left, rear right, LFE)"
  6: "6.1 surround (front left, front center, front right, side left, side right, rear center, LFE)"
  7: "7.1 surround (front left, front center, front right, side left, side right, rear left, rear right, LFE)"
  */
  // additional channel mappings are user defined
};
var silkOnly = "SILK-only";
var celtOnly = "CELT-only";
var hybrid = "Hybrid";
var narrowBand = "narrowband";
var mediumBand = "medium-band";
var wideBand = "wideband";
var superWideBand = "super-wideband";
var fullBand = "fullband";
var configTable = {
  0: { [mode]: silkOnly, [bandwidth]: narrowBand, [frameSize]: 10 },
  8: { [mode]: silkOnly, [bandwidth]: narrowBand, [frameSize]: 20 },
  16: { [mode]: silkOnly, [bandwidth]: narrowBand, [frameSize]: 40 },
  24: { [mode]: silkOnly, [bandwidth]: narrowBand, [frameSize]: 60 },
  32: { [mode]: silkOnly, [bandwidth]: mediumBand, [frameSize]: 10 },
  40: { [mode]: silkOnly, [bandwidth]: mediumBand, [frameSize]: 20 },
  48: { [mode]: silkOnly, [bandwidth]: mediumBand, [frameSize]: 40 },
  56: { [mode]: silkOnly, [bandwidth]: mediumBand, [frameSize]: 60 },
  64: { [mode]: silkOnly, [bandwidth]: wideBand, [frameSize]: 10 },
  72: { [mode]: silkOnly, [bandwidth]: wideBand, [frameSize]: 20 },
  80: { [mode]: silkOnly, [bandwidth]: wideBand, [frameSize]: 40 },
  88: { [mode]: silkOnly, [bandwidth]: wideBand, [frameSize]: 60 },
  96: { [mode]: hybrid, [bandwidth]: superWideBand, [frameSize]: 10 },
  104: { [mode]: hybrid, [bandwidth]: superWideBand, [frameSize]: 20 },
  112: { [mode]: hybrid, [bandwidth]: fullBand, [frameSize]: 10 },
  120: { [mode]: hybrid, [bandwidth]: fullBand, [frameSize]: 20 },
  128: { [mode]: celtOnly, [bandwidth]: narrowBand, [frameSize]: 2.5 },
  136: { [mode]: celtOnly, [bandwidth]: narrowBand, [frameSize]: 5 },
  144: { [mode]: celtOnly, [bandwidth]: narrowBand, [frameSize]: 10 },
  152: { [mode]: celtOnly, [bandwidth]: narrowBand, [frameSize]: 20 },
  160: { [mode]: celtOnly, [bandwidth]: wideBand, [frameSize]: 2.5 },
  168: { [mode]: celtOnly, [bandwidth]: wideBand, [frameSize]: 5 },
  176: { [mode]: celtOnly, [bandwidth]: wideBand, [frameSize]: 10 },
  184: { [mode]: celtOnly, [bandwidth]: wideBand, [frameSize]: 20 },
  192: { [mode]: celtOnly, [bandwidth]: superWideBand, [frameSize]: 2.5 },
  200: { [mode]: celtOnly, [bandwidth]: superWideBand, [frameSize]: 5 },
  208: { [mode]: celtOnly, [bandwidth]: superWideBand, [frameSize]: 10 },
  216: { [mode]: celtOnly, [bandwidth]: superWideBand, [frameSize]: 20 },
  224: { [mode]: celtOnly, [bandwidth]: fullBand, [frameSize]: 2.5 },
  232: { [mode]: celtOnly, [bandwidth]: fullBand, [frameSize]: 5 },
  240: { [mode]: celtOnly, [bandwidth]: fullBand, [frameSize]: 10 },
  248: { [mode]: celtOnly, [bandwidth]: fullBand, [frameSize]: 20 }
};
var OpusHeader = class _OpusHeader extends CodecHeader {
  static [getHeaderFromUint8Array](dataValue, packetData, headerCache) {
    const header2 = {};
    header2[channels] = dataValue[9];
    header2[channelMappingFamily] = dataValue[18];
    header2[length] = header2[channelMappingFamily] !== 0 ? 21 + header2[channels] : 19;
    if (dataValue[length] < header2[length])
      throw new Error("Out of data while inside an Ogg Page");
    const packetMode = packetData[0] & 3;
    const packetLength = packetMode === 3 ? 2 : 1;
    const key = bytesToString(dataValue[subarray](0, header2[length])) + bytesToString(packetData[subarray](0, packetLength));
    const cachedHeader = headerCache[getHeader](key);
    if (cachedHeader) return new _OpusHeader(cachedHeader);
    if (key.substr(0, 8) !== "OpusHead") {
      return null;
    }
    if (dataValue[8] !== 1) return null;
    header2[data] = uint8Array.from(dataValue[subarray](0, header2[length]));
    const view = new dataView(header2[data][buffer]);
    header2[bitDepth] = 16;
    header2[preSkip] = view.getUint16(10, true);
    header2[inputSampleRate] = view.getUint32(12, true);
    header2[sampleRate] = rate48000;
    header2[outputGain] = view.getInt16(16, true);
    if (header2[channelMappingFamily] in channelMappingFamilies) {
      header2[channelMode] = channelMappingFamilies[header2[channelMappingFamily]][header2[channels] - 1];
      if (!header2[channelMode]) return null;
    }
    if (header2[channelMappingFamily] !== 0) {
      header2[streamCount] = dataValue[19];
      header2[coupledStreamCount] = dataValue[20];
      header2[channelMappingTable] = [
        ...dataValue[subarray](21, header2[channels] + 21)
      ];
    }
    const packetConfig = configTable[248 & packetData[0]];
    header2[mode] = packetConfig[mode];
    header2[bandwidth] = packetConfig[bandwidth];
    header2[frameSize] = packetConfig[frameSize];
    switch (packetMode) {
      case 0:
        header2[frameCount] = 1;
        break;
      case 1:
      // 1: 2 frames in the packet, each with equal compressed size
      case 2:
        header2[frameCount] = 2;
        break;
      case 3:
        header2[isVbr] = !!(128 & packetData[1]);
        header2[hasOpusPadding] = !!(64 & packetData[1]);
        header2[frameCount] = 63 & packetData[1];
        break;
      default:
        return null;
    }
    {
      const {
        length: length2,
        data: headerData,
        channelMappingFamily: channelMappingFamily2,
        ...codecUpdateFields
      } = header2;
      headerCache[setHeader](key, header2, codecUpdateFields);
    }
    return new _OpusHeader(header2);
  }
  /**
   * @private
   * Call OpusHeader.getHeader(Array<Uint8>) to get instance
   */
  constructor(header2) {
    super(header2);
    this[data] = header2[data];
    this[bandwidth] = header2[bandwidth];
    this[channelMappingFamily] = header2[channelMappingFamily];
    this[channelMappingTable] = header2[channelMappingTable];
    this[coupledStreamCount] = header2[coupledStreamCount];
    this[frameCount] = header2[frameCount];
    this[frameSize] = header2[frameSize];
    this[hasOpusPadding] = header2[hasOpusPadding];
    this[inputSampleRate] = header2[inputSampleRate];
    this[isVbr] = header2[isVbr];
    this[mode] = header2[mode];
    this[outputGain] = header2[outputGain];
    this[preSkip] = header2[preSkip];
    this[streamCount] = header2[streamCount];
  }
};

// node_modules/codec-parser/src/codecs/opus/OpusParser.js
var OpusParser = class extends Parser {
  constructor(codecParser, headerCache, onCodec) {
    super(codecParser, headerCache);
    this.Frame = OpusFrame;
    this.Header = OpusHeader;
    onCodec(this[codec]);
    this._identificationHeader = null;
    this._preSkipRemaining = null;
  }
  get [codec]() {
    return "opus";
  }
  /**
   * @todo implement continued page support
   */
  [parseOggPage](oggPage) {
    if (oggPage[pageSequenceNumber] === 0) {
      this._headerCache[enable]();
      this._identificationHeader = oggPage[data];
    } else if (oggPage[pageSequenceNumber] === 1) {
    } else {
      oggPage[codecFrames] = frameStore.get(oggPage)[segments].map((segment) => {
        const header2 = OpusHeader[getHeaderFromUint8Array](
          this._identificationHeader,
          segment,
          this._headerCache
        );
        if (header2) {
          if (this._preSkipRemaining === null)
            this._preSkipRemaining = header2[preSkip];
          let samples2 = header2[frameSize] * header2[frameCount] / 1e3 * header2[sampleRate];
          if (this._preSkipRemaining > 0) {
            this._preSkipRemaining -= samples2;
            samples2 = this._preSkipRemaining < 0 ? -this._preSkipRemaining : 0;
          }
          return new OpusFrame(segment, header2, samples2);
        }
        this._codecParser[logError2](
          "Failed to parse Ogg Opus Header",
          "Not a valid Ogg Opus file"
        );
      });
    }
    return oggPage;
  }
};

// node_modules/codec-parser/src/codecs/vorbis/VorbisFrame.js
var VorbisFrame = class extends CodecFrame {
  constructor(data3, header2, samples2) {
    super(header2, data3, samples2);
  }
};

// node_modules/codec-parser/src/codecs/vorbis/VorbisHeader.js
var blockSizes = {
  // 0b0110: 64,
  // 0b0111: 128,
  // 0b1000: 256,
  // 0b1001: 512,
  // 0b1010: 1024,
  // 0b1011: 2048,
  // 0b1100: 4096,
  // 0b1101: 8192
};
for (let i = 0; i < 8; i++) blockSizes[i + 6] = 2 ** (6 + i);
var VorbisHeader = class _VorbisHeader extends CodecHeader {
  static [getHeaderFromUint8Array](dataValue, headerCache, vorbisCommentsData, vorbisSetupData) {
    if (dataValue[length] < 30)
      throw new Error("Out of data while inside an Ogg Page");
    const key = bytesToString(dataValue[subarray](0, 30));
    const cachedHeader = headerCache[getHeader](key);
    if (cachedHeader) return new _VorbisHeader(cachedHeader);
    const header2 = { [length]: 30 };
    if (key.substr(0, 7) !== "vorbis") {
      return null;
    }
    header2[data] = uint8Array.from(dataValue[subarray](0, 30));
    const view = new dataView(header2[data][buffer]);
    header2[version] = view.getUint32(7, true);
    if (header2[version] !== 0) return null;
    header2[channels] = dataValue[11];
    header2[channelMode] = vorbisOpusChannelMapping[header2[channels] - 1] || "application defined";
    header2[sampleRate] = view.getUint32(12, true);
    header2[bitrateMaximum] = view.getInt32(16, true);
    header2[bitrateNominal] = view.getInt32(20, true);
    header2[bitrateMinimum] = view.getInt32(24, true);
    header2[blocksize1] = blockSizes[(dataValue[28] & 240) >> 4];
    header2[blocksize0] = blockSizes[dataValue[28] & 15];
    if (header2[blocksize0] > header2[blocksize1]) return null;
    if (dataValue[29] !== 1) return null;
    header2[bitDepth] = 32;
    header2[vorbisSetup] = vorbisSetupData;
    header2[vorbisComments] = vorbisCommentsData;
    {
      const {
        length: length2,
        data: data3,
        version: version2,
        vorbisSetup: vorbisSetup2,
        vorbisComments: vorbisComments2,
        ...codecUpdateFields
      } = header2;
      headerCache[setHeader](key, header2, codecUpdateFields);
    }
    return new _VorbisHeader(header2);
  }
  /**
   * @private
   * Call VorbisHeader.getHeader(Array<Uint8>) to get instance
   */
  constructor(header2) {
    super(header2);
    this[bitrateMaximum] = header2[bitrateMaximum];
    this[bitrateMinimum] = header2[bitrateMinimum];
    this[bitrateNominal] = header2[bitrateNominal];
    this[blocksize0] = header2[blocksize0];
    this[blocksize1] = header2[blocksize1];
    this[data] = header2[data];
    this[vorbisComments] = header2[vorbisComments];
    this[vorbisSetup] = header2[vorbisSetup];
  }
};

// node_modules/codec-parser/src/codecs/vorbis/VorbisParser.js
var VorbisParser = class extends Parser {
  constructor(codecParser, headerCache, onCodec) {
    super(codecParser, headerCache);
    this.Frame = VorbisFrame;
    onCodec(this[codec]);
    this._identificationHeader = null;
    this._setupComplete = false;
    this._prevBlockSize = null;
  }
  get [codec]() {
    return vorbis;
  }
  [parseOggPage](oggPage) {
    oggPage[codecFrames] = [];
    for (const oggPageSegment of frameStore.get(oggPage)[segments]) {
      if (oggPageSegment[0] === 1) {
        this._headerCache[enable]();
        this._identificationHeader = oggPage[data];
        this._setupComplete = false;
      } else if (oggPageSegment[0] === 3) {
        this._vorbisComments = oggPageSegment;
      } else if (oggPageSegment[0] === 5) {
        this._vorbisSetup = oggPageSegment;
        this._mode = this._parseSetupHeader(oggPageSegment);
        this._setupComplete = true;
      } else if (this._setupComplete) {
        const header2 = VorbisHeader[getHeaderFromUint8Array](
          this._identificationHeader,
          this._headerCache,
          this._vorbisComments,
          this._vorbisSetup
        );
        if (header2) {
          oggPage[codecFrames].push(
            new VorbisFrame(
              oggPageSegment,
              header2,
              this._getSamples(oggPageSegment, header2)
            )
          );
        } else {
          this._codecParser[logError](
            "Failed to parse Ogg Vorbis Header",
            "Not a valid Ogg Vorbis file"
          );
        }
      }
    }
    return oggPage;
  }
  _getSamples(segment, header2) {
    const blockFlag = this._mode.blockFlags[segment[0] >> 1 & this._mode.mask];
    const currentBlockSize = blockFlag ? header2[blocksize1] : header2[blocksize0];
    const samplesValue = this._prevBlockSize === null ? 0 : (this._prevBlockSize + currentBlockSize) / 4;
    this._prevBlockSize = currentBlockSize;
    return samplesValue;
  }
  // https://gitlab.xiph.org/xiph/liboggz/-/blob/master/src/liboggz/oggz_auto.c#L911
  // https://github.com/FFmpeg/FFmpeg/blob/master/libavcodec/vorbis_parser.c
  /*
   * This is the format of the mode data at the end of the packet for all
   * Vorbis Version 1 :
   *
   * [ 6:number_of_modes ]
   * [ 1:size | 16:window_type(0) | 16:transform_type(0) | 8:mapping ]
   * [ 1:size | 16:window_type(0) | 16:transform_type(0) | 8:mapping ]
   * [ 1:size | 16:window_type(0) | 16:transform_type(0) | 8:mapping ]
   * [ 1:framing(1) ]
   *
   * e.g.:
   *
   * MsB         LsB
   *              <-
   * 0 0 0 0 0 1 0 0
   * 0 0 1 0 0 0 0 0
   * 0 0 1 0 0 0 0 0
   * 0 0 1|0 0 0 0 0
   * 0 0 0 0|0|0 0 0
   * 0 0 0 0 0 0 0 0
   * 0 0 0 0|0 0 0 0
   * 0 0 0 0 0 0 0 0
   * 0 0 0 0|0 0 0 0
   * 0 0 0|1|0 0 0 0 |
   * 0 0 0 0 0 0 0 0 V
   * 0 0 0|0 0 0 0 0
   * 0 0 0 0 0 0 0 0
   * 0 0|1 0 0 0 0 0
   *
   * The simplest way to approach this is to start at the end
   * and read backwards to determine the mode configuration.
   *
   * liboggz and ffmpeg both use this method.
   */
  _parseSetupHeader(setup) {
    const bitReader = new BitReader(setup);
    const mode2 = {
      count: 0,
      blockFlags: []
    };
    while ((bitReader.read(1) & 1) !== 1) {
    }
    let modeBits;
    while (mode2.count < 64 && bitReader.position > 0) {
      reverse(bitReader.read(8));
      let currentByte = 0;
      while (bitReader.read(8) === 0 && currentByte++ < 3) {
      }
      if (currentByte === 4) {
        modeBits = bitReader.read(7);
        mode2.blockFlags.unshift(modeBits & 1);
        bitReader.position += 6;
        mode2.count++;
      } else {
        if (((reverse(modeBits) & 126) >> 1) + 1 !== mode2.count) {
          this._codecParser[logWarning](
            "vorbis derived mode count did not match actual mode count"
          );
        }
        break;
      }
    }
    mode2.mask = (1 << Math.log2(mode2.count)) - 1;
    return mode2;
  }
};

// node_modules/codec-parser/src/containers/ogg/OggParser.js
var OggStream = class {
  constructor(codecParser, headerCache, onCodec) {
    this._codecParser = codecParser;
    this._headerCache = headerCache;
    this._onCodec = onCodec;
    this._continuedPacket = new uint8Array();
    this._codec = null;
    this._isSupported = null;
    this._previousAbsoluteGranulePosition = null;
  }
  get [codec]() {
    return this._codec || "";
  }
  _updateCodec(codec2, Parser2) {
    if (this._codec !== codec2) {
      this._headerCache[reset]();
      this._parser = new Parser2(
        this._codecParser,
        this._headerCache,
        this._onCodec
      );
      this._codec = codec2;
    }
  }
  _checkCodecSupport({ data: data3 }) {
    const idString = bytesToString(data3[subarray](0, 8));
    switch (idString) {
      case "fishead\0":
        return false;
      // ignore ogg skeleton packets
      case "OpusHead":
        this._updateCodec("opus", OpusParser);
        return true;
      case (/^\x7fFLAC/.test(idString) && idString):
        this._updateCodec("flac", FLACParser);
        return true;
      case (/^\x01vorbis/.test(idString) && idString):
        this._updateCodec(vorbis, VorbisParser);
        return true;
      default:
        return false;
    }
  }
  _checkPageSequenceNumber(oggPage) {
    if (oggPage[pageSequenceNumber] !== this._pageSequenceNumber + 1 && this._pageSequenceNumber > 1 && oggPage[pageSequenceNumber] > 1) {
      this._codecParser[logWarning](
        "Unexpected gap in Ogg Page Sequence Number.",
        `Expected: ${this._pageSequenceNumber + 1}, Got: ${oggPage[pageSequenceNumber]}`
      );
    }
    this._pageSequenceNumber = oggPage[pageSequenceNumber];
  }
  _parsePage(oggPage) {
    if (this._isSupported === null) {
      this._pageSequenceNumber = oggPage[pageSequenceNumber];
      this._isSupported = this._checkCodecSupport(oggPage);
    }
    this._checkPageSequenceNumber(oggPage);
    const oggPageStore = frameStore.get(oggPage);
    const headerData = headerStore.get(oggPageStore[header]);
    let offset = 0;
    oggPageStore[segments] = headerData[pageSegmentTable].map(
      (segmentLength) => oggPage[data][subarray](offset, offset += segmentLength)
    );
    if (this._continuedPacket[length]) {
      oggPageStore[segments][0] = concatBuffers(
        this._continuedPacket,
        oggPageStore[segments][0]
      );
      this._continuedPacket = new uint8Array();
    }
    if (headerData[pageSegmentBytes][headerData[pageSegmentBytes][length] - 1] === 255) {
      this._continuedPacket = concatBuffers(
        this._continuedPacket,
        oggPageStore[segments].pop()
      );
    }
    if (this._previousAbsoluteGranulePosition !== null) {
      oggPage[samples] = Number(
        oggPage[absoluteGranulePosition] - this._previousAbsoluteGranulePosition
      );
    }
    this._previousAbsoluteGranulePosition = oggPage[absoluteGranulePosition];
    if (this._isSupported) {
      const frame2 = this._parser[parseOggPage](oggPage);
      this._codecParser[mapFrameStats](frame2);
      return frame2;
    } else {
      return oggPage;
    }
  }
};
var OggParser = class extends Parser {
  constructor(codecParser, headerCache, onCodec) {
    super(codecParser, headerCache);
    this._onCodec = onCodec;
    this.Frame = OggPage;
    this.Header = OggPageHeader;
    this._streams = /* @__PURE__ */ new Map();
    this._currentSerialNumber = null;
  }
  get [codec]() {
    const oggStream = this._streams.get(this._currentSerialNumber);
    return oggStream ? oggStream.codec : "";
  }
  *[parseFrame]() {
    const oggPage = yield* this[fixedLengthFrameSync](true);
    this._currentSerialNumber = oggPage[streamSerialNumber];
    let oggStream = this._streams.get(this._currentSerialNumber);
    if (!oggStream) {
      oggStream = new OggStream(
        this._codecParser,
        this._headerCache,
        this._onCodec
      );
      this._streams.set(this._currentSerialNumber, oggStream);
    }
    if (oggPage[isLastPage]) this._streams.delete(this._currentSerialNumber);
    return oggStream._parsePage(oggPage);
  }
};

// node_modules/codec-parser/src/CodecParser.js
var noOp = () => {
};
var CodecParser = class {
  constructor(mimeType2, {
    onCodec,
    onCodecHeader,
    onCodecUpdate,
    enableLogging = false,
    enableFrameCRC32 = true
  } = {}) {
    this._inputMimeType = mimeType2;
    this._onCodec = onCodec || noOp;
    this._onCodecHeader = onCodecHeader || noOp;
    this._onCodecUpdate = onCodecUpdate;
    this._enableLogging = enableLogging;
    this._crc32 = enableFrameCRC32 ? crc32Function : noOp;
    this[reset]();
  }
  /**
   * @public
   * @returns The detected codec
   */
  get [codec]() {
    return this._parser ? this._parser[codec] : "";
  }
  [reset]() {
    this._headerCache = new HeaderCache(
      this._onCodecHeader,
      this._onCodecUpdate
    );
    this._generator = this._getGenerator();
    this._generator.next();
  }
  /**
   * @public
   * @description Generator function that yields any buffered CodecFrames and resets the CodecParser
   * @returns {Iterable<CodecFrame|OggPage>} Iterator that operates over the codec data.
   * @yields {CodecFrame|OggPage} Parsed codec or ogg page data
   */
  *flush() {
    this._flushing = true;
    for (let i = this._generator.next(); i.value; i = this._generator.next()) {
      yield i.value;
    }
    this._flushing = false;
    this[reset]();
  }
  /**
   * @public
   * @description Generator function takes in a Uint8Array of data and returns a CodecFrame from the data for each iteration
   * @param {Uint8Array} chunk Next chunk of codec data to read
   * @returns {Iterable<CodecFrame|OggPage>} Iterator that operates over the codec data.
   * @yields {CodecFrame|OggPage} Parsed codec or ogg page data
   */
  *parseChunk(chunk) {
    for (let i = this._generator.next(chunk); i.value; i = this._generator.next()) {
      yield i.value;
    }
  }
  /**
   * @public
   * @description Parses an entire file and returns all of the contained frames.
   * @param {Uint8Array} fileData Coded data to read
   * @returns {Array<CodecFrame|OggPage>} CodecFrames
   */
  parseAll(fileData) {
    return [...this.parseChunk(fileData), ...this.flush()];
  }
  /**
   * @private
   */
  *_getGenerator() {
    if (this._inputMimeType.match(/aac/)) {
      this._parser = new AACParser(this, this._headerCache, this._onCodec);
    } else if (this._inputMimeType.match(/mpeg/)) {
      this._parser = new MPEGParser(this, this._headerCache, this._onCodec);
    } else if (this._inputMimeType.match(/flac/)) {
      this._parser = new FLACParser(this, this._headerCache, this._onCodec);
    } else if (this._inputMimeType.match(/ogg/)) {
      this._parser = new OggParser(this, this._headerCache, this._onCodec);
    } else {
      throw new Error(`Unsupported Codec ${mimeType}`);
    }
    this._frameNumber = 0;
    this._currentReadPosition = 0;
    this._totalBytesIn = 0;
    this._totalBytesOut = 0;
    this._totalSamples = 0;
    this._sampleRate = void 0;
    this._rawData = new Uint8Array(0);
    while (true) {
      const frame2 = yield* this._parser[parseFrame]();
      if (frame2) yield frame2;
    }
  }
  /**
   * @protected
   * @param {number} minSize Minimum bytes to have present in buffer
   * @returns {Uint8Array} rawData
   */
  *[readRawData](minSize = 0, readOffset = 0) {
    let rawData2;
    while (this._rawData[length] <= minSize + readOffset) {
      rawData2 = yield;
      if (this._flushing) return this._rawData[subarray](readOffset);
      if (rawData2) {
        this._totalBytesIn += rawData2[length];
        this._rawData = concatBuffers(this._rawData, rawData2);
      }
    }
    return this._rawData[subarray](readOffset);
  }
  /**
   * @protected
   * @param {number} increment Bytes to increment codec data
   */
  [incrementRawData](increment) {
    this._currentReadPosition += increment;
    this._rawData = this._rawData[subarray](increment);
  }
  /**
   * @protected
   */
  [mapCodecFrameStats](frame2) {
    this._sampleRate = frame2[header][sampleRate];
    frame2[header][bitrate] = frame2[duration] > 0 ? Math.round(frame2[data][length] / frame2[duration]) * 8 : 0;
    frame2[frameNumber] = this._frameNumber++;
    frame2[totalBytesOut] = this._totalBytesOut;
    frame2[totalSamples] = this._totalSamples;
    frame2[totalDuration] = this._totalSamples / this._sampleRate * 1e3;
    frame2[crc32] = this._crc32(frame2[data]);
    this._headerCache[checkCodecUpdate](
      frame2[header][bitrate],
      frame2[totalDuration]
    );
    this._totalBytesOut += frame2[data][length];
    this._totalSamples += frame2[samples];
  }
  /**
   * @protected
   */
  [mapFrameStats](frame2) {
    if (frame2[codecFrames]) {
      if (frame2[isLastPage]) {
        let absoluteGranulePositionSamples = frame2[samples];
        frame2[codecFrames].forEach((codecFrame) => {
          const untrimmedCodecSamples = codecFrame[samples];
          if (absoluteGranulePositionSamples < untrimmedCodecSamples) {
            codecFrame[samples] = absoluteGranulePositionSamples > 0 ? absoluteGranulePositionSamples : 0;
            codecFrame[duration] = codecFrame[samples] / codecFrame[header][sampleRate] * 1e3;
          }
          absoluteGranulePositionSamples -= untrimmedCodecSamples;
          this[mapCodecFrameStats](codecFrame);
        });
      } else {
        frame2[samples] = 0;
        frame2[codecFrames].forEach((codecFrame) => {
          frame2[samples] += codecFrame[samples];
          this[mapCodecFrameStats](codecFrame);
        });
      }
      frame2[duration] = frame2[samples] / this._sampleRate * 1e3 || 0;
      frame2[totalSamples] = this._totalSamples;
      frame2[totalDuration] = this._totalSamples / this._sampleRate * 1e3 || 0;
      frame2[totalBytesOut] = this._totalBytesOut;
    } else {
      this[mapCodecFrameStats](frame2);
    }
  }
  /**
   * @private
   */
  _log(logger, messages) {
    if (this._enableLogging) {
      const stats = [
        `${codec}:         ${this[codec]}`,
        `inputMimeType: ${this._inputMimeType}`,
        `readPosition:  ${this._currentReadPosition}`,
        `totalBytesIn:  ${this._totalBytesIn}`,
        `${totalBytesOut}: ${this._totalBytesOut}`
      ];
      const width = Math.max(...stats.map((s) => s[length]));
      messages.push(
        `--stats--${"-".repeat(width - 9)}`,
        ...stats,
        "-".repeat(width)
      );
      logger(
        "codec-parser",
        messages.reduce((acc, message) => acc + "\n  " + message, "")
      );
    }
  }
  /**
   * @protected
   */
  [logWarning](...messages) {
    this._log(console.warn, messages);
  }
  /**
   * @protected
   */
  [logError2](...messages) {
    this._log(console.error, messages);
  }
};

// node_modules/codec-parser/index.js
var codec_parser_default = CodecParser;
var codecFrames2 = codecFrames;
var data2 = data;
var isLastPage2 = isLastPage;
var totalSamples2 = totalSamples;

// node_modules/@wasm-audio-decoders/flac/src/EmscriptenWasm.js
function EmscriptenWASM(WASMAudioDecoderCommon2) {
  var Module = Module;
  var out = (text) => console.log(text);
  var err = (text) => console.error(text);
  function ready() {
  }
  Module = {};
  function abort(what) {
    throw what;
  }
  var HEAP8, HEAP16, HEAP32, HEAPU8, HEAPU16, HEAPU32, HEAPF32, HEAPF64, HEAP64, HEAPU64, wasmMemory;
  function updateMemoryViews() {
    var b = wasmMemory.buffer;
    HEAP8 = new Int8Array(b);
    HEAP16 = new Int16Array(b);
    HEAPU8 = new Uint8Array(b);
    HEAPU16 = new Uint16Array(b);
    HEAP32 = new Int32Array(b);
    HEAPU32 = new Uint32Array(b);
    HEAPF32 = new Float32Array(b);
    HEAPF64 = new Float64Array(b);
    HEAP64 = new BigInt64Array(b);
    HEAPU64 = new BigUint64Array(b);
  }
  var base64Decode = (b64) => {
    var b1, b2, i2 = 0, j = 0, bLength = b64.length;
    var output = new Uint8Array((bLength * 3 >> 2) - (b64[bLength - 2] == "=") - (b64[bLength - 1] == "="));
    for (; i2 < bLength; i2 += 4, j += 3) {
      b1 = base64ReverseLookup[b64.charCodeAt(i2 + 1)];
      b2 = base64ReverseLookup[b64.charCodeAt(i2 + 2)];
      output[j] = base64ReverseLookup[b64.charCodeAt(i2)] << 2 | b1 >> 4;
      output[j + 1] = b1 << 4 | b2 >> 2;
      output[j + 2] = b2 << 6 | base64ReverseLookup[b64.charCodeAt(i2 + 3)];
    }
    return output;
  };
  var __abort_js = () => abort("");
  var __emscripten_runtime_keepalive_clear = () => {
  };
  var timers = {};
  var callUserCallback = (func) => func();
  var _emscripten_get_now = () => performance.now();
  var __setitimer_js = (which, timeout_ms) => {
    if (timers[which]) {
      clearTimeout(timers[which].id);
      delete timers[which];
    }
    if (!timeout_ms) return 0;
    var id = setTimeout(() => {
      delete timers[which];
      callUserCallback(() => __emscripten_timeout(which, _emscripten_get_now()));
    }, timeout_ms);
    timers[which] = {
      id,
      timeout_ms
    };
    return 0;
  };
  var _emscripten_resize_heap = (requestedSize) => {
    var oldSize = HEAPU8.length;
    requestedSize >>>= 0;
    return false;
  };
  var _fd_close = (fd) => 52;
  var _fd_read = (fd, iov, iovcnt, pnum) => 52;
  var INT53_MAX = 9007199254740992;
  var INT53_MIN = -9007199254740992;
  var bigintToI53Checked = (num) => num < INT53_MIN || num > INT53_MAX ? NaN : Number(num);
  function _fd_seek(fd, offset, whence, newOffset) {
    offset = bigintToI53Checked(offset);
    return 70;
  }
  var printCharBuffers = [null, [], []];
  var UTF8Decoder = new TextDecoder();
  var UTF8ArrayToString = (heapOrArray, idx = 0, maxBytesToRead = NaN) => {
    var endIdx = idx + maxBytesToRead;
    var endPtr = idx;
    while (heapOrArray[endPtr] && !(endPtr >= endIdx)) ++endPtr;
    return UTF8Decoder.decode(heapOrArray.buffer ? heapOrArray.subarray(idx, endPtr) : new Uint8Array(heapOrArray.slice(idx, endPtr)));
  };
  var printChar = (stream2, curr) => {
    var buffer2 = printCharBuffers[stream2];
    if (curr === 0 || curr === 10) {
      (stream2 === 1 ? out : err)(UTF8ArrayToString(buffer2));
      buffer2.length = 0;
    } else {
      buffer2.push(curr);
    }
  };
  var _fd_write = (fd, iov, iovcnt, pnum) => {
    var num = 0;
    for (var i2 = 0; i2 < iovcnt; i2++) {
      var ptr = HEAPU32[iov >> 2];
      var len = HEAPU32[iov + 4 >> 2];
      iov += 8;
      for (var j = 0; j < len; j++) {
        printChar(fd, HEAPU8[ptr + j]);
      }
      num += len;
    }
    HEAPU32[pnum >> 2] = num;
    return 0;
  };
  var _proc_exit = (code) => {
    throw `exit(${code})`;
  };
  for (var base64ReverseLookup = new Uint8Array(123), i = 25; i >= 0; --i) {
    base64ReverseLookup[48 + i] = 52 + i;
    base64ReverseLookup[65 + i] = i;
    base64ReverseLookup[97 + i] = 26 + i;
  }
  base64ReverseLookup[43] = 62;
  base64ReverseLookup[47] = 63;
  var wasmImports = {
    /** @export */
    "c": __abort_js,
    /** @export */
    "b": __emscripten_runtime_keepalive_clear,
    /** @export */
    "d": __setitimer_js,
    /** @export */
    "e": _emscripten_resize_heap,
    /** @export */
    "g": _fd_close,
    /** @export */
    "i": _fd_read,
    /** @export */
    "f": _fd_seek,
    /** @export */
    "h": _fd_write,
    /** @export */
    "a": _proc_exit
  };
  function assignWasmExports(wasmExports) {
    _free = wasmExports["l"];
    _create_decoder = wasmExports["m"];
    _malloc = wasmExports["n"];
    _destroy_decoder = wasmExports["o"];
    _decode_frame = wasmExports["p"];
    __emscripten_timeout = wasmExports["r"];
  }
  var _free, _create_decoder, _malloc, _destroy_decoder, _decode_frame, __emscripten_timeout;
  function initRuntime(wasmExports) {
    wasmExports["k"]();
  }
  if (!EmscriptenWASM.wasm) Object.defineProperty(EmscriptenWASM, "wasm", { get: () => String.raw`dynEncode0157f2ad514d¢­gAÈ 7Â-ÊêÓ3ÌàÓwÊzßéE	®ä9TèWÏM¢{»@pîV]µéÓîS%«ÝO÷e}i@ç*"tOÍÉç*ebm'X&·Zõ~#xX'dÏôKd«²Î+º£¦ç1Ö÷L|=M_at|­rÇíÃûh2½ É Ò.8ô×N8ZÓuöÇ#¾#PY®ÙÆ¯B#ß\ÒÚú4ÚT$ôäDLì,4ö¶ÈÖ®XÞ»"l¬NMD4MáòÃÌ¼8Ü*
9 ÍR-qºzIví2Ø0tæ
#»Ì_iÙNfmwW[_;¶ÛnwWÙ~ NôÊþþÎM|ØÍ=}ó²Ì% JÔ¬Ì¥$vúÛäé¼éÈðÓÈbÈj6¹t"(: ú%øÃÞó£ì$åâ2}îé7i+  lî:+n«~|³K«eÉ¯~ÐL Ì6ò­z«#gî¤aF=MÛÖÍ¦f>ÌáGûú"V¨ÇJ¨i£ü%Ø,ÀË p»VÅR=M;,lwé*lêKbïÛÍU¾ßIc9¸'h0>ª µ;®N&ËdæLª¹+c{lîjôQæ²dÞÛð ¼àëµí¢áêâÚpw¡Ð»"+KhO¿£²ÄeC~RÈÙ\e­a4=}Ô49S¬Ó ¥ÎÙ= 4×¦¸oÀ-S!JC©L[­o´¾íßnõ×Ñxd?mih3NÊp©C
õ^I(z	i"Wå(¥æú÷(n¢{fq!î>KÛ9¶?çÃ{
!S2ôÀ)8â9.WaLR &ÕTà8{nBIf.~ï5òæ"zÿón%Ò#Vx¦cÑÍ/=}§9\YVUû¾ÛV,àÐk¯ÑÛV/çì= ÄÖn¼Û­ñÐëü5éïyI>¦ÇÕG0G>æe>(y;üxíuï R08Îà§éoÐ$:ìRÐ»½:UÌÅ=MJY/=}CwÁE·èâ2EÐ=}³AÀôÎ§CÍ/e­Où×X^;¿¦qvé\õr]è6µÙ¥Tý,s°ËÍ5W-SADÑµ8â"9=}õÛ«R= &ÔÁ­HU¹A!6smÝ§ú÷\- 6ið&ñ½9ªT[Â	#I÷f)?F½o¡õ(BÁq¥3¤û´_(gÖ_y¿Ëü²>Ï;»Ð-}üÕf	Û1³SfÁÓ×X pôÈ¬â'<(kÝ=}¦k±Óê,BÖÜ",Hòp´½s\¨VÒÁ5³Èù0eZ'¾²
:OH­4jÄ¥ó}äé­q3.Xå¦]ÿÒ¸¬ö£í öég\¹z&ê4ïçÀp²Éá}IjþÍ³Ú2ë\X¯{ËêV>-üBæ£RÎFxvÅà|mio62fÖÂ95ÕBTwªVêù*a fCO òºx¥¸ÏùfDÒªÕÆ!fÞ¥ØÕµ#)02x)Ú³sß¡ ötY/þëGKÑ©£Ï-uòÝ}(%·EÏ#ÇõZÂàég?¢tjL7ÇfÁ£´+k?%Gúô8#Øà%ÛÎÅ^Ä=M*Edñ½Óµ½É¯zìûÈ0ÐsÐ¶ê(ð¿£ÇH[ú[nQ4>Ý8³PM¦º6×¾Ô¨ÌD´c¨Ì4tÏÏ¥¯Lô-Î+ÎLÔN^>ÆºôÎiY®ü¨örÓ<×Ëò.-°ÝB;":ScöäM¸á}^éofoÞsKÇ4'z-ãzÞª6ðqÄýÕõÚðÂL¤ò (½óv1c*º¼Ð¿û£rÀáíº+{çNqÀ¼ää/Ïr_Ü´ªèA"'ä_&Át±Ísú½ß÷ÆúæÍÂÌ¡HÚÎ]  Õ÷þq? Å? ¦Lú~E? Å? ¦Ñ9åõ_ôKñûá9hÈ÷e éyVDÆä9¥HÃ¢¾ÓìmYHm6I9¯å¨[yÖ»ñâGXëÑ'þÞë.è;0Zª©O=}å*MÞ¶9Ífgqº]SaNº¾qÞ½£Bþ±ãÂ»ÿ~=}ZÕ¿"Þ*B¡Úä2Ã±Á«òG!-ÀôüÍù÷1ã¬Òb¾±±D¿xýtúeòM DuïM@D8uñM0Z=MüM_è%ßàgG%Ò0¢à!X2Dááð!1Fþñ¾H¬¤qªbRN-(ÎUVý¼¬M¢òûTQöÄÏ©ÅýÇP¥ÉkvLë.M§v¨£ÉRIVÝ±éZ¸S[ÔÄBM1RÔVéK*QÄÃ2³ãÄ&=MÄ2L|^ÊF"¨|LR¡üÊ£+ÂUååÉÖúsj¡Ú"i]TÞHÝ¯niëoés&<ðÊ)7zbslTÝæßZs/ÎûÊú¨PÆû¬{eec1Báúñ6b®feeÃÇÒYyçWGáÞü]FÌ¸pÀR >ëkçKòrß_óßw ÇÄ0	wÍy	Ø×ZæÍóÿ=Mq»sCõ0¼ÔåØ]$q×Ò/¡) ¨Ü¬MîÁ¶áÛà>²Ê:k¤©:ýV»¡ßMÛ13ÆÅÅqØ®äýýlRôé¹ªX°¶ÜÝÔm-q©OK¨¯^¼p/ÜÈj_¾¤ÑÒ#Ñ®fKò~È'=}d1Ý·0Wëx{µÅÑJÄå¤ï2Êj¨·Ô7£9oT7XÀÕiÿ)/;ûé¬ðÊ¾í¨à:U) 3Ð¼m¦¬Ý±<ÿ<0+=}!=M+ÄÖeu}rQ¿-D"¬q÷.ãìeáJlìBß¹«¾ÿÖÉÃ&Ø)×¬êö#Ïë®Ó¶Sù5Ð¦y|ûí=}*ê ÑÝ.ÃNýµõhL1Â!{uÿak«ñÄÑ¦N|âÊ£1ËoA$ê;½£çý{1l3Í	UÈûô+ÇÙ'Ltä5³Ì:!W îû³î÷rø[f®m@Ù|êDdç4àç'6/T¾$VH5Ä×ju8#çàäjðßkÅ§&%ÔËr5fè:lØ®7HÑ# ¦IE¤¯²QÁG!µNdð~ÈVuñª½Cì¨l,É#Å.afÍT7V*§ðÙ5*RØ¤´²A_ÿ¬«ã¦ÏMCÄrNÂ,Ä8ÿ:¦1éReÉìÉéÀYíI(;(³+Ùû±Ø×Bì\*òÐ¡49q.i±\q~êÏ²Jð¥¬qÑMÜ ýt?êBÒ=}Då³èGðÅ.1¥ ½¥¶ÊÈ²Åa?ýRäf+<-@3d
-î×à3ÕýJÎEõÉ9)ªûÃ6øêÓä$dî«,ÄCCBÆ®³wä[léI4rÃÛ¥¢7È»ö° 229-üÈá¸3V¨ÙÉ÷ ²*ü4ò\!úË8°óÎÈ¸ÐJ~CPûµkd6ÑçOh6)>4FöÕ#2N×1ÌóPôPÊ%NSÐF¢	ÆKÏ%à;!½ö0{iÅGÁusÆ:1ÜÛi÷ØÉö/	gDyR Ãqc»²n3­²mÇ"Ù¹Øa\)±ÇâîqÁXÎh·áòÄ[Á5»6N$ðN4RCî»t\VðF6#N$~Böª¦ü¨ÉÕ8íRÁúµ³ëÔò&çü@$Sýoä)¿]=MÚi®GwwÀFÌ&¼¾}ps3µ ÅF«í¬lR*­òn¦¾:-{1FWýÖ¦¸NK«¾Tk,éærá~ÌÑ¯®O¶Vh·ÔÐ$¤´Ý°#EÐ®3u+bÚýK¦,¼ù­F5$TVUDÅUr}×AñÉPÐECsÎpbü²
:zXV,L7¾æ_Uî-ÚzÙuÓÍ{ÇBÒE.M'thØ¤wWìWhWlâØ[ØtW£Ðe´h2,ÌS?³+% ûÑÝ´}^Ñ¡îF¨ò÷= ÔÑ)>]²OYáK1JT .ÝsÉÐsNÏÆÝS;v_PªÚ¾vN800ûCî¤¹U;:æwVSBÊgaóm8~ãP*öñ"w¥C"0 õñjøÅÍC¡§DÉ5y¿#_Ø81 +ÍuW¢E½NÛ%gx^~;ÿXF øïÚÒïDg«âý±,©kª|¨£ì¬ã¹gpø=}òÝTYUC'!k­= xØÀª+§eÁó>!ùÑgÆàz.Ý 
jêìúËërÉå×s÷ca*-a¸D¾+ÿ\TcÜÂ{õ¤q¡ñ{pàóÕÐ6'frèrCÓÿ[A&MîJ¢oúïf­öðÐÚlpIs3Z©ñ³µLm±#Hµ²61)°Úó¯	@H=}Ï§Ò"ØA¾²ð}öÙ=}Á¯ öy;ké+¹n¿iÊÏÖ<ÛÌ¯_93láøBMrQî)6~M|zufq¢GiõR8÷J
°Þª´ÒUüÏ5±þ>)ø HNµrk¨#ø£È ¢Â^\Ól+IÄ­Þj-6!Ed+g3u^ zÁxcqkÍ&§KÏ«e.{'À;O~Ýs§ikýê0er% k-Ó\8ÓWB³¹õ5¾õ&§ñ\æòo>¢Å§i%~Ýwd¸d»«yúáyúÁ¤»«yúÁ´»«ì[åìrÈ«k	è¶óüËÇcÁ×iðW· ÐtÚçE ôU¶-4Xô2rEôNTäÞ×IôÄ¯èÞH[Îº?î%ÇxLD·Jâû/óÑ/#Q:å2:tüuÆQ8Æ©êjEïÕTÆ§!çájìsÖ¸M1§K×þ´E­¹-¡%R¡ÍÚlG%TtÊÀã*Óo?-ÖT'sa	ÅJ§Û§iîéPdOÃi[3ÏlÒ¶æXvÉÍÖ¡VÖ>Q;YHp;»¥
â
¼¿
2X!¤®|jmÔßgxP:*«¼ë7ßVEðÐ6 ùùðf´ ÄÑÆ_Þw}´8!¢l¢
Qrãàd²Öjq ká,=MÅ2sclÌï= 6·3!Ì«µfÈ]TWÆÝú«©åæUi,R0|®}B°k°V6
ä	Eö5¶5 ÁPº|¸¥?jAxWJæd¼¥@ªá¸ÅBd´;2ò0ÅÊ§6&HÊÆG*LrOÀQÕ!æ|D(·{\¾Á¿îóÜ¬»¼áª©½pðÝ2ç£ðªå$½³
ðª%7#ãAØhÂÛÛêv)<Y@)¬)øý;ñ@Y@£çM
l+¥Áöj»¡ÝÙ¸o¥ù\ok ý¼7lSá\Õ\]µ7n]ª»r]YÍ7HkÇ}×ó,6YÔ¹Á}£ñ&Dù ³u|'_(r÷Í&ò¾2j$T3CØ/cLòøU@Mï2K$@þóNdT/Ú2øIM0Íæöð}ßÉ~ºÿu&¯tÔÎd>tìë©ëY%Éâjgô²<óï¹ûÙFà¬¬Âïa]*ßwºcCh· «yl÷ÐxÝÈo~o4:Ö¸JRÿÈÕÊ"SíãìPð=}»¡%é »Õ¢ýèPðdù²8OÈ}8/\Àõ6bû¢ /Smû"k@1ÿtº+ER\>7~*ËØ¶
y²ûJ²ç£Xkhl%ýJR¯nï/kjò¹¹z}ä#¦õ6*ý9½4xJÒIÀJÆaE·êð­&¨Q£åJsJ±I$ïéFìSHö¢Õ=}b öqJjÍ¸àæjÜkø½/»kÕÀQ¹\ÜdøTb2ìx±uù9!Õ«¢¿o1usQé.-qøÀoÑ+JÑïÉY¶¾¯Ù¦JüwnJ$iÉ%ùñ¬rÎwÁu|#cõoSï§XÄ_IQqlPöçÚp4ËÇôý;¥ %Þµò®\©}\3ÇÞÃ»ä·TàYÒ$[ öºôwwâ¼5+å6¼º?ã)¡±@»èï ¼k2¯¸¤{¡ÊLë¬|«nøã,¼±´ÜA}­ÀÌ³&'á¹Ü7Ýhô¤«ÿå÷Y9Ì¤ú.|N¦úa îYu¦X¾7 Üaz(´ÜaËúaïÛ'°!ûÚ·-×Wý0\©«Ìê;¦õ»©½~ÐaÂdÎyµèÉ\«ôÃO¿¾ä­ð´ ÓÉ½OÅ}aW¦@¡lsÈ|cÂ:¡ÿ'uöL
]­ÙªÝW/*¡Nk³7!
íâ¡g=M³+ß{:¯äîêÂ.ÛÌ³Xjh~¢¸fñáâÝ­[%+Â§ÿ¸Âýwës= ýiÒHé(é\iZ¯äëeäK¤Ëåò?Ú®ù3_ç/ât­ Ýòv tþåcý	n ð¯\¹,¾xÁµå©¨	³»ª¨*îúÿXîß±ÖáÿlªöØQC
÷õ£Õ³ûf©vDT&TÑòõÑebxK3§Ç«Q¾P-ôB§QÌåPÕíçëÈtE]­Gn#h¹óvªíø=M÷ç:mÙãÓç¡¨§Ð±<mÏÄ¨óÅ¿|­ÆûÐ"Çlöª>&¼>|Ê2è+0Ê0° Êðê+C³ê«ÎB{¬õ"!Èð.#b¥Ìb¸Zæí(IáÚÞIxÆËcd\-EFÇè.!EBGOª?H#êÊ?2O@²õ&Y%MFÑþ|ÁPfë;F§E-øgF O%ÀÁþQåtÂæn:ÿaú=Mp6Jvú]n²|Z
´+XVJaì£sV»ÓÂ©Ùav?N¤®ÈùãcLýQ8}ØãNk¸ßGÔÈ^äÙÒ¾y8]Ù¹]äUS*Í6öÊÍL¸í×
v.pyEÆôð¤9*H>BÚ,)N×nx¶)ÆóèÙN%§í±T!aAÐ}@PvôèBFóð
åÿÞ
%çXMÔAcËlJî(Ø¨:Úy½ÑÀ¿QT P6VHÖUÖIÒ4TeIÖVIÆV@VT¶S>K²oSTÊtú$?7õÎðß²Õ6MÉ<:Ò6TúcWÏÅLÙRrFóÌr){I¹Ë
þwº.ÏG.ÉÈÚ6Úko^þÒ
÷rMy"= ãioÓ®ÜvDÄ9Læä!NLLÂÄCQFµu«OÇs,<ºà¾=MP×P.6´ÔÝö±q26>ÎÇë=M¦3úõó³t^)¾ÐÎýãv°Ëÿçîó"XV¶-øáóÒç[K* PçèËö~Xç~sHg8»Ø·Ñl1Ð1VDâMñgÀkV)í=M³/gÉS»e0Ð{t+²²anÄ	¦²áæi-ö¡ß¾¢õ= @0©ã= n	Z¾¢EÊç T\ûÕËÉÍ^~\-mÅ»à.¹Ú{çÎÇ¡m)Æ¶ñªÑæi$õO+õädÃ»ãåèºcÇé¬]rÕE©!'áêXÈF°p^·rCÉþÈ ÝÛ38õâÎ¿»ûüÀY-¯¡àXkL÷½M¸Kã¡ÑwO$æ¤ÏÍiêh¤ó ?|8*1SbêXKXtWja#yM¥x{ý[¥:7xrK]¢!vbê÷w§!ö>!ê¯^c¨~ëºôÈ<©´P= Ì$ìÌÔÁÆ6{Eå	¦yÎÓÌTvÉd®EÇ×Ñ­Ö§Mª¾Oc½ÞÏ?,ªä9éú æXbk·|Ëü4½ìrV¿ª		}íÓ¤¥S¨K]Ã×X±Ø|åÃÂø¶ì,É ù÷4aV÷6ËPÍ¶Q3²{±ÌQ±6Ï%wëÙúáÂ.ß\mdÇ9cÒÜìmûË5+Z² %ÃÞÑ	9úqX²Nÿæ1¨,õS 'èI ,=}(úQ³aß¿õS-\Ö3­mÅ¸Gá|p»Ð$¦$;ü>bÁÃ¹Û£X?h¿ÝõP¯l\¡ÿ8Ûðò½¥,k1KÅ¡¢R¬ö(Ò½öHë1¦zm¬»qÑ 9}ïÙÂ©Ä÷»Ú;L»/ßÀhüE$kÌòÌJ+"	&ô,ÊümÔ|bVÊéËO$V´ÃRêÕ3ýQyuÁ]J 5%Gv±þ	H?ÛÖL5ËÁË¼ÔPK¾Lb@"´»Íö3Yî²NkÕÿ"\Êñ.àß¿×Cc+=} #:PöÊkÛ¹YÉ&sdGñfÉáäú§5<çÍ¯öTJô
2S÷7¨äK7¸ç2qOZfo-óvv9åº+¥8tn³5,¥ohÖ-Áé)®Ëß<¢£sMn)ë[ÔÉq¡8÷ÂÛ+øÛë5QÙÓ<aøÔ	¡K'Ø>¦ÂI¶Â{ò6AÑû¨¸K#¸SÜS-îr¶><<jHöÅêü¡þö¢®Ì»n(ÏB'w³ø ø'ÅÛßª´vM!C³bÈê¬JÒzB6×mÚÉ°ô
*C7ÑL®%Ó']t0×ò¶fòiY>P"nÜ=MBÖît¿/G0­Ü=M%ÅòsºQCÜ_&âì1ÆÒÖ9@· Þ»òrNéÍ"·æ_ÄÝÀÕÚëdÙÉÇ«$ µ"ÙI¿Íó&VD×²Gn¶­©÷!ÇgÃZð«bùOhZÛn7-Õ÷KúRDâ·Lv³oÃ³,Æ´ß ®n 6¶{¢¥äaÑJYÖ<3*6x¯Qp®f¾lÛÿµÈ%áUÜÞV[Haß	KT;UP*ð ,àÃÃýwÊ#g)£ïÉJÈäÎÖÉq»ªÈO_MD ÊÓ#Z=MHÔµ
%;¥RÖþ= Öl¹ÊVp+'wê_	+<rp¶æJíæÇOPÑÆâ²ËoúB¶z»À17 Bcä¬¬Y$±2KMçI9çIÓüm÷õîÈ¶óEüz¬Ç5åPÕ:AìtÁI¿=MùpæÜ=}}^RÇºÔûóéæ¾Fõ=}KÈkyeÃ3+ù8lËáøVÝýÔþVMBÿ9Éð9ï?»áw]P#~síd!rÓó= ±GQzåWDj,³7.S1=MáCäïÖ4±YwLÖ²UÚØè+3y¨­«6}ìÎ Éì 8N Ç}Üð;µæêet3¬ ê¥ÂüBvkÖ¶Oè\áë@zlÜ[ÄB' håpÕ_Téå:UÅ±² ÕPê¶ æ«6£$ØÁµèÕÄèÂHoaÁámwP[ÙÝÐóÒ"eA=}{®7¼à$SíMaj­à£JÈ OÎKó+÷/QUð§âBÞ£sê?BÞ×(w¨å©Vù×OÔnñ&ä©jþ >¹@¹j¼#@GXqáÃphOBKb$@6qV¢¯$×ÓÜ+)SÒX¬ä/zÖ#¬¶ TvU7fÖ6 )ÉN© oaNÙëx¡||üaüO ßÎ¾9¡¨âgaÞS²s¦_\äýÅE#nL²aÖ¢èjàe´lM©hø! ¬')ÀðdÆ©§·=}7FòCkÞ4*×ð&"Xâ
ScÕ6Ã?x9þ#³=M£aIZáÞç/JÍg¨-ì"'ÞghN0ðügp¼®êÔ¾5ÂêoºÙ©o-æp«hÍqáÖ|¥·ç³È®é»Þñéñ6h}¼¦<4ÎB<Ä!¤p$ãñôÙªP­èÞÚ8¬Tû¿ÑõÁÛ[õìP¼§ù¬·ñÎÄÂqâ¬LçMàrêy"bÍó]Ã»àæ*ÕËbO|µïóspÝh¤ìemoJaýâÛ|.#âl³©ü|]À¶µÙ4vTbÑ¼ß2{Û=MÇ¶Û©Þ÷K£Ù]í-,ZÆKê¢ÙÌ³¥º@pç]ÄÜ{ªCËy°­èça°Ìb°*èßaÀ)iÚU£­Z	Ýyi]Ûô*U¶SÅólêê½R¦Û*©x}ü ¯¹þ ¼{£Cne¡ã°ð¡w£¹ùã0q¢ ·c´ÛÅ æN¤ßA¦¼*§*/¿âop³ÇcQÙ£¼*ñ p)þãª½°ëÎOêÌdf3²ËºÜÀÓ¸[z"uòG#Y¢¢¤»yµ×°×n=M=}©!ÉÞº£BË£ïjx¯tá]ª*Ó³V°ðê\ìºqÿ3áìÈäÁáí(ú©:jzgÆ1¿!~mòdâ´âTé±G'jÆ«Ã"Dª;÷ÀâTêûØÝ,#©þNWZrNæÐEV°Þ	=}q¨D(çÊñ,à¬P°ø£ÈVlÙ{ÍÚ¤2 ¤Ïd@[ähï³ï7Rs-P¬9&»Ïc¡åqJ¼->ÕNdàÒüÊ«EN¨Ï
käIÏÍVÍ©Ô,B"YI¾)ËÜ0ª²sxâ$ëÍ_Jó¥µÁ¥ëlÕr¡Üè4ªÅ¶éçFV×}WÛ{]=}Õå¨CpÁÏ(ù¨O;(>s¾Íàgý gý7j¢ïÕg[¦}áweiÏªhÆýzÆ=}¤XÉÜS÷Ïm%;ë¹×bX¬3ev>ØcuÃîáøÜÝù§£æ´ïýíþdô@<ê!æÈ-%jSp,/9}*ÈS9.æuEèMP]0 ·(µIBS¼iWyR±>¥ëñOha©pÇVèfy¬UãìBè©h ²ªÍÓ¤0Ã¤0 ¯}ÒâàÛMGøáÑ½òß©¯F,élzdgâ£a#ô¦óÄ»Ô#eK8¨DkÀ[Ùbsú¼/ªB·ÌaYCOäúö|Q_Ï<sº9D)]êWÇ[ùß· hFÛ·rÊãu¼P¸çÄ=}O-Ï	bGâÄk½ðW_xfÀ\»áÊeF;ú¶ýW«Ç¿äÆd­nêæ=M+ = }VåkX .,ç
¸ú)+jÓåå¾ºÅÓ÷>/pìym:ÎµEÇÑÝëw¨¾èÙàämq10ãs#TNU:¨Üâ¡K&æ=}¼}Ùmþv9d9¦¶è­:®ûDuø¶çOîbwÄÚd\Åî= $­¹¶Çù­	³:æô§°bÈu¥a½sx»ýópÛä»'?Ë[y½ ##Û×ðnAîL Ýpcqºa £c@i;ahxÙ½[äüx{¨= ìÞp¹ù¯Õ½ñ# èï<76hÀàØt'- 7gÞ$ib±eT|¹*¥">P\ó/Y¸%,'rý®+)dg¤
%*;B$úý@¨*á|¤ÉZMÁKè27¥@é«DÄUãRï0{èu)5à5'c²ù'Þ4ú
 ¾ ;J| Þ¡éÆ·üòÞ{Ñu1
õz»t4õãIôáÒ2ÚÜ/ð|>¼o³ø¬l±µ8G	þÉfHFÁóÍdÖ;J«Ò$Æ9ÕjÚòðùÖ-AGn Q{Qf!ÞC"! ³ù ¯WÕÙ0í¼Í<¥$I/o7ØO=}ûó­ÌÈåâ'ÞÄÏx¼ÔE¶Q®Ð*3"VÁAïÈÅïR´«T°-ëN¶®$»(G6 ý¯SV ºEäÎ8EVÞì=}U¦uzi¢#ôá
¯ G§ =}d¤¶´:­uVÿêÂÒ#ëA&ÁoÂ9Þ§©d#Åoê²Ò45KaX8]µ$Xöø° m]éÝ,
{k¸Ô= ä¯¾k~Üñ{cíZ?3¢¢8´çFOËvFð ¥#LñTaÑîûdíX¡ >ÌøÜ¢qÖÝ¬
øX:ÕD64õJ,ãð¯Ùé´6®ìÊ|-$Nq.,ª'õ ~*eûhôMOóMF "û*nT7¼iúUÖëÆù³¢P«U¸ö÷3Pa"öërë²ÝäAû³øv"à#4TÕÞ
@îN¯|ÿÉú|)èÚMÎ 2rb·Ñ2DCm6PØqæZæmífKø\}<Ø P{ÎÒÔ¯N+¿Þ­2&Á®á>ÿ^ÍÍNVM/¯è×æ½fMQ0è*wxOÅföÍcµºrªHwòÿ	·MòÞãeújì(Ãef¬ð³«<§nP­¯'oVw¤o+Æ©øíÿÕÜaúù·Ñ"Üù|76>Ò."Ê°s¡)ñÿb= MÝv¡h­[êdií" YµxÚçÍøÜX<SÍwÌ2Ê®leM.Ne¤/¿Ùåñ·Ú)¸ï¬[¬7¿r ÙÓÖùë©Íþ¬çDzùkìø^$qfÏ<÷)]½¨T%Þ$þ ¹Fã´<3Ü3 2Úq(ÊË8Áà¹¨Û1q¬>¨·t= @rO(ðÉá .8o¡~;þ²ûJºÙ ªã2÷fgÿyØHàªZF·dÌjþnû@héýª)'$5Ý%H^ê¢ûzó÷òD2a!{}Y8¢]¥ZCwx;GôÑÓ=MñÕJÜ®«cU¿S¨Oê$ÑòxsMr5æK[9a®á

¨upÒ¡wkwíCAù3åydTÓ#RcÉþkIýþÇPu3D+Dn%Hvi<è'Ño +ÇÉ­ÿÇ×í¯u¯ûdT]+nÍ©aÍ0(l»ª2ò¼qdÎÛ2¯?­@Ïn\nïm^òvì¸ñ!5åX¥ZJ7´Üòôm ÒóOß®Ôl½C·Þµ® #8ôñØ¥¢Ä±ÜyÛ> n-Öø½pÚÖÖôòó¶fÖõ6¶^VÕ×V]PIÑO.#ÞÌGv[OÆÉêbB8Ç<æ-ªøV¤ÅIìLG¶h¤²^V¸×V²3;B8!ìµZ¦ÜYV .-Öä±^V¨×«
uÀH±ë^&Ä· õ5Els»MþËj2Gø¶²L@y-î8ÓáGxr­= êv= eJD«qW}´Ê|1pN??ÙLÛn(yÛ© _Áf ;#QyFê{^zÈtpå½óP$ÞÇ¢æþý£þ³® &ÚÚgí¯Ì%ÁÖC ÀaÐHq>µ/ÓäØ[«9X!ëy*æx·5go3÷9å=}#êûsÚ1¯k¥afC)ë0e;aãòÎ7ÿ[þOmÔ¸R;/ÇhÖÍÔ×g·+eÉç <ÿëHµtÜG7Y\¶tWûîÅöc!µxü.Ø4ìîþ©¾Ñ3=MôBn ªÑçxóÉåz°ük	Uù%G8Ëy6Ø/Ä+,T%Ù!(ÎIÍ¡3$?µUºÅ>vµo7âõøär[Ï÷ÎÍµG	|Ð{¿Xa^o9 ´ì¯©Ü;ÑtãvM	ËSPÐ¶)&eÒýT°O@q=M8&,èj&ÊÊ}f¦´&Qd?xÖ[g6Û¾Yã2ã °£Ä«jªÄ£¬¬ÝëL|¢r8Ø[=MÝçæ½á6 ßb·;Ãy¦·ÐVIËõì²Û¦"Þ¤Íµéïé\g½Ð´Dd³g_{âÙé¼w¡æfÞòÜéÝáºl¼*&§b«ùÑÓæm¬õ×ØÙßé)á©»+FµM¿Þ<w;÷ãÊéin¶-±?9eùÈ[çÓ¬sËNò&û-8U^åï@xû¸üÏ2~ºgmé,0¹óo&SU·ÎEÏ  $ £·;t!ÿhky5ïC¦N´hÒeù¨Ø|ø<<ãNF%áúæs¥|®9êU:Ùw,ùÝBHGë+¯mÙù]ÓÐâWPÚÑðvwÇ3²øZha¶ºãâ5tWY½ø´8Nô¡¶£DAz'Uæ»*wÑÏ[n«tËfMÆ<ä+îÙ-$T0ó>W£8PújU»¿Êà*¨^Øâ4 Ç7-_¾CDdìt1= ®sv4jßgG¯Ò²'v>7Cjs)·>= 4¨ub%6¹Ü~7Éü®êÀ?SóvðæËRs­HïX·Am¿ â\BEO×´Íjè'CaâÃ<­yá½Hí©"²¡o>ÍÎÓÂ÷lC×à7Á¨Þ}T9Ìi×Q\¡#çÇ.ÎLÎ*{q&ò´nöªIPI'üþ¯%ÀÐÕ¶àÁp	Öc|z|ï´Î»§Î$â.ÿY¡´pÚ=MEGÀ1¡¾= WÌ[{OÉs®ÍìËØúãg½æïµ½P_6u&!ü+«ØqB|%i± ª©­cç÷]aã[¤\x¥æ¦¤úäs®Ìvpøød¬DØÔÏì°¶¼äip¼ÓÒ_YHètgj¨¾Ùi?ô[µëáÛaÞí~/|Kþ=MÞ=MßÛÀxùlBÇ­= jÕGÆZú¤ÁçÅV0OV!ÁÅ®Yaý½2¥xÑã°uF=}ÇJÅO³¼h]5q$Ó9pJÑ,#î¹2F¹=}fC]MjjgBµ@b¹2¬¹2ÄDì/M/Í¿æs2Í Ä=MÆ0M¿2-=MÊ³ÂsfD:¤R8'ÕÊHÛºkÜ¡/~-Ì=}Ïmí¡nÞWUæÒõZEQ]éÆ&=}¬qjuòÌs}¢^N±|
"çùÞQ!RªÚNþÚ¸+&Xñqá?T_?Tos àNº¬hqH\·FþyFþß5&h¥Nî5&
[\½È óÂ°{5æ°:T«úNÚ""}'¤nöLÕ½ð$7TØ±pÎé9AIlMéöAóËlëòa%g~¶üûì;¡íé ²ÙQÊ=}Y-È{àå* ­f4(=}FeÊ=}ïððx"ãV­wµHá¦Ë£9huDB7fù®Liõ8RÔD.f@amØ¦e×8~gMSYð$ÉõLdçívw³8gÅ9Gf_äÂ¯íLfçzeFtD9GXÛRÓg8øÈÝü	Ó Þub$xÓË¿e8:Ê_öÅ¸ -«¶wöuQOC'n>ÞgÏ3Jµ¾çfÔxÓÌ?b8B¶_q&· ð µnQ¡Üg5mQÏ./­´06sòp'o*HvHpì<¿ù ë?mïæ¤C4ÕêóÞbUSðâ÷"ø>«#j¦0VÏ9 Æ¹_ð·/p&6C©ÖÑ÷B*cÀò)¦r²ëeÓAÖqó0EäòOð%R1]ÙeÅhÙ+ÍÅ@Îiº÷o§~= ÆP7Ö= ¹ 	­"Ðx¹Gcâî6äÞñÍ8D1Î6æÂü:(´Ü:(J@ÈüÜ)Ú4V÷Ñ¥=}ÏhÍlUð6"YíÊhÅ¡
IéÀmöê½ö°
I ñ½C±
ï:
>¯Õ=}Ðöís wlUf = îåÃ®gð50Æ9×j®^sÒú¢Xv°ÈpGj]G}GbmGGreGG^G~XGnp7Æ×
W>×ÖX%ZVXVWtGõ¿9Ýà²
ðJïÕ´1ÁÕ=M­³õ³­½
,1øä¯rBVkßª3Ä®°õn&Q}ø>lÔô'Êá¡?°µ?p±?Øù¶Ë¶(m?>b4¨K
ÜÅQ@kT»øòáÕ'd±?£(Û¥lÔ?ùN= ´¨KøºýÞ Ï.{ÓIö¸6o= DöÅêËjüò{´@ ü­)p¡¾{D¨1êÀ¢)ã)£)qü j¡j º¡º .³|TG»7ø½È&îwÎ¯¼H<Óá+u~Þï#÷Þ»Á1H, î© ú³Ú1Ê¤Á1a.}Ø³Þ»Ê´Ê£ABR2ñDJM_¹ÍÎ(³ß1ýïlÄ¨#É½rk
çp¹¡¢¯þïLwmáÑÈÝ=}kÐ£ììèiÓ®ùöb·]g¨X8ßlKÛ¡\Ò"ü-îúÉËÙs)öÁÒð±üuú¢v;Í,Å¿¬Qª²Ò°ótuþÜ"oé¢ÉÍ2ÅÈ2'=MKø2²ôË5òò¿Þ}ûÉíI¶7¨ï'7mqø\  ìC¥µµê"ÂÝIû}üA|02dF=}Hbñ.ïÉäÀÿ¨]¬³ IØubZ"¿±çJhø{4ö±¢= ÓvRv¥V,ëcÂIä«úÐkÔZÂIQ©¬±ãx <Oî°³=}ñ*¢ÍýÁ¼ú¨«µx/«ýáüIÊP=MË¨>ù Ýßýnæ,9?àMÚ
ñÊáÃcr![º¼Ù¯ð·£­}ojãì= ![º¼Ù¯ð·£­}ojãì¸º\Em½ÞìïºÈ8s­©7¹0¨1¬Â(ä7kÎ2yÅ­Ð1Q}ø>lÔô'Êá¡?°µ?p±?Øù¶Ë¶(m?>b4¨K
ÜÅQ@kT»øòáÕ'd±?£(Û¥lÔ?ùN= ´¨Kød*_eÓIö8o= Ä(þ2{4@} .¨¥©¢ ìËÝ)p ÒëM{Ä¨1éúêÀ¤)Û))ï)¯)â)æPëNìmVMO3í#ÌqPú¼Z\q-´ âaÎ tÞñËÒ Ìæ[ÈR }Î×Ê^IÁøð¼<{q»ßç\ß¢5Tk
=MR½¸N©#Eøï|4¤Bâ¹mJ¡á° ãF	b×hËq¡ÌÄ=MëùÏ/=}elÁzÙws¨ÏßQg ­±~Ä³Ü!¡Ø¼A±æí»FC±±¬RIÆN¹Í	kw@¥®L(¶/æø9)u<â¹bèIË,Ëël­<µ¶Ä4%¢=}É¼Ó¬-ün]p¯"Ë)ßø"®ÇÑ«}¾ÜìÿyqåÊhVÕ¹Æ®ÙUe-yÜ	¹Ó ýî+U§#9JÝìê ßß¡zäó:NÌªÿv'óYú®Íf¢+PpÛõjÌV«¶Ã$+Z×ÈE_"Ó&æañS(»9vÐÖyRXíÈ´d'Úûâ¼î)l"Wz¯WÓºjW/YÓÙc¸]ZS]b»oèhsWVWóXUÚc¸ÝÆeOWÇuOw'YvY7òØ72×B×FZ^õWÅWÕW(æf3;^ÅM:ZOHØ²TOÄÕÓ7ÍÇÞvÈÄ|ó(Pr%yzÁ>>½¾u?NôMÀ¤ 1ôIYTªQìMÇ[¨WWËÄ2=Mb2U6;Q£ïúKd¡¶úKUf/¨ÑÞtü/¨ÑÜtün/¨ÑÝtü~/¨Ñ×tüÒ/¨Útü²/¨ØtüÂ/¨ÙtübHfõâ¶G«ÓÚ~9jmF7èÏ\fÏwuÈfEß²Ç®³Ú²9i3m>7Ó!aÐö]ÆSÝó´dÛµ®Q>õÊ6Î%2#$*Ö~Â&ô½Ô~¤$÷?tD}0Û¬mâj{òò|DÛäoÙCÙïw·(¼íù_ÍAÂ\¸ÚwrëEJSõ>5JÆÅêhÊEPOôJóFNÕó64ÇÕõÏÀ&{²U(äÖõ?÷ì'Õ)3uU@OäàªÅ9ë#;Xp"L<5ÚE@ÚÍy:ÇO¶æ%û¸×¦£Ä¢(íàa¶Ä×j$ÖÔ½T/­{Â& È°Rcº±è Îs&OÖ¿Ó×vÒÈ*	¿Èc ÿºè4ÆGoä2¯Ç¥ ëýü;ªÎ­Ù^Þ¹1õÁO"L	W"he0Fn:ÈðÄX / -×á_²i.÷À¾«0~.DÛÆw\JªÇ§Ã:)=M­þ	m3ÅQ	³Ò»6èL;T9ðºÿ©&w¬;îØéJ!QzØ(f¶5~STG¦OfR8bRÙæ-,L,öN=}§E*×o÷÷ót¿<çâ\àXz× ]kSç£RôÌá>nÓù£7
mÅÃ«Ü= yÃ[súDôb%®rq­KQ>+÷Uî,ÖßT3Ã©;hÃÐÃ= ¸=MJâ>CwVG
$å{s+1oRôæ±ù)Þ»½#"?s ¦hhÁåzú½äq½®#Ù#V¯¦¶2]Pô'üèbUd
÷clHGÁ°mº17å éiÛì»d¤M1·¨¸ÛË£oxBe*1{<t=Mo"nØÅÚÿ.ÛfM^¾[Ä.)&|ÑÚù(ôQß<Go.Ä¡=M²ìãkÂ´-Ì¡Kí ±þà0 wwDã+Oùj1	ãoÿP³[®éd#M~NÝ]ØÎº9Lk!òG÷µ	$F7%x±ñì·ÐFÅ=MP*«$';§¶L¤¾WúTQ(õ­6ã-ø©ÝØG¹Ünùs¶zeúPåÆiò¦É­u%Ø¶a@+ðÃ&ìpçíÝLC¦PÒós1sjÈu%M(Ó%Ô|Ýúe¹K¾d?ö¬èS0üfââÑEþÞM­Ñ<ÔPX©§êmcQg²fJ6½dF:-Òt5~9Äsmý{RÙ¾-â\È¡ÈÉÈ¾Lè¬.<t ,´bõû©0j T=}d33k ¶ÝÎGx@èt'ùnKü³ëün}¦®uGIa-©)Å¿ö?ßJZìþèîã<õõ:TëÁ  Ozv2D5s²Úe8{ÐÐä5ÿcæÅfi"TíFÕ8÷C§24ÑÓ¦ÂîHÃoó;3×î*Xmp«­C=}|­åcwÔoh9ø ²²»ß·}ÒüÓ8¡ÀtqKþga@©Ï¬H&¢èÜÔ½aT|°ºÜ.Ï3£ØðW8ìæC\G/°%¥RIüNÖØ?ÖDwãbõùxc«6\Ö¹ÍIvÑûIòúnPÓæóW:JÂ~&f!íãÁìI[6ÂA(pÿ»ãëlkaüZc­0w¶¨Ê¥M÷q°÷×R0Û ú/q¸sa³	kçx.©ø$»= ½nú= süfÊ½¦oÄë íaîO£óH#oèdÂ¬\æ­ZF®¨uûîÁAf/ÉÓG ÿÕKAÉa©¶Å
éøÜ;·­Wèº{<VÒV&ø =M7jh¶åà,¥là´ó(é áßòá0½m­{%Û¾»7Îºáý°J*(éÎÄ«è¯Yè/Ëáj^¹Å«{}¶C÷Ô³èo,¨Ô½rLðDÛ
åDëªoæÿ|@0è= ²@	OÉÈ¡;7è×Ü}½I§µµé/Haë¹%w (ÕS¨5F6®SR	-æ¶;ÚSZÖ×{ÆN:6;SVY 5@ÚÔOáV|é2æÖnèæRGælV{5æåÆQG6U.ÉvÖaè¦QG¦kÖm %Lû~"÷TqºÃðªß7ÏìiC+[Ö/ï}Ëa#F Ù!_jìÓzáL.= j¬Êâüö@÷}´ÇÓ9ÈùóÝ¬cª´¹Ârà%ÎPI¹S1Á$l­gJÚb9ë9;9{:Z±= Ísï§·( ûvIñçìÀ¹ªàÈg(ÙkÚ ÎÐÁñµ¹SüT¬X/ªß_Ù)ÌçBêçr*ç¦lÉÅ¥UdüçòhÉÒiÉ¾qIðÅ4 ¶þxö;ÅÛC¤ïÝÓ ç_= P;Ü3jßK¤e~øbVþcÁ/dÊbvÿx'ß·]%%ÁT~k{1këª'q\Ï5Y¡±0ÉÉNé).q¤Ðoy-f§qÏ>
Sþ÷&½«øká: Ï</QÕÙ©/ä¦Z= _ÆEó¼ÞÆjycÿú0Ì{¼Åù¾;Éº4·D1|SºÝs?ßÂÚ±WY¿6S-©G²z'oùB=}ü­+¡<¶"&:<4ÏÐÂºzyýàÃ¼«¤K_|Ò¨ µ£Ûpo.i/EúX;7§iÖl ¥à= =M{qòøêÄ¯¿ ÓJ9ë9c8{2±»FrÈvqàÔÃ(e¬q	TñÕ"¤½ß÷G§GFóçRO= gÎè¸<4BO° ÆâåÿS.¯Â*Ó"Ós¢Í©¯£öóüÛ<³çÿè²û¾«Oû"òH.=MûPËU$ófÛ-·®¢pAt	71ø¿LíÌ5	µ}{Ãs=M¿>OÄÄ÷'{¬6µ0Ï¤ø¦³3çW±~Óìö]FlËhëB¥¶ï«£Mð@ÔÜ¢B=  [Æ/Ç¦aÊ¥MîS:qAÝ»Ð¦
 ì= ÏZäKÔpÈÚä< *2ú}HÖ
}6YÌVnèÃòr¸ú9é=}O iëÊEel ç¼Dp½;°¸Y=}»4pÃ\¢,ÐðD®lsÔéçr
= H¬MIÎ;|~¾Hû!|ð«gÇ
ð!Te,Ê«9 &w¬P*vÐ1»Û|ûH^È.t?X¯#/*eSÛÊ¤>v_ÄÝãkèczvÒdkU«Í©²p/Ãc¾*Qº²OV» 6!àáªE·°øXöa8±YöIè¿HùÞ¤cÛ
ó6{ÏMWÞFHì×øÉÑx¦°ç}ø{6Ó3­$ÏÓ¾t0dO{cø© \×4fC­^Ú4@æã½äç¸$~Ê;SÎp!é¹L½$o¸ÓµàÛ@=}%
ëG n½³(#Ñs3=}óaÅuÕz #hr¦:PnUæþ·b¸ôÀå¢"}²í¾8W¤ $´]o	4D§µüS¦ îÝ¿¸uNí,;èZlÊÙ	N%ÚUzXKþøâx²»äÉ ÆÎW5ü©i½¿ÔCÂÉN)À:$¬ØxêDøc»|÷xuá§l£© ·oaßSd= ÚüL-þy»~¿=}]äÒÑ·Ï«t±º
þÜPù¬pr}¸FÛÎv{xÖ2/u2äú*³¶ìù­z¼³ÒðÇÈÊ	È«9TµÐZNV¼ëcØÝ¸ó^&d591C=M8)¥£s5xÈÏkÞNO:G5¹'ÏÞzæò¼9j¢<U¼Ð3ãhôÁ ï+êº¦ùÜ§3ûzâ}?yÒGÄüÂk£û<ï´¾1+EªM!:©Ä6àSlÝeeìÓðslº»ÞÇE¤ñÊø]ã8íÓNÊ¹^þ4E¼Ê]Ç¼:5Ï5ãf:2^Çô(õÏ!ºÊ(üî4Ç^Kh±TÖÐPä¥óý§i­ÏÀ%ÜÇßÏÂ¹ÌøJ³¦btÏ%GÕ= ÐósDL"/Y³rfHÜvWaXLUeb[½£¸W(eb y^e= sril{zÇÎÕÐÃÂ¹¼¦«ª±´7>E@SRIL/6-(!$çîõðãâÙÜÿýø
 %23,)VOHM:;DAüùæßØÝêëôñ~wvohmZ[da®§°µ¢£Æ¿¸½ÊËÔÑàåÞ×ìéòó=MúûPUNG<9BC&41*+ÀÅ¾·ÌÉÒÓ¨­¶¯¤¡pung\Ybcx}¥ ©¬³²ÍÈÏÖÁÄ»ºy|]X_fqtkj ÷þ	íèïöáäÛÚ50'.#"=}8?[Z·wWWYÑ2=MÄ2=MÄ2½Ä2=MÄ2=MÄº24VÔ\	xix]ùÉøWIdéø±øZ1f]øaÁAøø[áAÿ¥7s¥BmEBý7j§ÖG­vGcæ_"¨Â®^dò¬f
a:©+zåúâJ*ªà2Ô'Ò-rãâTß&T(ÆO.XS&Ar2J@zéCÉFEEµsÅåÅD½£E«#%Ù%DÃãï¥CÏcFcßÑ×eZaÙWÏF=M=MÄ2=MÄ2=M$1=MÄ2=MÄôSÐ=M]m^àg6)x
ükÝ)­,÷÷l»Å?ÄÄW}1kãÇÂÀÄ'= Duq²´ØÀæDu52~ªJww+U*Õ2Ã´×Í]nDti$=MeJÄh½·¤*ð³#ÐõòËÜ<Èõ)bÑíÒKwÎÊòÕ>L'c(]*¦ö?¢Õ=}&Ñ	}B¿z&Í1ðÄ0Þ@¿¥<[tx1¢ò=}½¨m'áùüªä½)KãþàpîyïÜ\éWÂ\shnW>{ve¸Þ;nÈXG¦xaX9Y7l^3hnW.§¤³Wç?Ù­9Y·c} oQàb×u	\Ð§MøóWØ»9YwÚ#iiðmgskWW</= ÛÛgYxxg_ÛÛgYxxgÉ_ÛÛ_xxgi_ÛÛ_xxgiÑfï:[h»8eèéÊO7bÕ(îÆõ¨ô®ëÏ9X\C°»p-ÇÜlÍGuõÃ
àj¯·k=M#âãåo¸TòeÂ?ï½ñ9ã1þü*¥ÁEÝuÑüREA
BAé¥7áRÿñÆÿùåe+JªÄÔ®bëI­Ð¼M¯¨¬zfKºuk¬ÚW.öÂÁåÄ2=M=MÄ2#1=MÄ2=MÄ2QE8Ðèa³ß¨ÝµOa\´·iÕÚsÓf}ÓZe¸d^¾l×Â/[be/Þ¼·lm·= SÝÇt;´§Xá8m[÷t5Ø±ÏXæls[F]\d×^MÚn'^d¯A°TT~ÿUn,áÁÿf,þ¨§ô+NABÿä¹ËúHooqv(Þ?ò±ºv,oNù<<mñòÉ$=}I8lJü³ª
±«÷ß0ÀôE´òð£±$ïVïá-¾#-âmãJkNuNªßR.ÀB+:]Èô@´ÌåÈä%ÆÃ 4åÔ)½0F/¦DúMÍlÒ'õåR1b5¸£|³K5Ki8¬è§*B<jí2OªSjFÊ4ÈÓ|üò.Ö@ú"Û¦ F ÝÜ;Ö=M¸ÐçãÕI,Gï¢5oUýëãADë~z­P¥Pq´ª­^ú !ÿÆk/*vB&jQ"²9V¤V¨k¶LràT	ÕÈÀ¤|c µo~¬é±]ÐÚÉ)î²)Êi]kòÔïTÛ
l#Ý½*'Ø0|ðD$-8öÀí-Ô£j)v*æ1$ËÄ¦òñe*ÑÀ°Á|4+¨A»êòóª¶ª¤ë;|À©¤üm£m%OÃÓf#ÙàÈ,pS^l:&74Oo×;rá{ÕjW>ï.Y×Ðà;qªá±VÄz°ÁÉI6È:uHY~ÈÆè#÷:ªA9Ép3Ñ2®wi¸äGoðæ;úïKß¸7«o_WWsø$ºÄ1s-=}¯òEsn_xÛg_xÛg_xÛg_xÛg_xÛg_xÛGMr¶sèãfZðÒj5Ü&mÖ*ÏBB1¥Â^DKí,¹Q£ÂBfTì+ýQÚ Ì÷Å¸]5,å±Ûì\ó= y¦;ü<
«çI¢¥¢rÀþû3ç)  ÚbÏ­ù¡e´P§ª-WXÿãöZååîÓÐâ&­O£PÚ¶àE°Ü@æ|@×Å°Ý4ÀÞm0äi=M·ªñGy»íu~¾7Ì âûä{F¤qûAôSÓÇ= õÕoR¨nÙVHæ$¶^×UãojºÀÉ:Ãm#H)=}sqJÄãÐÐB¹¨&qú!°å?¿,'1mzFW^þCu3*É=}Å-äDó²Ò¹H&¥9X51pRå¿6nMkÞUVc,ØºbäpHÒ6Àáú+Àá§A_²s -2mÁÊ²Äå/»B/ùÌÌ±À²Ñó­1íµò)z±¾pb¹êºÃ	ÌC=MãÜ1Rrõ6>PmêÈ¨7¾|«ßýdÖµ¯q­;¦ã}~î:ú)æºú'hÐ¼U	'_E»{Rß=}ûÂ5Ê©u®¶ ËãjªY~ã~Qa2¯ÀÃ²\ tùóë­Â]äøcuÒ£ ÓÉÞ¤qÅÅ)óÊ¼põÊIãQ´úºÝÇ-Ï-´6·ò}¤ÂÂwþc,ÂªCµ_ùø%ìö1¶ýf+²Bd@Û9Ïlx¡ÒgùÚþÛ«{7k»ã¦> £y}|.7ê*&¾¹ê(àÐ,UA'EË{d¢"@!®I<ìLµ¡ÈÌ7íHí¼&=M¡±,-=}d\óXÄõT]ë¢>e5b}jÆAn/lZ..dWºEþã(F¹ÇÈ¨®çng[78Üô8¥6yÎÎ¹= {r¶ñÕìq²á&BHNÛíÊ.y"¼0.×#9bHb«½ëJAÔhn#½móÞ8#Q·Îª¹m= &¡³ã¼ø
JñT$ø03üsÃ¥M|$¼.Y¼Ø>	´.Eï=}[o¯ÉKt=MÜ)=MeÉ5§
¬&5]¼*0ÚÄ=}m*³ÕÅÖbÂoG°Ô]ÚAøxWÁëi©ä÷ ÙÁû=Mü:d ;[îÁ H¥]*¹jþ²ýph,Æ}ð@©¬Î@$Y>+ð	ÐÚ|^µg¨@ªÔ{gìîX§DÛ«¾=M,©¸%¥°´ÚL\.ár£rOämb³g¤=}½¹j¼ì_úåÄ?Í¸	ì4¹2yÄC[Í{Íg³=MÍqÎCN_Òçø´CÅ2ÅÀî8WÐ'Ì§÷4æFJEZNeàÞ¤ÞPí¹/lÈ¸f úì·«ìGüí©åìPÁØt¨¢!d§Z4?÷¨·g«­2üq'é¿x± ÍZA÷2ts!aÜñ/½²
+»g×÷_1.2bMªn6À@Øz4¯æFXGHçÏ4îFN?Rå?´8É~k»ò\d& ¾¾!ÊÄ[vGe×è/ªHà@= V+I_ÕsÐãIx65ÆÚÏ#rZ^º.ý.S"¢O;\M)cÓ¡ÓyÝ fI?zTHuÔ~5ÞkÅâ¢áÑÖ´àk(ï"L"4kÝ¤IÒëÇ©p Y¯¾Ü¥õ=Möx}èªo®&¦dõìý 9>ncr&ú
îCnà°;ýäJHÊÚ®ûÜISO¼ÿB)Îyß^ª¶ö
2t÷Ê0lÕ³tEâMPñ¶Ù¶×¿Slá±Æ2Öï =}ÕÖoé{Ö5fÃ)(òv¸oÅÌÍú2T&8Ë0aC+-Íï¶¹ÍsÎÇüN	ÒSÆ48¿£0üPfOºOÖú¥BCV{_I>#VVIbe ìÖi¦¿7Op¸tÂvó{ =}EÊ5tsxtèæZöå+ðþºdÏúØý°ö­Þ*ùêìq÷¬îw=}sZÆÎÇ¾)s"Q¾á$8(ü ê^5×r¤?BR¡9}@¾mÊâÏ³}¶äXu??yf$mCuÕ6°7µ6¸FQ.â¹Ï¤Ëi+ÓbSzS~:(6²ÄM9f;ÆðÆÇ6;ÖnSñ{ 8O.[VXV4OZKÆ-yÚOPn=}R3NO^¼Ut·¯Î¯Ö_P»9vóNQR%ÖãÞNNaWãYª7{[ì¼Ëò"rs¢%«ÍçÍÑnî{m¢R;Ú!}aÅØzr'YÃdõÏ5úÚCtU Oqçö^eµúSd(aÚ$âËø4¯vgÌ»Z´)Ó ¯}¬!ë©¶É=MA#P¥NDVZÍXàUÜ(æ8àHXhþxø
¨¸ÈUXOhIxK=}7¨A¸CÈ%Øèø-'(183H«X©h¯xµ£¡¨¸È»Ø¹è¿øÅÓÑ(Ç8ÍHØèø(|8zHXX^hdxbpv¨l¸jÈÚêú
*~:xJZZ\jfz= rtªnºhÊ­Z§j±z³¥ªºÊ½Ú·êÁúÃ
ÕÏ*É:ËJSZQjGzM;9ª?ºEÊ#Ú!êú
+)*/:5JðÚöêìúê
ØÞ*ä:âJ ZjüzúªºÊÿYiûyù=M©¹ÉïÙõéëùé	×Ý)ã9áI$Ù"éù	,*)096ITYRiHyN<:©@¹FÉ¾Ù¸éÂùÄ	ÖÐ)Ê9ÌI®Y¨i²y´¦ ©¹ÉYY[iey_qs©m¹gÉÙéù	)}9wIa &®¤#«#¨¤¢¢½Ç¢## ¤¨ ®#  ¦¥ ¬XcøYI&à86Ö7µwÖÚ{Ú:iÅ¢uw^ÛÐÈ·»ÐukC/·âãXÚt®oÊÊ]¿Ùó¦ºÅ7ß%\ºÅxÍÿyew5xf{¯osVoÊ
S^Y7ç = zÇ9kX8=}:Y8]9j!§]uªÅ­çm÷ ýànW` });
  var imports = {
    "a": wasmImports
  };
  this.setModule = (data3) => {
    WASMAudioDecoderCommon2.setModule(EmscriptenWASM, data3);
  };
  this.getModule = () => WASMAudioDecoderCommon2.getModule(EmscriptenWASM);
  this.instantiate = () => {
    this.getModule().then((wasm) => WebAssembly.instantiate(wasm, imports)).then((instance) => {
      const wasmExports = instance.exports;
      assignWasmExports(wasmExports);
      wasmMemory = wasmExports["j"];
      updateMemoryViews();
      initRuntime(wasmExports);
      ready();
    });
    this.ready = new Promise((resolve) => {
      ready = resolve;
    }).then(() => {
      this.HEAP = wasmMemory.buffer;
      this.malloc = _malloc;
      this.free = _free;
      this.create_decoder = _create_decoder;
      this.destroy_decoder = _destroy_decoder;
      this.decode_frame = _decode_frame;
    });
    return this;
  };
}

// node_modules/@wasm-audio-decoders/flac/src/FLACDecoder.js
function _FLACDecoder() {
  this._init = () => {
    return new this._WASMAudioDecoderCommon().instantiate(this._EmscriptenWASM, this._module).then((common) => {
      this._common = common;
      this._inputBytes = 0;
      this._outputSamples = 0;
      this._frameNumber = 0;
      this._channels = this._common.allocateTypedArray(1, Uint32Array);
      this._sampleRate = this._common.allocateTypedArray(1, Uint32Array);
      this._bitsPerSample = this._common.allocateTypedArray(1, Uint32Array);
      this._samplesDecoded = this._common.allocateTypedArray(1, Uint32Array);
      this._outputBufferPtr = this._common.allocateTypedArray(1, Uint32Array);
      this._outputBufferLen = this._common.allocateTypedArray(1, Uint32Array);
      this._errorStringPtr = this._common.allocateTypedArray(1, Uint32Array);
      this._stateStringPtr = this._common.allocateTypedArray(1, Uint32Array);
      this._decoder = this._common.wasm.create_decoder(
        this._channels.ptr,
        this._sampleRate.ptr,
        this._bitsPerSample.ptr,
        this._samplesDecoded.ptr,
        this._outputBufferPtr.ptr,
        this._outputBufferLen.ptr,
        this._errorStringPtr.ptr,
        this._stateStringPtr.ptr
      );
    });
  };
  Object.defineProperty(this, "ready", {
    enumerable: true,
    get: () => this._ready
  });
  this.reset = () => {
    this.free();
    return this._init();
  };
  this.free = () => {
    this._common.wasm.destroy_decoder(this._decoder);
    this._common.free();
  };
  this._decode = (data3) => {
    if (!(data3 instanceof Uint8Array))
      throw Error(
        "Data to decode must be Uint8Array. Instead got " + typeof data3
      );
    const input = this._common.allocateTypedArray(
      data3.length,
      Uint8Array,
      false
    );
    input.buf.set(data3);
    this._common.wasm.decode_frame(this._decoder, input.ptr, input.len);
    let errorMessage = [], error;
    if (this._errorStringPtr.buf[0])
      errorMessage.push(
        "Error: " + this._common.codeToString(this._errorStringPtr.buf[0])
      );
    if (this._stateStringPtr.buf[0])
      errorMessage.push(
        "State: " + this._common.codeToString(this._stateStringPtr.buf[0])
      );
    if (errorMessage.length) {
      error = errorMessage.join("; ");
      console.error(
        "@wasm-audio-decoders/flac: \n	" + errorMessage.join("\n	")
      );
    }
    const output = new Float32Array(
      this._common.wasm.HEAP,
      this._outputBufferPtr.buf[0],
      this._outputBufferLen.buf[0]
    );
    const decoded = {
      error,
      outputBuffer: this._common.getOutputChannels(
        output,
        this._channels.buf[0],
        this._samplesDecoded.buf[0]
      ),
      samplesDecoded: this._samplesDecoded.buf[0]
    };
    this._common.wasm.free(this._outputBufferPtr.buf[0]);
    this._outputBufferLen.buf[0] = 0;
    this._samplesDecoded.buf[0] = 0;
    return decoded;
  };
  this.decodeFrames = (frames) => {
    let outputBuffers = [], errors = [], outputSamples = 0;
    for (let i = 0; i < frames.length; i++) {
      let offset = 0;
      const data3 = frames[i];
      while (offset < data3.length) {
        const chunk = data3.subarray(offset, offset + this._MAX_INPUT_SIZE);
        offset += chunk.length;
        const decoded = this._decode(chunk);
        outputBuffers.push(decoded.outputBuffer);
        outputSamples += decoded.samplesDecoded;
        if (decoded.error)
          this._common.addError(
            errors,
            decoded.error,
            data3.length,
            this._frameNumber,
            this._inputBytes,
            this._outputSamples
          );
        this._inputBytes += data3.length;
        this._outputSamples += decoded.samplesDecoded;
      }
      this._frameNumber++;
    }
    return this._WASMAudioDecoderCommon.getDecodedAudioMultiChannel(
      errors,
      outputBuffers,
      this._channels.buf[0],
      outputSamples,
      this._sampleRate.buf[0],
      this._bitsPerSample.buf[0]
    );
  };
  this._isWebWorker = _FLACDecoder.isWebWorker;
  this._WASMAudioDecoderCommon = _FLACDecoder.WASMAudioDecoderCommon || WASMAudioDecoderCommon;
  this._EmscriptenWASM = _FLACDecoder.EmscriptenWASM || EmscriptenWASM;
  this._module = _FLACDecoder.module;
  this._MAX_INPUT_SIZE = 65535 * 8;
  this._ready = this._init();
  return this;
}
var setDecoderClass = Symbol();
var determineDecodeMethod = Symbol();
var decodeFlac = Symbol();
var decodeOggFlac = Symbol();
var placeholderDecodeMethod = Symbol();
var decodeMethod = Symbol();
var init = Symbol();
var totalSamplesDecoded = Symbol();
var FLACDecoder = class {
  constructor() {
    this._onCodec = (codec2) => {
      if (codec2 !== "flac")
        throw new Error(
          "@wasm-audio-decoders/flac does not support this codec " + codec2
        );
    };
    new WASMAudioDecoderCommon();
    this[init]();
    this[setDecoderClass](_FLACDecoder);
  }
  [init]() {
    this[decodeMethod] = placeholderDecodeMethod;
    this[totalSamplesDecoded] = 0;
    this._codecParser = null;
  }
  [determineDecodeMethod](data3) {
    if (!this._codecParser && data3.length >= 4) {
      let codec2 = "audio/";
      if (data3[0] !== 79 || // O
      data3[1] !== 103 || // g
      data3[2] !== 103 || // g
      data3[3] !== 83) {
        codec2 += "flac";
        this[decodeMethod] = decodeFlac;
      } else {
        codec2 += "ogg";
        this[decodeMethod] = decodeOggFlac;
      }
      this._codecParser = new codec_parser_default(codec2, {
        onCodec: this._onCodec,
        enableFrameCRC32: false
      });
    }
  }
  [setDecoderClass](decoderClass) {
    if (this._decoder) {
      const oldDecoder = this._decoder;
      oldDecoder.ready.then(() => oldDecoder.free());
    }
    this._decoder = new decoderClass();
    this._ready = this._decoder.ready;
  }
  [decodeFlac](flacFrames) {
    return this._decoder.decodeFrames(flacFrames.map((f) => f[data2] || f));
  }
  [decodeOggFlac](oggPages) {
    const frames = oggPages.map((page2) => page2[codecFrames2].map((f) => f[data2])).flat();
    const decoded = this._decoder.decodeFrames(frames);
    const oggPage = oggPages[oggPages.length - 1];
    if (oggPage && oggPage[isLastPage2]) {
      const samplesToTrim = this[totalSamplesDecoded] - oggPage[totalSamples2];
      if (samplesToTrim > 0) {
        for (let i = 0; i < decoded.channelData.length; i++)
          decoded.channelData[i] = decoded.channelData[i].subarray(
            0,
            decoded.samplesDecoded - samplesToTrim
          );
        decoded.samplesDecoded -= samplesToTrim;
      }
    }
    this[totalSamplesDecoded] += decoded.samplesDecoded;
    return decoded;
  }
  [placeholderDecodeMethod]() {
    return WASMAudioDecoderCommon.getDecodedAudio([], [], 0, 0, 0);
  }
  get ready() {
    return this._ready;
  }
  async reset() {
    this[init]();
    return this._decoder.reset();
  }
  free() {
    this._decoder.free();
  }
  async decode(flacData) {
    if (this[decodeMethod] === placeholderDecodeMethod)
      this[determineDecodeMethod](flacData);
    return this[this[decodeMethod]]([
      ...this._codecParser.parseChunk(flacData)
    ]);
  }
  async flush() {
    const decoded = this[this[decodeMethod]]([...this._codecParser.flush()]);
    await this.reset();
    return decoded;
  }
  async decodeFile(flacData) {
    this[determineDecodeMethod](flacData);
    const decoded = this[this[decodeMethod]]([
      ...this._codecParser.parseAll(flacData)
    ]);
    await this.reset();
    return decoded;
  }
  async decodeFrames(flacFrames) {
    return this[decodeFlac](flacFrames);
  }
};

// node_modules/@wasm-audio-decoders/flac/src/FLACDecoderWebWorker.js
var DecoderWorker = class extends WASMAudioDecoderWorker {
  constructor(options) {
    super(options, "flac-decoder", _FLACDecoder, EmscriptenWASM);
  }
  async decodeFrames(frames) {
    return this.postToDecoder("decodeFrames", frames);
  }
};
var FLACDecoderWebWorker = class extends FLACDecoder {
  constructor() {
    super();
    super[setDecoderClass](DecoderWorker);
  }
  async free() {
    await this._decoder.free();
  }
  terminate() {
    this._decoder.terminate();
  }
};

// node_modules/@wasm-audio-decoders/flac/index.js
assignNames(FLACDecoder, "FLACDecoder");
assignNames(FLACDecoderWebWorker, "FLACDecoderWebWorker");

// node_modules/mpg123-decoder/src/EmscriptenWasm.js
function EmscriptenWASM2(WASMAudioDecoderCommon2) {
  var Module = Module;
  var out = (text) => console.log(text);
  var err = (text) => console.error(text);
  function ready() {
  }
  Module = {};
  function abort(what) {
    throw what;
  }
  var HEAP8, HEAP16, HEAP32, HEAPU8, HEAPU16, HEAPU32, HEAPF32, HEAPF64, HEAP64, HEAPU64, wasmMemory;
  function updateMemoryViews() {
    var b = wasmMemory.buffer;
    HEAP8 = new Int8Array(b);
    HEAP16 = new Int16Array(b);
    HEAPU8 = new Uint8Array(b);
    HEAPU16 = new Uint16Array(b);
    HEAP32 = new Int32Array(b);
    HEAPU32 = new Uint32Array(b);
    HEAPF32 = new Float32Array(b);
    HEAPF64 = new Float64Array(b);
    HEAP64 = new BigInt64Array(b);
    HEAPU64 = new BigUint64Array(b);
  }
  var base64Decode = (b64) => {
    var b1, b2, i2 = 0, j = 0, bLength = b64.length;
    var output = new Uint8Array((bLength * 3 >> 2) - (b64[bLength - 2] == "=") - (b64[bLength - 1] == "="));
    for (; i2 < bLength; i2 += 4, j += 3) {
      b1 = base64ReverseLookup[b64.charCodeAt(i2 + 1)];
      b2 = base64ReverseLookup[b64.charCodeAt(i2 + 2)];
      output[j] = base64ReverseLookup[b64.charCodeAt(i2)] << 2 | b1 >> 4;
      output[j + 1] = b1 << 4 | b2 >> 2;
      output[j + 2] = b2 << 6 | base64ReverseLookup[b64.charCodeAt(i2 + 3)];
    }
    return output;
  };
  function _INT123_compat_close() {
    abort("missing function: INT123_compat_close");
  }
  _INT123_compat_close.stub = true;
  var __abort_js = () => abort("");
  var __emscripten_runtime_keepalive_clear = () => {
  };
  var timers = {};
  var callUserCallback = (func) => func();
  var _emscripten_get_now = () => performance.now();
  var __setitimer_js = (which, timeout_ms) => {
    if (timers[which]) {
      clearTimeout(timers[which].id);
      delete timers[which];
    }
    if (!timeout_ms) return 0;
    var id = setTimeout(() => {
      delete timers[which];
      callUserCallback(() => __emscripten_timeout(which, _emscripten_get_now()));
    }, timeout_ms);
    timers[which] = {
      id,
      timeout_ms
    };
    return 0;
  };
  var _emscripten_resize_heap = (requestedSize) => {
    var oldSize = HEAPU8.length;
    requestedSize >>>= 0;
    return false;
  };
  var _fd_close = (fd) => 52;
  var _fd_read = (fd, iov, iovcnt, pnum) => 52;
  var INT53_MAX = 9007199254740992;
  var INT53_MIN = -9007199254740992;
  var bigintToI53Checked = (num) => num < INT53_MIN || num > INT53_MAX ? NaN : Number(num);
  function _fd_seek(fd, offset, whence, newOffset) {
    offset = bigintToI53Checked(offset);
    return 70;
  }
  var printCharBuffers = [null, [], []];
  var UTF8Decoder = new TextDecoder();
  var UTF8ArrayToString = (heapOrArray, idx = 0, maxBytesToRead = NaN) => {
    var endIdx = idx + maxBytesToRead;
    var endPtr = idx;
    while (heapOrArray[endPtr] && !(endPtr >= endIdx)) ++endPtr;
    return UTF8Decoder.decode(heapOrArray.buffer ? heapOrArray.subarray(idx, endPtr) : new Uint8Array(heapOrArray.slice(idx, endPtr)));
  };
  var printChar = (stream2, curr) => {
    var buffer2 = printCharBuffers[stream2];
    if (curr === 0 || curr === 10) {
      (stream2 === 1 ? out : err)(UTF8ArrayToString(buffer2));
      buffer2.length = 0;
    } else {
      buffer2.push(curr);
    }
  };
  var _fd_write = (fd, iov, iovcnt, pnum) => {
    var num = 0;
    for (var i2 = 0; i2 < iovcnt; i2++) {
      var ptr = HEAPU32[iov >> 2];
      var len = HEAPU32[iov + 4 >> 2];
      iov += 8;
      for (var j = 0; j < len; j++) {
        printChar(fd, HEAPU8[ptr + j]);
      }
      num += len;
    }
    HEAPU32[pnum >> 2] = num;
    return 0;
  };
  var _proc_exit = (code) => {
    throw `exit(${code})`;
  };
  for (var base64ReverseLookup = new Uint8Array(123), i = 25; i >= 0; --i) {
    base64ReverseLookup[48 + i] = 52 + i;
    base64ReverseLookup[65 + i] = i;
    base64ReverseLookup[97 + i] = 26 + i;
  }
  base64ReverseLookup[43] = 62;
  base64ReverseLookup[47] = 63;
  var wasmImports = {
    /** @export */
    "j": _INT123_compat_close,
    /** @export */
    "c": __abort_js,
    /** @export */
    "b": __emscripten_runtime_keepalive_clear,
    /** @export */
    "d": __setitimer_js,
    /** @export */
    "e": _emscripten_resize_heap,
    /** @export */
    "g": _fd_close,
    /** @export */
    "h": _fd_read,
    /** @export */
    "i": _fd_seek,
    /** @export */
    "f": _fd_write,
    /** @export */
    "a": _proc_exit
  };
  function assignWasmExports(wasmExports) {
    _malloc = wasmExports["m"];
    _free = wasmExports["n"];
    _mpeg_frame_decoder_create = wasmExports["p"];
    _mpeg_decoder_feed = wasmExports["q"];
    _mpeg_decoder_read = wasmExports["r"];
    _mpeg_frame_decoder_destroy = wasmExports["s"];
    __emscripten_timeout = wasmExports["t"];
  }
  var _malloc, _free, _mpeg_frame_decoder_create, _mpeg_decoder_feed, _mpeg_decoder_read, _mpeg_frame_decoder_destroy, __emscripten_timeout;
  function initRuntime(wasmExports) {
    wasmExports["l"]();
  }
  if (!EmscriptenWASM2.wasm) Object.defineProperty(EmscriptenWASM2, "wasm", { get: () => String.raw`dynEncode01dd21c54d17j¢>¡-é!Dt 9&W U§®}»/6|ºì,ÜÐ*ÝÙÂ:C#ÈEÅõkµÄqÁ¹BCdq$GPPxÚý¾ý­B{jð=M¸ìOÑ-Ia,¢áÅ	Ó®µôEù= *f®Ø"þèÒ ËøÓÉÄàó«¤¡ù|þ«ôñ«´ÁÜú¤«ìe«p±§W6(¶¢ÏÑIZ»¥'T28òÞ6<±*h²ëHñ'q­©ññ+9LÏ8n'!ò©åP.Þot__¹§ü 0J]ío Zï óÚºM´õjÈ¿n)å½ðN\]óÐÖ]±<¿_>»5Ûÿ-'2[HÕo×m}&­xÎÿú&ôì¯ /ý§iÂÐÈRB÷¸M°G÷;;T8kB7Ã¯QûzL´¨ÛÍD9$EnA¶¸ûÃv4òCûã¨¾YcÐ>t2çZéÂ{¬½«K­ØB6cvpR=}vªã4ÀP¿Ø»ä4ûwÑ½®üªä~Ô±CÇJÓª±.NÉ\*±8jècª= |_VÃK×ã2)§}¼gb/!ôÀV~:0-ÈÀu²Ì/@LO*ÃL1?çRM ljÀw
K<î	¼G$ýÂ¿¸É´g¢ô°rTªS¨Ð²éfªm½y
|~¦À?Ä;Ä¡gmjê'IhÅüO0b¢¹1ÜÎhj÷ÓÚ:rþ^KÓYÙºÊ¹«IÚ
Ú©»WõªÁÞ\vvw+Ô^¤hÄ|´Dl*6¹2ÌðPF¼)\HQcQu%Ê,Jd¾7«Ô=Mº®nø½ÞÈö6×­Á?ì EôQÞ¡éRÝ¡W*muú®¨ ñsÊWÂÌ5Î= v[x¨}\¦Æã£Q>wÀBÁ×(~;Þcí¹«
µËMµ;×ý¢¬²ùä#ÎöúëÆê<|Z,ªq1ldõtpNnÑL³k?Ü=M ¡Eõ¢ñVYÏ þH_Bî)/¦'aP= Ôæ|vWh ÎKQºP¬l¾ß®mñ9ÊA¥»-BN*´.bÎ)SÚ!AY?b=}Ù/ii·J9+cRòô
Î¤íÐäsÊsùH43í~¢±_r¦Îrýâ~d8c¨ÇMéBaJ-geÔz
 õPðð¿ç§d'´1; {ÑÄÐßëvïuøOªf2ð¿áâ9ú¢)=M2Î=Mí}YíUbia½øy9Ø'{Rud Éß$Ïi=Ma±n·ìæ(®¤ûÑz9k+íB©ÀòÑ¿ÕÇ*®ò[.¤íûF~¾~PËX¤7ãÚTE­N=}¡?½E«Â(c#§	åq4gQzx÷±[
hë¡eYÌ9] ÀGû¯¦õ0DÖmC=MF³XpÈ¾XéÔÏRØïwµð¨ÉrH~ô8ÂêxéÆ«g+oQXÌËïvòpØ=M)/"T'48!QòÑ¾ré½òR=MPx®5Ë»ó= à?k$?Vª= ¸Iæ§gY;ÈQ®q¹¼"t¹§;	ÛKÖ= VtéjÃ(ÖaM9Ú3°ËTÃ3ë=M¼ÉâÐ8V¥«Ðë¬|òX3¯ÐâIËzb}h&~ÏÙÄ§dÃMBL¢W= vÁÇ&ÏNÉ	1²_èÆðÔ£.%3¹ùÞ^9]i^5ß{¢3{2¡Î;pmþænû?Uï:Zs0£	o7âëü2µhý9f×I]>bd ÃY6Ù$ªâ8L=M/´ôÔ~XMºM:@ÚçW?× ÁóË]Ð\ÜæÑF¥7. EXU? ÝxØ²ËïËªÐÈó¸3y!Q¸*H¼ð¨·cèâÉ´ 8bÛW<Ó6§ÈgòñÌ& ä;;ÌÄ9 ×³þ(\,zþj}zS6}µlkñ4þpêñ?0¹´zõíoÜL¹n¿ÜäÕL×[MZ>ÁKæµIØ¥pÀù¦Ï ¼ºòÏ«ð¯öþÞ$-
nm;hÄzEL´9¼Ìû ÅµºÎ¥½Â©»~>µzt[¼É	NèUÈ­fØÔn£Ç]e?¬ogM¸»ïM.}:ßñÄðã¥½á<$KÝ¾×^ý¹¤ÐMètÌZ þÏcX= m­Éqâ%ãa°d×
ZÌA*¼L|àýw,ØnÑ&+"]ìÂÏ(/Ñÿ	
ü£#bÊî´[?Ñ'¼ É>L¶yÏwÔBTNÚÔ]÷V»v7	Ã_^çwhshÊ= N´¯ØõxJ Ø½ÊØi
Æ?èÇ"X¥¾ð§Z<0îA¶õXXËÒûÞÆ[=}õ
Ç5ÙUùLìÿÙ¦*LáôöÚ·éXö@,ØF¨JY¹(õßOû~÷LÒkjU @]%«Ì= .ý ½8¶ÉØúlqü5ðWÿë@ÌOöS¥¦q
D¸DX$Ðý-D¥®Ç0ëjÌ4F)%¥µ/kçj­E1Î¾È·Òr÷ë½CÔ-h&ðÅ:?¿;A?elB¢ë' õãwZwüI÷Ã&çêh<xYñÒÿÐ©=}>Á¸L°8u¥÷S'º(ND½ú2YYü÷4AYÓ»Y¥©ß°½xuæJS½c´pbiucb©Ç^­¤cÙ#¥û~X9éÓnI/óøæ!OcÇLëSqg¬7®úkê¬ù~ã+¶MEö£i>Ýh	4h6ª(¢¿+ûÒùYÉù³B<\ùèÜBO¢wUo³up	£x/¢ñaÊ¶nÿv>^èÃ2Oüª®o[ù?PN%Ã¿¥úýü0¦M§HÍ)¡ÈÊ>ueÞêJ<ø­RÐLº]ÆÝàãcï¢
ô_äéË*v;ªñ±Ú"é[= [^.]OÀ%·° 5lÁr6;À3<IÄLÄôÔÓö yùÐzßH·U´= ]| @CãÌ¬¤IåÀPÔZ²w²§dã*.42ÔQTR4ªÁ×WÔÓNâ&«À®(jâø(´r0Iíc_µ,ªñsÈ["Æ. ?­Bj7#êTÚKÎ8ÜT7HUØ,Û o= ªs®=}Y¿<<uXJHÕrü×£Öô9ÍAáªÃD¿Pq÷ÒwÕ03]ò5 Ø´Ôê²ü^pkÈÚÆjðôâñêzwÜè»sÿ|xX¿Ëµ÷ëÁ¬L´Î¤wàÇä­4x½(3:0ÂËU¤ûê÷{öáÀH®<QÙx¾ÇôèBÌÔ4´#mÞÕ­Û¤ òch¨d¬\¹æ)õªC>Ó*ed]§níö¸?lJóC^fwÅí¡§~ä<T@¸§ZTû[grÖptòÅîñO¼|WØ©æ=M,,ïx?^À7ÔúYPó@ì 75«JFhÜèMáTWeÆò=}3e¤xÇeú1Y«ùÑ½'$ÑuüDû±tJfþvHV	´ëê=}À¡~Ñ´kíå|W#¬ÊÙ¾=}ùß<Pà
V±aæA¡¯}ä#w×A¶´SxûëívÉàSXãë)êq9S9¼~ê'lÖPÂ2Ê±oàý¡±où ÂMç.ôÞ1os¯N°ò¼1£¢8Õu:+doOÈ°iÖê9LTüh®=}Êà22>¢ÿøIáê (xU_>÷À¾½ÏéÙ¹Â²é´ÄòJ4Nºo20ÎUkgNì%Ô&GSyf*ÃµàÓäÍ´rò#6Të½Ê= k½Oñt5ê;mÓÝ[¯g'N'v]dC²R­+*f¸ôw1´¶sµÿÉGnËGnâ·9DMÓË¶X@{¿'iÛ]T®ÐÕP+f= ë´¨nu»Àôï½ü(¦&ý[|çAbiD¬ÏÓSP¼5ù]×1Ì-Î©94ÓKÞÔ¡E0Uy2O,Ó/!sÛË4J#ï®Äd;´Ä·ÿsg=}]ØÊ¨èl'³x>×¾~^øë¿¬H¯¥gÁ'	ù±"hRSR5Í-ý°{.<l~Lí¢ý7ôgÊCâNùü
±ñy 
y¥_¿SXtRðNK{2î8RwãÕ9h¹=}ç5û½½o´kºÑECì¹jÜ Ã¼S eNô-¯³^dgR b²ÈÁuE×<®mù)xK6ó¬ ¼ÊÕÖô;hSÃü\ÖÕd|ÐÏiM ¼Â\5Ím|Ñcâ<Ü= Hx}d½IZ¤x,©Ù,M»Î¿öôù7È |ê»¦qðð¬.e»ËM%Pè:ÓÔ@Ïùûð ÎWååß¢îôIýQ<|ê ³SJþÝÛLõf¤ # ÓûúlT¥ÕöÎ0,£,, ÄüÌ+É!1üAÝû×¥nî>â å÷%{iæýÊ¬	ö²YP¤3ïÞ»hå·xµ'¿Å*)Ru´Î¼æ>ïQYõb/c2þßgY²?2pÎ1T¤0GEºTìAñº=}©Ò¢qý*æ!ÈÇýà^#XT¢ÊY<,SØ3]¶z_nPÈ³Õ= ÏG!V³µvx
~3IìüàS7ªC¿ÉQs¶Cò§0ô¶;kw*4Ñÿ,$Ê¶öòJEDÐ¸¶À%A¤èSüChò:Í±:¥$AÄ´I<"DfáÂ6=}Ãªy÷Ï¨h\ÖgûãJv2)½&=}Wj:ÅÅÝ÷x;þ©ÅÞïuM6ç2õ¨n6ËHãläþè©9þ©Å[þ©èHóG¿g{êvæPËÌlÅ·Ô(ìªÚ±à¤dM_¬àMoÇ^"K¬äáW}¼Ú­óøJC>H+Å°MN^v>gÔ,x¸(G}ÇË,v´(HSv«jX>l c»4Pê,=MêùaIºúÍaO ²É§w
Ì¯¤ ö<¢I^Âô±Yº¦m[cùÄvFõ7àzÐÞÒ±êqö¨cXgætÅ¨øù0JáVí@ÿ0K(uc.Õ2ÑUsé¯kô·ÎÒ¥©À|¢Eý¬v?>D±Oã®C×]tÇ³w¢Qk\SAÐuäã:¤ñ«NC±)ÍFÕ|¶ùJ:²½Á²#môàÆdô³AÇ '¯,4=}åJn­óncoý§oÿWz¸6>kx[Õ³ä'KØG-¥©u¥ÖjjÇd<ýÑ±Çó,ßILMOG ¥Ð^ñ¢[Ê5.y¯fQ¿µ~
 
ó¤s³*çè¹	 6	GOïù¦xpÈ5Ci¬à±¢Í=}H2?Õ¶CTö{
#C°%'E%¨óbGµÞ©fuGF	ò,´É	§kÀÝaáõ%!m¤'p/í2âgí·]­ã%¨BçôzÁÂ÷Éq%j]µÖUÅÍÁ!(k7%å·Q	wçü¬ú@gÃÈV*ÖIý¶ª6®oózE; ÒBæøéa|x0$ÐÈV:ÖQý.tÃ%!±ïªÈak{5svrñ;E{K§0Yfwdðªø^á:wà®ï±ï% ÷¿öÊ5ßÿá_íÖ®þùcfªCÅ¾iI½ÎßNßHgè·ú#³ZXrè´XJÜPe"aÅÓ¨çg®y(¾¤EÍÕÜdñüü¸?ÑÀ°_ýKqè¾£Mn£oH%8hôÎ¶x*Åñl::§2Î/OÎ<ßYÌ) ;Õ?ù÷ð¥¿r9T/Û!Òm4Jý^I è½ïÏ]2Ì=}òhD0&'9oñ'gâ«r~eb= ô]Gök\ÅPVîòç+¤5í?°í?êT9îÿý¾qYM¾ÿmrh*(5òBå¬!z1pF]èUßjYw=Mw)ð+w-þ*%&ðm*ö²3ÂéÏ¢¢¸©^vâÅµ?2§ôµ ×¼â2Ü2CL¥mTþÈ Àj©
çÄo¿>E-müíÎmF¼]RäÃ K·çÉ0à¿b÷çÎwªÏ'Æ©°¦äÊ¸%½á:¸E(Í7Ù¹ yåû§Ï
æqÀæ1½åæX-¬Ó-nÔ^×NZÐmö±£ ¤ìÇÀE-Ï­#õãÒìêéÇÞì2ãR¢ HãØñÿµ®ö¯X#;RV=Mµq àOÞØfàôJwM¡ ´ÜÎ5ç+êqdÑ^Ó-UGíS8&- £Y =}(£ÛÒQz¤²g<ñÔs Õs,õ±ªñÌ×[~+É= î	âfÛNÚEyÐ´ERrHÄV$q²seYFÊÒkqÍÙ·ÚÓå©dJ
oanÉkªoÑ=M÷$IIñDOl(ÐW?°+ÊÁ1ª?È½*øTEtÆoÞãû5@¸¹	¤î//b[»Â$9Ì+¦j ¬Y*Eo"·^Elor~ßµÉv+TN?Å&æÊp¬FRiaRëhçY²y©ä¦9öëRdò+Tú!³Õ>£hPÞ¼ÿëý×?pèý%êoEá^i \á²Ê^lël= 
ûygöjUÂÔ(1¯I°Ì1Èð*.ÉLPJ¼
7/M§,ú)â+è£ªá¾CLû^#Êù±¼rNÂ?ÑÚú@ÙºñEçº&¼àîKZ¾þ2aìjSzL	®¬)ó~ñdlB¯æÕÎÍ ¤]¤å>= ôS@¯j$½£QÉCYàÑuÝxÓKü¼¡ÔÉâÓ?^f[]m´@JÕ¡ÀÅg?:hÉìÊ#}"ßÃX.8<¹s]FÈ()×[ZI2-}LA0òÏÔöMæY3/q-ãþþúGareOR/&{X\?[òzÎÍÕéÌH°ã}Â:ûä«8æ= S°wîEjj»fLa,¤ý»R0õÈj÷a0ÖæXÍØ^epÿÏ?Gºåï#Zòl41bïA÷me§z	d¤+ 8|ük½¤ÀÝïÕ5ùe<kX´ìMÑë©
<$àrÑú­ ËP<âmNÊ¹ÒIí²ë7«_¹ýpvß÷c9JÐö?ÎÕ¯à%J¶Ç'ò)²ª¯+ÀÛêTUÄQÄ/^ùKQx(c½(ó¤X r¨NoïyW:Rj1©= ¶©Isg0ï¢þm	òÎ= gA¨0#Xµzù¾¶r6ÆC½KtÀûrAøÖw&4®¿	ôùüZú±|Àoy&â.V\KÃWÃ±Õ }×VÜ° Çé¶/¯zzªèÚÏmo´weRý»rÉX½íM2vDI#xÑ.ÓwÒjü?x@´oÅQ©bòMÄb¼Rä·Ä¿ìAQA,%p"Yô= þÓ¶+ý©cÁí·óN3NµK¯ibmg^ Çï,Wüy1ôís[ÌÂ4µZ;>@gÜdÓ=}8·¦TÍIøz½Ù)vñòiú;¹°#)kü.ÕËâWï¬òF·<ÊNHg7Y|µÜK¬/Jüð3QIÔ«¨f$rjÁ#ü·ªR%@ÆÓù¥P%ZrÂ+jã²¾TfW«.]º$oõÓ:ÝþãÕ]l ýÀ0£	ü°öÏ²Ñå ¨ìyìíée0Q^¶Åÿ^Fùg5¿íB¤	»ö
U²ÏBà­Y%´¦Î>¸Å4d|(7©kµm³Í@Yô÷u*" &jr ®xá¹¡>2Å~£ªwu¯sç¾v2@3@Ñ?þÇ7M±²ÿlsÊ9»^¾Õm2À'#R¥UJU÷Ù;/È]cÔPÚC\>*¦/¾Ã= 6rÇj´è8hÌeadMYyè¿]øÜhWÙ~Ó=M÷+ÞwGñÙ¡ £ê,¥ÝË|îâïuñvæ=MY{æ<øþLÍkÌ%"®uû24@Ï6#Ý³.¶j¼*zg·(«Ú;Ô»Âoôw±Ì¨6ÀMÉ¯cÇÍ®õ}ñÒGðu}ß¥öÛWD1ê@dEáÞe#ÁuMJf5\ýE­=MAL6ðóRç¤sI	gK4P¡ pº¨ñr#+'ñö8ýXJRh|É=}_õ
/Å\Á/³Iã=M¹N8÷æp«~ýÉB-jVáaíÔßÔ8/Ãª¡Å¥B<Öÿ¼ÕÜÇ¯=ME*ówófsYrûk¹Ñl7²HÛL$ÐòÐlùIwi¦7½ºÚbÔ;ÊÜÌÞÌ\Û§£êP[ûö(ÁøÃÙBJèÇ<Ä²­ÌÕIð\i×?¨Â¡HdSèÎ®fÝü²¥~Ì~¬8Ô¿E:IQj4¾§piz½êi=}·Îft=}3+Fdb@wñ­¡ÚÑ,Þº4ºZß·Q°¿·O¸JºOò/pÉ3¨¹sz×2f¦Y¶Ó´
ùó¦ºÔd}gÁá/ðDQEÂêä8|¾x¬£|{Djb»yª)DþDKtÉ¹¾H×3Ì~f§xæÑ¼*q*ñïP%xR3ð¥h;µÔ_,ò«Ö'FÄÚäYuÐ{$~Ä3Û¶ôT¯	VÜ-âòaÙ7føB$¦·/Ô-S:²v½ÄÛØ»ZÇsrÑAØ¹håßtA>i½#ß¸ªlÞ°æ*,¯F³p¯= aÍ3(ÿå-¹f¡&bÊkz¡ËæÿÀÿm¡z!>êÆf¯ÖP,p!6þfpõuÌ¸Ø¹ØK2¶ïAöF²ÄT|ZÓ¶Ä\ÌZôzHq¬ê"tBMA#UØ0eßjÁ½öOØ>%l Ná)ÖÏ=Mâ+$k }ÍÜÚr[í¹	ä²ë/ß
ÔPOþ³äàÑkñÆãËgòOî7Dú)LOÖ3FeÐDÖ!#Q¹5a,öÖ ßt>ä9)^ Ãì¥×Q¦Re!îb¹Ñ¶ãEnÈ;ñÄ¥Ì7DcàåpëÃâÚÞn>æøtK-©"W^fÇG©3Ö~ÉÄsÚ"«¬^?«Rgm¨ÿìÝ½.®NþâE!Á.EMù&B$* Ð2Ô@Þ3Ð»,ðDùaB±QxeLÅ3gIQF	­3Ó¹ÔîÌQ½<ìW|ÕE®ì¸hlf%ö>bñs:ÚK¯¸ÎsD×å§óMÔ#ÿóØKO$=MRÃíor:+!óòâHH!«ÊÖÞvo|sè®§ é¿íñ~~«*wâxÞt¨¥{và}åÝÑR4­_Hpà¶Pq§>µL,Ä¨=}ãökRVS´DòëwvÈ2cÒÉ3á±Qî1pG"= }²²%Q¡A	äÐ¼ÁàN?ëïR"k~qèë¨¼îj©p)tç0Ø¡þðdvìRC.²ulê;P(ÒZI&ªPþ8rÓðHr(gq*'ë¶õ)r	Ö+ØQØ&¬sºkÉÔÖ»hÆjéý!¯ µ.øgÖ+¯><Fë^ñÂLÏ>6{­SÄRÆ*[ÝM³?¶i9_AìÐù©"¡?_3(æ(A:Ò á(-ý°,ý©õ þbÝWª.¦C°íbuUgQ-Nèûè<l!A¸mþC=MGì]Áü[¸¬eÕê;Ýà@vñpáéÝ¯ uÚRÉûjôt^Æ ¬rT|NtiÈPqûxÓ!ºQ= Ð²»1eFÎÀ9TÎSÆtÎ­ÞÔïöë?öê=}c¨¡ü|+¯bç/ÞGÝ¡ä«çwZØñTlËøi¶X\>òÆÞCØ«ÛOêV¤ä¨ûër6Ò\¿/B×ÃN«Ö°­Ð×{èþKlÓk![øûK|ÊXt:;YÄTþFî(ß­½ª +¼RSD«¹Vúîú!÷¡Ôû¡3w]Ø{%q,§Ì Nv7¹Do¿HX·§¥vã°Ø§«Of0ìwÆ¯Ô2DâOvôOÎ3VgtÔ4SÞ7{©ÙCSc¨ÌlOf#>B	+©ªí??åM.íhâ=M-Y+9Ë= 3%«Õ°RµOö= Òã_rÖÅªS¹Ø¤Ò¨,¡Àle?¬à-ªö½ßíyPåHÑý¿T}· È~²?éùu»)£"_FSVËó³"· \úEúÂ8÷Fln3_AÍí¨Õ¯nÐiÄÐ<òÍ«×¤ÈÅt¨Ùç|tkMÌ¼áõà
GöÞ9"ÄØSWJ·ÒUæTñ;ë0ÔrpXk£êg7H¥wipy¼à8*a5=}ÙÀê6DoUVýQö0cÔFaüP¾Åã5hDå£Ýà}âì­Óýõoñø¬º ÂøôræË*ziÉ¨óÑ^<FÌä=}íRÆ¨wN©¯Õ»>NÄIÛÂ¡öqD=MU³5ÓAàÌWc wóÒ¦FÅ¢¬N±H­hLôÚèrÁäpÎÆï|¯V¨{*2KÍÊ¡ìGrÕI
rÕSµ5´½® }rëý|"kß,Ãê1ÖZµ§V³à|rÀRk\ÚÄ1k\¹óZ[4É÷wÎBÌ¦<LJz#2Ë~z¾ü¼°årmÜÕt[½_?M©~°÷Ê3!9ÙµîglâÖñÙÉåV¥ûøäÐë= ^Ô/dxk0±:ÿ·6|ÁöÃ¦¹ïY«%«j¬V»9mÐIÄ0«|P{=MÄÆS«¤D°RË°oX|3·%" ßÊáo.xp'øG§öÅ¢p	cWÎ êIæså³]ÆÑ](h©Î«Og(iþhD(_ì)êÉØpXrß'È×£·©I82= VDÅªÅÊ.Û.²ÙLô» u0aÄCÎèºY³PgFùTÐ$h6¡W
¿¤_¨~È °f\¹ªû¢S·ä­iÎo?éµéµß#Ücc¬½cpð= Æ^¨yx½ºåa¨±#*=MZ¹åg>øgé%jßÿâ¹öÞý~¸ëB¡ö¦MqCãWKBÅ}4øuîEî]}ÅAÊYëé¹óêºó$&øìÝÉî3ûm[g6¬<Lö^]5¹*÷~Èi:W= «²CLÓËÐyñY¾ú¤¡"FUiçM³i+z1¼Õ'es[(áíY¨ºßÆúßÆÊBcqîo¡=Mß}B÷%5D=M/àæE¶ Ñ¢­_­/®p42©ü6YJÿë²¢)h&¸çq2º$L6^ehêk¯ÏÉÂ0Qoé7!Q<¤|újd@+Ttöñ7©L¦u§â¹-o@N8Fà~!7D»k SH÷nÁLù_,­¹E=}=M¯Ögbþp<#±f»ÿ3îA{©ò¯Amk§°ïåõêñL¶é±ó 6¨X¢¸	ó¾·Ç®ÂvÅßRxÒQPÝKDÂyê×zM(ª£wê:L¿¬xoGð±Õ=MÁ
Ù>fE2@ÙLÆÏ³0fÏö¶ö¯j8ßcåsHýÇ£÷.DÊMôEU¹£ýWW¥@Bü<£Mt:ôP=}CG?RÿTÕm¹me*ìa¡,7gFÉçÃq¦0ç	3	 ¶óv0Øë³h©¶#Aë«¨yÚ´BÿP& D¤ÿPóÿPii|±2n8¸Tý= ¥yÒÓútæá·Q '¿?R
	7¸mM2|S2+ñ%û¨áD÷¶ Òî¦ä§N_-ð)oÅ6ço¥2Er!Ó
2õ*'ò_<{r!no}+âujèxgéÞóoëL­sóF´Ð2)¾+LûÃýØ´Þ¶´ ð= ¤ÙOîPUìR-Òøb,rÚ!kÈ²µ½}¿êç« ;ÐzW÷· ¡= ÑaÂ1W=Màh	0¸.¦[-Âi-úNd1¨(¯þ+?'Þ&DV%[øèycÇ?3* se=}ä^oùFÛ¨èæpp_&+ÿ°âä÷+2úîç´'7êÉðÄØ6kâ!­Ãò=M[+çrÒÕgÎsÎ¬¢4<V¿ÃQª4v@¨A|&IõO\AA\Â¬:&Ã8L½½G°"ÌUÌqÍ= óÿt]Ö8b2ë{Õ¨Ý!Ô8B·«â«®F¬¨ÄÍ§QÆKÐÅ&èæè_&ð©xL2®æÀõæºGï!taCE1ÍÌ1Í.¸±$ªÒ5ôac)[ÏÖ±g¬Úk{ëÙÛÀÊy®F 4(!=}jITqº8$ó,yTê¤¨<·©5¤Jl9µÀ1#­-#4D¥b=Mw¾yõ=}vÒë @ñ©'¡çF­HYögfQpÍ9ÎäÔzÿ¾é.	â5XOÊ®qÓ4_wÜ
\»Õúmq:õó&ßg^_Gÿ¹ä±¥w²RÒóEÆíâlë¨L¹õ|¶É41Ó.>ï5ÐN3sÊë4,7H"c´#u= ¸XÊ%«±|üü &5 ¾Êñ~éRåÙ¾Qøô]¡~ù»Øà¯= ëß !R1ïõÃ@9RV=}Àu[ÿ%Þ9ZRþ¾s¾[ÃÑpÈ¬6¦´Ãø´Ìï©>äÈMkM= $1[ÏUî¦½?W¼[OÚ×þd!ë¶æÀg8"×¢^wWû±äár<¨óÏ+k£ñÿzsm\´wm´E1óúîß}L\ö§ïcÅÚÑäò¨º¾WÏÿX©#wD~é2Yú|ê·Êî%!Þ b¨ßJÄ}_OFHãId''>ý+ªÿIõÝ5ö4#C{§úoaàËßBo÷ïÐ
¨Éh0;ê1Sð²ö= ÆºjûîF= ÿ1 Ù¬)EMÐì×@OÆ<ªº¤z¢1¡a|L[tîWW·Ho/õ"ðÙ¬jê+nR}ñ= Fè=M²¬Ùè1r	L¨¶'8h!7Ô¯ìê¿ïì×5¿ûU7ú<ýÎ½úÉÎvÃCh"6!4!ÊRM7RÓ¾é²v öPë«µOåñ¬¸¯ º+©u§Ew-ðØW.ÔH{7-ZÅº:
÷jBSì²2Xòæ¸³3=M+¸ñãîî3ÜpÛ4Z*½ô0Ofú´§wºX]ÈfSÿ1ê·MºXRw×_ØT4¬S±ÞSè
ú÷ÖSúhæz÷j~à08ÁIX8æ
OH¶âäI%Ë²¸£wï³<&K÷¡æúËä·	V*±¾Ó/L2:¾agf-Åd·¥±å1e¸ùAi^¸·ýý¶¯}Kæ©=M2¿?mK_a§r±Ýâ®ºéøÞáø%¸Q%2vÐf+Û!­Ñ;«þw UþøA)<?±´øðu^·ðñC©q»u¡éy³³»ê$&½¡¬R×¶ºZ+æýAB²ûmÓ¿[êG¿^y±ä²
2ô3F,ìd¾xþñ2B¡e¾'VãnÍ'Ô²LrÒ0­ZwQ$Ê½-ò¹yÕU0ìÆi{O¥ Ñ©ÉÆË2Gg8à¿À÷v%K2<R+§Åº:Óª
rúI[ÓØúðÑÞ= g×©z2ez,O
âB¬.îLm×±¤¾êØÕX)¯×í\.ú3É7ßç¨ôÅ½QT3ùãýzÙ>R°àÃ1%ÓØÝhÿí\tÔcÇÆî¾ ö£XðW¨ë±AY¦|ÎRâ<½Í¿-Ò~cO{K,¦§mçB°Äj HÀ8órãè=}6nß\ßàÈ+Ùqð­21QènÁñoÑì.p¨±ÛîðÊ¬a9-gUpüjâQ8zõÏs»Ä_=}pþ3=}ÚT2\ØLæX	¬ ð ôW1ÿ·ìîû6
~~IÌ.þ{?À7³³¨­¶¡	F#3­ªxedat\'EññzúIµåäxü4ëä¾Að±×â¹±{Øè¤üb¯ôVJ^º:â¸EúÅçZÆl¯}PXz&ñY5= <f-_d5·~Ç3Ú#ê¯éöGêzoç2Möè#ÏWíÓìÃS#jÅ=}^k=}ÁÉâáÆl$áÈ¯ïJº»ß¬Ñ4ÌúËÄo
Â({¹C
·@¬Â¾·Gþì¯%ù¯ÍcGì-vç´Dàwq¦Ø.ÝýÌ7O9A#¾àèË?ÕE.= 'óÙ09$ ?iÅNQ ÝoÓòùºà%eñÍÑ± 5I2ÏÎª ü«¿³ê ©ç7CÅM¦©{6 ´ù0lìkú9L51¨iÑðe+Ú3OFRì%¥À{T
~Õ®­{a/¨CY|TèÐ?5®_"5ÑÍBôõ½¢7øÅ¹õj*ñû*9\¡KG¹Ë=Mî®Ú9&[¾´_î¾TÓuVò3hB;}à9ñÏ>îýcbH°dó9k¬!Aêo%dFaoDf4êÇÉÞ¯È%â÷õ£Îë.= ¿fÝ©"Ùuh²ÆU¡2c0"më¤¤e¹Õ]º:Xõøh±Jóâ ªyÂ¬Ùî÷Õ=Mrµûº9ó"'4/AÙ]U(qù¢Yµ]é¼ÛÃ©
= {ë®A¹Rk¥['(y÷%16bJTJª÷+fprP+mÙã_ÞÍq·ÝÈ >C]8!*VýAÍQât¯çñ|$tbá3Ïµ2¸éâÒ444gQ~x÷¬ó¸¢¨"UT
¿:-Lü{$ÚÂ­"1Öohu\íÈÀÿÝ\évg¢l!8ª"±@¯û !Nª6ô±|VQÿ§ëoéWÓ½Ój¹ö1P >²öí@ÃüÚ_áHÓiÆ¦{®x{Z.@Ëö°ô°ðQqþM+@â/«2°.Sr
¨zTxûx<´¤¹AÃÇ´±@Ë6È¾Ê«ªÏýÔ%Ònä	F;;Sté	XqM,©?vÀïªìÉÐ)Ó_y PÔ]yØ1¤Ô10Døª(årMã=Mú£Ç,\ÕT2D*7R³}2~rª3ðfb%ïû	CÕv¾Âköv¨ÿÂ[-iQÔ7UÔµz*cvmÃÉú«>CB{ËÚ
»"vÍ¸|¦ã§÷H÷+v²zØdw5lQ9ÿli·p¸]ÅÏ ~å¹!ÏJýJ ÝÁ½ÃvnÊó{QÄ¬ô&ÿ= !ÄqÂ*)#¼m9dÙCýªË$N½³ËÛÊoBsàÒç,IV?À"ÎaKúÊW äÈÝÞTwì Ý£u°x!^[TNÀÐÃ¤yªHixR©ö¥#úæFÈ¢kw4\%ºó¯_q}é¥6hûÛ¾x*l»wÑÅl»W5ân:þ³÷[°:HÕÂg/H¯7´þ1DÓ¹¸4|#¹*I-²dw^Ì3 
êX|pÞz?åß¢Ás­ËVÅ)­,Ù®Pó- ôæ;ý!ù3[õ(Ìî·²@p¦% ó+6X¤zBs]¨á ÆÞ4=MÅÍpû¢âÌQd!VzwUQ¸= ®= = y Òc ë~å²;Eó·}õj2@ç)3÷W?%óf8=M@!Ü¹RQlÒr¯Ä+dÂFó7ÈïöºÌÉ/[§5Þ÷ä$=Mô4:}ôR5ìM¹G22¸¯çR¦ÛF²TÅÑ³!Ô¹ÅÑ{ðúS,u*èZHW7$û×à¸æ±Kõ^p½kÕvÐãõgkì|/ÿý!Ñ=}r]ÛÎ[¨¸?¬nMæ^÷»´DgF¡Tn"l½T0õK¶ïÆfPXµL!/4FÆjÖ(BêôUOI±6ð´Õ9HÀ'19teÈy¤R­£ûL¸H9 RNê¤Óñ4;<c@9X¬jHLê9²Õ+ÚÜâ´ü¡ÿzÚ0÷Ù0ù/DÁïæÛ	Ø­AÛ<#mÆ+Z÷fÇ±VþéÂýC÷tßW{Iô» hÃÃìetø¸=}!Í¹Dß®¼
?ï}[ÛaäKè.0¯à= ëj««¯½Àáùÿtêw²WÈ+¦_&Æ¥uÀ4¯RËFï¯Wýyuj§¯ö²q{7kþJQÅ°Eï¸;1¤ÎØ·&9¡g= ¼õhLëh¿OíOæ/+9 æuEG9
C¶Ðjþí«c.Py)©1^CØ¬£U7Íú.Æ¬ÀÜ ­e;ó3±¥(²n°ÌðiÎQ±NcdØMGúù=M´¢ ê2¸ïNsmÎt=}²Û½dÔÎ¤àW(ÒQ|Yí<[Û»yÚF54Ç*DS·/a@(Xî½4 Ë0P^.yQ¯KèØ= ÆYCëjeÚöÌg×9á/ú\w[×¡ý¼þã*B25¸-ºeÇ¨òsR=M-mÚ[ýÈùÿÅ_Úf­cÿJò=}Ôu.ë÷2¨]Âù'Ú+3JIB%Z"Ëµp4¬Î'±Ý¦ý¯µBb¢±­ä?ÄÑþ;³Ð>xVpë²èA!Jõp/©vàrÃ/uÖÞZ¦­Zi &ö²þÒ¯TÌ>Hxä(?ØÃWß×¾ÞDîý¬[æýîÌ+¡Oóï¿É â[1¹evnA@)t¡¦Þ5Ò(èî=}ÿ¬Æºþ$=}ãOÎ<i©Ñ¢H®®ë¥e=Mã1<é0£+ç²=MEi:Ýí¯Þq3y]Óì¨eÕ.p>¬8¨ÀïèM:a"9@.¥ôÙ¢¤¶\æJÿOÉDE£,¼Ý$#ÙÆ*G5>ò{ |ÆBÌz1xJªì ¨ë0B¬}iÕcÄÍ¾ Y¡I
ÕWÀ£ d¾üY5C²Íå+
û*®ÅJ{÷NYÕg¦ä[9Ögø%½nX
À^ËazoBY= °~BªQ¼{ìÌÜukL££Î*@ù¼eNÙH¶@}TJí®R2=MÒ§ýBÎýjh3n=Mû®_]B$@«é²ï ÁV> ëJ A>d1W³ry= b!ï²,È1~ Iô$#uð¾«ÙV.¶0Gb­vAÚGdmD¼ÿv8»Ü5'Úl9tñÿ±Yr¦<*©òïUr³õ¢U/?i¬TêüIm)r&×ìP5Ý;@ÒÒÂÓvíÕ#³HüóJl¼ã°n¬ï1fè.æç]ë%^VLË6ZslU¡À'¨Îvà9'j.gì?AqE|P5_MÃô'RZÝÃÍm5ùð£ëò£PXF<$ç8×ÊøG¨\JýVØ§èÕípÈëÞ¾êî³,:0G_*[Bp×]CÉ÷@ñf¯'Kû+(WÃ¨x«åòvyzóÁ¼ sO"q'K­ëº<ßÇg3ý	æ®-8+"®ü/²Î1"öíÐps¾ÈÓMeñ~°ohFfó~Í-d!b¿c´Ö×G\rrÝU3¢8®)&óLXb_[×@ïo]15ÍÊ ®ÇøS7èÿVq&tøæìQ-Âîx[ öoü~÷¾NXx:Q£Þr¸¾Äû ¨D8AFâ|ø Î5¶o
"G¹É$ÿ%0GH#AjN#/û
ðíQÙAÁ¨!øN56~Ûá"
7Ê^ÀÅû)HCV®×Â"ðÂ¶è¨ÊÏGVzI,R=M$j <&öôÍFº¬xîâ*´7öpZ®.X¹û"=M/³lº4ç¯µ9å±Ã_unH6ßðVèÁ2·:EÑMÔ/HÄj^¡]ÒãðöRê369åJG-[ÛÎm|¥p,Á.0ëexì±åÙÔ»qT?­',¾ã( ês+{çÌàö,Új·?< !kÏ^,3øÐ¿ñ0êz£1= *­-= R±­~~ãK>²- B~~.çêi# e®ù)EIö&ÙbÓö_ãk7¹ìÊixBy8
=Ma}O1êiêoízãk3ðÓõoãÔÉ®É®xc¤r7VâfBB;#+0Póifâ%¨ÆúcHõ4q1J%	»ÊÑT½ÁZZ9üo|¶).
¡£kc¯8t³n¯I0wáÅ8B7QÛþ§°Çî	Ûå Âð=}ê|}0°ÄáJ^GÍ3$®ËòIbuVùçêZ~Êïóm±_{úó­ÝAhÈIw@9Øu %L1Àõð!ãkæ¦*¿Lün¦Ita%tî:Â±)«cVÃaå"Q3g$,= ÿáïÅ°¤ñ
dáÿ¶©ekÅíÉm¹¢x\kÛñÛÒ¬°ü½ÃQø = ã³w;±noÐR«³2(¦ÁBéÛý05Ó/BÃHµT60F/*°t6Ã·òG÷
´¯P\¨O= tgÍ=}ÈKòÁ"ôñ3G¬ß¤/®,væÞ1åv%ÌÇ¬Çå©;åIT½¤þ= °múçÛì¢äk*.MB!94XîÌÓ·ý»H±Þèÿ9#!ôÌ±)}¡ÔÏÄÊoTëQCÑ¹.f#Âe'ÇTG1.îò´.Ø¯ñ..úÒëjçGäÇëj÷l8$$i#:d0$rÓ#õcÙ?yÜÑöÕo6"¦HÌÊû#ª¡Çe$#þ{R±HZò¬·².äZ¢G^»Ã¦.¸%¦çóa¥Q<<A¡xªEâ¤GßýÜ¿¦^Ö¶¤Ro\¸¦ÌÁCMÀi{Ü
MÊ«1¶Æ)ûÑahu3Þófi(T§²ÿ4VtÖªÀü3xÄÒÆÞà}mñãOi¦= ûêkÂ¼´Opné
DÉ¤Óö"°È÷ÓsxÜi\õaFûÛdP£daDÚ®Çæ­Îî#®Î!¾É'** ZóK£­ÚíË6÷º¤K[ËÚìÙqTµXÇ¿sî_³°é1°¶RÊu;(Úõ«´ísá¦á·Èí)= §F×¢;J5>
xD´ÆJ}WàÇµ= ÞYµ^¤\DbüÜûßøCLë_eúz¶@3üEø±,cAò«®5¦³4ëÇ¥òJ8[ùù9©zú^7Â3³ÇÈ¼q4+ÖÂØ¼Á%Ðç´PíCóÖÃfK\·=};ÂÌ´ÑXÙãsqÜÌ=}+bàÝ[£ÇÔû@ÆÙ¿î°|ÕcöFÆ´ºâPGªe·é¸×r miÒÈJ»J¸á¦Ø÷ÊÛgK¾ß9Óv­£'1îÖs{ÜÇTêiIVGÿX½tr/1üßÖºV@îX£ÕbÏÎgà²LÒ#Xäúµ@Î,ÙÕ¬ÜNeûîÃhËÈÕ%[mÎñ9pÒ»}L_ºå©éþÑo7]!«º¤vÙlÏÛÚ×ÙlØªxåìØ?Þß9²°Tß¡´V©¤í.#;¤UûñVts®ÿ®×Y,êÊ@DC~>­³È»Srá£·iÁÙWG¬¯Î¬iT§Wä
õA$ê¡Ó/£Ô¯¤|J/¢§üF.= S·à*Ë¼ø|W=}s®8+É0sq¯Ð¿É#éÞSnF
w4XÒÝïéfIKp®ÑP½%&éìñ2BNdc6ü=}wM²ø=MZà
= En£9ýUÎáäõUç©[Ò\h9)lx@ÏÙi)·EÒ²ÒWÂTÕUäc6ZeÄ&zùf½b6 0ù"z@Àþo¼«é»?Ü*= Î8VE#Ü{zP#ë¡¨W2ø²çÏxNzlñm»ç:<=}nÒøë\Ð¡Öù¤qèÛÝ5¼÷5µd·Þ>ÅîèÛfdS>8| 	-ñy\ékôÕFµàÈì Î;ÕÚX'+ö<cÀ"ý¶Ó.Î>'SÔû"ÒàR9¤â5üË7>©eCÄØ/M§¶Êôêl1Ðã>yÈÎqÐ¬Ü(Ó;×À0î®ÏæðËp>ÆüS´\Õ®5ãký=MuWé·â$7ÉJ²ÌÒÛØðÊÄwS]»«	hgãÁüw&Ú¨{êCPN0b_ñN­'©Ð*ÝCÖB K%ÌÈc¹6»rØW´¢{p÷U¬bæ(ÿËªÌéO.ÛÏ/jmøÜK8&ñ²,á$p©öZ´!$ôÈJýÐ*ñÇ%ö¸5cTC=}Ç1kcxé=}:ÝÙÍØÌ@Èd,Mú3ZÞHÀ_$dØô¡ÚÇv=}Ò#tåv¸{#zi(ÕGÝrò
ßÍÊ¤Àô[Å°J¡Q7JòA:ÕL ¢Ç°Ù~<fÖ¶ùøñÀARS×;Ê#í@ý¦gÞÃæ= S¼M/6.u ?\ebÈÄ¢Gõp:£ôÑ§	áâhßIGâ»¢>qM_.=M'®rcä^_´£vWéö!53Ó¦Y©uVÏb¬
6c_ b>«N?Î/@²:µ= ÁNý([Âö¦W^æ ÖD©Ô·À,Ð~÷wþÖ¦>üæ·7¡0pÞ´MÝ<Z
ýÃ3"éWTîEÀÇ¡"zÉÕ¾U­º+	Í­UWA=Mé|ü2þÚ®F\ñn{T2(Ôd÷¡?tÏíÛKQ£KW4£Q78ÊBG{ÒÏ  þF·Í¾RLÍ¡(ÆlÇ¡òä:¦$ R_8ZJª39ºWN2"oHÆÞ. uÇ¢Q³ R¤Fø:(<Ð±T'Õ²÷,c&ºI÷äæ6jWSGñ±[tn¬­rCÖWGëÖgo§¡õÇ>YÁYöËUE-ÆÒ3ÿöÖ´Ou=} ¡åb=M,ão×9Mð×ß*ÒD°3\9 Ç¬Æ!L­Üú%°=MVFÛa+QAL¦Ëò¨PrL0@ÍÀÌ¯]2;q:z³&´2ñÈ±= áeBXMúÛìÛ¿ÑUÐ%}øªV´¦
¥£¬ûädg¦£:ØQÖl#
ù¼Ô$$h:Õªç»6ËWö<x¯Yl°þø@ç/Úá.HýE ,NÎ;wK¸XÓ)ó#=}"Ä?gÞn¥²ü_ëàéÌ¯#ò±ùõííï¥ØDéNå.@4þ_}ÿBäýDöóÔµ= ã4ÂÏ÷¾gªý gV&.Ô= o3Ô(e1táê½îmÿµ´è= ]qT]bFÉb?Ü£
5ÎàÍyMCü?½Ïµ]«¤Æi¡ÖQºkÒÅS´í'-©~®;_ÌÙª Ûñ<dméÊ±õ[ËVÏIR$&ÎºËW¢³Ç^åÖ	h2PÙïóBlÑ÷ÕähÀT¾³bzÊ×bÀ]°-¢üÓ,ÿQ2%k){ç*¸Ksêr²êrÒøXc§ÇëJßÝÞJ4³8Ûî®mÎèäûS>gÔù7á}{,§dgµh´d}xã³Bm1t]?tS8m¬ë}ÅWíb'®)±vúLùBúÅÖ¼2¥ô³²bÝ÷Ob^ LEp9ý%>{mÀ¬Óx÷  Ku?Ä¿gÍ-1îm(Pbôï{¸»e"ü>:.¸iµ¦õöä³×;èÔÚþ Ô´1c	R:p¹Lz ÎÙF}ÈÒN0¶DÿÀH#/)¢¢¢08ñ­= ÕQM=}Çò.ôÜh\>4ÛfÏ<£Ï<í¢:æ nóâýÿêPÝ\}áñã ëë6ðY+ÝE_mKK¶ÈtÛùã^ð±ç3uÀ-íTd:e¹ÂQÒr½#îÃ|ÃaîÎØäu
éÏOÖ=};	?]Sø¹­= «\Ù»b	[¹¦»K~²6lY:.,3Ú&BnAvªÕìYúö@5Y~a$6s}ç°IS±é#.XÐnÇÒÒ%Ùñ ÄßæÎªÍç¼«= ÕÃÕx£¼	ÙÎÔ?Ù:j{_Û.
(þbà[UÎ©Lõ.¹c{ÔË
t­ÝþøýI÷]Éïàl,ºù p¬£¤eï³ 'uÇéÜ_ ÒL ¦b;;ëó¢ÿ!cØ[wLÀèý)ç³á¤âv<å6}qbNãû]dûU÷îÕÙ§EÞ½ë«é8|jÃ÷ú£/ÒÜ÷=}8dë[po8"éÃe/F&ÿðL¨ägâF<¸CRåGRÓBáÜ÷Ò×ú:z¿Ý}Õ[ÝVÆäæ)ìÍdjKC[YÝ|ä¾gü^ÂËð_º¾/8nd·èÙ?´¦1AêISê0ÊÝ²Ø &Dµ ÇÙfÙØHfïÍ£Ðå¤F)ùô8ýuWo	¤r#åþbÊôz2ã_¢-(ÑDá+KÂ³ð I\Í|%ò©t_ÏNý!¾èä>¢h¢t¶¦©,Í@¿Xgz»Í.¥ G[u©E 3Ý+kðF^Õ³ 9áÄóg:Õ½]x·t¼ÁAdJHÄ= El ô§mç>¸EK ´îÖã¹¥µÊùøÊÙjSSU:¯êá\Àl<©¬kOÆ©ÖÌOPNb£U¦_Á¹O÷\úûg½²hóÔÝ°¼£|ñéÇ*Ì[âgõ OXe®SpÊ³GGôäÀYiKºÒo«b ¸@ÕðrL?¾L¿Äúi/ïq»öh©Êá;Â«ZÆxÿÎ@crÐÿCYÜ^¾âËÀ¥¶BÞ¨B!0z<ðT7Ìþ7ºdÎB¬[Ý,õùNJäû>õjÛ¹SÁng5·×qn3:ÙZå?ÛWÅé _*M'ï¹X>ß~åyõ×LÃ KÃ¼@f¾eêCLuÄéGKé¯±_6åtöçWþ_©í¶i¨ÕeñC-ýº_=}ôpyçèAÞ	FdÀr æ¹ß·Ãï]Ê
lzLwòpÝ.´-¦§aEë3Áag°ÄÉnà¾=MSÄ Þ
Í´Ö«·¿¢I1DÖØqÙF®.Û:,¸¿G[¬¸µb¡%iÃ;º°}Âx]Ö­þ1ù¦+8Æ©ÿíü¯°ïS£_à«Po¹×+á¡d¡°·Å3GbC3EÄVJÐq-e¬ôi*(G=}§z»=}Rxa%CaÑLª¼ÿÍ¹Îñ@yq1HuM"¨Ha+C©§_W¢%6P<¡öpNWQ4ÎP ìü/ÃëÚ¹v/C;{À´²g5©M@ZÏÆzQNUZÐÖ[{&ÈVÑVCÚgP{@-eq¨WO>Áì2r!ßÿþ·­¤¸(BáÓðy<Þøím'RÔFkB©zs¬ê¹¦Åed[o2¬)Ð=}U³ÊYmâ=}²hß, ,É!P0¥::ïùLo|%UË»¥º÷ c¢ñâÙÒ.ZøFÖz|¼Úî0©Ctñó¸¼]<dýÌ;6 qàÔãPÀZÒ^É¤'ÝÀ²×¡TaÀ.n©yN.·ú
.÷ï÷ìÅ}$A±zÙ=Mhâ¶ÔRVÅâùF²X(RÖÈa8ËùoýyDÏê;íÿ9¢÷ý/àÙNÙ¶~æÐç4Iïh,©êîÄb¥6wf¼«|T)ëÙqX=}¡JÙÀ_5«µ/±;
'b,qR§±BNwfªÍÔ»fûNÃ@¡o!|yi£Ábpbn²qéÃ´O½ÿ.kx1o1R+Y¢³û¿?§_~îQöqxºËøâÓ'j$J1F]B¨gýØÙ{s¼cµO{2Qt¸äÑgJ>¸Í«X·5~jò5þaëòÀÐ|Òc/¸,Ðzt|s¼PÏØñÙÐØ¤À	ÎÝkúa2qG¥Ô-dêÍw,:ÅVÊyJ5 ³¹£¦h]Ýß«çM"k³ñXb¶2ç6~mòç6~mÒñ{ó
÷êT×B³WÄqøL¨ÓËÛj_{§ÄQÖëÝIc¢Bù¦YÛA7Ä\ÙË¶§¨<ÓÏÔØ)ªN;èPt[â°BËÏ\0?O¤RG
<ñ}©«êÕ&K1£­CäE¼nÀ6ã=}tü½ìó6kùuåÜùSOD5_(æ-ñ­¡hT¤AåB)zãÅÊUð·ÌòO,ÆxÃXÓÜJa^·;)ff	ýä«ÃóÏey±w¡ÉEVêÓ:Ó^ÈWæQ;ñ
]m?W¬Ú$l@ý E|¦Àýèíñî= ûúÙ
¹îKù¯dÃÿQ±ïøír©õr{]fÿ"éd:vìÇé¤Âæ|ßÖL)èRò$+	|ïþs-*®fÄY'nß%Z÷À¨ðg;ãÖÐKBÝBÓ(4årq¸°¡°·¥ºk¤Pí¨0ÃýC²gÄ-JV=}Zp zWOI\Â\ÞvñE-bf¼reI'9:kòÎ¥
×f,Ùü¬¢õ¡õ¥Ì/ÿ= %oÄ¯T@ÊOÄ¿?~bD©DÀÀYÆÃßÁ¦¬5ÞÆ¦û¡'iâ¶óhbwlÉsÿ¾S]\Ó+cBk.úL®OzR4­t/ÝÒÚ°:NDNVÅ_è  ?®¿ ºðE295ÿô ·$4zÅpæ×Ý= î8Z>|¡§·Bd=MþÁw³Èj)1µRyG¼1»·;Ã 9ihB¡KÊî[¼9Óåùä@ú¡@ö¡@¤ÝäõØâë\Nx·§ëÇj Ø2'Ô5w
«<ÓkwÍÂ9mTÂ¬Dp KðÍÄ FÓ¥RÁxS7Ög£Ùim²y¢°¬Ú|öw¿ýö?¦]HHv| =M%CÄÖ9%;¶Âd/[Å¨ìèæôóè5Úã= «ÁâÇìGGzjaÊY2ûlñ±'}mUF= y[ñËt³gRû¿¯õ¿%·¡ Æþ!ú,ý«[ocÑ¶üÏ¶tnz£Ûy×­sïÞ» ã!Z,Ø&#7JÅHèæC~ð^Éf.õbIZOß«[¢³õªØYbo39RëNbðzÊÔYýéí¹%zç&
C¿cq@%8d|=}éj4êº++Z§µ¦°Pò®²·OÁTp¦v{¬øESpeùLùêeJ=Më¿¸$>Ò{¢ûpYBaÐq¬1ç½Ø{«È[ms«LåÄR u@ õ\¢-½òK¼)ùS³h\øpâI(,În¯36ÂvØËµøä0Kà!9|åuü{{êÆQ¢Æ¾ÇÂ	,6¢Ù÷MúÉ¹L÷ÇÑh|Hªh? ÑWw3ÜôxN³¹!>±À[¨ÅrÊÈ G·ìÙ´]T|aMð¤'/»V"ÍWïÂ{Y>Wå_¿e= ¾Òí¸6õ¢KcH}öfåá·'À]ý¿CU%0õJ²äÊOõrF|'þqIU@ÃK»%9ÿà;ÒÍ.¨Ê¯9M¡[ÂÄæOK«^¾áAÖË¨ÙOØ]|4¬RÖH­æµ@ÏxÁÂ(L*P¿«(¥Ó|ûÁlVíØNÄø¹bsH=}}{úuÍnÁÄîÉs2¾bE*«1íï\¹+¹+Éð0= O~åMx$µNîÔ\óýú;É¡?µ"+áçV}B¥ 6\ßEî
hu'_/¦ß§:Øó¼\ä´b{
BéyuS)[Q­1ÔÛRåË¹9Ë¯xl9rk6Fq;¤¬ ¢²ß¤òj,[°,­ØÄàór9ÕãÁ¬º²õØóÁ²ù¹J;HÖ=}ò¼æ@è²\×ê³C32³g¤NOÓxý/«Ý²·¤RÊð<ØÕR<QEkpÂ+dªïbÝyM¿8V©wøxÌmf>UMÎ@&pj8g³qL.£Iº&é"DìtèÌTè¤Q2oêRÂÃÙìþ¾$TÚ5bãóýíf)_{mÝ«hørï»9ØèY^Í­« 3í8+ô.L°9°%¡ÖºÆ4<EDÂR°­ÔºÛ2 $oe©ÒÝ%UH¦Æ¨~Ô3(Ì:¡Ýo01hnÒ.ÿá¡ìô¥KþÏ[@fÃfÇÝ»ÏïRID( ¾BT,èÛ8°ºAÄÕvdÑè­Oqø±lPIVÕL ßWà¶:­rÐD{RÑ¥fO¾0ÇÉÑ±¶RñªWÞRH!ÌG®û~/è/_séë·é ×)Ä*XÙ_Zw**øZÝ4ô´ÀºÄ:ñ· © IDª<ÑXHJÛÌgÁñ= * HáHh.Ì 9,û!Ä|0¿BãÅÈJj"ê.]q°f¥»ô±!pr=} @+#³ÒÀ*ù¼¡!^JhÇo÷ÉîCj3¯êF+)¯#ì³´}ê®ýJSCAÝã<%[ÈÃ#gôk¼ä´eQ}¿¾Ä¢5o=M4¥!¯ Â©-±cçOøEwö<{NU^ï¶ZÇÇAÈME§¹µiò-8cÛë]n²Àr2ÚÖhp@d?'Ù¿ºÄÃÍíSåå  ¥q@= À28¼9R¥~ozÌÿOiò´¦kÍâç¯ª·ù%|#¸
ôqþÌN/ÀG®¨xfê68»ç¸££Ü6"p×é²½<1YNö yMy^eÔ0Ì2?]8£ÒðoÿÞ)üZ¡36¶íÁúÌi§ÂwkÎ¹¡i¡ðÕåøAGË<Ù¹%áíjy DÇ?"ò»JòmóK>Ê×á'áB]iéuLîD#¯áú:#«^Ó°¼.i= uÐÑøº©>=MFª~/zÉéIÒ*RL÷V8·PWÌØÙ"ðúyÃ´óXÊ½'5OÃÃ"!/OmNPÖJ§äÉ~héÉÐU:¡U,ö[¨¡KÔÿ|º?²	2b¹f¹>­[É¯Í×Tã¶r¢vô./Èt,ðì³±Q®^¾YeF/¨Wz	r%T= çDª= mxZâ¥®ê¾bQùÞð/ÿÍ¥ú'*;Ý+1Zq·£,4æ:¬YÁhµÀ3o¨qU¯4©ªO= Doñ:âÂmá®5=}÷*¥°HBÁé|XÒLÎ¡ÐÄ|Ô~þXi^ð<ÏÐÔ-ªz_ºóRp@ånOf´Jç2Ó³;"~ÌmJ{q3aLÍ
ÖC¸>g&+nÁÏ³Ì-²Wù[e*åTÂ.³7aÐ[HQY<íXY	»~HÿoÖ5ÏxfC¨
yy\
ü1,n,BÑøjjO«cR´³à6E8òJQÙÈñ°Qð7Z6([äòa±¼cHÆß+RÿºTÅxAþÏ:6aU%ó\ÐV5Ò>¾p÷áÖØGªì§|F+62÷A¶ÊÙÁÚDó§çj²÷5nÓ­G&kóLrê:8¯=MÕ
à^Ç@©zç}IªR20Ø´É1òud%~âï¯#ÎÞ~:;ø1)¸Ì²~gñòÛ÷ÑgUÒOéD÷.}÷f´f·-]9.¸3Ç;ö*p-§?g8XfúÆòtmIßwo<²X)
)ªß=M7M6©Ahr.-^ý#½ìvö^hL îJ¦-C×»JÁtðXA¶løV$o6JÑ
%~8tE"í_+<Q­·6j?Þ>þ8/
»lmh$´DÎ¸Wm®¨R
=MÑC[#ªfQèìÛ"÷À}êºµöL@§G¥ÔÝÃ	r,¡µ*å¤DA÷"-âÛ?»>Â= ôÞñ½ ØyZé³ô= ?±ñ4;þÝ»xc¸B/ãNÜ@ï¢rCKµû->¿N%¢eÃáÆR¹è	®"=}ì±í	 ûòÈv]Ã<LöÙ?l3å?ÅHÄævdk}æpÍø£¡¬1îtiÆ¶G?ðp.¸mQw§nEñ®Sö¾(= ÏÒÀ¢=}Côs*üñÏ-:F½iïhêá ¿Ød¶Üñ*yágÈ×Ó$åâkNß[Eõ.a*2îç7 à÷;ÒèäÂ4tjò×Q*vq4®0¯®=}~SCÇ¤2JvÃ7³ó,¼ë MKkÇ2Ø÷)=}1:º¥I61pÙòoµ o_7c"3ïè8Î&Ò+g¸?"Å©Ú9ÏzXÌP¦sÆÚ¬µÑásOî/ûk*Ø:W¼æí½-<OúÃBôNþ.DWÄ{ØY®|!32¿­Vù¸Ø;î´äFz>vàé<¶,è=Mp£HA&ysf4¶VÐóo-¼NÎaSÅs	¼gÄæá³AÏ©ºõìÎi«¼[Ä­¯ Òàz4èôhþÜt3MôÒ±¹Ôg´Ø>ÓßÊÞÃÉþ¿ÒÅñA¼J©?h*õgÂGBO. t6N&ÙG}bÎ@î}>r:è÷= É:HËlEúµ®Gµ_[ö­7N=M3ù³gà7;©l®«Éü÷LDÔÁt)»º·ÇTùªõ·QúM?Èr%µ§}2íéç#£àÚ©È²F	LrbÚ>¿«5Aù¨Ûò-Ãé>2Dí+¥gMz#7$7ÊÂûõÙ­Ýð­WD¯Hy6,Þ¸ÙØîgÒRYi7÷æFF»eÊkîíËÿ*Jj¶øÞ~î"2Òä:»}9·±|2 rÁc­V7GwÚ¼~¢ùYyZ
HÌ
&= Szö;¨a÷	^æÙ	zó}sRN³~FôZÅ-!ðnãÃÓÞ8NFné-1¯wÂbÜ^
¹±öbÇ°¿þÍ.áÛWMÀm´Ehå?®^ñ=MÁCQ»²Öz|pIªÙïÆÙo¦*(¡¦Où6®	ðè3jrJ~$¼³	òÊ¨|J®.ÈJRÓ¶¦¶;ÊV= ÎáNyØ&= >[;9T/ñS'ê¶È£(B2¸W÷LZü³é}ì¶ÖdÂ´= r5§údi59=Msf§ùfÿpÉ	= «ÉÄTwì[ êÝ¨µ@Å^6aw!Ééae)ë ú(eX1*¦6$è= ýW_Ùjá ,v%ñðÍcO)n=}Ë Aá(oÓÝªë'®äÉz¬QËPT­ yk+«VÄ¢v°vhòDDý«e«Å{\q{ZÌvD«X®ªX°ºXóÅ6Í{HÅ£XÄ×XËÃR»kDN7,JÉ¿ö35ÓâÜÌ2Ò$Ò¼õrçvi]æfº7ßèU:,ä-ÿ ãºjìk<æ¦Z¥*¥yì¶ºa©ØmbAxì¶®aüæ~hþæ¶¾ þèAæ¶Ê ÃwmHY%»a9Ä ×*¥Ò -HêîÊ¦Æ^ÁøL»%ø0RGÀØ	ÊÃ.¥¤k»\ÃhCsd­}«	¢9,é²ñ´øOÚ+HòMüÂªÜå»øÐljÓÍXQµÐ|2­­Çh yHÉø¸Êh±9Î'ØGå!ìøR³Î>:ñÐëüó7©B[®Ãësõ$ð­ËT7ÒV°£0Dl qKë_O½ î4YU3:8)ïôýUMQmÝ½óÆ"¬Ê;I¾äÍÂ3M?ïÌtøA§» RøÑ*«bÃÍru¬ÙÎÙôû3.Çêù6>+¦¶áÂ½Ög4áIKIÄN!wH?Õ#ÒHþ8µ)HW ß)cq= þø¨ü'j%ÝfúOÅ÷sÆº1(axÃZ	;÷ÂcÑÃïàÜ%$¥ÒFê¦àû·Çi~ï#¶ó¢cáØ^Ì÷ócÖ7.13ãpñ}ÄcÇ^¥hª+µÅiÈ=}RÓr;~¦K ìO´'¬ÜÅK'Y(â|.¶¾]à.N9Ñt½Ìì)½V -eÆ:ü³×µ0±W5³à²n*
þp,ÌVó¹¨0,.%ú$²%Odð= Vü²ê^&ü~bèÀN½ JrÒMbíø¢=M×÷.þÛ3îìãLô:ë¹épõ	9@µF0Þõ×	9úÍù:|ÑÈ¯9ÞG ¹Ñ%QJ·³Ù¤é8¡ð6ÍR*Õ.xOWó·­KWÏ¦¾*ºfç8°ðk¹oa¥ÝÇ S¹%¾õèëÈ_@ôú4á\%5¥º¾2+Àb×:æÂaöd=}ï?:-Î4²Mc]?¼Rdñy(gY°*qñ*ôsEÀsBwåG:¦×/p?Fx<ÕEv= º¦À¾V\0èl~q¥³u= ÒF¾îÿËm}ãTßÆÞ§ ´¾Ø¥gli£)ÁäSÒ×HàJi=}ÑÃ
;Ü]xÆ ÷¹pÈÉØ.; L\v+A¾¦ûì!¤×­¤O´ú»å®>1ó&
ðê¾§ÿD]·þûÔm¦XrE¹ ÿm=}2:ÊûOuËjÉD%'gqzóD3Æè&'=}ð¶dA k2N~ÈÏÄç+#9TU1sðÝ¦AUÁTDW0vS°¨-XgÇoq®ñ Zæ!:~óÄe"ç×ç0 ³Cé.ÐF§*ÊëÆÞGfËÔc[,$Í¶ã9äªÖ khc ÙrÄÀ#Éî2§Î4ÎúÍ/LÝgÄ¾èz§Ò<<I¤Ô µëÂÕë¬ôô¢TÝ÷s[ýh0º@ÞPõËç¨!:ä¹ÆUÈìQÎ%±#ûd@ô¤ÐRÝÕñû=}pYW­ý\BÃì¬î³ ºóDÏ4=MiÍûÈUý?ºÐR´_{µªX¥Ñ- ¢H©-Ê=}dÈÎK©ò«Þ	ÿ·K,Å6¡À¡@òGÜn¹ÆS.]
QÌ-9ÆÿTâû²ÍtèGü>èT°²7EÍwÎ@a>Zä»p«>äPõ[ÙÒ¶Ú'Êºö0Çxqò®J94=MMiÃ\£mïÀ&§nIø§nIüsMT\r9+È×S$Åê%Ñìô'sªG4aú°rÉk´%×Vy¯¸)x$Ú_¨y°,ÃæÀGgÏ"'~ôzË'Zàº_ÔMÁ<¼.ç;¥A¼=}ÈLTQ®uÒL0y·ï³@?:uÍ^Ó= bÝþékttå"VaJ÷	=MepÕkº^<Az_­îÒ$a<ÁCqY³(1Ávy½¯CBÇoI&
H}§1hFãCoÍþþ
 7¥äJa&aï÷>÷¾#/_.è>0 I¦0":xÁÒBÿî
aÊ;ÅÀj4F>Y¾ºÉi¤>Ê{7ÀíëÑÓ±Ó=}F³Y= ±HÙãærN\1EI=}²]òÐMÍÀô:$%HyR­4uR°Ñ_"¤ÿâ¤77_«å2Òeáí¤îA ¤"d×¾ã®/Su0¾µ"©ãhWÒÔÓaèH ^y²g	.á¥ê¯3©¸E"ÞÒ¥lM¬}Øü'Aõ«§J=M:1;£òòJãÿEë¬-N~p§ô!øEy±Ù@þ²§à.^êï[d¨oÎ×»iQ¿­µOµ@B)³0 úlº_#þf{j|>0õÎðÖDYSi3ûYL}ýn®ÞTW´BO]ÝÑ.¬ýÚýÝä|JYîYø$= ~gC:¤ß¬í>ó»«¥L¡¼GÖÀeÞe±= ö2ä	õ²±Ãy[ÝÀ}ÑwÙóPzèCÂ.<©RÙ÷sbw¹!^°fybÙ&Àöy¨ì»ñ¢¿zr+*óË< hO^¼K¥v)|ÈQ&CFh._Sìè®ÑïJ¹Ó@GWÉêVAÃ!3´Ôý'V°É= sì÷¢³é $JtB°1æ.Ê@$Öù-±Q£bÿüFÈ±ùxë£(MÿR®^ íâÜ^ðÌü»äEu{­2.%üÚe=Mb§i¡k¯yO	©YÐy#Óï°Êj´ e¤õ°ªÒÛÿÇæHfOÛgN¸§¥<ªò;+J°¨V½Pâ¡ÁIZetE
Wå£Ñ$V9#ÛïGÑ]Q $3Im@ØþxUnã
xô²añ¦ýû-leýð¨Î,$lÕ°8(I­i$å  V¤stÝ	<"kæ£¸ä1 .N:{ÇÇ¡(Þ7K½üååAú+¸G3ç6-AJÐAj(ÉDÄÊBhnµc±wð­ÿrð$§ä¿¥ãôq#«ú¨}Â}ÅòïÏÜþ2b0WâLâÒÁ6Vâ ÀVÙ #_tà¶¾ìQn{Ç±^a%EÞ ² Íés"M÷E=MïË$>ZR·bö/\Cwkó/Qùn'OwÍÚå×KgçÀ!ã8B}òÎ>ÆPÄ¼B=M3ÄÚ5®ZÊ»&PîÇbç©S!ëV$Ò¤ç	ßÅãólÌWßhÑÍÞq(Ýq_ÚkÂÂÍªÿøiK0c«=M6g?I4%êÁñóEv¡r ÷ôþñ'ñ#,x1¯47RÕrÞ¸ßï= ã-È§îi{ÓÑÕílõnÒOû}¦^ 4§ÿ¾ÐÕ£ì©O÷Å¦6ÿÄC3>¢«oc[	«9d¼k|T&Ø3ê=MñwZêùÚBÑÉÀ÷ØÅ¶l7µ¤lw= ì?Ì«Ü»,ñ®W1ä{Å½÷µ «&¼¿!"µátÛbê¶v®Øc¢c²AXs¢¯dæø/¶ó%BH/R÷ýU?3_ Úw5Æ?Þ-l¡ý3­Û~ÐM(¦$J.p8ÊÐ+£õL6Îj@ÛÚàHÎ9Çïó!IjåùÈó´;h&m&qn-ýÑWHVÆâ8<M7t,PaC¹{Õv$>Ì¶Ìb«¦ xÕ¢=}1çÕ¢ÏBè¥Ä)R´Ìâ¯·¸FY$¹ÝïMÙ³\À1¶5)L×zÇ×VqÔYEeéÓ«?8ºáèÎqHi,f[C4±º#Ûþ<	^ZÃ[²Kó¦º¶ë¨PsÝá¹B±ìù3{ÄeEeÂC8T!ZqªPà$,¶4DÐclN6ÀÍqHÿIl § Ä#«û!t¼þÐé&õObì¶¡mùqAïM«s½-:ó
Sÿ9aRëi: 5>È÷Q$gôM+öj]5+ÈÊWjáêv NÙSè¯)!'Sªeªdze=}rÊbî²ÅFþlÄRÅFtSªªjH(À÷h){WüòÕNÆîÂe_AÁ³C h[_Æß®¨3yâ?¥<Ô~ø§Njgq³t¥¬oÎ<×MªEJ·réæ,+îÊ÷èb·ãÊÚÜÿ'§ËjJ«ÞíTöiéæÕÑP8:$Ñ»ª±ËüÁrv²:HM/X)iÒLì©¬éÀbvz¾òlnnA2å¯ë=}Ih6°fï
À	j	(Ü/¨C¨ñl¢ª=}ö
lDúèyEJ®ÓÉ,ÿH°NT øbvôjÄ²Øu~QÈ§òl¸²¨|o Ñ¬JÏl&gm×""E-íz¯ØöJ§ÆÚ%³[¡Üò¦n6Chõ zD?! ]®ä0^ØíseÍ¤°Lx<Æ¢Ô ó Þ5âBämQ36£éDa³ÔuôfÀöVã×ràû©^;>Õ0
\sJ7nX
ªAdb;%keüCeTÑ@ýü¡ÄÏ ¶sà1o{G¿üÕÁ«T%4ÎäEÝò=}ó)í3o¾Âëú¬YnÐä#ìÞ9Y(PQ
\¦	ä:ä$©= î·Óïëß~¸eH§8M¥1ø£¥ %(1è¾Ìj/ÃÀ¬&¼1Ó" kÁ+¨ëÌ7»VÝûÓùKó;ZA²æé¥ dÏ¿n>íÀ@®R¨ëv ^4÷
´"Jp¿ç®Ãsë6³ÁòÞðdpf òÿµV_JÁ]6_Õ½/=}ÃlÐ8ÃÏÎÉÈ½CÔþ¤ØÓÊÕæt{ÆL¼ ÖãÅÑØÓ-ÝcÆà½{dxÆõÀATÝRÏá2b6?7tÅ×zyèCÒ$?d{xþ¾%I&ûë-V:ìgAÞàé¼Í°@Ê¤'E'Ü'z(VÚ" ¹ö-:|&1ÈG3<x<a©VÇû!«R«ü6Ka¤Z5AýAÀø¦ü´mö_ìY<Ø[uâë8¶Ø× XýÖ@­­ûy>»À¤¨¶wnÊ m<tö[ÓïÉI¸MuñØS'´nP{mê9gqs÷>uû%Kñ§ùÆxcêR¸ª æÇûÝòå/(W×ìÿ¡)piAUYK O ÊÏxB#&Û¯nB²$âoÃÉZµ[3àdTÏëùqþôP07¯a¨Hsï;}66çRÈnâ= d-êÙßÝcÎ:òHAûþ×ÙzÜA'
G
ýyÀ|@Eã+±r³(ì({aÃ·@zÜÍî¬ÐïXWÞ7+R¿Px#+{uÖ2õwî=}Ríèx^löà§ÇmwO3¶!×ß$>cxÔ7¦-¡.¼-3yRî)N(ö$1áSõ gzÒöAªÆwÐ»'I¿VW,[5,ïÆáCéZÃ RE±ç&xûCuß¢x25äÓOõôdNµ}= *ÖäeÊÇÛåþÉ½g+Íf¥²pÉ\®!Xª¾¼Ç¸+R¤:¯3WºM-3ø!yZl0&(Yv\ê¨[ÅÖ¾ÝDlÓE.Ð2Ä¬J_§ÛN¾:ÐOÇÉ|µmHÿ7|t= Û!7%Lo-#4ÏU-Ê>¯¥RÕ[¢»ü§<ÃÌFÎúM	ê·4W©¼£´p@²èô§H{ù®¸ïäGº= ")Qúl3ª2{¼¦1EOè"U$ «««+_MR¢Bµ%s± i®ì×4ZáÅßÛ³ÏzâVèfíÆ$3ÑÒït~´Á¸ÝLz9ßo>´¤=MQdQ/V¸ÚQYÍûU¢v´©ÌYªÊ\<QÔ»ÄbXTÉÜ®YÀdµ7vãðð®û¨¼eÂÈUÑ\ÚT¿æ¬¤[Ï4Û;TÐ¢lÛ×<Ù8W+ÐÒ$,ÚzUË^ÄT¬y´AÔÐv<ÙoulÐ\Ü\(l³iäå7äC;4°²~Ñ!ÒøºSEv¡¸kjH,ÿV?B·/;¬CZ}¥|üÃfÎå÷:ja$½%m}øx«¾ÿæßtûb,®§B|êOaó&Ú²ÁËJ©Ã7àn¿DË=}RgY²½ï_òAð¢bgp¡@9ïôíÐG¦jlOÄ³U)¾= Å<<èî¿ÍBæËOSBYòB¡ý#667iè$êçå;pÈ3ä+=Má®lpÆ[ÎRÚG(CZ¿Øgk(»[2G±eä¸±®b{è±ÇÀ7Ò8®É T·û«z^$RO¡y°/-ÿ){ K¼UèÈQ{ï¾êN$c4÷È¦T.0Y;àx=}ÒÂçÚ,ÅTcÚÿ]¾8Ôjià9¶Öo{à¿­*ó¼è5¯uN¹ÄÛÅ­²î¯ÃéEP{>OFÐö§LUê°®i4~vwMúr"H(fL+ïÙ{é]¼ü[ðÂK±O Jgkÿ¤?xÿñ³wñKûò-òJoÐwÓ ôÏ»»hD°óßò
²|G<@´T¹Ç0d#äVh¸FÀRP§í±µu ù¬iª±7©å¯ç¹-Ô÷rY/ó|· F2lÇÑDüÌ®ÙB"KlNÝñ®úÁ6M-­ÛòyÖßùoOÓñ§]Í²Ï W7:ÛlMÄ»Zw¾|WªLOÎØÛlÂã/Ù@)öûjö8º\= "[ã6IRÛH-7 +À°a
ÜHdz°°ÕEµÕÎK;)"^£C²ö)h(µ²§aVÃDÇ\Íè<ô¬°eæ¡^-×%[ßKÌ=M¿wÔö¾ºûKï5:Â¢ÐÓG}yÛÏóT.ÎÜÁà\ôon
¾î?@âo3[vi[ÄZ<añåCGÛ@<6¼ Ü¸Àô.¼¼ª4#¸}SF·"YÎì+[:¡ÌZÂÔ(î|;UÑIEùÈóBLÊ5åïøY·*¼^°ÿoÌõ´r>§^ÈíMI½çúµqPjZsB=}³CsXÜ@#F¯¢P@IB)ðË= Î±0ô§­%Ô3sTÜÇ:X°4®Ø±ÏDQ>P<h,æÕfýÑ¬[¹´ü´LöÝ1YÍ\O¨Ù8\jEJ9	å×ÇÖÊ\è	MSêy¼±ÌÐzWÅ¯ÏªüûtRà¤ì#ÈoÌ}âÈ³ÒæÛ0ÂºÉÆ
A"°Ñ¸*M
I2&&Ü0ôóÎÉÍ¨FJ«ákKJM9"\Ïbaô0eÒb)30¿ÕÛ'òu£»n­Z\Ø¦$Bû5#Cvó9Ë8T"ÊÏ)ZË[èßÚÙ\ÓD[C,=MÎÎót½ò}¼65÷½XuÒZ?'u[+ó¡!±VÕÐõø¹¹Ïõºö¹	ÈÎðZHþ *TB!jÀ /z fÚ)FF7­Øþ²cvÿû¡fí{k&ñ¬Ôöÿ¤Ú³<à=M_ã ¿)Çª¶lY%  Ü4èåºo#÷æ6oé¾ÏtvËÞ²tSYõËwÐ¬ :#osdX;¬ãüYOVâ;¶ÚÀ1Oß6$ÞÐÿâÛTã.ÂëV~d¹]\3JHÁj·c"8Z¨3¹¡ 2r{;Ò¾Ê®ÙMmïcñ|üjín¹ÇY8:Aêñ.üÎ>¿Ö[%ÑØ]2¿ÂF£W1ì¼pÐÀ:|8çÖB»c¿ÓûÅµüaCªLôpÉ±|EÇ{ìþÜvÛèLe°¿BBkäµ1h+#ò>¶Ò»ãÓÂÆoº¤}ÞÅxnå² D,·Y,´é¥bÑOó2<i *ú+ÖôÁ¿p^-z3áÇA(ª57èg;3mHàþ|¼A	7n= = 'L	ä´9®"½O3ýñcGgò±ÌO:nø¼k=Mr´åWA}³øúÍlïÝ$âLxDrP:!ÏÏR:SVÜ­£5FUS1½ÿ0þæ¡-S,g§ç9jënÿL ¼1(hE½ÝãÇ>vdçè­1»cì¦mXïÂ«sé	;H½)Û¬U~ ¶¥Ò' ²gáX{tÕ1÷i§º-RÄSº3º¿nÇ:S¿¡s*2·F3ºK¦ï¢Rº½½KÉïhøô³|ëk¥8¨Ù¾@¨Ç[A±+³E¿Á¶w¤p*É¸ ï®ÜÔ%m%®Á_>lR.ç4[OþXi2þðÇÁH\#°?mAÊoï¼¦Ë9¢öÆr,wO ¯çÿË¦:\ÁB¦¬ÕÒ&w¡õ%kÆò* J:L¹Ê~èþu´N'Ño'®ð.8w±ÇkÖ¸óX(ô3ÉÏß©þÎ³ÓH5öi5S:aÞ M­Àã$ºêxlý}ÆíJJÓc%yqhàèHnG®F!¿/> Ë÷¿b_6Ô®62ª¾x°_çk$JP¶áBæB4q¨&!¤Û%ÈÝ«æ[S»±BÙwBªJZ7ò´ØOvü.ý´Ôn,}FïWþãÄª0'gáy/*½×ë±HC.ã0øñ~sùA'.Ã)5gß±§í1tWññü_RÕ#­V B)ºÝM(Â"¹e±ê%êåÐB±x¶.z­f{"âÞQà¦y?«0î]j¹y	×4¤äíç§¬»é(W<"ÅCæP_ê¬mnsRê×Ájíhñ£üçëÇOØ7K¨íÊÏ^véU%èrÎÑ§G"¢ûñ¶óWrP^§fnª¥ìj{G7H$³¸¤¥*RMüHÀ"ë¦ØÊ8®õ¼91û±Ó6H]QChçª7Û¤ÇÞËR1(öò~¿jqÚ¡BèB´qß>ª6Bª-uK2jø;1ÆUm>*À$Pb¯5H.%Ñ?§vOíIÅ¶µ[ @;q­31hK#Õ)GÍ*ËGÒ#^yiæ´±zIlæôÒát²Ï°n³ÆÞy²cZ¥R )ún]?ß²ËÙÇ6ÓÄ|ìöy ¶ëÑºhÀLæ\¨Õ8¾+|ay³íLíLíLíLíl|ÒVTÐ¥¦ ª VÄåDfÂSÌk(ª¬O¬:Ë|ÔQ¨ÊB*¾©Îlh>2ÜìDÓÝ86ó]NÙ±K°#J¸J²5¸5¸øiJ¸J|Ö´ÕÈÀYèi*Û¯WíIÆ\NL¬è¾7&÷+ñ¯lÛâ/»&ål¤àûÔõñI9lÀÎq|Ô"P#,(Ht$Â¹¯²ÂÉúÅKVI=M­u)*³iôk@:±cíM­_é~è0uù"l?°/³uwy°×&|[¾T))© ?¤CÉ¡þy9¢*Eøå>á áæEVÙ»Cw·lòàðóú¾ e®ºµ__Gîs;µØÁ¥À¤!'´@w'"x¨í,"$ã!chq¯ß.u.1øù
²ÑaÄórfÎ£Ì/¢ÕV,LrÏþðt±©Ó½éÖÝ²¹!÷¥IÝÝÞVàm´ÞVê4ÞVâtNæôNûÄMãNï¤NádüXð¸öÈ÷¨åPàpÎÛ¡¬Õó<¾@h4Îùû$qEògn= 1¡ ïÍ= 9¾áäµà¯Þ«M= ì_îjñ~ÞUö<½L	£[m)¾kIÑ¿H	¡âUo²YiÂ=M½Âék¢=M®¾hí<?¦P$,eYYcJMÿqÕÞ> õèÎÿÛ7y^î<ôSÍ]ôy>^h8= Ì}] s0,ôÒÞ^+·;#<I®ü~¼0V¡7¦a@5$ïe¬å!>Íédå´áþÚ_q$æxDQ 7{oÜÂå ½jk'ÖÀ>ÃÓíÌú}ép5,'8NWqøT&omI¸ãëÕmE¾p±ìø5þá,Àõ»¿VöÌó-Ë§L}{Ó/W0Êq¯»15*_Å0ÚXxw­Ô"iBwAéitª»sZ>ÙÌ*KLW°Ô/PÂ|÷¬§Î´µÓ6inkJ¸vSI¸Ê¦y»T»wÑ¶©6ºÚëÓTPÊìÙM(¹vâ¼Â «bÍPöQÒdxdè²m¼ádÚìcäaðS]º$ÈáÅyëÄTÀØÉýçCzåt|Þyì\:ãv´Ë=}ºà»ì¤ãD¾¥t¾¾ªÔþ×)×÷»ÕÞ¯\= Áõ!*>]
IÊôãâaEÍ$sÍFM-^ÍM-I-ù7	)	î.ó	Ê¶A,¦243RHº½¡£ ëøÊ= øçJ@Q³T#ì$ÇÉíR#ý/Uÿõ±ýnÇå1Ö¡£:Ç¨ì.Bj¼1PÉuw@¼lÉ#rL1µáýõÝmw#WãABppHÁ>ß;äM=Mi1Ó«þRH¤Ñ·XîJÊÀ7¤ªåj{®ZÉ³ÊJp£køG×µ­±&°ÔI¥Nê=};H´&ò}9yÈU¤Ê+~ÝènjhÐQD§¬¦^V)j\Û ¦T·ÀÓYÄ}ÝhÝì½¢¡Á¬ud<@;j6ø(¿»u*D©d¡onùÁìÏ(çÏ*üÁz%TÝfÙÔÜ|§´¤¿ÓÃÐðYPþÙ!ØgL¿·ty5ÜÕfÒ,Zr\s>Z§Å	®@6ÖÃÿÕXX¿Ô8¸t>ZÆ+= z,<= »ÊfÏ¨Ì¥åA ÃçÐ-O/Ð^ý=}à[»|ÀÆÂ?¨|kÌ=}ÝõV=M
´£d}KîQK¬ ÈÛüJBt${¶íºÖØËÔÈÏX_t*ØZ7ÌÞq¾´åûI2çmë'Å¬M÷¶múv«~9¥àY"%rè¶Í¦I¶ü¥¥÷÷»Õ9Ípu= Ö?Ê¦¶¡ü§Æw>ÌF6ÇÖ2qW³DXð.©ünþø'+dü%¨õõëT¤J*¯ªÑtÄ6'
mnÔÌÖ£ó3
ö¬ÛyªZg4þ08§iµ¹­_BàÜÒÕ»Ê¬Y#yâ£yµqT;.rVÍp³(FP#¯«®9« Y"^I$¨osxITâ~^ ÈÜ8ø#b6|nÉ¬Âÿ·BÅÒ&¨è2
-r mØÕa	¶5k1Gâ²¯Ïq7ÎÜøtÙ0{ÖcG:¤8+ÜÏk
;Ê!¢e4è3ÂGW[¯PÚ1ëÃYÖaùOþ>·Çj#¢Ò¦2õ9ºÎk#,_ùãÓ1«Ãò¯Ì¥$ÏbYªcJ¸\fÏ¨àéäUÞðÍÝßµÇSsüD¨ÈÒ7»°&c1}JXÎ¦L^÷ë[|¬ÇÈÔ>7(²Ô*à2^ÂÔ63wÇÊÃäM)î.=M*°ÀéðBÜ1ûõÝk²U£DÇSÑWgCjîj^/ª°)@£çjrØøÝáb ­EGÑE·÷p¡ØjÝ#(@o#8," Þ]vQi°tÞÙË;ß("åÝ]·¹ÛVªýêRf= íçrô
¬+ÛÒÚßß·Ïå«Æ= »lZùØÓJÉ4Êi?ca{YOú)n8'-ri~öÄ¨oeÜ£{ÖóÀÎ·J¸J¸ÃµJ¤£hÌºVÇÑ8ÜN6rRÿßrG3ÈçVXFÓþLÌN¿Ð¨ùdqj=}XdãEoÃE3G$hm«ÁéCùF¨úztQ÷/wÿzgQá*ÿ"Mx ú£~¡%õ»1ýVÀUÒ%\ò,ìÒ/j®	¤ÂµgXXÌ+/ö|wOa¼{'ðSå|lë {M/s¸²ÓªÛý2ýÌ,Õ¾ùfØdÑ¯í*­ùrGBÏÂwþz¾ù2OÌ© |þzÃÉù¾éÂò7§k±¡;AV	Øö/U|t(	<,Åö|%°1Âî¨9= QÄÜ:9ªpnâºÌëkÏ¦ò%Pîtçÿ:kql­VÉlhr¼c±yz"fÉ´À(#+¨7>Ùòn?+QE7úü·´ÇÌ´ØW"¼|£F{óô#¬:ûhh9d°¦O½Õ°Ùü¢v;¼D¯Êà!q¬û4û¬ÿ°·¹ZSÒIVö{Z¼äMÉ	j)W§¤c$j²ÊjÅè´À(×%ú£®øÒîÜºk=Mà4¾µF^Ä{µOX$»×;¬ªµÏÀ§1ÿhÏÏñ@ê	{^´Þô(ã$Aáà#ÿCëh49û'ËS^EPãßÁÂS©ºmHp8zHHÑo[¯mÇ?kêIñþ
Cceî%°Æî55¬M%-aÑ°eiGú Åk1:(/ÐçHmcÿÚ©¤«¨¨%lÍ=MÚöÆ·Wåbn~b9_Ñîp¹oâ%¯bò[uÖ	$áÆ/ï¼ºxBKvìðû¡¢Ù½ì^pðä{= nþZÔ%8qÿ
stýRC{ÊÃÏÿ¯*©ÌnÓ¯3©'[¬ÁÿNEhÞyaÑßúN£Ï¯T¹e±|= uo¤ÍÝXÿjC(l¼ÞÆ×VyÔ|F¾ú+=}q8GïÆV*²Á!×ÿºXà¶ WP^ÊUk
õÿÐ±èÆ:GÿÒ!G¨Ònlàm·ý¨ÖS$×gÈm!tDÉÄxAµx³J@[ ³½4?¼|m«À
ºÕy.g¶G¡D«Y÷ûªN¾ôÆf¼r´Ú N(XÍá¯üÙkÍþÖZ;"sz"v¦kÃ'SWyã)­17Ònî\ó2Ü8FkQâ$V¶æÆÏÝlþ2Â®¹;v(&g Díl'õÚC09ÜµÞ´>w\çÅZÜ#Êñ§*O$Á§ªút±£2ýG}¡?ù¥JA!Õ^Æ%Ñý y¼B÷m~¶0æ ©å|Uªô¿	ÃëÈÿû7ª,Kz)48©åRùH=}¼íÆïç±i]ü@Ãä°¢ÌÎïÕKâöÏtnöç«®YÓ#7#cÛËr¾6×m¾.£à^Ç=}àÆAÃU;Aý¯¹ÁÓÎ©QçÈ©î¶§èn?ù@ýB×ãýz¡èAtÏ[imÍlc®f,Ôó8ÿälçÆÀü¬·Î
ÿÒÂãÔ¦-Û{îYýZÿ,ÔÐê¯´#RêÑ(XMÞ= $î·â¯PÈõXNÞÛì½·Âú{"·NHP@¼m[Â¤AyxôË²AEìl¨=}íÊ|O
Hð·FÂu»=M1 tõccVúÆQg8iÉ1¸²o½aEºb¤n÷Í5¼&2$¸pÇþ¿PÂìúUx6ÒLkXuä©ßKyWCL£érGß=MÓ×$ÂÔ°Z*@ Ó´Ã1AR/.ØðÛÉ3/\\³.ÜxÁÂ»°ñª(Puù/«ÌåýÒ=}PKac4$5JFz;'+þ ¼Oc!jaFÿê¤'i/a1©½x/'ÙjËéÐR0Õ³³-^¦[Ü=M2ËduK	ÀhÍ=}LÇ¯/#E1ÇlnélY¡_eèþ*ÁCÖY%ÚDVÝÍ5ðMZcÛì%÷R¿XC\Ä©]±^n©fL}mâ·F)öû[NÛ¦RsÊ:¨jÆðº¯{Ø=MFrè×ú²×:Ë 1å8Ë÷ð÷?qZÝ u
N6 Ç@[µ ©­kÁ0Ð¥æX{FðM<ö×øÀIÈ9¾ºÐ»#{NL= MªÄSÀðê­é	Ç
êëUwXUkÀù¾PØºåÐ ±Ü_æçÈÜº1~XcÑ¤×Êp¹bÎ,&×»²ÁÎÌ³@pãX	R2ÂLÇëdÛfÚûvß|Ñ½J5æÍ´ùý"ÊlîÚL]\ÉÞÈ/föO³Ü3àqÜfâ¯^çÙ8ÚÔ_£F\ÛHØ,=MËð£<þþ|³ºQgì>3·ûBRÐïóEUîg?=M %º= Þc²}³ò!äÈã[WþdÍ¯­ãpoíRRx·E)¡ø'þSáÈðH{K°ß¯¢QkVw$£âìþ*=}~ÞYvVUðÀnÃÍÞã~á¹6\ÚDoÛTl-ÝÉöÓfÇÌ³.9Õ§Üû³ÔÖSY<$/pà@a¹lÑ*ö²Ì'¬Ý*0$Nª¤òüD ÷¾ÝÔÜrÇÏI¢ÕÔ¸ØU¤´,¦HÅ=}ø{Ò)ô£À2Mz2Ützk@áÌÝ­à>Öö´?xõÒÑ/§yÎÌ×üµ\úHØ\Ûív×è±ÜU¡[}[ÉËÌýSÝ¹+Y¸ØaßØÔüW¤L²üÖãe)0Ù¼¯6èëh\¾ü~ÑÄDÐ5n\ÎÔ {Ù¤aÛ_Ü<P§ÙÒú7±ëê0fG~2uBH×/òý";d·vJÑRG1j¥-¶1é3ÌÜìÝ¸±
¤ÖÀ°Ù\I0\±¬üêÏ$ ÙØWÖ ÜÙ\÷ýÇh_ºS´(³aìãºÞ§7QóÒ=M»''J­ºF´Í8¸ýöÀ[Ð¼vkX¬éØc >Ã|øÓûÐ'¯©ÑË[l_-7)¾Ã"ÑÍ	ba$ó;7ñqjùÉ9q<®úyä0#-Uðñ¸+=}ßH\)^R»cãpÏæÙ= ]È~½ÉáÛ³·:n]ä$Ê/ñ^|\Ëþ=}Ü²þq]tÑÄPP æ©¦¼ÌÌú*})CH0ï^DVF'ìåå·ÿ:b,æÅÛ[XIö^ÁopÛ~áSÆêSkïåÉ.ôe_]³1½ò5ÍâÚÐÏ-ó!"#.µ +¸m_±l±2#¬æ|ëEÁDÁ Ö¾F8´Ü4»¿§ºL´Ã|Ò×¬WÈ\²ë¨ªÒã#T©-.êÞ°¯°\9ßâ¢Ös{^m}] fcâb.ÃD<Û«¨Ñ\¼¸ L,:$°ªÀ;´g&³&mÎøùéY4Þ
/0D^:£r¢d1ànÙ=}7ìâº·§}ãDþ´&½èbÿ6WßÉÎ:ÈãçPW©òìôØþÃ¡äUÚHÖËLÈçcxêìÓ÷}t^ëèT}½<ÿºõKz¬<Ü$ÓxK)ê¡5§íúó
¤ «"&ñg_YX{kÿg'Á!/uGÍ3õHbtqiwâ/unÃÍ®Hu=M«= [q^PBJ°Z©ÌXÃrí8ô|ï½'þrÐ~ahV®L-µ
kÛLæôs4¬F8¤|×Ô8.¥äÙZn x0|jÙÎV@-²R9«Úzâ= êÇ<ßí@®§{L98ÕU6²­GjàñÃ¡I¼O§ärØö:.º&¾¿£Î9QÓMì-m¡¢éÐ £ðËÌ5ÄbýÃÓ~Y6çú
KTN.ºbìµñÑz^ÐìÀ¨£ºÌ¼Û#NÊØ;4¡U­£¢^±}Í¼bñË+vS³2¦ô*ú¸õÀ\pÌ
wHdkK-l,z#¾[?·ÞdàKeÎÚÓ&üWÿ¶§Ú ÉÊ®Ú<úüj«FeJ{¯ðdgÑ|Òí­µtØRåû¨8LùLxÏbÎfWH®ö¹ø·-°=}»oÙhóÖÀÈ÷åµËtfºúÇ^õ,ÔÙ¨¢]£(&ÀS1ð­Ó;xüXù¨Ì:yo]Ã^H½øN÷2º"áCBøY»cõc}ð1x:$¤sZºÏw@ ¼Ä·~qR¿^jvøò×ogvùßF,Ïâke>óT7|°tf®Ñ>Ü¸uÝÏiq_al@´ã»[!=},»èLe,<VC×ÐWD©=M/l«Ö6{U%ÔR±
ßg¾bÀò¢×¬XxSïõüÅ¾ªÐEÕ¢j/3^¦7(óýc¦<¾ÎÞµVÄlUßgvÉCæ·V»5ß~kÛcXøÚÍÁ7¤$Ìæ¡ú}¬ÁÚ=M ]ü¶»«$¹Î§y9bznáküÇ9t£Ã$í=M6Qfx=MÈõôqð+½²WöÑkõ©Æ×%vBb>ïLØmwøÀêh*®Ê-ßw4»F²O!Ü¿9}[Ïo¦çD©=MK·"¼©¡ð¸<k»úÍêØPs¨
Ï¡©ûÚÙêtq+³Xð}8\¥iÅàlGÂ«@cªc%m9³#Æ¼=M¤ÎÚD0AQ=}0Dá^âTè_6h²Ûiÿ}}·[¼/iöc<%¢:lhp<¶s]ºr÷ïÙ2k]q¬éJÐAÞÏÐWn½Ëêìÿ#ö#8{âö¹¢[¸Ìªt(:Ða8¬V¦F{\§
ßKG¨@4)óÀÄ·¼òEjÌ U:©§f$_èÚHIÍ© ¼I\)ý~HÒJÿN±z{6bªHìÙU¿È°ÊváÛ©ôd/¬ý#f{yxÏ;µó6°¥ÕÞÀ²#¤Ð*ÄªOæq¦[EÍ9ÇhÁ´ÊÚï5%=}»ð9/Ñ!eöâsßQÙ«£þ2áËyDÄKÆkcÜ¾5´ðø©nÔ³òQsA5íÍo\ O7ÉdõÂø·¨CÔÛníUy/Xd= äÄúWõ®&=}P,i·iÞ3®QÒIÞâNO4âCñ0®ÄÒäÿ¡XaL)ø,þ+\'¢«·5j¯*®=}í,;;~zªMD7Ç£ñPe.7¦Mk9àìñkÇÙ3Ü¡ÁÿÛTÅµ×ÓuywDiË)mµK}=}%A³·ùç:Y´J~ìôìÁÅOßb0à}x©¤ôË:h{UäÂqÆß¹¾Zo´þçð²?ÿÊîÉ4L;öÿQ¢º;ªL=M}m§°¦ ûO@x
És+~¿kéË'T$>b×ºf§9ðîw(ÒniÛXË+,ç41é£º$½¸;¾©¶=}ª¬¹m¸Ûô= wÞñ·aY3ün¡"ØüK9¢ÊÃR0)7vâÄÍ­|ê¦o¤ñÁ¤Ä%µËÅ£@HÓç¡%»¡äî¥´ã²£¤'Ô}Á¾÷çVà»+/íOb_TsÎ$-Øöp_±ÜÆèÍ]À ¥þð Ãc8X,ôTv¸
¾Ë/yVh¬¹Fd °j"wç5¹¶°Hº ¥L¦ÄjÓ[þÕª·îÑ«$=}[E	ç]|O¹µÕLý÷½+ÛWÍ±¾ÕOfÐ=MýÏHlÉtá;ðd¿(øK@N=}üDÏfg¸5ç£''lV|Å3ä¸fgò}= ús
²ÀÀ«Èì)ËI1þâ×¶XÈ¦W|þ¬UÿdlQt¸ÒDë°ÌeK¸-&±_Q@5ò¨lx ´j÷ÃX]ýÚÞ}$IÎH ÚxIUÚËÔdY-çQ5Q 7	·[(~_ýàB¢X0ûê²¿Ê¿H®þ:jãr£§XWÖ6rã¼Òm¹>rh."èÊN¨­õê#Ï8Ä8rÛh/Ã1%}¨LZøÅ(Ì,QÈïG§ º3Ô#ÄÊ
M Ü§y°úFmÅnÀ¤ D-µMA lkúFdÅ0<¿÷.UWEüâ$9q!2}éA®Ø²V= ÔH¼©GG1ö{2Ò¶z:bG«ØZ£¢»cùp©uQbnPùº8Ö¦¤_wN°ý:-® pcx¨Æ
Fô9FmKßãlsÊÁ³´^xãÆ_£«Oë^¸#r;n;SÃQ¯ârñZ'kXK§i÷Ò§u0×úQð>÷»hÁt¾èNºÁ@yiß2]¡@'»r¿ÆoøE§u¨Y-ç1Û@+Ä/9pÁ¾±Õ'pÃ1)&kX|ó~á´Â$Võ2!}G»¶?IÚÒxòÆ_¯Ò@kô¾½îðô'ûÙ2öP§ :æÉ¶Ï\èÎÑD¶ØDÂ¯ârù{ÌÔÈ÷Ë«Ðlië\.§y¯­ârDTcp	NlV#2^'g¨CXkÙÂÂRíu1>+B}ñàÌØ_ÈÅ
¨öËf!}ck|É§¤3âèùÙïMpºÊgYÒûôÏÍËÚSkä¡\.bòo!WÊúò[ü3JTjiÂnËë3Æäº=MÊ¹\&4Ko}¶·XôXÃ8õWWå)= à2µ	¦ä«ÚFXK§}¯z-ú®\«Ó¨Õ552[:â2u0öâÈSXÍ²h­TØÇs\.£yg&Tô©3@lÌÇ.¯DlèB¯âÂ#sJ¬¾}¥&>Òç)'v0þÆ_¯JT¼öUãFÖÂ×Ú%QöÂnUÜx»°ñµW\¯¯¥²p.r|ªF	*É ¡Ø§u0·Ýº}+èûÚ[ùlw\YÂcS\.b2^/}Ëü= ôü£LGXëÖË@+BôÑÄöØÎ|ü±Üyg·L{þð;·"É>öñnG$L¶Ó¯û¹Ì­´úÛæK#ò_CGÜ:[!ra°ëFËÍ¤a÷¥ .¸6ûÑÙUöWÃ¾ÓqÜ#èóÈ <§¶-bzÌ¤	FJ#2{Æ¦gIÂÞ'0>â_àVïÖÑNµ Ìï­I3Ê(¹ë¼hWêÊ[6ÃÝµ15öð-c»>2SÒpÖãlË±Ñà¥ÊdO¦ÿXç*= Ðn¶Çµ« Ej(W´ççý×Å£ð¥¯ÊË­·¹Ïj2ºG+~2à'£ÛC´¹ÑH3ö-®íGûâ'ªEóõ®Ëªà*Drë\-{T£õ6©ºòÿ-âI¬Å­ÇP Øå[ÀEËub}ñ£#HNÞR\z[~ .è¯âòc!!ÓaËì2ÓìÈ©êÀòQ½+ñ¬_§Vg
ß2]çPÇâL¨·ð~b±m-çqD<.ä4yk/VP$â§]¯ì×&=M×>pÓS¬ÆC_K%Q¥ s»tÂëÅt­âQ;ÈV	ìÒ)ËÎ=Mêöâ»¯Qïrl«xz»?-ã1¯7ÛZ·2ñMAÄ bY-i2VljßFÞ7[ÛdÜgj¹Ðq$!;q; "H¨WMÈH}èGø|í
Ô¾X¢ºØËÝBÄfH>!,z°§ðÉÇ«h²N= ¡ñ~#\%Ä¸+ØãäªC²¼¨°¢eÏÃÁãæÞÙÑ=MáªØèSÁ{VçØ@ÖTqEÄN\	ÁËP÷Ø52dâºÊ3ck~40ò}Ñ]8²BÅYèÜm_n»#r^/}cLÐ jÄËHè<!"}é!ôK};Ï³|[VMd)Ø>¸§<ª»![Ìäg98ÁÐfÏ6\Ñ¿Ádx¥Î§³«á
%ór|vºÖóÏX¯Ñ268K¥2mâêû
Çj@;¸%Ø©)ä5ò*w¾:}#²YØ$4ËÝ2]3$~Sc= 0wPnåqßÚY	Yób³¸üÙQ ËàjQ@ç:-ëúÜ×-º(hQìWÖyÃÏm¨l·õraÁ¾G ãLK¡´ìK"}ñ%ØqF"ôÖ«·r¬ðàBJPt«u"¢¨õÖjS¹gd5ÒÈIóbø|Ôü½E1îÆ_3Æ|R¯~Q7ÏÔèK"è7ý>^ë
 ×Ô :-dé!dë¹Fø ÐâÆûC2³´Ï1çw[[ì»çÅ_h[7$LbîL;|É¥ôq?Áf/$ìúÏE?Ù NÝ^-éb>Ñàÿß]mÝíÞ1ýøéãl]Ýâmýýÿåþí!½Þ]Þm[ùDÃþÅ*]t±éãWÌ~4ãDìBº³º­+,Ñ9¤ÝTì = súñÒþ°= ¦$+ã¨Ýä*ÓM®èPMq	Ïm2Äë/Ïí°ª% !¼Ü¶ýpÉåí];P¨´å¢û3¹ÜñvuAÖTÔC$SA¥ø;$3pðsOËkÒ´F)*zV6×^áþ*= qáÅÝv3DsóßsÇè©´i =}î6s¥gØÇÆ8Ùø>NJý ¡×W|BÕr2±sZ=}J26ñ^¿^mï<ì]ÁÀ#±ÖHbÝNu_Ò§È-@×ë©%Ë{gUy«KWªæ~ôâQMg#5­3íF¿úU Ñ¹	P»V$;®u~Ð5¶nA¥x9½d6ÑjPëéßÜàÅèBìªCTè¸¯7(08;²ñCÁC¡BQêöÐsª6ÊDYJÕóV+\D­Ë ÜÙºÙTÉÜÞiÜÜxòÝÜ²4×4óáÿl>mRâû¯zBÒvssa²øs¬Û¢rßUr>÷^$³æýÏ.xîÎìÖÏôÇ$Í»dÓ¸ª^ì{ó-,{Ê>Kaæä·)eÎ¹^7Ô#x®m_1Ý¼í:õ ÅÝËd÷ÿ/gÚèù7B^³$,KÁª)ì×fíÎPÆÒÜ¥Å°{åX¡~¡j}XôÕÃÇZé¸¯Vro;ØîûÛszFÿÌ&yì¾àÛ¾_}}ûòKç¹ªÚ= }t(Îlf'à²»eL=}aãx'¦ûniÊ¦#1¹üoB]]­Ýã~ó¹³\,ÇaÅFWæÙNHæ0$xïÓ_ü#ïL	[ð_V÷µ= ³Cñ©I<+f§g'LÆ?bû!cµÐGzóöÂÆõ	= ¿$ñÄ=}Á×qÄÃúùt3£B0üëGÓVÞ¨= µS§úbT¹QO É6
iv=MoD®x6Li¡ì®¾¹HÃ»Ý#ÖnÃË">à~>i8VÞÚÔ.qL²ñ ¿æg*¬vL³!0#l£~óÖ{tÐ:­$Õrÿ
þrºÙz³n	8Kçî¨eMù!Ø{"ñzç@±d|¸ýÊÚuÙ£÷+U7ÀÄRì.)ûò uÚp¢x [ßFfÛ@è@ôÃÖt°SoÆsòS1±÷sØe¸;N¥»º©­&Ï¥·D-}q§INüq7V?0a°ø×|' Ò#3Ó»4Á©¸ÖÙ yÌ'°#_ÿ³v
Oó3S¨û}=})í·ÄëÀí\xýZú¡:à5|ìÜT®)C38<¯³ù¢Ø¡ñ;ºw;çÕÀÆF¥r[&ù°hÎ«9ªÒ³¡VÅP5¾ÿ4¼eín«êÅçiYíaZ­ÙüdÙZIUuH¬­öo*}ÀWë[@,?¢ØUTÔ"\²]Óö~y6Ë sû µöòcÈùRi3¹}#÷Z$ZóÚnvÈ{=}ín8EØÿÇäÎõ×¢CÒY¹1£KyÙ õWvA<R§ço|¤t[ÉjPÚÌéª«C~!7R´|ü´ÂÇð7p¯õNhñIïØnei"¬fUp= j"Æaxª-=Mw©¿Í 	é,7ûÔë&ÚéiÔ&Vð¨ñÍz(%8;À®¬~J1Â°ÖëÇ¤:1|&eµaevÞof uJw¬¥ÀÖÂáh¦ïM¸âJäÆsíhå!T=M¶sÝ)gbíü*¦ÿ·À(w©g	OiVxD%Yÿj³	L?0ÉY?Ã­4L¡fâÅÎÔã¿RM6¢ô^è±¢ºÊãëàÕR<?ÀÒ3±ïwå´B2Iä òÅö%ÊÈn)xfØÍõ3h=M°×àO´õ\kÌÖ ut$ím?®sG£TLÿC.'È¬{¨wtYØáö«ÐÛ¨I\|d= $O×dóF·)@úzû$ìLÍëj|°5Yrä*ÞÉ÷j×Ðù|Eç°wxVÔ~Hò q~ùÂ(ï½g÷9­Ä*.Òe»¬È*î©È Y
àòÅ¼]wí;»ãE$¿OÊ D¼zALý&»Åº5¡kÄkÅO$¨cf;0Óûrô|)kþ×èøl=MSjà¨AüNFÎë³W¾Ì³·yÙËG¡ô=MÕ.g9}û¶z¤¥ù²!Õü,P	XZ<öÎþ¾¡6G×å@¯XÉûñT8 04&¥ÒäA±¼Æ÷ò¤Û!µL·'¿'uÙT;å"ÿ_AS:L<àÜfÄægw_Èºal¼	yOv2í<u'¸z9¿õ@w*Ïóæ+G©ý³#OÆsÀ/cÛ¡{Á©ªä©SRA1&È(E£*¨åá®?4¢)Òû{2Ù¢Ø3_4nc·ÈWAqVÛðY<rÎ+k¨°4¤Rlðõ<+~äo<õ>Kj4Æ±ØÍË6À_5\
Bél ­Ì×¨&í"¤ãÙh«-úUíÐÒq¨Õ®VìÒwTÔôuª¨ïI^þ(¶-ðja_\hðnÇgù»fÛÛÈ¶Z±m¬O¡9!F'üWÙå	þ©mw9gP¬N'ï¶
³,°
gXUÃïÛ(Ï´]iDòÚ?«EÈBl6Ý ÖÍAäZ¢VYØ×íÊT®ÎU
 HÜ¿¬.WzÚ­ö. ¹¿ú©)hB»9ø6ÛérAceL¯ç
9g¢ya¦%®S+c§S9²×XÛ§Xl÷t	¢X,ãÎã¼QîÖöM§ÉeOG©F9Äe³e#+üBè7|0
r ÐKä»I± ih£¾z­]ÈØY,¿:ã&*»P&Yâù6VÃ>PµÚ8çºìêöø\s}Ê«»ühÂ¾ã÷ù9VñÌ,³Ùµ©o{áVDOMøú¤uX3t:6í©5j%)ùÿeWÒsd{½±H¦]¸ä#%2-ýw¡{¦2c1¶ZÇô{~	oz¨õøFcÃ³!S~Î8í¾w þ¨Ë&Øµ
g¹¯´ì±Ñp·¯Æúj!Ùê3û|©Ña°9èó PSàj¨ÎZ®%WçÇ&Õ¹0 Á(d¤=M_¸tð÷û(×ÁÌ»Êú@\åPË}ãH:¥/vªËß ®è" \Ð=Mî¤kÛ(ÝN¸µ[ì\Ú¢µ_<U¡C×·9öbsR¾5rqêïðÙd@Ý
¸êÃUZ´=}ÆÉ
CU¡ÍÌ]Âuf¸i^ÍN¸<ößiIÒzWHÈDkòPë­Kã.í»+{J¸V0¸J¸J¸Ã³J#Ä8+KÉA¥NAú¬Í)ôÂ¼¡%°|ù(JPsS±E¯j=M-2Þ[6+Ïû¿²h$É³0= êL,§D1ÌJÈBrÚ YÏxSòRFx¤ÚK+ÐÃ:&öôêGº´;ÌúÏà7Ðr´Í6I)ó÷~~àrOy­E\ÔfËøª¬ÓFÜ§ìpQ¯{¨EO:.ÆÔEÊm¢Ä¹#{±
r÷|ú
*ÔàñT' 8KpLjúwù@Q(HÎj{¥¦SÙ01TÀ7F<â<$êÐÉSLVa·ËEk´&[[Ê×zôEtF@Ë9KV©ÇEÙK¬)G4WÛWv3ýn§ÁçÂxârjz= phxdtl|\=}-M¥ìÉÜ\¾Ù%Á?vq³¾Ãð6æøÇ]\C"3ú¹ï 5ÞÞçpXç)z²^Rû÷üoõ{µ(âw]WT½Ïm§Cö4&t]Ât[bìÓ®\%óêëÌÔfìW´@¨ÁÚ_ª÷n xV½é9]MàËàUßÍ/»äµÝ<½äÙÝåáýõaY¿DÅìZÀìØüÛ£üÞÿÍ$Z-×8Ò\ Üb½RLhuñ®äâøþsBV_»ë»Um3
½ÇaztÅò¬¼Åâ` });
  var imports = {
    "a": wasmImports
  };
  this.setModule = (data3) => {
    WASMAudioDecoderCommon2.setModule(EmscriptenWASM2, data3);
  };
  this.getModule = () => WASMAudioDecoderCommon2.getModule(EmscriptenWASM2);
  this.instantiate = () => {
    this.getModule().then((wasm) => WebAssembly.instantiate(wasm, imports)).then((instance) => {
      const wasmExports = instance.exports;
      assignWasmExports(wasmExports);
      wasmMemory = wasmExports["k"];
      updateMemoryViews();
      initRuntime(wasmExports);
      ready();
    });
    this.ready = new Promise((resolve) => {
      ready = resolve;
    }).then(() => {
      this.HEAP = wasmMemory.buffer;
      this.malloc = _malloc;
      this.free = _free;
      this.mpeg_decoder_feed = _mpeg_decoder_feed;
      this.mpeg_decoder_read = _mpeg_decoder_read;
      this.mpeg_frame_decoder_create = _mpeg_frame_decoder_create;
      this.mpeg_frame_decoder_destroy = _mpeg_frame_decoder_destroy;
    });
    return this;
  };
}

// node_modules/mpg123-decoder/src/MPEGDecoder.js
function MPEGDecoder(options = {}) {
  this._init = () => {
    return new this._WASMAudioDecoderCommon().instantiate(this._EmscriptenWASM, this._module).then((common) => {
      this._common = common;
      this._sampleRate = 0;
      this._inputBytes = 0;
      this._outputSamples = 0;
      this._frameNumber = 0;
      this._input = this._common.allocateTypedArray(
        this._inputSize,
        Uint8Array
      );
      this._output = this._common.allocateTypedArray(
        this._outputSize,
        Float32Array
      );
      const decoderPtr = this._common.allocateTypedArray(1, Uint32Array);
      this._samplesDecodedPtr = this._common.allocateTypedArray(
        1,
        Uint32Array
      );
      this._sampleRatePtr = this._common.allocateTypedArray(1, Uint32Array);
      this._errorStringPtr = this._common.allocateTypedArray(1, Uint32Array);
      const error = this._common.wasm.mpeg_frame_decoder_create(
        decoderPtr.ptr,
        options.enableGapless === false ? 0 : 1
        // default to enabled
      );
      if (error) {
        throw Error(this._getErrorMessage(error));
      }
      this._decoder = decoderPtr.buf[0];
    });
  };
  Object.defineProperty(this, "ready", {
    enumerable: true,
    get: () => this._ready
  });
  this._getErrorMessage = (error) => error + " " + this._common.codeToString(this._errorStringPtr.buf[0]);
  this.reset = () => {
    this.free();
    return this._init();
  };
  this.free = () => {
    this._common.wasm.mpeg_frame_decoder_destroy(this._decoder);
    this._common.wasm.free(this._decoder);
    this._common.free();
  };
  this.decode = (data3) => {
    let output = [], errors = [], samples2 = 0;
    if (!(data3 instanceof Uint8Array))
      throw Error(
        "Data to decode must be Uint8Array. Instead got " + typeof data3
      );
    feed: for (let dataOffset = 0, dataChunkLength = 0; dataOffset < data3.length; dataOffset += dataChunkLength) {
      const dataChunk = data3.subarray(dataOffset, this._input.len + dataOffset);
      dataChunkLength = dataChunk.length;
      this._inputBytes += dataChunkLength;
      this._input.buf.set(dataChunk);
      let error = this._common.wasm.mpeg_decoder_feed(
        this._decoder,
        this._input.ptr,
        dataChunkLength
      );
      if (error === -10) {
        continue feed;
      }
      read: while (true) {
        this._samplesDecodedPtr.buf[0] = 0;
        error = this._common.wasm.mpeg_decoder_read(
          this._decoder,
          this._output.ptr,
          this._output.len,
          this._samplesDecodedPtr.ptr,
          this._sampleRatePtr.ptr,
          this._errorStringPtr.ptr
        );
        const samplesDecoded = this._samplesDecodedPtr.buf[0];
        this._outputSamples += samplesDecoded;
        if (samplesDecoded) {
          samples2 += samplesDecoded;
          output.push([
            this._output.buf.slice(0, samplesDecoded),
            this._output.buf.slice(samplesDecoded, samplesDecoded * 2)
          ]);
        }
        if (error == -11) {
          continue read;
        } else if (error === -10) {
          continue feed;
        } else if (error) {
          const message = this._getErrorMessage(error);
          console.error("mpg123-decoder: " + message);
          this._common.addError(
            errors,
            message,
            0,
            this._frameNumber,
            this._inputBytes,
            this._outputSamples
          );
        }
      }
    }
    return this._WASMAudioDecoderCommon.getDecodedAudioMultiChannel(
      errors,
      output,
      2,
      samples2,
      this._sampleRatePtr.buf[0]
    );
  };
  this.decodeFrame = (mpegFrame) => {
    const decoded = this.decode(mpegFrame);
    this._frameNumber++;
    return decoded;
  };
  this.decodeFrames = (mpegFrames) => {
    let output = [], errors = [], samples2 = 0, i = 0;
    while (i < mpegFrames.length) {
      const decoded = this.decodeFrame(mpegFrames[i++]);
      output.push(decoded.channelData);
      errors = errors.concat(decoded.errors);
      samples2 += decoded.samplesDecoded;
    }
    return this._WASMAudioDecoderCommon.getDecodedAudioMultiChannel(
      errors,
      output,
      2,
      samples2,
      this._sampleRatePtr.buf[0]
    );
  };
  this._isWebWorker = MPEGDecoder.isWebWorker;
  this._WASMAudioDecoderCommon = MPEGDecoder.WASMAudioDecoderCommon || WASMAudioDecoderCommon;
  this._EmscriptenWASM = MPEGDecoder.EmscriptenWASM || EmscriptenWASM2;
  this._module = MPEGDecoder.module;
  this._inputSize = 2 ** 16;
  this._outputSize = 2889 * 16 * 2;
  this._ready = this._init();
  return this;
}

// node_modules/mpg123-decoder/src/MPEGDecoderWebWorker.js
var MPEGDecoderWebWorker = class extends WASMAudioDecoderWorker {
  constructor(options) {
    super(options, "mpg123-decoder", MPEGDecoder, EmscriptenWASM2);
  }
  async decode(data3) {
    return this.postToDecoder("decode", data3);
  }
  async decodeFrame(data3) {
    return this.postToDecoder("decodeFrame", data3);
  }
  async decodeFrames(data3) {
    return this.postToDecoder("decodeFrames", data3);
  }
};

// node_modules/mpg123-decoder/index.js
assignNames(MPEGDecoder, "MPEGDecoder");
assignNames(MPEGDecoderWebWorker, "MPEGDecoderWebWorker");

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
  const sampleRate2 = b[0] << 12 | b[1] << 4 | b[2] >> 4;
  const channels2 = (b[2] >> 1 & 7) + 1;
  const bitsPerSample = ((b[2] & 1) << 4 | b[3] >> 4) + 1;
  const totalSamples3 = (b[3] & 15) * 2 ** 32 + (b[4] << 24 >>> 0) + (b[5] << 16) + (b[6] << 8) + b[7];
  return { container: "flac", sampleRate: sampleRate2, bitsPerSample, channels: channels2, totalSamples: totalSamples3 };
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
  const { sampleRate: sampleRate2, bitsPerSample, channels: channels2 } = declared;
  if (!sampleRate2) return declared.container ? `${declared.container}（未能读出规格）` : "";
  const khz = sampleRate2 % 1e3 === 0 ? `${sampleRate2 / 1e3}` : `${(sampleRate2 / 1e3).toFixed(1)}`;
  return `${khz} kHz · ${bitsPerSample || "?"} bit${channels2 ? ` · ${channels2}ch` : ""}`;
}

// src/decode.js
var BUILTIN_EXT = /* @__PURE__ */ new Set([".flac", ".wav", ".mp3"]);
var CHUNK_BYTES = 1024 * 1024;
function abortError2() {
  const error = new Error("分析已取消");
  error.code = "ABORTED";
  return error;
}
function checkAborted(signal) {
  if (signal && signal.aborted) throw abortError2();
}
async function breathe(signal) {
  checkAborted(signal);
  await new Promise((resolve) => setTimeout(resolve, 0));
  checkAborted(signal);
}
function canDecodeBuiltin(ext) {
  return BUILTIN_EXT.has(String(ext || "").toLowerCase());
}
function downmix(channelData) {
  if (!channelData?.length) return null;
  if (channelData.length === 1) return channelData[0];
  const n = channelData[0].length;
  const out = new Float32Array(n);
  for (const ch of channelData) {
    for (let i = 0; i < n; i += 1) out[i] += ch[i];
  }
  for (let i = 0; i < n; i += 1) out[i] /= channelData.length;
  return out;
}
async function decodeWav({ readChunk, size, emit, ensure, signal }) {
  await breathe(signal);
  const head = await readChunk(0, Math.min(size, 64 * 1024));
  if (head.length < 44) throw new Error("WAV 文件过短");
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength);
  let offset = 12;
  let fmt = null;
  let dataOffset = -1;
  let dataSize = 0;
  while (offset + 8 <= head.length) {
    const id = String.fromCharCode(head[offset], head[offset + 1], head[offset + 2], head[offset + 3]);
    const len = view.getUint32(offset + 4, true);
    if (id === "fmt ") {
      fmt = {
        channels: view.getUint16(offset + 10, true),
        sampleRate: view.getUint32(offset + 12, true),
        bits: view.getUint16(offset + 22, true)
      };
    } else if (id === "data") {
      dataOffset = offset + 8;
      dataSize = Math.min(len, size - dataOffset);
      break;
    }
    offset += 8 + len + len % 2;
  }
  if (!fmt || dataOffset < 0) throw new Error("WAV 结构不完整（缺少 fmt 或 data）");
  const bytesPerSample = fmt.bits / 8;
  const frameBytes = bytesPerSample * fmt.channels;
  const seconds = dataSize / (fmt.sampleRate * frameBytes);
  ensure(fmt.sampleRate, seconds);
  let cursor = dataOffset;
  const end = dataOffset + dataSize;
  while (cursor < end) {
    await breathe(signal);
    const len = Math.min(CHUNK_BYTES, end - cursor);
    const buf = await readChunk(cursor, len);
    cursor += len;
    const frames = Math.floor(buf.length / frameBytes);
    if (!frames) continue;
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const mono = new Float32Array(frames);
    for (let f = 0; f < frames; f += 1) {
      let sum = 0;
      for (let c = 0; c < fmt.channels; c += 1) {
        const at = f * frameBytes + c * bytesPerSample;
        let v;
        if (fmt.bits === 16) v = dv.getInt16(at, true) / 32768;
        else if (fmt.bits === 24) {
          let x = buf[at] | buf[at + 1] << 8 | buf[at + 2] << 16;
          if (x & 8388608) x -= 1 << 24;
          v = x / 8388608;
        } else if (fmt.bits === 32) v = dv.getInt32(at, true) / 2147483648;
        else if (fmt.bits === 8) v = (buf[at] - 128) / 128;
        else throw new Error(`不支持的 WAV 位深：${fmt.bits}`);
        sum += v;
      }
      mono[f] = sum / fmt.channels;
    }
    emit(mono);
  }
}
async function decodeBuiltin({
  ext,
  size,
  readChunk,
  expectedSeconds = 0,
  createAccumulator,
  onProgress,
  signal = null
}) {
  checkAborted(signal);
  const e2 = String(ext || "").toLowerCase();
  const head = await readChunk(0, Math.min(size, 64 * 1024));
  const declared = parseAudioHeader(head);
  const totalSeconds = declared?.sampleRate && declared?.totalSamples ? declared.totalSamples / declared.sampleRate : expectedSeconds;
  let accumulator = null;
  let rate = 0;
  let written = 0;
  const ensure = (sampleRate2, seconds) => {
    if (accumulator) return;
    rate = sampleRate2 || 48e3;
    const span = seconds || totalSeconds || expectedSeconds || 1;
    accumulator = createAccumulator(Math.max(rate, Math.round(span * rate)), rate);
  };
  const emit = (mono) => {
    if (!accumulator) ensure(rate || 48e3, totalSeconds);
    accumulator.push(mono, written);
    written += mono.length;
    if (onProgress && written % (rate * 5) < mono.length) {
      onProgress(`解码 ${(written / rate).toFixed(0)}s`);
    }
  };
  if (e2 === ".wav") {
    await decodeWav({ readChunk, size, emit, ensure, signal });
  } else {
    const decoder = e2 === ".flac" ? new FLACDecoder() : new MPEGDecoder();
    try {
      await decoder.ready;
      checkAborted(signal);
      let offset = 0;
      while (offset < size) {
        await breathe(signal);
        const len = Math.min(CHUNK_BYTES, size - offset);
        const bytes = await readChunk(offset, len);
        if (!bytes || !bytes.length) break;
        offset += bytes.length;
        const out = await decoder.decode(new Uint8Array(bytes));
        checkAborted(signal);
        if (!out?.samplesDecoded) continue;
        if (!accumulator) ensure(out.sampleRate, expectedSeconds);
        const mono = downmix(out.channelData);
        if (mono) emit(mono);
      }
    } finally {
      if (typeof decoder.free === "function") await Promise.resolve(decoder.free()).catch(() => {
      });
    }
  }
  checkAborted(signal);
  if (!accumulator || written === 0) throw new Error("没有解出任何音频样本");
  if (totalSeconds > 0 && written < totalSeconds * rate * 0.97) {
    const error = new Error(
      `解码被截断：声明 ${totalSeconds.toFixed(1)}s，实际只解出 ${(written / rate).toFixed(1)}s`
    );
    error.code = "DECODE_TRUNCATED";
    throw error;
  }
  return accumulator.finish();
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
    const t2 = i / (size - 1);
    let a = STOPS[0];
    let b = STOPS[STOPS.length - 1];
    for (let s = 0; s < STOPS.length - 1; s += 1) {
      if (t2 >= STOPS[s][0] && t2 <= STOPS[s + 1][0]) {
        a = STOPS[s];
        b = STOPS[s + 1];
        break;
      }
    }
    const span = b[0] - a[0] || 1;
    const k = (t2 - a[0]) / span;
    table[i * 3] = Math.round(a[1] + (b[1] - a[1]) * k);
    table[i * 3 + 1] = Math.round(a[2] + (b[2] - a[2]) * k);
    table[i * 3 + 2] = Math.round(a[3] + (b[3] - a[3]) * k);
  }
  return table;
})();
function colorAt(t2) {
  const i = Math.max(0, Math.min(255, Math.round(t2 * 255)));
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
      let t2 = (db - floor) / span;
      t2 = t2 < 0 ? 0 : t2 > 1 ? 1 : t2;
      const [r, g, b] = colorAt(t2);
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
    const t2 = i / (legendW - 1);
    const [r, g, b] = colorAt(t2);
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
  onProgress,
  signal = null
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
  let pid = 0;
  try {
    const res = await ctx.process.launch({ executable: ffmpegPath, args });
    launched = !(res && res.ok === false);
    pid = Number(res?.pid || 0);
    if (!launched) console.warn("[echo-download] 启动 ffmpeg 失败", res?.error);
  } catch (error) {
    console.warn("[echo-download] 启动 ffmpeg 失败", error?.message || error);
  }
  if (!launched) throw new Error("解码失败：无法启动 ffmpeg");
  const abortErr = () => {
    const error = new Error("分析已取消");
    error.code = "ABORTED";
    return error;
  };
  const kill = () => {
    try {
      if (pid && ctx.process?.terminate) void Promise.resolve(ctx.process.terminate(pid)).catch(() => {
      });
    } catch {
    }
  };
  const onAbort = () => kill();
  if (signal) {
    if (signal.aborted) {
      kill();
      throw abortErr();
    }
    signal.addEventListener?.("abort", onAbort);
  }
  const expectedBytes = expectedSeconds > 0 ? Math.min(expectedSeconds, cap) * PCM_RATE * 2 : 0;
  const started = Date.now();
  let size = 0;
  let done = false;
  let stableSince = 0;
  let lastSize = -1;
  try {
    while (Date.now() - started < timeoutMs) {
      if (signal?.aborted) {
        kill();
        throw abortErr();
      }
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
  } finally {
    signal?.removeEventListener?.("abort", onAbort);
  }
  if (signal?.aborted) throw abortErr();
  if (!done) console.warn("[echo-download] 解码等待超时，按已有数据继续");
  if (!size || size < MIN_BYTES) throw new Error("解码结果为空，可能是音源无法读取");
  return { abs, size, sampleRate: PCM_RATE, samples: Math.floor(size / 2) };
}
async function spectrogramOf({ ctx, pcm, columns, fftSize, onProgress, signal = null }) {
  const abortErr = () => {
    const error = new Error("分析已取消");
    error.code = "ABORTED";
    return error;
  };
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
    if (signal?.aborted) throw abortErr();
    const length2 = Math.min(chunkBytes, pcm.size - offset);
    const res = await readBytes(ctx, pcm.abs, { offset, length: length2 });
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
  if (signal?.aborted) throw abortErr();
  return accumulator.finish();
}
async function readAllBytes(ctx, absPath, size) {
  const chunk = 4 * 1024 * 1024;
  const out = new Uint8Array(size);
  let offset = 0;
  while (offset < size) {
    const length2 = Math.min(chunk, size - offset);
    const res = await readBytes(ctx, absPath, { offset, length: length2 });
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
function abortedError() {
  const error = new Error("分析已取消");
  error.code = "ABORTED";
  return error;
}
function throwIfAborted(signal) {
  if (signal?.aborted) throw abortedError();
}
function sameLocalPath(a, b) {
  const norm = (value) => String(value || "").trim().replace(/\//g, "\\").replace(/\\+/g, "\\").toLowerCase();
  return Boolean(norm(a)) && norm(a) === norm(b);
}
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
  /**
   * 当前播放的是不是本地曲库里的曲目（不是本插件下载的文件）。
   * 这类曲目没有酷狗 hash，也没有下载记录——三条常规路径全断，
   * 但它自己带着文件地址，直接按文件分析即可。
   */
  localLibraryFile(track) {
    const direct = String(track?.filePath || "").trim();
    const url = String(track?.audioUrl || "").trim();
    const isFileUrl = url.slice(0, 7).toLowerCase() === "file://";
    const raw = direct || (isFileUrl ? url.slice(7) : "");
    if (!raw) return null;
    let p = raw;
    try {
      p = decodeURIComponent(p);
    } catch {
    }
    if (p.charAt(0) === "/" && p.charAt(2) === ":") p = p.slice(1);
    p = p.split("/").join("\\");
    if (!p) return null;
    return {
      kind: "file",
      path: p,
      quality: "",
      source: "library",
      label: "本地音乐（当前播放）",
      detail: "来自本地曲库，按文件自身规格分析"
    };
  }
  /**
   * 当前正在播放的本地文件（本地曲库曲目或本插件下载后交给播放器的文件）。
   * 若能在下载索引里找到对应记录，就带上它真实标注的音质，而不是一句"未知"。
   */
  localFileInput(track) {
    const base = this.localLibraryFile(track);
    if (!base) return null;
    const path = base.path;
    let quality = String(track?.localQuality || track?.edmQuality || "").trim();
    let bytes = 0;
    let downloaded = Boolean(track?.localDownloaded || track?.localFp);
    const fp = fingerprintOf(track);
    if (fp) {
      const records = this.store.getMany(fp).filter((rec) => rec.status !== "invalid" && rec.relPath);
      for (const rec of records) {
        const dir = this.directories.findAvailable(rec.directoryId);
        const abs = dir ? this.directories.absolutePathOf(dir, rec.relPath) : "";
        if (!abs || !sameLocalPath(abs, path)) continue;
        downloaded = true;
        quality = quality || rec.quality || "";
        bytes = Number(rec.bytes || 0);
        break;
      }
    }
    if (!downloaded && quality) downloaded = true;
    if (downloaded) {
      return {
        kind: "file",
        path,
        quality,
        source: "local",
        label: "本地文件（当前播放）",
        detail: `${quality ? qualityLabelOf(quality) : "未知音质"}${bytes ? ` · ${formatBytes(bytes)}` : ""}`,
        relPath: String(track?.localRelPath || track?.edmRelPath || "")
      };
    }
    return base;
  }
  /** 当前播放器实际使用的音源：本地文件直接指向文件；在线曲目看观察器有没有拿到流 */
  async playerInput(track, localFile) {
    if (localFile) {
      return {
        ...localFile,
        label: localFile.source === "local" ? "播放器当前播放的本地文件" : "播放器当前播放的本地音乐"
      };
    }
    const hit = this.freshObserved(track);
    if (!hit?.url) {
      throw new Error("播放器还没有把这首歌的音源交出来：先播放几秒再点核验，或改用「最高可用」");
    }
    return {
      kind: "url",
      path: hit.url,
      quality: hit.quality || "",
      source: "player",
      label: "播放器当前使用的流",
      detail: `${hit.quality || "未知音质"} · ${hit.stage || "播放中"}`,
      at: hit.at
    };
  }
  /** 播放器观测缓存：原曲 hash 与本地曲目 hash 都查一下 */
  freshObserved(track) {
    const keys = [track?.hash, track?.localHash].map((v) => String(v || "").toLowerCase()).filter(Boolean);
    for (const key of keys) {
      const hit = this.observer?.freshSource(key);
      if (hit?.url) return hit;
    }
    return null;
  }
  async pickInput(track, mode2 = "best") {
    const wanted = ["best", "player", "local"].includes(mode2) ? mode2 : "best";
    const localFile = this.localFileInput(track) || this.localLibraryFile(track);
    const downloaded = track ? this.findLocal(track) : null;
    const local = downloaded || localFile;
    if (wanted === "player") {
      return this.playerInput(track, localFile);
    }
    if (wanted === "local") {
      if (!local) throw new Error("这首歌还没有下载到本地，无法按「本地文件」分析");
      return local;
    }
    const settings = this.getSettings?.() ?? {};
    const priority = settings.priority ?? [];
    const topWanted = priority[0] || "";
    if (local && local.quality && local.quality === topWanted) {
      return { ...local, label: "本地文件（已是最高档）" };
    }
    const onlineHash = String(track?.hash || "").toLowerCase();
    const canOnline = /^[0-9a-f]{32}$/.test(onlineHash) && typeof this.resolver?.pickSource === "function";
    if (canOnline) {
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
        const hit2 = this.freshObserved(track);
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
    if (local) {
      if (localFile && localFile.source === "library") return localFile;
      if (localFile && local === localFile) return localFile;
      return { ...local, label: "本地文件（未能解析在线音源）" };
    }
    const hit = this.freshObserved(track);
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
  /** 内置解码（FLAC/WAV/MP3），不落 PCM 中间文件 */
  async decodeBuiltinFile(inputPath, ext, size, expectedSeconds, onProgress, signal = null) {
    return decodeBuiltin({
      signal,
      ext,
      size,
      expectedSeconds,
      onProgress,
      readChunk: async (offset, length2) => {
        const res = await readBytes(this.ctx, inputPath, { offset, length: length2 });
        if (!res.ok) throw new Error(`读取文件失败：${res.reason}`);
        return toBytes(res.data);
      },
      createAccumulator: (totalSamples3, sampleRate2) => createSpectrogramAccumulator({
        columns: this.columns,
        fftSize: FFT_SIZE,
        sampleRate: sampleRate2,
        totalSamples: totalSamples3
      })
    });
  }
  async decodePcm(inputPath, onProgress, expectedSeconds = 0, slot = 0, signal = null) {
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
      onProgress,
      signal
    });
  }
  /** 分块流式算频谱（实现见 pcm.js） */
  async computeStream(pcm, onProgress, signal = null) {
    return spectrogramOf({
      ctx: this.ctx,
      pcm,
      columns: this.columns,
      fftSize: FFT_SIZE,
      onProgress,
      signal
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
  async analyzeInput(input, track, onProgress, signal = null) {
    throwIfAborted(signal);
    const srcSize = input?.kind === "file" ? await fileSize(this.ctx, input.path) : 0;
    if (srcSize) {
      const hit2 = this.cacheGet(`${input.path}|${srcSize}`);
      if (hit2) return { ...hit2, cacheHit: true };
    }
    const ext = String(input.path.match(/\.[^.\\/]+$/)?.[0] || "").toLowerCase();
    let spec;
    let pcmSize = 0;
    if (input.kind === "file" && canDecodeBuiltin(ext)) {
      try {
        spec = await this.decodeBuiltinFile(input.path, ext, srcSize, Number(track?.duration || 0), onProgress, signal);
      } catch (error) {
        if (error?.code === "ABORTED" || signal?.aborted) throw error;
        const pcm = await this.decodePcm(input.path, onProgress, Number(track?.duration || 0), 0, signal);
        pcmSize = pcm.size;
        spec = await this.computeStream(pcm, onProgress, signal);
        console.warn("[echo-download] 内置解码失败，已退回 ffmpeg", error?.message || error);
      }
    } else {
      const pcm = await this.decodePcm(input.path, onProgress, Number(track?.duration || 0), 0, signal);
      pcmSize = pcm.size;
      const hitPcm = this.cacheGet(`${input.path}|${srcSize || pcm.size}`);
      if (hitPcm) return { ...hitPcm, cacheHit: true };
      spec = await this.computeStream(pcm, onProgress, signal);
    }
    const key = `${input.path}|${srcSize || pcmSize}`;
    const hit = this.cacheGet(key);
    if (hit) return { ...hit, cacheHit: true };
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
  async inspectFile({ path, quality = "", duration: duration2 = 0 }) {
    const ext = String(path.match(/\.[^.\\/]+$/)?.[0] || "").toLowerCase();
    if (!canDecodeBuiltin(ext) && !await this.transcoder.detect()) {
      throw new Error(`没有可用的 ffmpeg。${this.transcoder.detectReason}`);
    }
    const data3 = await this.analyzeInput({ kind: "file", path, quality, label: "本地文件" }, { duration: duration2 }, null);
    return {
      declared: data3.declared,
      declaredText: data3.declaredText,
      screening: data3.screening,
      summary: data3.summary,
      seconds: data3.spec.seconds,
      cacheHit: data3.cacheHit
    };
  }
  async analyze(track, onProgress, options = {}) {
    if (this.running) throw new Error("上一个分析还没结束");
    this.running = true;
    const signal = options.signal || null;
    try {
      throwIfAborted(signal);
      const mode2 = options.mode || "best";
      const input = options.input || await this.pickInput(track, mode2);
      throwIfAborted(signal);
      const ext = String(input?.path || "").match(/\.[^.\\/]+$/)?.[0]?.toLowerCase() || "";
      const builtinReady = input?.kind === "file" && canDecodeBuiltin(ext);
      if (!builtinReady && !await this.transcoder.detect()) {
        throw new Error(`没有可用的 ffmpeg，无法分析。${this.transcoder.detectReason}`);
      }
      const data3 = await this.analyzeInput(input, track, onProgress, signal);
      throwIfAborted(signal);
      const playing = this.observer?.playingQualityFor?.(track?.hash) ?? null;
      return {
        input,
        mode: mode2,
        playing,
        sameAsPlaying: Boolean(playing?.quality && playing.quality === input.quality),
        trail: this.observer?.trailFor?.(track?.hash)?.slice(0, 5) ?? [],
        imageUrl: this.renderSingle(data3.spec, input, track),
        bands: data3.bands,
        summary: data3.summary,
        declared: data3.declared,
        declaredText: data3.declaredText,
        screening: data3.screening,
        spectro: data3.spec,
        pcmSeconds: data3.spec.seconds,
        cacheHit: data3.cacheHit,
        verdict: verdictOf(data3.bands),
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
    const compareSignal = options.signal || null;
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
        files.map((f, index) => this.decodePcm(f.abs, null, Number(f.rec.duration || 0), index, compareSignal))
      );
      const items = [];
      for (let i = 0; i < files.length; i += 1) {
        const { rec, abs } = files[i];
        const key = `${abs}|${pcms[i].size}`;
        let data3 = this.cacheGet(key);
        if (!data3) {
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
          data3 = this.cacheGet(key);
        }
        items.push({ rec, abs, ...data3, spec: { ...data3.spec } });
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
function verdictOf(bands2) {
  const valid = bands2.filter((b) => Number.isFinite(b.db));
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
  const bandwidth2 = audible.length ? audible[audible.length - 1].label : valid[0].label;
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
  const stats = { maxDrop, bandwidth: bandwidth2, tilt };
  if (maxDrop >= 15 && dropTo) {
    return {
      level: "warn",
      title: `在 ${dropTo} 处出现 ${maxDrop.toFixed(1)} dB 陡降`,
      detail: `相邻频段落差过大，常见于带宽截断或低码率源。有效带宽约 ${bandwidth2}。可以对照同曲的更高音质版本再确认。`,
      stats
    };
  }
  return {
    level: "ok",
    title: "未检测到明显频段截断",
    detail: `有效带宽约 ${bandwidth2}；14k 以上比中频低 ${tilt === null ? "未知" : `${Math.abs(tilt).toFixed(1)} dB`}（自然音乐通常在 15 dB 以上，数值越小听感越亮）。`,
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
        if (result.partialUnknown) {
          this.ctx.toast?.warning?.("选中的歌曲在滚动区域外，暂时识别不全：请点抽屉顶部的「全选」后再下载，或把列表滚回顶部重试");
        } else {
          this.ctx.toast?.warning?.("没有读到可下载的歌曲");
        }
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
    const drawerEl = host.closest?.(".batch-drawer") || host.ownerDocument?.querySelector?.(".batch-drawer");
    const selectState = readSelectAllState(drawerEl);
    if (selectState === "all") {
      return { songs: all, scopeLabel: `列表全部 ${all.length} 首` };
    }
    if (selectState === "none") {
      return { songs: [], scopeLabel: "" };
    }
    const expected = readSelectedCount(drawerEl);
    const selected = matchSelectedRows(host, all);
    if (selected.length > 0 && selected.length < all.length && (expected == null || selected.length === expected)) {
      return { songs: selected, scopeLabel: `已勾选 ${selected.length} 首` };
    }
    if (selected.length === all.length) {
      return { songs: all, scopeLabel: `列表全部 ${all.length} 首` };
    }
    return { songs: [], scopeLabel: "", partialUnknown: true };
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
function readSelectAllState(root) {
  const scope = root || document;
  const box = scope.querySelector?.('.batch-selection [role="checkbox"]') || scope.querySelector?.('.batch-selection input[type="checkbox"]');
  if (!box) return null;
  const aria = box.getAttribute?.("aria-checked");
  if (aria === "true") return "all";
  if (aria === "false") return "none";
  if (aria === "mixed") return "some";
  if (box.indeterminate) return "some";
  if (typeof box.checked === "boolean") return box.checked ? "all" : "none";
  return null;
}
function readSelectedCount(root) {
  const text = root?.querySelector?.(".batch-count")?.textContent || "";
  const m = text.match(/^\s*(\d+)\s*\//);
  return m ? Number(m[1]) : null;
}
function rootInstances(ctx) {
  const roots = [];
  const push = (inst) => {
    if (inst && !roots.includes(inst)) roots.push(inst);
  };
  try {
    push(ctx?.app?._instance);
  } catch {
  }
  if (typeof document !== "undefined") {
    for (const el of [document.querySelector("#app"), document.body]) {
      try {
        push(el?.__vue_app__?._instance);
      } catch {
      }
    }
  }
  return roots;
}
function collectInstanceSongs(ctx) {
  const byId = /* @__PURE__ */ new Map();
  const lists = [];
  let visited = 0;
  const seen = /* @__PURE__ */ new Set();
  const MAX = 3e4;
  const remember = (songs) => {
    for (const song of songs || []) {
      const id = song?.id != null ? String(song.id) : "";
      if (id && !byId.has(id)) byId.set(id, song);
    }
  };
  const visitInstance = (inst) => {
    if (!inst || seen.has(inst) || visited > MAX) return;
    seen.add(inst);
    visited += 1;
    const type = inst.type || {};
    const name = type.__name || type.name || "";
    const props = inst.props || {};
    if (name === "SongList" || name === "BatchActionDrawer") {
      const songs = Array.isArray(props.songs) ? props.songs : [];
      if (songs.length) {
        lists.push({ kind: name === "SongList" ? "list" : "drawer", songs });
        remember(songs);
      }
    } else if (name === "PlayerQueueVirtualList") {
      const songs = Array.isArray(props.queue?.songs) ? props.queue.songs : Array.isArray(props.songs) ? props.songs : [];
      if (songs.length) {
        lists.push({ kind: "queue", songs });
        remember(songs);
      }
    }
    visitVNode(inst.subTree);
  };
  const visitVNode = (vnode) => {
    if (!vnode || typeof vnode !== "object" || visited > MAX) return;
    if (vnode.component) visitInstance(vnode.component);
    if (vnode.suspense) {
      visitVNode(vnode.suspense.activeBranch);
      visitVNode(vnode.suspense.pendingBranch);
    }
    const children = vnode.children;
    if (Array.isArray(children)) {
      for (const child of children) visitVNode(child);
    }
    const dynamic = vnode.dynamicChildren;
    if (Array.isArray(dynamic)) {
      for (const child of dynamic) visitVNode(child);
    }
    if (vnode.ssContent) visitVNode(vnode.ssContent);
    if (vnode.ssFallback) visitVNode(vnode.ssFallback);
  };
  for (const inst of rootInstances(ctx)) visitInstance(inst);
  return { byId, lists };
}
function collectSongListEntries(ctx) {
  const entries = [];
  const seenInst = /* @__PURE__ */ new Set();
  const seenEl = /* @__PURE__ */ new Set();
  let visited = 0;
  const MAX = 3e4;
  const containersOf = (inst) => {
    const found = [];
    const walk = (vnode) => {
      if (!vnode || typeof vnode !== "object" || found.length > 4) return;
      const el = vnode.el;
      if (el && el.nodeType === 1 && el.classList && el.classList.contains("song-list-container") && !found.includes(el)) {
        found.push(el);
      }
      if (vnode.suspense) {
        walk(vnode.suspense.activeBranch);
        walk(vnode.suspense.pendingBranch);
      }
      const ch = vnode.children;
      if (Array.isArray(ch)) for (const c of ch) walk(c);
      const dyn = vnode.dynamicChildren;
      if (Array.isArray(dyn)) for (const c of dyn) walk(c);
    };
    walk(inst.subTree);
    return found;
  };
  const visitInstance = (inst) => {
    if (!inst || seenInst.has(inst) || visited > MAX) return;
    seenInst.add(inst);
    visited += 1;
    const type = inst.type || {};
    const name = type.__name || type.name || "";
    if (name === "SongList") {
      const songs = Array.isArray(inst.props?.songs) ? inst.props.songs : [];
      for (const el of containersOf(inst)) {
        if (!songs.length || seenEl.has(el)) continue;
        seenEl.add(el);
        entries.push({ el, songs });
      }
    }
    visitVNode(inst.subTree);
  };
  const visitVNode = (vnode) => {
    if (!vnode || typeof vnode !== "object" || visited > MAX) return;
    if (vnode.component) visitInstance(vnode.component);
    if (vnode.suspense) {
      visitVNode(vnode.suspense.activeBranch);
      visitVNode(vnode.suspense.pendingBranch);
    }
    const ch = vnode.children;
    if (Array.isArray(ch)) for (const c of ch) visitVNode(c);
    const dyn = vnode.dynamicChildren;
    if (Array.isArray(dyn)) for (const c of dyn) visitVNode(c);
    if (vnode.ssContent) visitVNode(vnode.ssContent);
    if (vnode.ssFallback) visitVNode(vnode.ssFallback);
  };
  for (const inst of rootInstances(ctx)) visitInstance(inst);
  return entries;
}
function collectQueueEntries(ctx) {
  const entries = [];
  const seenInst = /* @__PURE__ */ new Set();
  const seenEl = /* @__PURE__ */ new Set();
  let visited = 0;
  const MAX = 3e4;
  const listsOf = (inst) => {
    const found = [];
    const walk = (vnode) => {
      if (!vnode || typeof vnode !== "object" || found.length > 8) return;
      const el = vnode.el;
      if (el && el.nodeType === 1 && el.classList && el.classList.contains("queue-list") && !found.includes(el)) {
        found.push(el);
      }
      if (vnode.component) walk(vnode.component.subTree);
      if (vnode.suspense) {
        walk(vnode.suspense.activeBranch);
        walk(vnode.suspense.pendingBranch);
      }
      const ch = vnode.children;
      if (Array.isArray(ch)) for (const c of ch) walk(c);
      const dyn = vnode.dynamicChildren;
      if (Array.isArray(dyn)) for (const c of dyn) walk(c);
      if (vnode.ssContent) walk(vnode.ssContent);
    };
    walk(inst.subTree);
    return found;
  };
  const visitInstance = (inst) => {
    if (!inst || seenInst.has(inst) || visited > MAX) return;
    seenInst.add(inst);
    visited += 1;
    const type = inst.type || {};
    const name = type.__name || type.name || "";
    if (name === "PlayerQueueVirtualList") {
      const props = inst.props || {};
      const songs = Array.isArray(props.queue?.songs) ? props.queue.songs : Array.isArray(props.songs) ? props.songs : [];
      for (const el of listsOf(inst)) {
        if (!songs.length || seenEl.has(el)) continue;
        seenEl.add(el);
        entries.push({ el, songs });
      }
    }
    visitVNode(inst.subTree);
  };
  const visitVNode = (vnode) => {
    if (!vnode || typeof vnode !== "object" || visited > MAX) return;
    if (vnode.component) visitInstance(vnode.component);
    if (vnode.suspense) {
      visitVNode(vnode.suspense.activeBranch);
      visitVNode(vnode.suspense.pendingBranch);
    }
    const ch = vnode.children;
    if (Array.isArray(ch)) for (const c of ch) visitVNode(c);
    const dyn = vnode.dynamicChildren;
    if (Array.isArray(dyn)) for (const c of dyn) visitVNode(c);
    if (vnode.ssContent) visitVNode(vnode.ssContent);
    if (vnode.ssFallback) visitVNode(vnode.ssFallback);
  };
  for (const inst of rootInstances(ctx)) visitInstance(inst);
  return entries;
}
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, "").trim();
}

// src/match.js
function extractSearchItems(payload) {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  const d = payload.data;
  const candidates = [
    d?.lists,
    d?.list,
    d?.info,
    d?.songs,
    d?.data?.lists,
    d?.data?.list,
    d?.data?.info,
    d?.result?.lists,
    d?.result?.info,
    payload.lists,
    payload.list,
    payload.info,
    payload.songs,
    d
  ];
  for (const list of candidates) {
    if (Array.isArray(list)) return list;
  }
  return [];
}
function pickString2(...values) {
  for (const value of values) {
    if (value === void 0 || value === null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return "";
}
var isPlainObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
var NESTED_KEYS = ["base", "audio_info", "album_info", "info", "trans_param", "rec_song_info", "song", "data"];
function flattenRoots(raw) {
  const roots = [];
  const queue = [raw];
  const seen = /* @__PURE__ */ new Set();
  let guard = 0;
  while (queue.length && guard < 48) {
    const cur = queue.shift();
    guard += 1;
    if (!isPlainObject(cur) || seen.has(cur)) continue;
    seen.add(cur);
    roots.push(cur);
    for (const key of NESTED_KEYS) {
      const value = cur[key];
      if (isPlainObject(value)) queue.push(value);
      else if (Array.isArray(value)) {
        for (const item of value.slice(0, 4)) if (isPlainObject(item)) queue.push(item);
      }
    }
  }
  return roots;
}
function cleanText(value) {
  const text = pickString2(value);
  if (!text) return "";
  return text.replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim();
}
function pickRoots(roots, keys) {
  for (const key of keys) {
    for (const root of roots) {
      const text = cleanText(root[key]);
      if (text) return text;
    }
  }
  return "";
}
function numberRoots(roots, keys) {
  for (const key of keys) {
    for (const root of roots) {
      const value = root[key];
      if (value === void 0 || value === null || value === "") continue;
      const n = Number(value);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return 0;
}
function hashOf(roots) {
  const direct = pickRoots(roots, [
    "hash",
    "Hash",
    "hash_128",
    "hash_320",
    "hash_flac",
    "hash_high",
    "FileHash",
    "fileHash",
    "file_hash"
  ]);
  if (/^[0-9a-f]{16,64}$/i.test(direct)) return direct.toLowerCase();
  const goods = [];
  for (const root of roots) {
    const rg = root.relate_goods ?? root.relateGoods;
    if (Array.isArray(rg)) goods.push(...rg);
    else if (isPlainObject(rg)) {
      goods.push(rg);
      for (const value of Object.values(rg)) if (isPlainObject(value)) goods.push(value);
    }
    for (const key of ["HQ", "SQ", "Res"]) if (isPlainObject(root[key])) goods.push(root[key]);
  }
  for (const g of goods) {
    const h2 = pickString2(g.hash, g.Hash, g.FileHash, g.file_hash, isPlainObject(g.info) ? pickString2(g.info.hash, g.info.Hash) : "");
    if (/^[0-9a-f]{16,64}$/i.test(h2)) return h2.toLowerCase();
  }
  return "";
}
function normalizeCoverUrl(raw) {
  const text = pickString2(raw);
  if (!text) return "";
  let url = text.replaceAll("{size}", "400");
  if (url.startsWith("//")) url = `https:${url}`;
  if (/^(https?:|data:)/i.test(url)) return url;
  if (/^[0-9a-f]{32}$/i.test(url)) return `https://imge.kugou.com/stdmusic/400/${url}.jpg`;
  if (url.startsWith("/")) return `https://imge.kugou.com${url}`;
  return "";
}
function normalizeCandidate(raw) {
  if (!raw || typeof raw !== "object") return null;
  const roots = flattenRoots(raw);
  const title = pickRoots(roots, [
    "songname",
    "songName",
    "SongName",
    "filename",
    "Filename",
    "FileName",
    "audio_name",
    "audioName",
    "AudioName",
    "name",
    "Name",
    "title",
    "Title",
    "song_name"
  ]);
  if (!title) return null;
  let artist = pickRoots(roots, [
    "singername",
    "singerName",
    "SingerName",
    "singer",
    "Singer",
    "author_name",
    "authorName",
    "AuthorName",
    "artist",
    "Artist",
    "author"
  ]);
  if (!artist) {
    for (const root of roots) {
      const list = root.singerinfo ?? root.authors ?? root.singers ?? root.Singers ?? root.artists;
      if (Array.isArray(list) && list.length) {
        const names = list.map((item) => {
          if (typeof item === "string") return item;
          if (!isPlainObject(item)) return "";
          const base = isPlainObject(item.base) ? item.base : item;
          return cleanText(base.name ?? base.singername ?? base.author_name ?? base.AuthorName ?? base.singer);
        }).filter(Boolean);
        if (names.length) {
          artist = names.join(" / ");
          break;
        }
      }
    }
  }
  const album = pickRoots(roots, ["album_name", "albumName", "AlbumName", "albumname", "album", "Album"]);
  const cover = pickRoots(roots, [
    "coverUrl",
    "CoverUrl",
    "album_sizable_cover",
    "AlbumSizableCover",
    "sizable_cover",
    "union_cover",
    "cover",
    "Cover",
    "imgurl",
    "img",
    "Img",
    "Image",
    "pic",
    "Pic",
    "image",
    "AlbumImage"
  ]);
  const durationRaw = numberRoots(roots, [
    "duration",
    "Duration",
    "timelength",
    "time_length",
    "TimeLength",
    "duration_128",
    "duration_320",
    "duration_flac"
  ]);
  const duration2 = durationRaw > 1e4 ? Math.round(durationRaw / 1e3) : Math.round(durationRaw);
  return {
    title,
    artist,
    album,
    cover,
    coverUrl: normalizeCoverUrl(cover),
    hash: hashOf(roots),
    mixSongId: pickRoots(roots, [
      "mixsongid",
      "mixSongId",
      "MixSongId",
      "MixSongID",
      "album_audio_id",
      "albumAudioId",
      "AlbumAudioId",
      "AlbumAudioID",
      "audio_id",
      "audioId",
      "AudioId"
    ]),
    audioId: pickRoots(roots, ["audio_id", "audioId", "AudioId", "Audioid"]),
    songId: pickRoots(roots, ["songid", "songId", "SongID", "song_id"]),
    // 宿主归一化口径：album_audio_id 缺失时退回 mixsongid（不是 Audioid —— 那是 fileId）
    albumAudioId: pickRoots(roots, [
      "album_audio_id",
      "albumAudioId",
      "AlbumAudioId",
      "AlbumAudioID",
      "mixsongid",
      "mixSongId",
      "MixSongId",
      "MixSongID"
    ]),
    albumId: pickRoots(roots, ["album_id", "albumId", "AlbumId", "AlbumID", "albumid"]),
    duration: duration2
  };
}
function normalizeTitle(value) {
  return String(value || "").replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").toLowerCase().replace(/\([^)]*\)|（[^）]*）|\[[^\]]*\]|【[^】]*】/g, "").replace(/\s*[-–—]\s*(live|remix|伴奏|纯音乐|现场|版).*$/i, "").replace(/[\s\-_—–·.,，。!！?？'"“”‘’:：;；/\\]+/g, "").trim();
}
function artistTokens(value) {
  return String(value || "").toLowerCase().split(/[\/&、,，;；+x×]|\s+feat\.?\s+|\s+ft\.?\s+/i).map((s) => s.replace(/[\s\-_—–·.]+/g, "")).filter(Boolean);
}
function artistMatch(local, candidate) {
  const a = artistTokens(local);
  const b = artistTokens(candidate);
  if (!a.length || !b.length) return 0;
  for (const x of a) {
    for (const y of b) {
      if (x === y) return 1;
      if (x.length >= 2 && y.length >= 2 && (x.includes(y) || y.includes(x))) return 0.8;
    }
  }
  return 0;
}
function scoreCandidate(track, candidate) {
  const localTitle = normalizeTitle(track.title || track.name);
  const candTitle = normalizeTitle(candidate.title);
  if (!localTitle || !candTitle) return 0;
  let score = 0;
  if (localTitle === candTitle) score += 60;
  else if (localTitle.length >= 2 && candTitle.length >= 2 && (localTitle.includes(candTitle) || candTitle.includes(localTitle))) {
    score += 35;
  } else {
    return 0;
  }
  const localArtist = track.artist || "";
  const candArtist = candidate.artist || "";
  if (localArtist && candArtist) {
    const hit = artistMatch(localArtist, candArtist);
    if (hit >= 1) score += 30;
    else if (hit >= 0.8) score += 20;
    else score -= 15;
  }
  const d1 = Number(track.duration || 0);
  const d2 = Number(candidate.duration || 0);
  if (d1 > 0 && d2 > 0) {
    const diff = Math.abs(d1 - d2);
    if (diff <= 3) score += 15;
    else if (diff <= 8) score += 8;
    else if (diff >= 25) score -= 10;
  }
  return score;
}
function pickBestCandidate(track, candidates) {
  let best = null;
  let bestScore = 0;
  for (const candidate of candidates || []) {
    const score = scoreCandidate(track, candidate);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  if (!best || bestScore < 35) return null;
  return { candidate: best, score: bestScore };
}
function withTimeout(promise, ms, label) {
  if (!ms || ms <= 0) return promise;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const error = new Error(`${label || "操作"}超时`);
      error.code = "TIMEOUT";
      reject(error);
    }, ms);
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}
function requireSearch(ctx) {
  const api = ctx?.kugou?.search?.search;
  if (typeof api !== "function") {
    const error = new Error("在线匹配不可用：请确认已登录 EchoMusic（插件需要 kugouApi 能力）");
    error.code = "NO_KUGOU";
    throw error;
  }
  return api;
}
async function searchSongs(ctx, keyword, limit = 12) {
  const api = requireSearch(ctx);
  const raw = await api(String(keyword || "").trim(), "song", 1, Math.max(1, Math.min(30, limit)));
  return extractSearchItems(raw).map(normalizeCandidate).filter(Boolean);
}
var HASH_RE = /^[0-9a-f]{16,64}$/i;
async function fetchKugouLyric(ctx, match) {
  const music = ctx?.kugou?.music;
  if (!music?.searchLyric || !music?.getLyric || !match?.hash) return "";
  const requests = [];
  const withAll = { hash: match.hash };
  if (match.duration) withAll.duration = match.duration;
  if (match.albumAudioId) withAll.albumAudioId = match.albumAudioId;
  requests.push(withAll);
  if (match.albumAudioId) requests.push({ hash: match.hash, ...match.duration ? { duration: match.duration } : {} });
  if (match.duration) requests.push({ hash: match.hash });
  const expectedMs = Number(match.duration || 0) * 1e3;
  const pickCandidate = (candidates) => {
    let best = null;
    let bestScore = -Infinity;
    for (const cand of candidates || []) {
      if (!cand?.id || !cand?.accesskey) continue;
      let score = Number(cand.score || 0) / 10;
      const dur = Number(cand.duration || 0);
      if (expectedMs > 0 && dur > 0) {
        const diff = Math.abs(dur - expectedMs);
        if (diff <= 3e3) score += 50;
        else if (diff <= 1e4) score += 20;
        else if (diff > 25e3) score -= 60;
        else score -= 10;
      }
      const candSong = normalizeTitle(cand.song || cand.songname || cand.song_name || "");
      if (candSong) {
        if (normalizeTitle(match.title) === candSong) score += 30;
        else score -= 20;
      }
      const candSinger = String(cand.singer || cand.singername || cand.singerName || "");
      if (candSinger && match.artist) {
        if (artistMatch(match.artist, candSinger) > 0) score += 20;
        else score -= 20;
      }
      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }
    return best && bestScore > -20 ? best : null;
  };
  for (const params of requests) {
    try {
      const search = await music.searchLyric(params);
      const candidates = search?.candidates || search?.data?.candidates || [];
      const chosen = pickCandidate(candidates);
      if (!chosen) continue;
      const detail = await music.getLyric(String(chosen.id), String(chosen.accesskey));
      const content = detail?.decodeContent || detail?.content || detail?.data?.decodeContent || detail?.data?.content || "";
      if (typeof content === "string" && content.trim()) return content.trim();
    } catch {
    }
  }
  return "";
}
async function matchOnline(ctx, track, { withLyric = true, timeoutMs = 0, limit = 12 } = {}) {
  const title = pickString2(track?.title, track?.name);
  if (!title) return null;
  const artist = pickString2(track?.artist);
  const queries = [];
  if (artist) {
    const primary = artistTokens(artist)[0] || artist;
    queries.push(`${title} ${primary}`);
  }
  queries.push(title);
  let matched = null;
  let usedQuery = "";
  for (const query of [...new Set(queries)]) {
    const candidates = await withTimeout(searchSongs(ctx, query, limit), timeoutMs, "在线匹配");
    const hit = pickBestCandidate(track, candidates);
    if (hit) {
      matched = hit;
      usedQuery = query;
      break;
    }
  }
  if (!matched) return null;
  const candidate = matched.candidate;
  const result = {
    source: "kugou",
    matchedAt: Date.now(),
    score: matched.score,
    query: usedQuery,
    kugouId: pickString2(candidate.mixSongId, candidate.hash),
    hash: candidate.hash || "",
    mixSongId: candidate.mixSongId || "",
    albumAudioId: candidate.albumAudioId || "",
    albumId: candidate.albumId || "",
    title: candidate.title || title,
    artist: candidate.artist || artist,
    album: candidate.album || track?.album || "",
    duration: candidate.duration || Math.round(Number(track?.duration || 0)),
    cover: candidate.cover || "",
    coverUrl: candidate.coverUrl || "",
    lyric: ""
  };
  if (withLyric) {
    let lyric = "";
    const originalHash = String(track?.hash || "").trim().toLowerCase();
    if (HASH_RE.test(originalHash) && originalHash !== result.hash) {
      lyric = await withTimeout(
        fetchKugouLyric(ctx, {
          ...result,
          hash: originalHash,
          albumAudioId: track?.albumAudioId || result.albumAudioId
        }),
        timeoutMs,
        "歌词获取"
      );
    }
    if (!lyric) lyric = await withTimeout(fetchKugouLyric(ctx, result), timeoutMs, "歌词获取");
    result.lyric = lyric;
  }
  return result;
}
function isMatchFresh(match, maxAgeMs = 30 * 24 * 3600 * 1e3) {
  if (!match || typeof match !== "object") return false;
  const at = Number(match.matchedAt || 0);
  return at > 0 && Date.now() - at < maxAgeMs;
}

// src/globalBatch.js
var PICK_ATTR = "data-edm-pick";
var CHECK_SVG = '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 4.8"/></svg>';
var DASH_SVG = '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 8h8"/></svg>';
var QUEUE_TOGGLE_SVG = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 6.2l1.6 1.6 2.8-3"/><path d="M10.2 6.6h6.4"/><path d="M3.2 13.4l1.6 1.6 2.8-3"/><path d="M10.2 13.8h6.4"/></svg>';
var SEL_BROWSE_ROW = ".song-list-row[data-song-id]";
var SEL_QUEUE_ROW = ".queue-row[data-song-id]";
var GlobalBatchOps = class {
  constructor({ ctx, ui, actions }) {
    this.ctx = ctx;
    this.ui = ui;
    this.actions = actions;
    this.observer = null;
    this.timer = null;
    this.offRoute = null;
    this.session = null;
    this.heads = /* @__PURE__ */ new Map();
    this.busy = false;
    this.menu = null;
    this.menuSong = null;
    this.toggleEl = null;
    this.handlers = {};
  }
  start() {
    if (this.observer || typeof MutationObserver === "undefined") return false;
    this.observer = new MutationObserver(() => this.schedule());
    this.observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    this.handlers.onContextMenu = (e2) => this.onContextMenu(e2);
    this.handlers.onDocPointer = (e2) => this.onDocPointer(e2);
    this.handlers.onKey = (e2) => {
      if (e2.key === "Escape") this.closeQueueMenu();
    };
    document.addEventListener("contextmenu", this.handlers.onContextMenu, true);
    document.addEventListener("pointerdown", this.handlers.onDocPointer, true);
    document.addEventListener("keydown", this.handlers.onKey, true);
    try {
      const off2 = this.ctx.router?.afterEach?.(() => this.onRouteChange());
      if (typeof off2 === "function") this.offRoute = off2;
    } catch {
    }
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
    try {
      this.offRoute?.();
    } catch {
    }
    this.offRoute = null;
    if (this.handlers.onContextMenu) document.removeEventListener("contextmenu", this.handlers.onContextMenu, true);
    if (this.handlers.onDocPointer) document.removeEventListener("pointerdown", this.handlers.onDocPointer, true);
    if (this.handlers.onKey) document.removeEventListener("keydown", this.handlers.onKey, true);
    this.handlers = {};
    this.removeInjected();
    this.menu?.remove();
    this.menu = null;
    this.session = null;
    this.toggleEl = null;
  }
  removeInjected() {
    for (const el of document.querySelectorAll(`[${PICK_ATTR}]`)) el.remove();
    for (const row of document.querySelectorAll(".edm-pick-row")) row.classList.remove("edm-pick-row");
    for (const head of this.heads.values()) head.remove();
    this.heads.clear();
    for (const el of document.querySelectorAll(".edm-list-head, .edm-queue-bar, .edm-queue-toggle")) el.remove();
    document.body?.classList?.remove("edm-batch-on");
  }
  schedule() {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      try {
        this.scan();
      } catch (error) {
        console.warn("[echo-download] 全局批量扫描失败", error?.message || error);
      }
    }, 90);
  }
  onRouteChange() {
    this.exitSession();
    this.closeQueueMenu();
    this.schedule();
  }
  // ================= 列表头部工具条 =================
  /**
   * 给每个正在显示的歌曲列表注入/维护头部工具条。
   * 未进入批量时只显示一个「批量下载」小按钮（绝对定位在列表右上，不占布局高度）；
   * 进入批量后展开为列表上方的完整工具条（全选框在左 + 批量下载 + 高亮下载 + 计数）。
   */
  ensureListHeads() {
    let entries = [];
    try {
      entries = collectSongListEntries(this.ctx);
    } catch {
      entries = [];
    }
    const entryByEl = new Map(entries.map((it) => [it.el, it]));
    const containers = [...document.querySelectorAll(".song-list-container")];
    const alive = /* @__PURE__ */ new Set();
    for (const container of containers) {
      if (container.closest?.(".batch-drawer")) continue;
      const hasRows = Boolean(container.querySelector(`${SEL_BROWSE_ROW}, [data-song-row][data-song-id]`));
      if (!hasRows) continue;
      alive.add(container);
      let head = this.heads.get(container);
      if (!head) {
        head = this.createHead(container);
        this.heads.set(container, head);
      }
      const entry = entryByEl.get(container);
      if (entry?.songs?.length) head.__songs = entry.songs;
      const active = this.session?.kind === "list" && this.session.container === container;
      head.classList.toggle("on", active);
    }
    for (const [container, head] of [...this.heads.entries()]) {
      if (alive.has(container) && container.isConnected) continue;
      head.remove();
      this.heads.delete(container);
      if (this.session?.kind === "list" && this.session.container === container) this.exitSession();
    }
  }
  createHead(container) {
    const head = document.createElement("div");
    head.className = "edm-list-head";
    head.setAttribute("data-edm-head", "1");
    const controls = document.createElement("div");
    controls.className = "edm-list-controls";
    controls.innerHTML = '<button type="button" class="edm-all-box" data-act="all" role="checkbox" aria-checked="false" aria-label="全选"></button><button type="button" class="edm-btn edm-list-batch-btn" data-act="toggle">批量下载</button><button type="button" class="edm-btn primary edm-global-dl" data-act="download" disabled>下载</button><span class="edm-batch-count"></span>';
    head.appendChild(controls);
    controls.addEventListener("click", (e2) => {
      const btn = e2.target?.closest?.("[data-act]");
      if (!btn) return;
      e2.preventDefault();
      e2.stopPropagation();
      const act = btn.getAttribute("data-act");
      if (act === "toggle") {
        if (this.session?.kind === "list" && this.session.container === container) this.exitSession();
        else this.enterList(container, head.__songs || []);
      } else if (act === "all") this.selectAll();
      else if (act === "download") void this.downloadSelected();
    });
    controls.addEventListener("pointerdown", (e2) => e2.stopPropagation(), true);
    if (container.firstChild) container.insertBefore(head, container.firstChild);
    else container.appendChild(head);
    return head;
  }
  // ================= 播放队列图标按钮 =================
  /**
   * 队列头部只放一个 28px 的图标按钮（无文字、无开关），单点点击进入/退出批量模式，
   * 与宿主 .queue-actions 里的其它图标按钮同尺寸，不会再挤占/遮挡它们。
   */
  ensureQueueToggle() {
    const host = document.querySelector(".queue-actions") || document.querySelector(".queue-header");
    if (!host) {
      this.toggleEl?.remove?.();
      this.toggleEl = null;
      return;
    }
    let btn = this.toggleEl && this.toggleEl.isConnected ? this.toggleEl : host.querySelector(".edm-queue-toggle");
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.className = "edm-queue-toggle";
      btn.setAttribute("aria-label", "批量下载");
      btn.setAttribute("aria-pressed", "false");
      btn.title = "批量下载";
      btn.innerHTML = QUEUE_TOGGLE_SVG;
      btn.addEventListener("pointerdown", (e2) => e2.stopPropagation());
      btn.addEventListener("click", (e2) => {
        e2.preventDefault();
        e2.stopPropagation();
        if (this.session?.kind === "queue") this.exitSession();
        else this.enterQueue();
      });
      host.appendChild(btn);
    }
    this.toggleEl = btn;
    const on2 = this.session?.kind === "queue";
    btn.classList.toggle("on", on2);
    btn.setAttribute("aria-pressed", on2 ? "true" : "false");
  }
  ensureQueueBar() {
    let bar = document.querySelector(".edm-queue-bar");
    const queueList = (this.session?.kind === "queue" && this.session.container?.isConnected ? this.session.container : null) || this.activeQueueList();
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "edm-queue-bar";
      bar.innerHTML = '<button type="button" class="edm-all-box" data-act="all" role="checkbox" aria-checked="false" aria-label="全选队列"></button><span class="edm-batch-count"></span><button type="button" class="edm-btn primary edm-global-dl" data-act="download" disabled>下载</button><button type="button" class="edm-bar-btn" data-act="exit">退出批量</button>';
      bar.addEventListener("click", (e2) => {
        const btn = e2.target?.closest?.("[data-act]");
        if (!btn) return;
        e2.preventDefault();
        e2.stopPropagation();
        const act = btn.getAttribute("data-act");
        if (act === "all") this.selectAll();
        else if (act === "download") void this.downloadSelected();
        else if (act === "exit") this.exitSession();
      });
      bar.addEventListener("pointerdown", (e2) => e2.stopPropagation(), true);
    }
    const anchor = queueList && queueList.parentElement ? queueList : null;
    if (anchor) {
      if (bar.parentElement !== anchor.parentElement || bar.nextSibling !== anchor) {
        anchor.parentElement.insertBefore(bar, anchor);
      }
    } else if (!bar.parentElement) {
      const header2 = document.querySelector(".queue-header");
      if (header2) header2.parentElement.insertBefore(bar, header2.nextSibling);
    }
    return bar;
  }
  // ================= 会话：进入 / 退出 / 扫描 =================
  currentRoute() {
    try {
      const raw = this.ctx?.router?.currentRoute;
      const value = raw && typeof raw === "object" && "value" in raw ? raw.value : raw;
      return value && typeof value === "object" ? value : {};
    } catch {
      return {};
    }
  }
  /**
   * 专辑页兜底取歌：组件树拿不到 SongList 实例（宿主异步路由/Suspense/Tabs 插槽等）时，
   * 按路由里的专辑 id 调宿主酷狗专辑歌曲接口，把条目归一化成下载所需的 Song。
   * 行 id 以 DOM 的 data-song-id 为准（宿主 Song.id 对专辑条目取 audio_id），
   * 同时把 audioId / mixSongId / albumAudioId / hash 都登记为别名，保证勾选能对上。
   */
  async fetchRouteSongs(container) {
    const route = this.currentRoute();
    const name = String(route.name || "");
    const path = String(route.path || "");
    const routeId = String(route.params?.id ?? route.params?.albumId ?? "").trim();
    const isAlbum = name === "album-detail" || /(^|\/)album\//.test(path);
    if (!isAlbum || !routeId) return [];
    const api = this.ctx?.kugou?.album?.getAlbumSongs;
    if (typeof api !== "function") return [];
    const rows = [...container.querySelectorAll(SEL_BROWSE_ROW)];
    const rowIds = new Set(rows.map((r) => String(r.getAttribute("data-song-id") || "")).filter(Boolean));
    const rowByText = rows.map((r) => ({
      id: String(r.getAttribute("data-song-id") || ""),
      text: normalizeCandidateTitle(r.textContent || ""),
      used: false
    }));
    const out = [];
    const seen = /* @__PURE__ */ new Set();
    for (let page2 = 1; page2 <= 10; page2 += 1) {
      const res = await api(routeId, page2, 30);
      const items = extractSearchItems(res);
      if (!items.length) break;
      for (const item of items) {
        const cand = normalizeCandidate(item);
        if (!cand || !cand.hash) continue;
        const aliases = [cand.audioId, cand.mixSongId, cand.albumAudioId, cand.songId, cand.hash].map((v) => String(v ?? "").trim()).filter(Boolean);
        let id = aliases.find((a) => rowIds.has(a)) || "";
        if (!id) {
          const title = normalizeCandidateTitle(cand.title);
          const hit = title ? rowByText.find((r) => !r.used && r.text && r.text.includes(title)) : null;
          if (hit) {
            id = hit.id;
            hit.used = true;
          }
        }
        if (!id) id = cand.audioId || cand.mixSongId || cand.albumAudioId || cand.hash;
        if (!id || seen.has(id)) continue;
        seen.add(id);
        out.push({
          id,
          hash: cand.hash,
          mixSongId: cand.mixSongId || cand.albumAudioId || "",
          albumAudioId: cand.albumAudioId || "",
          albumId: cand.albumId || "",
          audioId: cand.audioId || "",
          songId: cand.songId || "",
          title: cand.title,
          artist: cand.artist,
          album: cand.album,
          duration: cand.duration,
          cover: cand.cover || "",
          coverUrl: cand.coverUrl || ""
        });
      }
      if (items.length < 30) break;
    }
    return out;
  }
  async enterList(container, fallbackSongs) {
    const seq = this.enterSeq = (this.enterSeq || 0) + 1;
    let songs = [];
    try {
      const entry = collectSongListEntries(this.ctx).find((it) => it.el === container);
      if (entry?.songs?.length) songs = entry.songs;
    } catch {
    }
    if (!songs.length && Array.isArray(fallbackSongs) && fallbackSongs.length) songs = fallbackSongs;
    if (!songs.length) {
      const rendered = new Set([...container.querySelectorAll(SEL_BROWSE_ROW)].map((r) => String(r.getAttribute("data-song-id") || "")));
      try {
        const info = collectInstanceSongs(this.ctx);
        songs = [...rendered].map((id) => info.byId.get(id)).filter(Boolean);
      } catch {
        songs = [];
      }
    }
    if (!songs.length) {
      try {
        songs = await this.fetchRouteSongs(container);
      } catch (error) {
        console.warn("[echo-download] 路由兜底取歌失败", error?.message || error);
        songs = [];
      }
      if (seq !== this.enterSeq || !container.isConnected) return;
    }
    this.exitSession();
    this.session = this.makeSession("list", container, songs);
    this.scan();
  }
  /**
   * 当前实际显示在队列抽屉里的那个 `.queue-list`。
   * 抽屉里的队列是分页滑动（多个 `.queue-slide` 同时挂载），必须只认当前可见的那一页：
   *   1) 有布局时按与 `.queue-slides` 的可视重叠宽度取最大者；
   *   2) 没布局（测试 / 尚未绘制）时按 `.queue-track` 的 translate3d 位移算出第几页。
   */
  activeQueueList() {
    const slides = document.querySelector(".queue-slides");
    const scope = slides || document;
    const lists = [...scope.querySelectorAll(".queue-list")];
    if (!lists.length) return null;
    if (!slides) return lists[0];
    const box = typeof slides.getBoundingClientRect === "function" ? slides.getBoundingClientRect() : null;
    if (box && box.width > 0) {
      let best = null;
      let bestScore = -1;
      for (const el of lists) {
        const r = typeof el.getBoundingClientRect === "function" ? el.getBoundingClientRect() : null;
        if (!r || r.width <= 0) continue;
        const overlap = Math.min(r.right, box.right) - Math.max(r.left, box.left);
        if (overlap > bestScore) {
          bestScore = overlap;
          best = el;
        }
      }
      if (best && bestScore > 0) return best;
    }
    const track = slides.querySelector(".queue-track");
    const transform = track?.style?.transform || "";
    const m = transform.match(/translate3d\(\s*calc\(\s*-\s*(-?\d+)\s*%/);
    let index = m ? Math.round(Math.abs(Number(m[1])) / 100) : 0;
    const slideEls = [...slides.querySelectorAll(".queue-slide")];
    if (!slideEls.length) return lists[0];
    if (!Number.isFinite(index) || index < 0 || index >= slideEls.length) index = 0;
    return slideEls[index]?.querySelector(".queue-list") || lists[0];
  }
  /**
   * 收集宿主所有播放队列（含歌曲对象）。
   * 首选宿主官方 `ctx.playlist`（内部直接读 Pinia 队列 store，不依赖组件树能否遍历到抽屉）：
   * `queues` 是全部队列快照，`getActiveQueue()` 是当前活动队列。
   * 再补上 Pinia store 原始字段与组件树实例，作为旧宿主 / 测试环境兜底。
   */
  collectQueueCandidates() {
    const out = [];
    const seen = /* @__PURE__ */ new Set();
    const add = (queue) => {
      if (!queue || !Array.isArray(queue.songs) || !queue.songs.length) return;
      const key = queue.id != null ? String(queue.id) : `len:${queue.songs.length}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ id: key, songs: queue.songs });
    };
    const deref = (value) => {
      if (value && typeof value === "object" && "value" in value) return value.value;
      return value;
    };
    try {
      const api = this.ctx?.playlist;
      if (api) {
        const queues = deref(api.queues);
        if (Array.isArray(queues)) queues.forEach(add);
        add(deref(api.activeQueue));
        if (typeof api.getActiveQueue === "function") add(api.getActiveQueue());
        if (typeof api.getQueue === "function") {
          for (const id of [...seen]) {
            try {
              add(api.getQueue(id));
            } catch {
            }
          }
        }
      }
    } catch {
    }
    try {
      for (const name of ["player", "playlist"]) {
        const store = this.ctx?.stores?.[name];
        if (!store) continue;
        if (Array.isArray(store.playbackQueues)) store.playbackQueues.forEach(add);
        if (Array.isArray(store.recentPlaybackQueues)) store.recentPlaybackQueues.forEach(add);
        if (store.activeQueue) add(store.activeQueue);
        if (store.customPlaybackQueue) add(store.customPlaybackQueue);
        const curId = store.currentSourceQueueId;
        if (curId != null && typeof store.getQueueById === "function") add(store.getQueueById(curId));
      }
    } catch {
    }
    if (out.length) return out;
    try {
      for (const entry of collectQueueEntries(this.ctx)) {
        if (entry?.songs?.length) add({ id: null, songs: entry.songs });
      }
    } catch {
    }
    try {
      const info = collectInstanceSongs(this.ctx);
      for (const it of info.lists || []) {
        if (it.kind === "queue" && it.songs?.length) add({ id: null, songs: it.songs });
      }
    } catch {
    }
    return out;
  }
  /**
   * 用当前激活队列列表里实际渲染出来的行 id，去匹配候选队列的歌单。
   * 多个 queue-slide 同时挂载时，只有当前可见页的队列会命中这些行。
   */
  pickQueueSongs(renderedIds) {
    const candidates = this.collectQueueCandidates();
    if (!candidates.length) return [];
    const rendered = [...renderedIds].filter(Boolean);
    if (!rendered.length) return [];
    const renderedSet = new Set(rendered);
    let best = null;
    let bestScore = 0;
    for (const cand of candidates) {
      const songs = cand.songs || [];
      const pos = /* @__PURE__ */ new Map();
      let hits = 0;
      for (let i = 0; i < songs.length; i += 1) {
        const id = String(songs[i]?.id ?? "");
        if (!id) continue;
        if (!pos.has(id)) pos.set(id, i);
        if (renderedSet.has(id)) hits += 1;
      }
      if (!hits) continue;
      let last = -1;
      let ordered = 0;
      for (const id of rendered) {
        const p = pos.get(id);
        if (p == null) continue;
        if (p > last) ordered += 1;
        last = p;
      }
      const score = hits * 1e3 + ordered;
      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }
    return best ? best.songs : [];
  }
  enterQueue() {
    const listEl = this.activeQueueList();
    const queueRows = listEl ? [...listEl.querySelectorAll(SEL_QUEUE_ROW)] : [...document.querySelectorAll(SEL_QUEUE_ROW)];
    const renderedIds = queueRows.map((r) => String(r.getAttribute("data-song-id") || "")).filter(Boolean);
    let songs = [];
    try {
      songs = this.pickQueueSongs(renderedIds);
      if (!songs.length) {
        const entries = collectQueueEntries(this.ctx);
        const matched = listEl ? entries.find((it) => it.el === listEl) : null;
        if (matched?.songs?.length) songs = matched.songs;
        if (!songs.length && renderedIds.length) {
          const rendered = new Set(renderedIds);
          let best = null;
          let bestHit = 0;
          for (const it of entries) {
            const listSongs = it.songs || [];
            let hit = 0;
            for (const s of listSongs) if (rendered.has(String(s?.id ?? ""))) hit += 1;
            if (hit > bestHit) {
              bestHit = hit;
              best = it;
            }
          }
          if (best && bestHit > 0) songs = best.songs;
        }
      }
      if (!songs.length && renderedIds.length) {
        const info = collectInstanceSongs(this.ctx);
        songs = renderedIds.map((id) => info.byId.get(id)).filter(Boolean);
      }
    } catch {
      songs = [];
    }
    if (!songs.length && !queueRows.length) return;
    this.exitSession();
    this.session = this.makeSession("queue", listEl, songs);
    this.scan();
  }
  makeSession(kind, container, songs) {
    const songsById = /* @__PURE__ */ new Map();
    const scopeIds = /* @__PURE__ */ new Set();
    for (const song of songs || []) {
      const id = song?.id != null ? String(song.id) : "";
      if (!id) continue;
      if (!songsById.has(id)) songsById.set(id, song);
      scopeIds.add(id);
    }
    const aliasToId = /* @__PURE__ */ new Map();
    for (const song of songs || []) {
      const id = song?.id != null ? String(song.id) : "";
      if (!id) continue;
      for (const alias of [song.audioId, song.mixSongId, song.mix_song_id, song.albumAudioId, song.album_audio_id, song.songId, song.hash]) {
        const key = alias == null ? "" : String(alias).trim();
        if (key && !aliasToId.has(key)) aliasToId.set(key, id);
      }
    }
    const session = { kind, container, songsById, scopeIds, aliasToId, selected: /* @__PURE__ */ new Set() };
    if (kind === "queue") {
      if (!scopeIds.size) {
        const root = container || document;
        for (const row of root.querySelectorAll(SEL_QUEUE_ROW)) {
          const id = String(row.getAttribute("data-song-id") || "");
          if (id) scopeIds.add(id);
        }
      }
    }
    return session;
  }
  exitSession() {
    if (!this.session) {
      document.body?.classList?.remove("edm-batch-on");
      return;
    }
    this.session = null;
    for (const el of document.querySelectorAll(`[${PICK_ATTR}]`)) el.remove();
    for (const row of document.querySelectorAll(".edm-pick-row")) row.classList.remove("edm-pick-row");
    document.body?.classList?.remove("edm-batch-on");
    for (const head of this.heads.values()) {
      head.classList.remove("on");
      this.updateHead(head);
    }
    const qbar = document.querySelector(".edm-queue-bar");
    qbar?.classList?.remove("on");
    if (this.toggleEl) {
      this.toggleEl.classList.remove("on");
      this.toggleEl.setAttribute("aria-pressed", "false");
    }
    void qbar;
  }
  /** 主扫描：维护各列表头、队列开关、当前会话的复选框与工具条状态 */
  scan() {
    this.ensureListHeads();
    this.ensureQueueToggle();
    const session = this.session;
    if (session) {
      const activeQueue = session.kind === "queue" ? this.activeQueueList() : null;
      const queueSwitched = session.kind === "queue" && session.container && activeQueue && activeQueue !== session.container;
      if (session.kind === "list" && (!session.container || !session.container.isConnected)) {
        this.exitSession();
      } else if (queueSwitched || session.kind === "queue" && session.container && !session.container.isConnected) {
        this.exitSession();
      } else {
        document.body?.classList?.add("edm-batch-on");
        this.injectBoxes(session);
      }
    }
    if (this.session?.kind === "queue") {
      const bar = this.ensureQueueBar();
      bar?.classList?.add("on");
    } else {
      document.querySelector(".edm-queue-bar")?.classList?.remove("on");
    }
    for (const head of this.heads.values()) this.updateHead(head);
    if (this.session?.kind === "queue") this.updateQueueBar();
    this.syncBoxes();
    this.closeOrphanMenus();
  }
  injectBoxes(session) {
    const selector = session.kind === "queue" ? SEL_QUEUE_ROW : SEL_BROWSE_ROW;
    const roots = session.kind === "queue" ? [session.container || document] : [session.container];
    for (const root of roots) {
      if (!root) continue;
      for (const row of root.querySelectorAll(selector)) {
        if (row.closest?.(".batch-drawer")) continue;
        if (row.closest?.(".edm-list-head") || row.closest?.(".edm-queue-bar")) continue;
        const id = String(row.getAttribute("data-song-id") || "");
        if (!id) continue;
        const existing = row.querySelector(`[${PICK_ATTR}]`);
        if (existing) {
          if (!row.classList.contains("edm-pick-row")) row.classList.add("edm-pick-row");
          continue;
        }
        this.injectBox(row, id);
      }
    }
  }
  injectBox(row, id) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "edm-pick";
    btn.setAttribute(PICK_ATTR, "1");
    btn.setAttribute("aria-label", "选择这首歌");
    btn.setAttribute("aria-pressed", "false");
    btn.innerHTML = CHECK_SVG;
    const stop = (e2) => {
      e2.stopPropagation();
      e2.preventDefault();
    };
    btn.addEventListener("pointerdown", stop, true);
    btn.addEventListener("mousedown", stop, true);
    btn.addEventListener("dblclick", stop, true);
    btn.addEventListener("contextmenu", stop, true);
    btn.addEventListener(
      "click",
      (e2) => {
        stop(e2);
        this.toggle(id);
      },
      true
    );
    row.classList.add("edm-pick-row");
    row.appendChild(btn);
    const key = this.session?.aliasToId?.get(id) || id;
    const on2 = this.session?.selected?.has(key);
    btn.classList.toggle("on", on2);
    btn.setAttribute("aria-pressed", on2 ? "true" : "false");
  }
  toggle(id) {
    const session = this.session;
    if (!session) return;
    const raw = String(id ?? "");
    if (!raw) return;
    const key = session.aliasToId?.get(raw) || raw;
    if (session.selected.has(key)) session.selected.delete(key);
    else session.selected.add(key);
    this.syncBoxes();
    for (const head of this.heads.values()) this.updateHead(head);
    if (session.kind === "queue") this.updateQueueBar();
  }
  selectAll() {
    const session = this.session;
    if (!session) return;
    const scope = [...session.scopeIds];
    if (!scope.length) return;
    const allSelected = scope.every((id) => session.selected.has(id));
    if (allSelected) for (const id of scope) session.selected.delete(id);
    else for (const id of scope) session.selected.add(id);
    this.syncBoxes();
    for (const head of this.heads.values()) this.updateHead(head);
    if (session.kind === "queue") this.updateQueueBar();
  }
  syncBoxes() {
    const session = this.session;
    for (const btn of document.querySelectorAll(`[${PICK_ATTR}]`)) {
      const row = btn.parentElement;
      const rawId = String(row?.getAttribute?.("data-song-id") ?? "");
      const id = session?.aliasToId?.get(rawId) || rawId;
      const on2 = Boolean(session && session.selected.has(id));
      btn.classList.toggle("on", on2);
      btn.setAttribute("aria-pressed", on2 ? "true" : "false");
    }
  }
  /** 更新一个列表头：三态框 / 计数 / 下载按钮 / 是否处于批量态 */
  updateHead(head) {
    if (!head) return;
    const controls = head.querySelector(".edm-list-controls") || head;
    const active = Boolean(this.session?.kind === "list" && head.closest(".song-list-container") === this.session.container);
    head.classList.toggle("on", active);
    if (!active) return;
    const session = this.session;
    this.applyBarControls(controls, session);
  }
  updateQueueBar() {
    const bar = document.querySelector(".edm-queue-bar");
    const session = this.session;
    if (!bar || !session || session.kind !== "queue") return;
    this.applyBarControls(bar, session);
  }
  applyBarControls(root, session) {
    const scope = [...session.scopeIds];
    const total2 = scope.length;
    const picked = session ? scope.filter((id) => session.selected.has(id)).length : 0;
    const state = total2 === 0 || picked === 0 ? "none" : picked === total2 ? "all" : "some";
    const box = root.querySelector('[data-act="all"], .edm-all-box');
    if (box) {
      box.classList.toggle("on", state === "all");
      box.classList.toggle("part", state === "some");
      box.setAttribute("aria-checked", state === "all" ? "true" : state === "some" ? "mixed" : "false");
      box.innerHTML = state === "all" ? CHECK_SVG : state === "some" ? DASH_SVG : "";
    }
    const countEl = root.querySelector(".edm-batch-count");
    if (countEl) {
      countEl.textContent = this.busy ? "处理中…" : state === "none" || !total2 ? "未选择" : `已选 ${picked} / ${total2}`;
    }
    const dl = root.querySelector('[data-act="download"], .edm-global-dl');
    if (dl) {
      dl.disabled = this.busy || picked === 0;
      dl.textContent = this.busy ? "处理中…" : picked ? `下载（${picked}）` : "下载";
    }
    const toggle = root.querySelector('[data-act="toggle"]');
    if (toggle) toggle.classList.toggle("active", true);
  }
  closeOrphanMenus() {
    if (this.menu && !this.menu.classList.contains("on")) this.menuSong = null;
  }
  /** 下载选中：走现有批量弹窗（默认音质 / 目录沿用上次选择，自动降级由下载器处理） */
  async downloadSelected() {
    const session = this.session;
    if (this.busy || !session || session.selected.size === 0) return;
    const songs = [];
    const seen = /* @__PURE__ */ new Set();
    let liveById = null;
    const resolveLive = () => {
      if (liveById) return liveById;
      liveById = /* @__PURE__ */ new Map();
      try {
        for (const [k, v] of collectInstanceSongs(this.ctx).byId || []) liveById.set(k, v);
      } catch {
      }
      try {
        for (const cand of this.collectQueueCandidates()) {
          for (const s of cand.songs || []) {
            const id = s?.id != null ? String(s.id) : "";
            if (id && !liveById.has(id)) liveById.set(id, s);
          }
        }
      } catch {
      }
      return liveById;
    };
    for (const id of session.selected) {
      if (session.kind !== "queue" && session.scopeIds.size && !session.scopeIds.has(id)) continue;
      let song = session.songsById.get(id);
      if (!song) song = resolveLive().get(id);
      if (song && !seen.has(id)) {
        seen.add(id);
        songs.push(song);
      }
    }
    if (!songs.length) {
      this.ctx.toast?.warning?.("没有读到所选歌曲的数据，请刷新页面或重新勾选后再试");
      return;
    }
    if (songs.length < session.selected.size) {
      this.ctx.toast?.info?.(`已识别 ${songs.length} 首（共选 ${session.selected.size} 首）`);
    }
    this.busy = true;
    this.syncBusy();
    try {
      const count = songs.length;
      const scopeLabel = `已选 ${count} 首`;
      this.busy = false;
      this.exitSession();
      await this.actions.openBatchDialog?.(songs, scopeLabel);
    } catch (error) {
      this.ctx.toast?.danger?.(`打开下载弹窗失败：${error?.message || "未知原因"}`);
    } finally {
      this.busy = false;
      this.syncBusy();
    }
  }
  syncBusy() {
    for (const head of this.heads.values()) this.updateHead(head);
    if (this.session?.kind === "queue") this.updateQueueBar();
  }
  // ================= 播放队列：右键单曲下载 =================
  /**
   * 用 contextmenu 事件：浏览器按系统「主/次键」设置派发。Windows 里开启「交换主次鼠标键」
   * （左手鼠标）后，主键按下去就会触发 contextmenu；这里刻意不判断 e.button。
   */
  onContextMenu(e2) {
    if (this.session) return;
    const row = e2.target?.closest?.(SEL_QUEUE_ROW);
    if (!row) return;
    const id = String(row.getAttribute("data-song-id") || "");
    if (!id) return;
    let info = { byId: /* @__PURE__ */ new Map(), lists: [] };
    try {
      info = collectInstanceSongs(this.ctx);
    } catch {
    }
    let song = info.byId?.get(id);
    if (!song) {
      const q = (info.lists || []).find((it) => it.kind === "queue");
      song = (q?.songs || []).find((s) => String(s?.id ?? "") === id);
    }
    if (!song) return;
    e2.preventDefault();
    e2.stopPropagation();
    this.openQueueMenu(e2.clientX || 0, e2.clientY || 0, song);
  }
  ensureQueueMenu() {
    if (this.menu) return this.menu;
    const menu = document.createElement("div");
    menu.id = "edm-queue-menu";
    menu.className = "edm-queue-menu";
    menu.setAttribute("role", "menu");
    menu.innerHTML = '<button type="button" class="edm-queue-menu-item" data-act="download" role="menuitem">下载这首歌</button>';
    menu.addEventListener("click", (e2) => {
      const btn = e2.target?.closest?.("[data-act]");
      if (!btn) return;
      e2.preventDefault();
      e2.stopPropagation();
      const song = this.menuSong;
      this.closeQueueMenu();
      if (song) void this.actions.openDownloadDialog?.(song);
    });
    document.body.appendChild(menu);
    this.menu = menu;
    return menu;
  }
  openQueueMenu(x, y, song) {
    const menu = this.ensureQueueMenu();
    this.menuSong = song;
    menu.classList.add("on");
    menu.style.left = `${Math.round(x)}px`;
    menu.style.top = `${Math.round(y)}px`;
    const rect = menu.getBoundingClientRect?.();
    if (rect && rect.width) {
      const maxX = (window.innerWidth || 0) - rect.width - 8;
      const maxY = (window.innerHeight || 0) - rect.height - 8;
      if (x > maxX) menu.style.left = `${Math.max(8, maxX)}px`;
      if (y > maxY) menu.style.top = `${Math.max(8, maxY)}px`;
    }
  }
  closeQueueMenu() {
    this.menu?.classList?.remove("on");
    this.menuSong = null;
  }
  onDocPointer(e2) {
    if (!this.menu?.classList?.contains("on")) return;
    if (this.menu.contains?.(e2.target)) return;
    this.closeQueueMenu();
  }
};
function normalizeCandidateTitle(value) {
  return String(value || "").replace(/\s+/g, "").toLowerCase();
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
      /** 最小化：窗口藏起来，分析继续；分析结束自动重新弹出；完成后最小化则保留结果 */
      minimized: false,
      /** 正在/最近分析的对象（最小化条上显示） */
      targetLabel: "",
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
      const page2 = ref(0);
      const pageSize = 30;
      const keyword = ref("");
      const dirLabel = ref("");
      const storeStats = ref({ total: 0, bytes: 0, invalid: 0 });
      const busy = ref(false);
      const matching = ref({});
      let unsubscribe = null;
      let refreshTimer = null;
      const loadDir = async () => {
        const dir = await directories.resolveTarget();
        dirLabel.value = dir ? `${dir.name || "已授权目录"}${dir.displayPath ? ` · ${dir.displayPath}` : ""}` : "";
      };
      const loadLibrary = async () => {
        try {
          const kw = keyword.value.trim();
          if (kw) {
            const all = await store.list({ offset: 0, limit: 2e3, keyword: "" });
            const hit = all.rows.filter((row) => matchKeyword(row, kw));
            const start = page2.value * pageSize;
            library.value = { rows: hit.slice(start, start + pageSize), total: hit.length };
          } else {
            const res = await store.list({ offset: page2.value * pageSize, limit: pageSize, keyword: "" });
            library.value = { rows: res.rows, total: res.total };
          }
          storeStats.value = await store.stats();
        } catch (error) {
          console.warn("[echo-download] 读取索引失败", error?.message || error);
        }
      };
      const refreshAll = async () => {
        await Promise.all([loadDir(), loadLibrary()]);
      };
      let statsTimer = null;
      let lastCompleted = -1;
      const refreshCounts = async () => {
        try {
          storeStats.value = await store.stats();
        } catch (error) {
          console.warn("[echo-download] 刷新索引统计失败", error?.message || error);
        }
      };
      onMounted(() => {
        const initial = manager.stats();
        lastCompleted = initial.completed;
        unsubscribe = manager.subscribe((snapshot, s) => {
          jobs.value = snapshot;
          stats.value = s;
          if (s.completed !== lastCompleted) {
            lastCompleted = s.completed;
            if (statsTimer) clearTimeout(statsTimer);
            statsTimer = setTimeout(async () => {
              statsTimer = null;
              await refreshCounts();
              if (tab.value === "library") await loadLibrary();
            }, 250);
          } else if (tab.value === "library") {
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
        if (statsTimer) clearTimeout(statsTimer);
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
        page2.value = 0;
        await loadLibrary();
      };
      const changePage = async (delta) => {
        const maxPage = Math.max(0, Math.ceil(library.value.total / pageSize) - 1);
        const next = Math.min(maxPage, Math.max(0, page2.value + delta));
        if (next === page2.value) return;
        page2.value = next;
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
      const isRowControl = (target) => Boolean(target?.closest?.("button, a, input, select, textarea, [role='button'], [contenteditable='true']"));
      const onLibraryRowDblClick = (event, row) => {
        if (isRowControl(event?.target)) return;
        try {
          window.getSelection?.()?.removeAllRanges?.();
        } catch {
        }
        void actions.playRow(row);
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
      const matchRow = async (row) => {
        const fp = row?.fp;
        if (!fp || matching.value[fp]) return;
        matching.value = { ...matching.value, [fp]: true };
        try {
          const res = await actions.matchRow(row);
          if (res) await loadLibrary();
        } catch (error) {
          ui.toast = error?.message || "在线匹配失败";
        } finally {
          const next = { ...matching.value };
          delete next[fp];
          matching.value = next;
        }
      };
      const renderLibraryRow = (row) => {
        const m = row.match || null;
        const title = m?.title || row.title || "未知歌曲";
        const artist = m?.artist || row.artist || "未知歌手";
        const album = m?.album || row.album || "";
        const isMatching = Boolean(matching.value[row.fp]);
        return h(
          "div",
          {
            class: "edm-row is-library",
            key: `${row.fp}|${row.quality}`,
            title: "双击播放",
            onDblclick: (event) => onLibraryRowDblClick(event, row),
            // 双击时不要顺带把行里的文字选中（第二次按下就拦掉默认选区）
            onMousedown: (event) => {
              if (event.detail >= 2 && !isRowControl(event.target)) event.preventDefault();
            }
          },
          [
            h("div", { class: ["edm-thumb", m?.coverUrl ? "has-cover" : ""] }, [
              m?.coverUrl ? h("img", {
                class: "edm-cover",
                src: m.coverUrl,
                alt: "",
                loading: "lazy",
                onError: (event) => {
                  event.target.style.visibility = "hidden";
                }
              }) : null,
              h("span", { class: "edm-thumb-text" }, QUALITY_BY_ID[row.quality]?.short || "♪")
            ]),
            h("div", { class: "edm-main" }, [
              h("div", { class: "edm-titleline" }, [
                h("span", { class: "edm-title" }, title),
                h("span", { class: "edm-chip" }, QUALITY_BY_ID[row.quality]?.label || row.quality || "—"),
                m ? h("span", { class: "edm-badge tone-info", title: "在线匹配：歌手 / 专辑 / 封面 / 歌词" }, m.lyric ? "已匹配 · 歌词" : "已匹配") : null,
                row.status === "invalid" ? h("span", { class: "edm-badge tone-danger" }, "文件失效") : null
              ]),
              h(
                "div",
                { class: "edm-meta", title: row.rel_path },
                [artist, album, formatBytes(row.bytes), row.rel_path || ""].filter(Boolean).join(" · ")
              )
            ]),
            h("div", { class: "edm-side" }, [h("div", { class: "edm-pct" }, formatDuration(row.duration))]),
            h("div", { class: "edm-ops" }, [
              h("button", { class: "edm-btn", onClick: () => actions.playRow(row) }, "播放"),
              h("button", { class: "edm-btn ghost", disabled: isMatching, onClick: () => matchRow(row) }, isMatching ? "匹配中…" : "匹配信息"),
              h("button", { class: "edm-btn ghost", onClick: () => actions.analyzeRow(row) }, "音质检测"),
              h("button", { class: "edm-btn ghost", onClick: () => actions.compareRow(row) }, "对比"),
              h("button", { class: "edm-btn ghost", onClick: () => redownload(row) }, "重新下载"),
              h("button", { class: "edm-btn ghost danger", onClick: () => actions.openRowDelete(row) }, "删除")
            ])
          ]
        );
      };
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
                onInput: (e2) => {
                  keyword.value = e2.target.value;
                  page2.value = 0;
                  void loadLibrary();
                },
                onKeydown: (e2) => {
                  if (e2.key === "Enter") void doSearch();
                }
              }),
              h("button", { class: "edm-btn", onClick: doSearch }, "搜索")
            ]) : h("button", { class: "edm-btn ghost", onClick: () => manager.clearFinished() }, "清空列表")
          ]),
          h("div", { class: "edm-list" }, [
            tab.value === "active" ? activeJobs.value.length ? activeJobs.value.map(renderRow) : empty("暂无下载任务", "在歌曲上右键选择「下载到本地」，或在设置中开启「播放时自动下载」") : library.value.rows.length ? library.value.rows.map(renderLibraryRow) : empty("索引为空", "下载完成的歌曲会出现在这里，用于去重与失效检测")
          ]),
          tab.value === "library" && library.value.total > pageSize ? h("div", { class: "edm-pager" }, [
            h("button", { class: "edm-btn ghost", disabled: page2.value === 0, onClick: () => changePage(-1) }, "上一页"),
            h("span", {}, `${page2.value + 1} / ${Math.max(1, Math.ceil(library.value.total / pageSize))}`),
            h("button", {
              class: "edm-btn ghost",
              disabled: (page2.value + 1) * pageSize >= library.value.total,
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
      const sample2 = ref("");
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
        sample2.value = buildRelativePath(fake, {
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
        onChange: (e2) => onChange(e2.target.value)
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
              onInput: (e2) => {
                draft.value.folderTemplate = e2.target.value;
                refreshSample();
              },
              onChange: (e2) => void persist({ folderTemplate: e2.target.value.trim() })
            })
          ),
          row(
            "文件名模板",
            "不含扩展名。可用变量：{title} {artist} {album} {quality} {duration}",
            h("input", {
              class: "edm-input",
              value: draft.value.nameTemplate,
              onInput: (e2) => {
                draft.value.nameTemplate = e2.target.value;
                refreshSample();
              },
              onChange: (e2) => void persist({ nameTemplate: e2.target.value.trim() || "{artist} - {title}" })
            }),
            h("div", { class: "edm-preview" }, `预览：${sample2.value}`)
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
  const { ui, actions, resolver, directories, settingsStore } = deps;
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
            const lastQ = String(settingsStore?.get?.().lastQuality || "");
            const fromLast = lastQ ? d.qualities.find((q) => q.id === lastQ && q.exists !== false) : null;
            const preferred = fromLast || d.qualities.find((q) => q.exists !== false);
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
        return h("div", { class: "edm-overlay", onClick: (e2) => e2.target === e2.currentTarget && close() }, [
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
function createSpectrumDialog({
  ctx,
  ui,
  analyzer,
  onAnalyze,
  onClose,
  onCancel,
  onMinimize,
  onExpand,
  onReanalyze,
  onExportImage,
  onExportCompare
}) {
  const vue = getVue();
  const { defineComponent } = vue;
  const d = ui.spectrum;
  const close = () => {
    if (onClose) {
      onClose();
      return;
    }
    if (d.loading) {
      onCancel?.();
      return;
    }
    d.open = false;
    d.result = null;
    d.error = "";
    d.progress = "";
    d.view = "bars";
    d.compare = { ready: false, imageUrl: "", versions: [], error: "" };
  };
  const minimize = () => onMinimize?.();
  const expand = () => onExpand?.();
  const reanalyze = () => {
    if (onReanalyze) onReanalyze();
    else void onAnalyze?.(d.mode);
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
        `播放链路（新→旧）：${result.trail.slice(0, 4).map((t2) => `${t2.stage || "?"}→${t2.quality || "?"}`).join("  ")}`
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
        if (!d.open) {
          if (!d.minimized) return null;
          const label = d.targetLabel || "当前曲目";
          const doneCompare = d.mode === "compare" && d.compare?.ready;
          const status = d.loading ? d.progress || "正在分析…" : doneCompare ? "对比完成" : "核验完成";
          return h("div", { class: "edm-mini-pill" }, [
            h("span", { class: "edm-mini-dot" + (d.loading ? " busy" : "") }),
            h("span", { class: "edm-mini-text", title: label }, `${status} · ${label}`),
            h("button", { class: "edm-btn tiny ghost", onClick: expand }, "展开"),
            d.loading ? h("button", { class: "edm-btn tiny ghost", onClick: () => onCancel?.() }, "取消") : !doneCompare ? h("button", { class: "edm-btn tiny ghost", onClick: reanalyze }, "重新分析") : null,
            h("button", { class: "edm-btn tiny ghost", title: "关闭", onClick: close }, "✕")
          ]);
        }
        const isCompare = d.mode === "compare";
        const result = d.result;
        const bars = result?.bands?.filter((b) => Number.isFinite(b.db)) ?? [];
        const minDb = bars.length ? Math.min(...bars.map((b) => b.db)) - 2 : -80;
        const maxDb = bars.length ? Math.max(...bars.map((b) => b.db)) + 2 : 0;
        const verdict = result?.verdict;
        const isMap = d.view === "map" && hasImage();
        return h("div", { class: "edm-overlay", onClick: (e2) => e2.target === e2.currentTarget && close() }, [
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
              h("div", { class: "edm-dialog-head-ops" }, [
                d.loading || result || d.compare?.ready ? h(
                  "button",
                  { class: "edm-btn ghost tiny", title: "最小化（分析继续，结束后自动弹出）", onClick: minimize },
                  "最小化"
                ) : null,
                h("button", { class: "edm-btn ghost tiny", title: "关闭", onClick: close }, "✕")
              ])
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
                !d.loading ? h("button", { class: "edm-btn ghost", title: "对当前播放的曲目重新分析", onClick: reanalyze }, "重新分析") : null,
                isCompare && d.compare?.versions?.length ? h("button", { class: "edm-btn ghost", onClick: () => onExportCompare?.(d.compare, result?.track?.title) }, "导出 CSV") : result?.imageUrl ? h("button", { class: "edm-btn ghost", onClick: () => onExportImage?.(result, result.track?.title) }, "导出图片") : null,
                d.loading ? h("button", { class: "edm-btn ghost", onClick: close }, "取消") : h("button", { class: "edm-btn ghost", onClick: close }, "关闭")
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
function toCsv(header2, rows) {
  const esc = (v) => {
    const text = String(v ?? "");
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [header2.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
}
function saveCsv(filename, header2, rows) {
  const blob = new Blob([`\uFEFF${toCsv(header2, rows)}`], { type: "text/csv;charset=utf-8" });
  triggerDownload(filename, URL.createObjectURL(blob), true);
}
function safeName(text, fallback = "export") {
  const base = String(text || "").replace(/[\\:*?"<>|]/g, "_").trim();
  return base || fallback;
}

// src/spectrumActions.js
function localPathFromTrack(track) {
  if (!track || typeof track !== "object") return "";
  const direct = String(track.filePath || track.localPath || "").trim();
  const url = String(track.audioUrl || "").trim();
  const isFileUrl = url.slice(0, 7).toLowerCase() === "file://";
  let raw = direct || (isFileUrl ? url.slice(7) : "");
  if (!raw) return "";
  try {
    raw = decodeURIComponent(raw);
  } catch {
  }
  if (raw.charAt(0) === "/" && raw.charAt(2) === ":") raw = raw.slice(1);
  return raw.split("/").join("\\");
}
function pathKey(value) {
  return String(value || "").trim().replace(/\//g, "\\").replace(/\\+/g, "\\").toLowerCase();
}
function createSpectrumActions({ ctx, ui, store, directories, analyzer, matcher }) {
  const readCurrentTrack = () => {
    const raw = ctx.player?.currentTrack;
    const value = raw && typeof raw === "object" && "value" in raw ? raw.value : raw;
    return value && typeof value === "object" ? value : null;
  };
  const localPlaybacks = /* @__PURE__ */ new Map();
  const rememberLocalPlayback = (hash, path, row) => {
    const entry = { hash, path, row };
    if (hash) localPlaybacks.set(hash, entry);
    if (path) localPlaybacks.set(pathKey(path), entry);
  };
  const findStoredByPath = async (absPath) => {
    const target = pathKey(absPath);
    if (!target) return null;
    const cache = store?.cache;
    if (!cache || typeof cache.forEach !== "function") return null;
    for (const [fp, bucket] of cache) {
      const records = bucket && typeof bucket.values === "function" ? [...bucket.values()] : [];
      for (const rec of records) {
        if (!rec?.relPath) continue;
        const dir = directories.findAvailable(rec.directoryId);
        const abs = dir ? directories.absolutePathOf(dir, rec.relPath) : "";
        if (!abs || pathKey(abs) !== target) continue;
        let row = null;
        try {
          row = await store.get(fp, rec.quality);
        } catch {
          row = null;
        }
        return { fp, rec, row };
      }
    }
    return null;
  };
  const resolveCurrentTrack = async () => {
    const raw = readCurrentTrack();
    if (!raw) return null;
    const base = normalizeTrack(raw);
    if (!base) return null;
    let hit = null;
    for (const key of [raw.hash, raw.id, base.hash]) {
      const k = String(key ?? "");
      if (k && localPlaybacks.has(k)) {
        hit = localPlaybacks.get(k);
        break;
      }
    }
    let path = localPathFromTrack(raw) || hit?.path || String(base.filePath || "");
    if (!hit && path) hit = localPlaybacks.get(pathKey(path)) || null;
    let row = hit?.row || null;
    let found = null;
    if (path && !row) {
      found = await findStoredByPath(path);
      if (found?.row) row = found.row;
    }
    if (!found && !path && (row?.rel_path || raw.edmRelPath)) {
      const dir = directories.findAvailable(row?.directory_id || "");
      const rel = row?.rel_path || raw.edmRelPath || "";
      if (dir && rel) path = directories.absolutePathOf(dir, rel);
    }
    const cleanHash = (value) => {
      const h2 = String(value || "").trim().toLowerCase();
      return /^[0-9a-f]{32}$/.test(h2) ? h2 : "";
    };
    const cleanId = (value) => {
      const x = String(value ?? "").trim();
      return x && x !== "0" && x !== "null" && x !== "undefined" ? x : "";
    };
    const sourceHash = cleanHash(row?.hash) || cleanHash(raw.edmSourceHash) || cleanHash(base.edmSourceHash) || "";
    const mixSongId = cleanId(row?.mix_song_id) || cleanId(raw.edmMixSongId) || cleanId(base.edmMixSongId) || cleanId(base.mixSongId) || null;
    const albumAudioId = cleanId(row?.album_audio_id) || cleanId(raw.edmAlbumAudioId) || cleanId(base.edmAlbumAudioId) || cleanId(base.albumAudioId) || mixSongId || null;
    const albumId = cleanId(row?.album_id) || cleanId(raw.edmAlbumId) || cleanId(base.edmAlbumId) || cleanId(base.albumId) || null;
    const localDownloaded = Boolean(row || found || raw.edmSourceHash || raw.edmQuality || hit);
    return {
      ...base,
      // 在线取流用原曲 hash（绝不能把 local:xxx 交给在线接口，否则必然 502）
      hash: sourceHash || base.hash,
      localHash: String(raw.hash ?? raw.id ?? base.hash ?? ""),
      mixSongId,
      albumAudioId,
      albumId,
      quality: row?.quality || raw.edmQuality || "",
      localQuality: row?.quality || raw.edmQuality || "",
      localRelPath: row?.rel_path || raw.edmRelPath || base.edmRelPath || "",
      localFp: found?.fp || "",
      localDownloaded,
      filePath: path,
      audioUrl: String(raw.audioUrl || base.audioUrl || ""),
      source: base.source || raw.source || "",
      localTrack: Boolean(path || base.localTrack || localDownloaded),
      title: base.title || row?.title || "未知歌曲",
      artist: base.artist || row?.artist || "未知歌手",
      album: base.album || row?.album || "",
      duration: Number(base.duration || row?.duration || 0)
    };
  };
  const fingerprintForCompare = async (track) => {
    const fp = track ? fingerprintOf(track) : "";
    if (fp && store.getMany(fp).length) return fp;
    if (track?.localFp) return track.localFp;
    const path = localPathFromTrack(track) || String(track?.filePath || "");
    if (path) {
      const found = await findStoredByPath(path);
      if (found?.fp) return found.fp;
    }
    return fp;
  };
  let runSeq = 0;
  let activeRun = null;
  const abortError3 = () => {
    const error = new Error("分析已取消");
    error.code = "ABORTED";
    return error;
  };
  const throwIfAborted2 = (signal) => {
    if (signal?.aborted) throw abortError3();
  };
  const killActiveRun = () => {
    const run = activeRun;
    activeRun = null;
    try {
      run?.ctrl?.abort();
    } catch {
    }
    return run;
  };
  const launchSpectrum = async ({ mode: mode2, label, task, apply }) => {
    const previous = killActiveRun();
    if (previous?.promise) {
      try {
        await previous.promise;
      } catch {
      }
    }
    const ctrl = new AbortController();
    const run = { id: ++runSeq, ctrl, promise: null };
    activeRun = run;
    const s = ui.spectrum;
    s.open = true;
    s.minimized = false;
    s.mode = mode2;
    s.loading = true;
    s.error = "";
    s.progress = "准备中…";
    s.targetLabel = label || "";
    if (mode2 === "compare") s.compare = { ready: false, imageUrl: "", versions: [], error: "" };
    else s.result = null;
    const current = () => run.id === runSeq && !ctrl.signal.aborted;
    const work = (async () => {
      try {
        throwIfAborted2(ctrl.signal);
        const value = await task(ctrl.signal);
        if (!current()) return;
        apply(value);
      } catch (error) {
        if (!current() || error?.code === "ABORTED") return;
        s.error = error?.message || "分析失败";
      } finally {
        if (activeRun === run) activeRun = null;
        if (current()) {
          s.loading = false;
          s.progress = "";
          if (s.minimized) {
            s.minimized = false;
            s.open = true;
          }
        }
      }
    })();
    run.promise = work;
    return work;
  };
  const runCompare = async (track, exactFp) => {
    const fp = exactFp || (track ? fingerprintOf(track) : "");
    await launchSpectrum({
      mode: "compare",
      label: track?.title || "多版本对比",
      task: async (signal) => {
        const records = fp ? store.getMany(fp).filter((rec) => (rec.relPath || rec.rel_path) && rec.status !== "invalid") : [];
        if (records.length < 2) {
          throw new Error(
            records.length === 1 ? "这首歌本地只有一个音质，无法对比。先用不同音质各下载一次再来。" : "这首歌在本地的记录不足两个：请先用不同音质各下载一次。"
          );
        }
        return analyzer.compareRecords(
          records,
          (message) => {
            if (!signal.aborted) ui.spectrum.progress = message || "分析中…";
          },
          { signal }
        );
      },
      apply: (result) => {
        ui.spectrum.compare = {
          ready: true,
          imageUrl: result.imageUrl,
          versions: result.versions,
          alignLoudness: result.alignLoudness,
          error: ""
        };
      }
    });
  };
  const runSpectrum = async (mode2, options = {}) => {
    const target = mode2 || ui.spectrum.mode || "best";
    ui.spectrum.mode = target;
    const track = options.track || await resolveCurrentTrack();
    if (!track) {
      ui.spectrum.open = true;
      ui.spectrum.minimized = false;
      ui.spectrum.loading = false;
      ui.spectrum.error = "没有正在播放的歌曲";
      return;
    }
    if (target === "compare") return runCompare(track, options.fp || await fingerprintForCompare(track));
    return launchSpectrum({
      mode: target,
      label: track.title || "当前曲目",
      task: (signal) => analyzer.analyze(
        track,
        ({ done, total: total2, band }) => {
          if (!signal.aborted) ui.spectrum.progress = `分析中 ${done}/${total2}${band ? ` · ${band}` : ""}`;
        },
        { mode: target, input: options.input, signal }
      ),
      apply: (result) => {
        ui.spectrum.result = result;
        ui.spectrum.view = "bars";
      }
    });
  };
  const analyzeRow = async (row) => {
    ui.spectrum.mode = "local";
    ui.spectrum.open = true;
    ui.spectrum.minimized = false;
    ui.spectrum.view = "bars";
    const fail = (message) => {
      ui.spectrum.loading = false;
      ui.spectrum.result = null;
      ui.spectrum.progress = "";
      ui.spectrum.error = message;
    };
    const dir = directories.findAvailable(row?.directory_id);
    const abs = dir && row?.rel_path ? directories.absolutePathOf(dir, row.rel_path) : "";
    if (!abs) {
      fail("找不到这条记录的保存位置：目录授权可能已失效，请重新授权目录后再试。");
      return;
    }
    const size = await fileSize(ctx, abs);
    if (!size) {
      fail(`文件已不存在：${row.rel_path}。可能被移动或删除了，可以点「重新下载」重新获取。`);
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
  const playRow = async (row) => {
    const dir = directories.findAvailable(row?.directory_id);
    const abs = dir && row?.rel_path ? directories.absolutePathOf(dir, row.rel_path) : "";
    if (!abs) {
      ui.toast = "找不到这条记录的保存位置：目录授权可能已失效，请重新授权目录后再试。";
      return false;
    }
    try {
      const st = await ctx.fs.stat({ kind: "directory-file", directoryId: dir.id, relativePath: row.rel_path });
      const size = Number(st?.size ?? -1);
      if (size === 0) throw new Error("EMPTY");
    } catch (error) {
      if (error?.message === "EMPTY" || error?.code === "FILE_MISSING" || error?.code === "ENOENT") {
        ui.toast = `文件已不存在：${row.rel_path}。可能被移动或删除了，可以点「重新下载」重新获取。`;
        return false;
      }
    }
    if (!ctx.fs?.getFileUrl) {
      ui.toast = "当前宿主不支持把本地文件交给播放器。";
      return false;
    }
    const urlRes = await ctx.fs.getFileUrl(abs);
    const audioUrl = urlRes?.url || urlRes?.value?.url || "";
    if (!urlRes?.ok || !audioUrl) {
      ui.toast = `无法生成可播放地址：${urlRes?.error?.message || "未知原因"}`;
      return false;
    }
    let match = null;
    if (matcher) {
      try {
        match = await matcher.matchRow(row, { timeoutMs: 3e3 });
      } catch {
        match = null;
      }
    }
    const info = match || row.match || null;
    let key = 2166136261;
    for (let i = 0; i < abs.length; i += 1) {
      key ^= abs.charCodeAt(i);
      key = Math.imul(key, 16777619);
    }
    const hash = `local:${(key >>> 0).toString(36)}`;
    rememberLocalPlayback(hash, abs, row);
    const song = {
      id: hash,
      hash,
      originalHash: hash,
      // 原曲身份：播放页点「音质核验」时据此解析在线音源 / 找回本地下载记录
      edmSourceHash: row.hash || "",
      edmMixSongId: row.mix_song_id || row.album_audio_id || "",
      edmAlbumAudioId: row.album_audio_id || "",
      edmAlbumId: row.album_id || "",
      edmQuality: row.quality || "",
      edmRelPath: row.rel_path || "",
      title: info?.title || row.title || "",
      name: info?.title || row.title || "",
      artist: info?.artist || row.artist || "",
      album: info?.album || row.album || "",
      albumName: info?.album || row.album || "",
      duration: Math.round(Number(info?.duration || row.duration || 0)),
      cover: info?.cover || "",
      coverUrl: info?.coverUrl || "",
      audioUrl,
      source: "local-media",
      filePath: abs,
      localTrack: true
    };
    matcher?.rememberLyric(hash, abs, info?.lyric || "");
    const player = ctx.player;
    const playlist = ctx.playlist;
    let played = false;
    if (typeof playlist?.playSong === "function") {
      try {
        played = await playlist.playSong(song) !== false;
      } catch (error) {
        console.warn("[echo-download] 追加到当前队列失败，尝试其它播放方式", error?.message || error);
        played = false;
      }
    }
    if (!played && typeof player?.playSong === "function") {
      try {
        played = await player.playSong(song) !== false;
      } catch (error) {
        console.warn("[echo-download] player.playSong 失败", error?.message || error);
        played = false;
      }
    }
    if (!played && typeof player?.replaceQueueAndPlay === "function") {
      await player.replaceQueueAndPlay([song], {
        requestedSong: song,
        queueId: "queue:downloaded",
        title: "已下载",
        subtitle: "",
        type: "manual",
        dynamic: false
      });
      played = true;
    } else if (!played && typeof player?.playTrack === "function") {
      await player.playTrack(song);
      played = true;
    }
    if (!played) {
      ui.toast = "当前宿主没有提供播放接口。";
      return false;
    }
    ui.toast = `播放：${song.title || row.rel_path}`;
    return true;
  };
  const matchRow = async (row) => {
    if (!matcher) {
      ui.toast = "在线匹配功能不可用";
      return null;
    }
    try {
      const match = await matcher.matchRow(row, { manual: true, force: true });
      if (!match) {
        const msg = `没有找到《${row?.title || "这首歌"}》的在线匹配，已保留本地信息`;
        ctx.toast?.warning?.(msg);
        ui.toast = msg;
        return null;
      }
      const extra = [match.artist, match.album].filter(Boolean).join(" · ");
      const okMsg = `已匹配：${match.title || row?.title || ""}${extra ? `（${extra}）` : ""}`;
      ctx.toast?.success?.(okMsg);
      ui.toast = okMsg;
      return match;
    } catch (error) {
      const msg = `在线匹配失败：${error?.message || "未知原因"}`;
      ctx.toast?.warning?.(msg);
      ui.toast = msg;
      return null;
    }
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
    const track = await resolveCurrentTrack();
    if (!track) {
      ctx.toast?.info?.("先播放一首歌，再点「音质核验」");
      return;
    }
    ui.spectrum.view = "bars";
    await runSpectrum(ui.spectrum.mode || "best");
  };
  const closeSpectrum = () => {
    if (ui.spectrum.loading) {
      cancelSpectrum();
      return;
    }
    const s = ui.spectrum;
    s.open = false;
    s.minimized = false;
    s.result = null;
    s.error = "";
    s.progress = "";
    s.view = "bars";
    s.compare = { ready: false, imageUrl: "", versions: [], error: "" };
  };
  const cancelSpectrum = () => {
    runSeq += 1;
    const run = killActiveRun();
    void run?.promise?.catch?.(() => {
    });
    const s = ui.spectrum;
    s.loading = false;
    s.progress = "";
    s.error = "";
    s.minimized = false;
    s.open = false;
    s.result = null;
    s.compare = { ready: false, imageUrl: "", versions: [], error: "" };
  };
  const minimizeSpectrum = () => {
    const s = ui.spectrum;
    if (!s.loading && !s.result && !s.compare?.ready) return;
    s.minimized = true;
    s.open = false;
  };
  const expandSpectrum = () => {
    ui.spectrum.minimized = false;
    ui.spectrum.open = true;
  };
  const reanalyzeSpectrum = async () => {
    const track = await resolveCurrentTrack();
    if (!track) {
      ctx.toast?.info?.("当前没有正在播放的歌曲");
      return;
    }
    const mode2 = ["best", "player", "local"].includes(ui.spectrum.mode) ? ui.spectrum.mode : "best";
    ui.spectrum.mode = mode2;
    await runSpectrum(mode2);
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
    closeSpectrum,
    cancelSpectrum,
    minimizeSpectrum,
    expandSpectrum,
    reanalyzeSpectrum,
    playRow,
    matchRow,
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

// src/localMatch.js
var pathKey2 = (p) => String(p || "").replace(/\\/g, "/").toLowerCase();
function createLocalMatcher({ ctx, ui, store, directories }) {
  const inFlight = /* @__PURE__ */ new Map();
  const lyricById = /* @__PURE__ */ new Map();
  const lyricByPath = /* @__PURE__ */ new Map();
  const rememberLyric = (songKey, absPath, lyric) => {
    if (!lyric) return;
    if (songKey) lyricById.set(String(songKey), lyric);
    if (absPath) lyricByPath.set(pathKey2(absPath), lyric);
  };
  const lyricForTrack = (track) => {
    if (!track) return "";
    const id = String(track.hash || track.id || "");
    if (id && lyricById.has(id)) return lyricById.get(id);
    const p = track.filePath || track.path || "";
    if (p && lyricByPath.has(pathKey2(p))) return lyricByPath.get(pathKey2(p));
    return "";
  };
  const absolutePathOfRow = (row) => {
    const dir = directories.findAvailable(row?.directory_id);
    return dir && row?.rel_path ? directories.absolutePathOf(dir, row.rel_path) : "";
  };
  const writeLrc = async (row, lyric) => {
    if (!lyric) return "";
    const dir = directories.findAvailable(row?.directory_id);
    if (!dir || !row?.rel_path) return "";
    const rel = `${String(row.rel_path).replace(/\.[^./\\]+$/, "")}.lrc`;
    try {
      const res = await ctx.fs.writeFile(
        { kind: "directory-file", directoryId: dir.id, relativePath: rel },
        new TextEncoder().encode(lyric),
        { overwrite: true }
      );
      return res?.ok ? rel : "";
    } catch {
      return "";
    }
  };
  const matchRow = async (row, { manual = false, force = false, timeoutMs = 0 } = {}) => {
    const fp = String(row?.fp || "");
    if (!fp) return null;
    const cached = store.getMatch(fp);
    if (!force && isMatchFresh(cached) && cached.lyric) {
      rememberLyric("", absolutePathOfRow(row), cached.lyric);
      return cached;
    }
    if (inFlight.has(fp)) {
      try {
        return await inFlight.get(fp);
      } catch (error) {
        if (manual) throw error;
        return null;
      }
    }
    const task = (async () => {
      const match = await matchOnline(
        ctx,
        {
          title: row.title,
          artist: row.artist,
          album: row.album,
          duration: row.duration,
          // 下载时记录的源 hash / 音频 id：歌词优先按它检索，避免拿到不同现场版的错位歌词
          hash: row.hash,
          albumAudioId: row.album_audio_id
        },
        { withLyric: true, timeoutMs: manual ? timeoutMs : timeoutMs || 3e3 }
      );
      if (!match) return null;
      const lyricPath = await writeLrc(row, match.lyric);
      const saved = await store.setMatch(fp, { ...match, lyricPath, matchedAt: Date.now() });
      rememberLyric("", absolutePathOfRow(row), saved.lyric);
      return saved;
    })();
    inFlight.set(fp, task);
    try {
      return await task;
    } catch (error) {
      if (manual) throw error;
      console.warn("[echo-download] 在线匹配失败", error?.message || error);
      return null;
    } finally {
      inFlight.delete(fp);
    }
  };
  const lyricResolverOptions = () => ({
    id: "echo-download-local-match",
    order: 60,
    match({ track }) {
      return Boolean(
        track && (track.localTrack || track.source === "local-media" || String(track.hash || "").startsWith("local:") || track.filePath)
      );
    },
    async resolve({ track }) {
      const lyric = lyricForTrack(track);
      return lyric ? { source: "酷狗", lyric } : null;
    }
  });
  const registerLyricResolver = () => {
    if (typeof ctx.lyrics?.registerResolver !== "function") return null;
    try {
      return ctx.lyrics.registerResolver(lyricResolverOptions());
    } catch (error) {
      console.warn("[echo-download] 注册歌词解析器失败", error?.message || error);
      return null;
    }
  };
  return {
    matchRow,
    rememberLyric,
    lyricForTrack,
    absolutePathOfRow,
    lyricResolverOptions,
    registerLyricResolver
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
        return h("div", { class: "edm-overlay", onClick: (e2) => e2.target === e2.currentTarget && close() }, [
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
                    onChange: (e2) => {
                      d.removeFile = Boolean(e2.target.checked);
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
        return h("div", { class: "edm-overlay", onClick: (e2) => e2.target === e2.currentTarget && close() }, [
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
  const matcher = createLocalMatcher({ ctx, ui, store, directories });
  matcher.registerLyricResolver();
  const spectrumActions = createSpectrumActions({ ctx, ui, store, directories, analyzer, matcher });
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
      const lastQ = String(settings.lastQuality || "");
      ui.dialog.selectedQuality = QUALITY_BY_ID[lastQ] ? lastQ : settings.priority?.[0] || "high";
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
      if (quality && QUALITY_BY_ID[quality]) await settingsStore.save({ lastQuality: quality });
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
      if (quality && QUALITY_BY_ID[quality]) await settingsStore.save({ lastQuality: quality });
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
  actions.openDownloadDialog = openDialog;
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
      onClose: spectrumActions.closeSpectrum,
      onCancel: spectrumActions.cancelSpectrum,
      onMinimize: spectrumActions.minimizeSpectrum,
      onExpand: spectrumActions.expandSpectrum,
      onReanalyze: spectrumActions.reanalyzeSpectrum,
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
  const globalBatch = new GlobalBatchOps({ ctx, ui, actions });
  try {
    globalBatch.start();
  } catch (error) {
    console.warn("[echo-download] 全局批量操作接入失败", error?.message || error);
  }
  ctx.dispose?.(() => {
    try {
      globalBatch.stop();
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
  runtime = { manager, store, directories, settingsStore, resolver, transcoder, ui, observer, batchBridge, globalBatch, inlineBatch: globalBatch, analyzer, actions, matcher };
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
