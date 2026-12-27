/**
 * 下载索引库（SQLite，宿主按插件 id 隔离）。
 *
 * 设计要点：
 * - 主键是 (fp, quality)：同一首歌可以同时存在多个音质版本（无损 + Hi-Res 并存），
 *   下载新音质时旧文件保留、新文件按 conflict=rename 自动加序号；
 * - 记录里保存目录授权 id + 相对路径（不存绝对路径，宿主也不给绝对路径）；
 * - 内存里保留 (fp → quality → 记录) 的映射，避免每次播放都查库。
 */

const SCHEMA = [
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
    `,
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
    `,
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
    `,
  },
];

/**
 * 宿主各版本对 SQLite 结果的包装不完全一致：
 * 文档是 {ok:true,rows}/{ok:true,row}，也可能直接给数组/行对象。
 * 这里统一收敛，避免索引"静默为空"。
 */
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
  if (res.ok === undefined && !("rows" in res)) return res;
  return null;
}

function assertOk(res, what) {
  if (res && res.ok === false) {
    throw new Error(res.error?.message || `${what}失败`);
  }
  return res;
}

const QUALITY_KEY = (quality) => String(quality ?? "").trim() || "unknown";

export class DownloadStore {
  constructor(ctx) {
    this.ctx = ctx;
    this.db = null;
    this.ready = false;
    // fp -> Map(quality -> 记录摘要)
    this.cache = new Map();
    /** fp -> 在线匹配结果（歌手 / 专辑 / 封面 / 歌词） */
    this.matchCache = new Map();
    this.countCache = 0;
  }

  async init() {
    const opened = await this.ctx.sqlite.open({ name: "downloads", migrations: SCHEMA });
    // 宿主在失败时可能返回 { ok:false, error } 而不是抛错，这里必须显式判定，
    // 否则后续 this.db.all 只是 "not a function"，会把整个下载链路带崩。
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
      const rows = rowsOf(await this.db.all(`SELECT fp, data FROM matches`, [], { limit: 5000 }));
      for (const row of rows) {
        if (!row?.fp || !row?.data) continue;
        try {
          const parsed = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
          if (parsed && typeof parsed === "object") this.matchCache.set(String(row.fp), parsed);
        } catch {
          /* 忽略损坏的单条匹配记录 */
        }
      }
    } catch (error) {
      // 旧库还没迁移出 matches 表等情况不应阻断下载索引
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
          /* 忽略 */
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
          [key, JSON.stringify(value), Date.now()],
        ),
        "保存匹配信息",
      );
    }
    return value;
  }

  async reloadCache() {
    if (!this.ready) return 0;
    this.cache.clear();
    let offset = 0;
    const pageSize = 1000;
    for (;;) {
      const rows = rowsOf(
        await this.db.all(
          `SELECT fp, quality, status, rel_path, bytes, ext, directory_id, sha256, title, artist, duration FROM downloads ORDER BY created_at DESC LIMIT ${pageSize} OFFSET ${offset}`,
          [],
          { limit: pageSize },
        ),
      );
      if (!rows.length) break;
      for (const row of rows) this.indexRow(row);
      if (rows.length < pageSize) break;
      offset += pageSize;
      if (offset > 20000) break;
    }
    this.countCache = this.count();
    return this.countCache;
  }

  indexRow(row) {
    const fp = row.fp;
    const quality = QUALITY_KEY(row.quality);
    let bucket = this.cache.get(fp);
    if (!bucket) {
      bucket = new Map();
      this.cache.set(fp, bucket);
    }
    bucket.set(quality, {
      fp,
      quality,
      status: row.status,
      duration: Number(row.duration ?? 0), // 对比时用来算解码进度，也能挡住异常超长文件
      relPath: row.rel_path,
      bytes: Number(row.bytes ?? 0),
      ext: row.ext,
      directoryId: row.directory_id,
      sha256: row.sha256 ?? "",
      title: row.title,
      artist: row.artist,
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
      await this.db.get(`SELECT * FROM downloads WHERE fp = ? AND quality = ?`, [fp, QUALITY_KEY(quality)]),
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
        artist: record.artist,
      });
      this.countCache = this.count();
    };

    if (!this.ready) {
      // 无索引时退化为内存去重：本次会话内仍能防重复，重启后失效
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
          record.verifiedAt ?? now,
        ],
      ),
      "写入下载索引",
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
        [status, Date.now(), extra.error ?? null, fp, key],
      ),
      "更新下载索引状态",
    );
  }

  /** 删除索引记录：不传 quality 时删除这首歌的全部音质记录 */
  async remove(fp, quality) {
    if (quality === undefined) {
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
        { limit: size },
      ),
    );
    const countRow = rowOf(await this.db.get(`SELECT COUNT(*) AS n FROM downloads ${clause}`, params));
    for (const row of rows) {
      const fp = String(row.fp ?? "");
      if (fp && this.matchCache.has(fp)) row.match = this.matchCache.get(fp);
    }
    return {
      rows,
      total: Number(countRow?.n ?? 0),
    };
  }

  async stats() {
    if (!this.ready) return { total: 0, bytes: 0, invalid: 0 };
    const row =
      rowOf(
        await this.db.get(
          `SELECT COUNT(*) AS total,
                  COALESCE(SUM(bytes),0) AS bytes,
                  SUM(CASE WHEN status='invalid' THEN 1 ELSE 0 END) AS invalid
           FROM downloads`,
        ),
      ) ?? {};
    return {
      total: Number(row.total ?? 0),
      bytes: Number(row.bytes ?? 0),
      invalid: Number(row.invalid ?? 0),
    };
  }

  async close() {
    this.ready = false;
    try {
      await this.db?.close?.();
    } catch {
      /* 忽略 */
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
        { limit: 5000 },
      ),
    );
  }
}
