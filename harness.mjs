/**
 * 本地验证宿主：用真实 Vue + 真实 SQLite 模拟 EchoMusic 的插件上下文，
 * 跑通 activate → 渲染页面 → 手动下载 → 去重 → 失效重下 全流程。
 *
 * 这不是单元测试替身：除酷狗接口与宿主 IPC 外，其余代码路径都是真实的。
 */

import { JSDOM } from "jsdom";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// ---- 浏览器环境（Vue runtime-dom 需要）----
const dom = new JSDOM("<!doctype html><html><body><div id=app></div></body></html>", {
  url: "http://localhost/",
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true, writable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Element = dom.window.Element;
globalThis.Node = dom.window.Node;
globalThis.SVGElement = dom.window.SVGElement;
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.confirm = () => true;

// WASM 解码器的浏览器构建在模块求值时就 require("Worker")，Node 需要桩
globalThis.Worker = class WorkerStub {
  constructor() {}
  postMessage() {}
  terminate() {}
  addEventListener() {}
  removeEventListener() {}
};

const Vue = await import("vue");
const { createApp } = Vue;

// ---- 假文件系统 ----
// 按宿主真实语义模拟（这是踩过坑的地方）：
//   · 字符串 ref：读接口按「主进程 cwd」解析，写/删接口按「插件目录」解析
//   · stat / mkdir：只接受 {kind,directoryId,relativePath}，传字符串直接抛 INVALID_ARGUMENT
const PLUGIN_DIR = "C:\\fake\\plugins\\echo-download-manager";
const MAIN_CWD = "D:\\Program Files\\EchoMusic";
const files = new Map(); // `${dirId}::${relPath}` -> Buffer
const grants = [
  { id: "dir-1", name: "我的音乐", access: "read-write", kind: "directory", available: true, displayPath: "E:\\Music" },
];
const keyOf = (dirId, rel) => `${dirId}::${rel.replace(/\\/g, "/")}`;

function makeBuffer(len, seed) {
  const buf = Buffer.alloc(len);
  const head = Buffer.from("fLaC");
  head.copy(buf, 0);
  for (let i = 4; i < len; i += 1) buf[i] = (i * 7 + seed) % 256;
  return buf;
}

/** 造一个带 "MZ" 文件头的假可执行文件（体积够大，能通过真实探测规则） */
function makeExecutable(len) {
  const buf = Buffer.alloc(len);
  buf[0] = 0x4d;
  buf[1] = 0x5a;
  return buf;
}

const launches = []; // 记录 process.launch 调用，用于断言
const mockFlags = { progress: "end" }; // end = 正常结束；stall = 只写 continue（模拟缓冲停顿）
const absInPluginOf = (rel) => `${PLUGIN_DIR}\\${String(rel).replace(/^[\\/]+/, "")}`;

// 插件目录内预置 ffmpeg：真实宿主的探测必须能认出它
files.set(keyOf("plugin", "bin/ffmpeg.exe"), makeExecutable(9 * 1024 * 1024));

const fsApi = {
  async getFileUrl(absPath) {
    return { ok: true, url: "file:///" + String(absPath).split(String.fromCharCode(92)).join("/") };
  },
  async requestDirectory() {
    return { ok: true, canceled: false, directory: grants[0] };
  },
  async listDirectoryGrants() {
    return grants;
  },
  async reauthorizeDirectoryGrant(id) {
    return { ok: true, canceled: false, directory: grants.find((g) => g.id === id) };
  },
  async getPrivateDirectory() {
    if (!grants.some((g) => g.id === "private-data")) {
      // 放在插件目录下只是为了能被 absToRef 解析；真实宿主是独立目录
      grants.push({
        id: "private-data",
        name: "plugin-data",
        available: true,
        displayPath: `${PLUGIN_DIR}\\.private`,
      });
    }
    return grants.find((g) => g.id === "private-data");
  },
  async stat(ref) {
    // 真实宿主：stat 只接受授权引用，字符串会被 in 判定为非对象而抛 INVALID_ARGUMENT
    if (typeof ref !== "object" || ref === null) {
      throw Object.assign(new Error("文件引用无效"), { code: "INVALID_ARGUMENT" });
    }
    const { dirId, rel } = split(ref);
    const buf = files.get(keyOf(dirId, rel));
    if (!buf) {
      const err = new Error(`ENOENT: ${rel}`);
      err.code = "FILE_MISSING";
      throw err;
    }
    return { name: rel.split("/").pop(), size: buf.length, mtime: Date.now(), isDirectory: false };
  },
  async mkdir(ref) {
    if (typeof ref !== "object" || ref === null) {
      throw Object.assign(new Error("文件引用无效"), { code: "INVALID_ARGUMENT" });
    }
    return { ok: true };
  },
  async readFileBytes(ref, options = {}) {
    const { dirId, rel } = typeof ref === "string" ? resolveStringRef(ref, "read") : split(ref);
    const buf = files.get(keyOf(dirId, rel));
    if (!buf) throw Object.assign(new Error("FILE_MISSING"), { code: "FILE_MISSING" });
    const maxBytes = Number(options.maxBytes ?? 1024 * 1024);
    const offset = Number(options.offset ?? 0);
    const length = Number(options.length ?? maxBytes);
    const slice = buf.subarray(offset, Math.min(buf.length, offset + length));
    return {
      ok: true,
      data: new Uint8Array(slice),
      size: buf.length,
      bytesRead: slice.length,
      truncated: offset + length < buf.length,
    };
  },
  async readTextFile(file, options = {}) {
    const { dirId, rel } = typeof file === "string" ? resolveStringRef(file, "read") : split(file);
    const buf = files.get(keyOf(dirId, rel));
    if (!buf) throw Object.assign(new Error("FILE_MISSING"), { code: "FILE_MISSING" });
    const max = Number(options.maxBytes ?? 1024 * 1024);
    return { ok: true, content: buf.subarray(0, max).toString("utf8"), size: buf.length };
  },
  async writeFile(ref, data, options = {}) {
    const { dirId, rel } = typeof ref === "string" ? resolveStringRef(ref, "write") : split(ref);
    const k = keyOf(dirId, rel);
    if (files.has(k) && !options.overwrite) throw Object.assign(new Error("FILE_EXISTS"), { code: "FILE_EXISTS" });
    const buf = Buffer.from(data instanceof ArrayBuffer ? new Uint8Array(data) : data);
    files.set(k, buf);
    return { ok: true, file: ref, bytesWritten: buf.length };
  },
  async deleteFile(ref) {
    const { dirId, rel } = typeof ref === "string" ? resolveStringRef(ref, "write") : split(ref);
    files.delete(keyOf(dirId, rel));
    return { ok: true };
  },
  async copyFile(source, target) {
    const s = split(source);
    const t = split(target);
    files.set(keyOf(t.dirId, t.rel), files.get(keyOf(s.dirId, s.rel)));
    return { ok: true };
  },
  async openMedia() {
    return { id: "m1", url: "echo-plugin-media://m1", release() {} };
  },
};

function split(ref) {
  if (typeof ref === "string") {
    return { dirId: "plugin", rel: ref };
  }
  return { dirId: ref.directoryId ?? "plugin", rel: ref.relativePath ?? "" };
}

/** 绝对路径归一化：Windows 侧统一反斜杠、忽略大小写、去掉尾部斜杠 */
function normPath(p) {
  return String(p).replace(/\//g, "\\").replace(/\\+$/, "").toLowerCase();
}

/**
 * 把「绝对路径」落到某个目录 id 上：
 * 位于插件目录内 → plugin；否则视为越界（宿主也只允许插件目录内的本机文件访问）。
 */
function absToRef(absPath) {
  const p = normPath(absPath);
  const root = normPath(PLUGIN_DIR);
  const privRoot = normPath(`${PLUGIN_DIR}\\.private`);
  // 私有目录单独映射，否则 buildMap 写出的图片和 waitForFile 查的引用对不上
  if (p === privRoot) return { dirId: "private-data", rel: "" };
  if (p.startsWith(privRoot + "\\")) {
    return { dirId: "private-data", rel: absPath.replace(/\//g, "\\").slice(privRoot.length + 1) };
  }
  if (p === root) return { dirId: "plugin", rel: "" };
  if (p.startsWith(root + "\\")) {
    return { dirId: "plugin", rel: absPath.replace(/\//g, "\\").slice(PLUGIN_DIR.length + 1) };
  }
  return null;
}

/** 字符串路径解析：读 → cwd 基准；写/删 → 插件目录基准 */
function resolveStringRef(p, mode) {
  const raw = String(p || "");
  const isAbs = /^[a-zA-Z]:[\\/]/.test(raw) || raw.startsWith("/");
  if (isAbs) {
    const ref = absToRef(raw);
    if (!ref) throw Object.assign(new Error("PATH_OUTSIDE_ROOT: 路径必须位于插件目录内"), { code: "PATH_OUTSIDE_ROOT" });
    return ref;
  }
  const base = mode === "write" ? PLUGIN_DIR : MAIN_CWD;
  const full = `${base}\\${raw.replace(/^[\\/]+/, "")}`;
  const ref = absToRef(full);
  // 读接口按 cwd 解析：cwd 不在插件目录内，所以相对路径一律解析失败（与真实行为一致）
  if (!ref) throw Object.assign(new Error(`ENOENT: ${full}`), { code: "FILE_MISSING" });
  return ref;
}

// ---- 假 SQLite（真实 node:sqlite 后端）----
function createSqliteApi() {
  const db = new DatabaseSync(":memory:");
  const wrap = {
    async exec(sql) {
      db.exec(sql);
      return { ok: true };
    },
    async run(sql, params = []) {
      const stmt = db.prepare(sql);
      const info = stmt.run(...params);
      return { ok: true, changes: Number(info.changes), lastInsertRowid: Number(info.lastInsertRowid ?? 0) };
    },
    async get(sql, params = []) {
      const stmt = db.prepare(sql);
      const row = stmt.get(...params);
      return { ok: true, row: row ?? null };
    },
    async all(sql, params = [], options = {}) {
      const stmt = db.prepare(sql);
      const rows = stmt.all(...params);
      return { ok: true, rows: rows.slice(0, options.limit ?? 1000) };
    },
    async transaction(statements) {
      db.exec("BEGIN");
      try {
        for (const s of statements) db.prepare(s.sql).run(...(s.params ?? []));
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      return { ok: true };
    },
    async close() {
      db.close();
    },
  };
  return {
    _db: db,
    async open(options = {}) {
      if (Array.isArray(options.migrations)) {
        for (const m of options.migrations) if (m?.sql) db.exec(m.sql);
      }
      return wrap;
    },
    async listDatabases() {
      return [];
    },
  };
}

// ---- 假酷狗接口 ----
let songUrlCalls = [];
const challengeCleared = { high: false };
const verificationCalls = [];
const kugouMusic = {
  async getSongPrivilegeLite(hash, albumId) {
    const mk = (quality, level, extname, size, bitrate, obtainable = true, exists = true) => ({
      quality,
      exists,
      obtainable,
      level,
      extname,
      size,
      size_text: `${Math.round(size / 1024)}K`,
      bitrate,
      hash: createHash("md5").update(`q:${quality}`).digest("hex"),
      status: exists ? 1 : 0,
      need_vip: !obtainable,
    });
    return {
      status: 1,
      data: {
        hash,
        album_id: String(albumId),
        quality_vip: [
          mk("super", 7, "flac", 120 * 1024, 2400000, true, false),
          ...(String(hash).startsWith("e")
            ? [
                // 蝰蛇三档：会员专属，服务端 obtainable 恒为 false
                mk("viper_atmos", 0, "m4a", 90 * 1024, 2000000, false),
                mk("viper_tape", 0, "flac", 100 * 1024, 2400000, false),
                mk("viper_clear", 0, "flac", 95 * 1024, 2200000, false),
              ]
            : []),
          mk("high", 6, "flac", 80 * 1024, 1800000),
          mk("flac", 5, "flac", 40 * 1024, 900000),
          mk("320", 4, "mp3", 20 * 1024, 320000),
          mk("128", 2, "mp3", 8 * 1024, 128000),
        ],
      },
    };
  },
  async getSongUrl(hash, quality) {
    songUrlCalls.push({ hash, quality });
    if (!/^[0-9a-f]{32}$/.test(String(hash))) throw new Error(`hash 非法: ${hash}`);
    if (quality === "viper_tape" || quality === "viper_atmos") {
      return { status: 2, data: { status: 2, auth_through: { pay_type: 1 } } };
    }
    if (quality === "viper_clear") {
      return {
        status: 1,
        url: [`https://example.invalid/${hash}/viper_clear.flac`],
        fileSize: 95 * 1024,
        extName: "flac",
        bitrate: 2200000,
      };
    }
    // high 首次被风控拦下，宿主完成验证后重试才放行
    if (quality === "high" && !challengeCleared.high) {
      challengeCleared.high = true;
      return { status: 0, ssaCode: "evt-test-1", data: { ssaCode: "evt-test-1", status: 0 } };
    }
    const isMp3 = quality === "320" || quality === "128";
    const size = quality === "super" ? 120 * 1024 : quality === "high" ? 80 * 1024 : isMp3 ? 20 * 1024 : 40 * 1024;
    return {
      status: 1,
      url: [`https://example.invalid/${hash}/${quality}.${isMp3 ? "mp3" : "flac"}`],
      backup_url: [`https://backup.invalid/${hash}/${quality}`],
      fileSize: size,
      extName: isMp3 ? "mp3" : "flac",
      bitrate: isMp3 ? 320000 : 1800000,
    };
  },
  lyricCalls: [],
  async searchLyric(params = {}) {
    this.lyricCalls.push({ ...params });
    // 传错 albumAudioId（例如把 Audioid 当 album_audio_id，或源文件记录的旧 id 被拒）时真实接口返回 0 个候选
    const aa = String(params.albumAudioId ?? "");
    if (aa === "88" || Number(aa) === 777001) return { candidates: [] };
    return { candidates: [{ id: 123, accesskey: "ak", duration: 180000, song: "动态计数测试", singer: "匹配歌手", score: 60 }] };
  },
  async getLyric() {
    return { decodeContent: "[00:00.00]测试歌词\n[00:05.00]第二行" };
  },
};

// ---- 假下载引擎 ----
const downloadLog = [];
function createNetApi() {
  return {
    fetch: (...args) => fetch(...args),
    async download(options) {
      downloadLog.push(options);
      const { target, url } = options;
      const declared = /\.mp3$/.test(url) ? 20 * 1024 : 40 * 1024;
      const total = Number(options.expectedBytes ?? declared);
      const buf = makeBuffer(total, downloadLog.length);
      let received = 0;
      const listeners = new Set();
      const state = { state: "downloading", receivedBytes: 0, totalBytes: total, bytesPerSecond: 0, remainingSeconds: 0 };
      const emit = () => {
        for (const cb of listeners) cb({ ...state });
      };
      return {
        getSnapshot: () => ({ ...state }),
        subscribe(cb) {
          listeners.add(cb);
          cb({ ...state });
          return () => listeners.delete(cb);
        },
        async pause() {},
        async resume() {},
        async retry() {},
        async cancel() {
          throw Object.assign(new Error("已取消"), { code: "ABORTED" });
        },
        async wait({ signal } = {}) {
          const steps = 4;
          for (let i = 1; i <= steps; i += 1) {
            if (signal?.aborted) throw Object.assign(new Error("已取消"), { code: "ABORTED" });
            received = Math.round((total * i) / steps);
            state.receivedBytes = received;
            state.bytesPerSecond = 1024 * 1024;
            state.remainingSeconds = 1;
            emit();
            await new Promise((r) => setTimeout(r, 60));
          }
          // 目标已存在：按 conflict 语义处理，rename 要真实改名并回传实际路径
          let rel = target.relativePath;
          if (files.has(keyOf(target.directoryId, rel))) {
            if (options.conflict === "fail") {
              throw Object.assign(new Error("目标文件已存在"), { code: "FILE_EXISTS" });
            }
            if (options.conflict === "rename") {
              const dot = rel.lastIndexOf(".");
              const base = dot > 0 ? rel.slice(0, dot) : rel;
              const ext = dot > 0 ? rel.slice(dot) : "";
              let n = 1;
              while (files.has(keyOf(target.directoryId, `${base} (${n})${ext}`))) n += 1;
              rel = `${base} (${n})${ext}`;
            }
          }
          files.set(keyOf(target.directoryId, rel), buf);
          state.state = "completed";
          return {
            taskId: `task-${downloadLog.length}`,
            file: { kind: "directory-file", directoryId: target.directoryId, relativePath: rel },
            bytes: total,
            sha256: createHash("sha256").update(buf).digest("hex"),
          };
        },
        subscribeCount: () => listeners.size,
      };
    },
    request: async () => ({ status: 200, data: {} }),
    downloads: {
      list: async () => ({ items: [] }),
      get: async () => null,
      attach: async () => null,
      remove: async () => ({ ok: true }),
    },
  };
}

// ---- 组装 ctx ----
const registered = { pages: [], settings: [], menus: [], playerbar: [], teleports: [], audioSources: [], lyricResolvers: [] };
const toasts = [];
const storageMap = new Map();
const eventHandlers = { trackChange: [] };

const ctx = {
  id: "echo-download-manager",
  manifest: { id: "echo-download-manager", name: "下载管理", version: "1.0.0" },
  vue: Vue,
  app: { config: {} },
  router: {
    push: (p) => registered.pages.push({ routed: p }),
    currentRoute: { value: { name: "", path: "/main/home", query: {}, params: {} } },
    afterEach: () => () => {},
  },
  pinia: {},
  stores: { player: {}, playlist: {}, lyric: {}, settings: {}, theme: {} },
  player: {
    currentTrack: { value: null },
    played: [],
    async replaceQueueAndPlay(songs, options = {}) {
      this.played.push({ songs, options });
      this.currentTrack = { value: songs[0] };
      return true;
    },
    async playTrack(song) {
      this.played.push({ songs: [song], options: null });
      this.currentTrack = { value: song };
      return true;
    },
    audioSource: {
      register: (options) => {
        registered.audioSources.push(options);
        return () => {};
      },
    },
  },
  audio: { spectrum: { getStatus: () => ({}) } },
  playlist: {
    queue: [],
    async playSong(song) {
      const list = this.queue.some((s) => String(s.id) === String(song.id)) ? this.queue.slice() : [...this.queue, song];
      this.queue = list;
      ctx.player.played.push({
        songs: list,
        options: { requestedSong: song, queueId: "queue:current", title: "正在播放", type: "manual", appended: true },
      });
      ctx.player.currentTrack = { value: song };
      return true;
    },
  },
  lyric: {},
  lyrics: {
    registerResolver(opts) {
      registered.lyricResolvers.push(opts);
      return () => {};
    },
  },
  lyricEffects: {},
  appearance: { getSnapshot: () => ({ accentColor: "#4f7cf6", isDark: false }) },
  fonts: {},
  cover: { createThemedIconCoverUrl: () => "" },
  icons: {},
  nowPlaying: { getSnapshot: async () => ({}) },
  desktopLyric: {},
  miniPlayer: {},
  windows: {},
  host: {},
  toast: {
    info: (m) => toasts.push(["info", m]),
    success: (m) => toasts.push(["success", m]),
    warning: (m) => toasts.push(["warning", m]),
    danger: (m) => toasts.push(["danger", m]),
  },
  storage: {
    async get(k) {
      return storageMap.has(k) ? structuredClone(storageMap.get(k)) : null;
    },
    async set(k, v) {
      storageMap.set(k, structuredClone(v));
      return null;
    },
    async delete(k) {
      storageMap.delete(k);
      return null;
    },
  },
  fs: fsApi,
  net: createNetApi(),
  sqlite: createSqliteApi(),
  process: {
    async launch(options = {}) {
      const exe = String(options?.executable || "");
      const isAbs = /^[a-zA-Z]:[\\/]/.test(exe);
      const abs = isAbs ? exe : `${PLUGIN_DIR}\\${exe.replace(/^[\\/]+/, "")}`;
      const ref = absToRef(abs);
      if (!ref) return { ok: false, error: "可执行程序必须位于插件目录内" };
      const buf = files.get(keyOf(ref.dirId, ref.rel));
      if (!buf) return { ok: false, error: `ENOENT: ${abs}` };
      // 记录启动请求，便于断言「探测阶段不应启动进程」
      const args = options.args ?? [];
      launches.push({ abs, args });

      // 解码请求：写一段合成 PCM（1k/4k/16k/30k 四个分量，能量依次衰减），
      // 并模拟 ffmpeg 的 -progress 输出（结束时写 progress=end）。
      const fmtIndex = args.indexOf("-f");
      const isPcm = fmtIndex >= 0 && args[fmtIndex + 1] === "s16le";
      if (isPcm) {
        const target = args[args.length - 1];
        const seconds = 4;
        const sr = 96000;
        const n = seconds * sr;
        const buf = Buffer.alloc(n * 2);
        const tones = [
          [1000, 0.5],
          [4000, 0.18],
          [16000, 0.05],
          [30000, 0.015],
        ];
        for (let i = 0; i < n; i += 1) {
          let v = 0;
          for (const [f, amp] of tones) v += amp * Math.sin((2 * Math.PI * f * i) / sr);
          v = Math.max(-1, Math.min(1, v));
          buf.writeInt16LE(Math.round(v * 32767), i * 2);
        }
        const ref = absToRef(target);
        if (ref) files.set(keyOf(ref.dirId, ref.rel), buf);

        const pIdx = args.indexOf("-progress");
        if (pIdx >= 0) {
          const progRel = String(args[pIdx + 1] || "");
          const pref = absToRef(absInPluginOf(progRel));
          if (pref) {
            // stall：只写 continue，模拟在线流缓冲停顿（文件大小不再增长，但没结束）
            const tail = mockFlags.progress === "stall" ? "progress=continue\n" : "progress=end\n";
            files.set(
              keyOf(pref.dirId, pref.rel),
              Buffer.from(`out_time_us=${Math.round(seconds * 1e6)}\nprogress=continue\n${tail}`),
            );
          }
        }
      }
      return { ok: true, pid: 1000 + launches.length };
    },
    async terminate() {
      return { ok: true };
    },
  },
  kugou: {
    album: {
      // 模拟宿主 /album/songs：data.songs 里是嵌套结构（base/audio_info/album_info/authors），
      // 且行上的 data-song-id 对应 audio_id（84578970），不是 mixSongId（278184954）
      async getAlbumSongs(id, page, size) {
        if (String(id) !== "888" || page > 1) return { status: 1, data: { songs: [], total: 2 } };
        const item = (audioId, mixId, title, hash) => ({
          base: { audio_id: audioId, album_audio_id: mixId, audio_name: title, author_name: "周杰伦", album_id: 888 },
          audio_info: { hash, duration: 300000 },
          album_info: { album_name: "太阳之子", cover: "http://cover.test/album.jpg?size={size}" },
          authors: [{ author_name: "周杰伦", author_id: 1 }],
        });
        return {
          status: 1,
          data: {
            songs: [
              item("84578970", "278184954", "太阳之子", "a2".repeat(16)),
              item("111222", "333444", "西西里", "b2".repeat(16)),
            ],
            total: 2,
          },
        };
      },
    },
    music: kugouMusic,
    search: {
      // 模拟真实 /v2/search/song 返回：data.lists + PascalCase 字段 + {size} 封面占位
      async search(keyword) {
        if (!String(keyword || "").includes("动态计数测试")) {
          return { status: 1, data: { lists: [] } };
        }
        return {
          status: 1,
          data: {
            lists: [
              {
                FileHash: "A1B2C3D4E5F60718293A4B5C6D7E8F90",
                SongName: "动态计数测试",
                SingerName: "匹配歌手",
                AlbumName: "匹配专辑",
                AlbumID: "77",
                Audioid: "88",
                MixSongID: "99",
                Duration: 180,
                Image: "http://cover.test/a.jpg?size={size}",
                Singers: [{ name: "匹配歌手", id: 6948 }],
              },
            ],
          },
        };
      },
    },
  },
  kugouVerification: {
    request: async (id) => {
      verificationCalls.push(id);
      return { ok: true, eventId: String(id) };
    },
  },
  settings: {},
  theme: {},
  graphics: {},
  backups: {},
  dialog: {},
  webServer: {},
  commands: {},
  shortcuts: { register: () => {} },
  css: { inject: () => {} },
  events: {
    onTrackChange(handler) {
      eventHandlers.trackChange.push(handler);
      return () => {
        const i = eventHandlers.trackChange.indexOf(handler);
        if (i >= 0) eventHandlers.trackChange.splice(i, 1);
      };
    },
    onPlaybackChange: () => () => {},
    onPlay: () => () => {},
    onError: () => () => {},
  },
  dom: { observe: () => {} },
  server: {},
  tasks: {
    register: () => ({ update() {}, finish() {}, cancel() {}, dismiss() {}, active: true, signal: new AbortController().signal }),
  },
  electron: { platform: "win32" },
  descriptor: { id: "echo-download-manager", directory: "C:\\fake\\plugins\\echo-download-manager", version: "1.0.0" },
  dispose: (fn) => fn,
  ui: {
    addPage: (p) => registered.pages.push(p),
    sidebar: { addItem: () => {}, shortcuts: { register: () => {} } },
    settings: { define: (s) => registered.settings.push(s) },
    addSongContextMenuItem: (m) => registered.menus.push(m),
    playerbar: { register: (p) => registered.playerbar.push(p) },
    teleport: (c, o) => registered.teleports.push({ component: c, options: o }),
    mount: () => {},
    components: {},
    cover: { setFallback: () => {} },
  },
};

// ---- 执行 ----
const mod = await import("file://" + path.resolve("dist-plugin/index.js").replace(/\\/g, "/"));
console.log("导出：", Object.keys(mod));

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
  if (!ok) failures += 1;
};

await mod.activate(ctx);

check("activate 注册下载页", registered.pages.length >= 1, JSON.stringify(registered.pages.map((p) => p.id ?? p.routed)));
check("注册设置页", registered.settings.length === 1, registered.settings[0]?.title);
check("注册歌曲右键菜单", registered.menus.length === 2, registered.menus.map((m) => m.label).join(" / "));
check(
  "注册播放栏按钮（下载管理 + 音质体检）",
  registered.playerbar.length === 2 &&
    registered.playerbar.some((p) => p.id === "edm-open") &&
    registered.playerbar.some((p) => p.id === "edm-spectrum"),
  registered.playerbar.map((p) => p.id).join(", "),
);
check(
  "注册对话框（下载 + 核验 + 删除确认 + 全库核验）",
  registered.teleports.length === 4 &&
    registered.teleports.some((t) => t.options?.id === "edm-dialog") &&
    registered.teleports.some((t) => t.options?.id === "edm-spectrum-dialog") &&
    registered.teleports.some((t) => t.options?.id === "edm-delete-dialog") &&
    registered.teleports.some((t) => t.options?.id === "edm-scan-dialog"),
  registered.teleports.map((t) => t.options?.id).join(", "),
);

// ---- 渲染页面 ----
function mountComponent(component) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const app = createApp(component);
  app.mount(host);
  return { host, app };
}

const page = registered.pages.find((p) => p.id === "downloads");
let pageHost = null;
try {
  const mounted = mountComponent(page.component);
  pageHost = mounted.host;
  await new Promise((r) => setTimeout(r, 30));
  const text = pageHost.textContent || "";
  check("下载页渲染成功", text.includes("下载管理"), text.slice(0, 60).replace(/\s+/g, " "));
  check("下载页显示目录", text.includes("我的音乐"), "");
} catch (error) {
  check("下载页渲染成功", false, error.stack?.split("\n").slice(0, 3).join(" | "));
}

let settingsHost = null;
try {
  const mounted = mountComponent(registered.settings[0].component);
  settingsHost = mounted.host;
  await new Promise((r) => setTimeout(r, 30));
  const text = settingsHost.textContent || "";
  check("设置页渲染成功", text.includes("下载设置"), text.slice(0, 60).replace(/\s+/g, " "));
  check("设置页含音质排序", text.includes("蝰蛇母带"), "");
} catch (error) {
  check("设置页渲染成功", false, error.stack?.split("\n").slice(0, 3).join(" | "));
}

// ---- 手动下载全流程 ----
const manager = mod.getRuntime()?.manager;
const song = {
  hash: "a".repeat(32),
  mixSongId: 123456,
  albumAudioId: 123456,
  albumId: 888,
  title: "以父之名",
  artist: "周杰伦",
  album: "叶惠美",
  duration: 327,
};

const menu = registered.menus.find((m) => m.id === "edm-download");
await menu.onSelect(song);
await new Promise((r) => setTimeout(r, 60));

// 通过右键菜单快速下载路径入队（等价于对话框确认）
const quick = registered.menus.find((m) => m.id === "edm-download-quick");
quick.onSelect(song);

await waitFor(() => {
  const jobs = getJobs();
  return jobs.length > 0 && ["completed", "failed", "skipped"].includes(jobs[0].status);
}, 5000);

let jobs = getJobs();
check("手动下载完成", jobs[0]?.status === "completed", `${jobs[0]?.status} ${jobs[0]?.error ?? ""}`);
check("选中最高可用音质（Hi-Res）", jobs[0]?.quality === "high", jobs[0]?.quality);
const highHashes = songUrlCalls.filter((c) => c.quality === "high").map((c) => c.hash);
check(
  "使用音质专属 hash 取流",
  highHashes.length > 0 && highHashes.every((h) => h === createHash("md5").update("q:high").digest("hex")),
  songUrlCalls.map((c) => `${c.quality}:${c.hash.slice(0, 8)}`).join(", "),
);
check("命中安全验证并重试成功", verificationCalls.length > 0, verificationCalls.join(","));
const firstHigh = songUrlCalls.findIndex((c) => c.quality === "high");
const firstFlac = songUrlCalls.findIndex((c) => c.quality === "flac");
check(
  "Hi-Res 在无损之前尝试",
  firstHigh >= 0 && (firstFlac < 0 || firstHigh < firstFlac),
  `high@${firstHigh} flac@${firstFlac}`,
);
check("文件名按模板生成", /周杰伦 - 以父之名\.flac$/.test(jobs[0]?.relPath ?? ""), jobs[0]?.relPath);
check("保存到 artist/album 子目录", (jobs[0]?.relPath ?? "").startsWith("周杰伦/叶惠美/"), jobs[0]?.relPath);
check("歌词已写入", [...files.keys()].some((k) => k.endsWith(".lrc")), [...files.keys()].filter((k) => k.endsWith(".lrc")).join(","));

// ---- 去重 ----
quick.onSelect(song);
await new Promise((r) => setTimeout(r, 200));
jobs = getJobs();
const skipJob = jobs.find((j) => j.status === "skipped");
check("重复下载被指纹去重", Boolean(skipJob), skipJob ? `skipped: ${skipJob.title}` : jobs.map((j) => j.status).join(","));

// ---- 失效重下 ----
const flacKey = [...files.keys()].find((k) => k.endsWith(".flac"));
files.delete(flacKey);
// 清掉校验缓存：重新入队一个新的 job
quick.onSelect(song);
await waitFor(() => {
  const list = getJobs();
  return list.some((j) => j.repair && (j.status === "completed" || j.status === "failed"));
}, 6000);
jobs = getJobs();
const repairJob = jobs.find((j) => j.repair);
check("文件被删除后自动重下", repairJob?.status === "completed", `${repairJob?.status} ${repairJob?.error ?? ""}`);

// ---- 自动下载 ----
await ctx.storage.set("settings:v1", { ...(await ctx.storage.get("settings:v1")), autoMode: "play" });
// 重新加载设置
const settingsNow = await mod.getRuntime()?.settingsStore?.load?.();
eventHandlers.trackChange.forEach((fn) =>
  fn({ hash: "b".repeat(32), mixSongId: 999, title: "自动曲目", artist: "测试歌手", album: "测试专辑", duration: 200 }),
);
await waitFor(() => getJobs().some((j) => j.source === "auto" && j.status === "completed"), 6000);
check("播放事件触发自动下载", getJobs().some((j) => j.source === "auto" && j.status === "completed"), "");

// ---- 回归：priority 乱序时仍必须优先高音质（这就是"只能下到 SQ"的根因） ----
await ctx.storage.set("settings:v1", {
  ...(await ctx.storage.get("settings:v1")),
  schemaVersion: 2,
  priority: ["128", "320", "flac", "high"],
});
await mod.getRuntime()?.settingsStore?.load?.();
await mod.getRuntime()?.store?.remove("mx:123456");
songUrlCalls = [];
const beforeOrder = mod.getRuntime().manager.snapshot().length;
quick.onSelect(song);
await waitFor(() => {
  const list = mod.getRuntime().manager.snapshot();
  return list.length > beforeOrder && ["completed", "failed", "skipped"].includes(list[0]?.status);
}, 6000);
const ordered = mod.getRuntime().manager.snapshot()[0];
check("乱序优先级仍取到 Hi-Res", ordered?.quality === "high", ordered?.quality);
check(
  "实际请求顺序高音质优先",
  songUrlCalls.length > 0 && ["super", "high"].includes(songUrlCalls[0].quality),
  songUrlCalls.map((c) => c.quality).join(" → "),
);

// ---- 观察器注册 ----
check(
  "注册只读音源观察器",
  registered.audioSources.length === 1 && typeof registered.audioSources[0].transform === "function",
  registered.audioSources[0]?.id,
);
const observerOpts = registered.audioSources[0];
if (observerOpts) {
  const ret = await observerOpts.transform({
    track: { hash: "d".repeat(32), title: "观察测试" },
    quality: "high",
    source: { url: "https://example.invalid/observed.flac", ext: "flac" },
    stage: "catalog",
  });
  check("观察器不修改播放音源", ret === null, String(ret));
}

// ---- 同名文件 rename 后索引必须记真实路径 ----
await ctx.storage.set("settings:v1", { ...(await ctx.storage.get("settings:v1")), conflict: "rename" });
await mod.getRuntime()?.settingsStore?.load?.();
await mod.getRuntime()?.store?.remove(song.hash ? `mx:123456` : "mx:123456");
const beforeCount = getJobs().length;
quick.onSelect(song);
await waitFor(() => getJobs().length > beforeCount && ["completed", "failed", "skipped"].includes(getJobs()[0]?.status), 6000);
const renamed = getJobs()[0];
// 这里原本断言"rename 出 (1) 副本"。加入接管逻辑后语义变了：
// 索引被移除但文件还在、且体积与上游一致 → 直接接管，不再下一份副本。
// （rename 路径仍由下面的"同曲不同音质"用例覆盖：high→flac 体积不同，必然重下并加序号。）
check(
  "同音质重复下载会接管已有文件而不是产生副本",
  renamed?.status === "skipped" && !/ \(\d+\)\.flac$/.test(renamed?.relPath ?? ""),
  `${renamed?.status} ${renamed?.relPath}`,
);

// ---- 取消必须真正生效 ----
const cancelSong = {
  hash: "c".repeat(32),
  mixSongId: 777001,
  albumAudioId: 777001,
  albumId: 999,
  title: "取消测试",
  artist: "测试",
  album: "测试",
  duration: 100,
};
const cancelJob = mod.getRuntime().manager.enqueue(cancelSong, { source: "manual" });
await new Promise((r) => setTimeout(r, 90));
mod.getRuntime().manager.cancel(cancelJob.id);
await waitFor(() => {
  const j = getJobs().find((x) => x.id === cancelJob.id);
  return j && j.status === "canceled";
}, 4000);
const canceled = getJobs().find((x) => x.id === cancelJob.id);
check("取消后状态为已取消", canceled?.status === "canceled", canceled?.status);

// ---- 蝰蛇三档：obtainable=false 但账号实际有权限时必须能取到 ----
const viperSong = {
  hash: "e".repeat(32),
  mixSongId: 268594504,
  albumAudioId: 268594504,
  albumId: 7777,
  title: "不凡",
  artist: "王铮亮",
  album: "凡人修仙传 韩立结婴纪念专辑",
  duration: 250,
};
await ctx.storage.set("settings:v1", {
  ...(await ctx.storage.get("settings:v1")),
  priority: ["viper_atmos", "viper_tape", "viper_clear", "high", "flac", "320", "128"],
});
await mod.getRuntime()?.settingsStore?.load?.();
songUrlCalls = [];
const viperJobsBefore = mod.getRuntime().manager.snapshot().length;
quick.onSelect(viperSong);
await waitFor(() => {
  const list = mod.getRuntime().manager.snapshot();
  return list.length > viperJobsBefore && ["completed", "failed", "skipped"].includes(list[0]?.status);
}, 8000);
const viperJob = mod.getRuntime().manager.snapshot()[0];
check("蝰蛇档位能被识别并下载", viperJob?.quality === "viper_clear", `${viperJob?.quality} ${viperJob?.error ?? ""}`);
check(
  "按音质顺序尝试蝰蛇三档",
  songUrlCalls.slice(0, 3).map((c) => c.quality).join(",") === "viper_atmos,viper_tape,viper_clear",
  songUrlCalls.map((c) => c.quality).join(" → "),
);
check(
  "无权限的蝰蛇档位被记为不可用",
  mod.getRuntime().resolver.availabilityOf("viper_tape") !== "available",
  mod.getRuntime().resolver.availabilityOf("viper_tape"),
);
check(
  "有权限的蝰蛇档位记为可用",
  mod.getRuntime().resolver.availabilityOf("viper_clear") === "available",
  mod.getRuntime().resolver.availabilityOf("viper_clear"),
);

// ---- 批量下载：超出本地队列自动分期投递 ----
const many = Array.from({ length: 45 }, (_, i) => ({
  hash: createHash("md5").update(`batch:${i}`).digest("hex"),
  mixSongId: 900000 + i,
  albumAudioId: 900000 + i,
  albumId: 4321,
  title: `批量测试 ${i}`,
  artist: "群星",
  album: "批量专辑",
  duration: 180,
}));
const batchResult = await mod.getRuntime().actions
  ? null
  : null;
const actionsRef = mod.getRuntime();
const enq = await (async () => {
  const mgr = mod.getRuntime().manager;
  return mgr.enqueueMany(many, { source: "manual", quality: "high", directoryId: "dir-1" });
})();
check(
  "批量入队全量接收（超出队列转入待投递）",
  enq.created.length + enq.queuedLater === 45 && enq.queuedLater > 0,
  `直接入队 ${enq.created.length}，待投递 ${enq.queuedLater}`,
);

const batchDone = await waitFor(() => {
  const list = mod.getRuntime().manager.snapshot();
  const mine = list.filter((j) => j.title.startsWith("批量测试"));
  return mine.length >= 45 && mine.every((j) => ["completed", "skipped", "failed"].includes(j.status));
}, 40000);
const batchJobs = mod.getRuntime().manager.snapshot().filter((j) => j.title.startsWith("批量测试"));
check(
  "批量任务全部完成（分期投递跑通）",
  batchDone && batchJobs.every((j) => j.status === "completed"),
  `完成 ${batchJobs.filter((j) => j.status === "completed").length}/${batchJobs.length}，待投递剩余 ${mod.getRuntime().manager.backlogSize()}`,
);

// ---- 批量操作栏注入 ----
const holder = document.createElement("div");
holder.innerHTML = '<div class="batch-actions"><button class="batch-action primary">播放</button><button class="batch-action danger">删除</button></div>';
document.body.appendChild(holder);
mod.getRuntime().batchBridge.scan();
const injected = holder.querySelectorAll(".edm-batch-action");
check("批量操作栏注入下载按钮", injected.length === 1, `${injected.length} 个`);
check(
  "下载按钮插在删除按钮之前",
  injected[0]?.nextElementSibling?.classList?.contains("danger") === true,
  injected[0]?.nextElementSibling?.className,
);
mod.getRuntime().batchBridge.scan();
check("重复扫描不会插入多个按钮", holder.querySelectorAll(".edm-batch-action").length === 1, "");
holder.remove();

// ---- 配置迁移：启用了蝰蛇就补齐三档 ----
await ctx.storage.set("settings:v1", {
  schemaVersion: 2,
  priority: ["viper_tape", "high", "flac", "320", "128"],
  outputFormat: "native",
  nameTemplate: "{artist} - {title}",
  folderTemplate: "{artist}/{album}",
  autoMode: "off",
  conflict: "rename",
});
await mod.getRuntime().settingsStore.load();
const migrated = mod.getRuntime().settingsStore.get().priority;
check(
  "v3 迁移补齐蝰蛇三档",
  ["viper_atmos", "viper_tape", "viper_clear"].every((q) => migrated.includes(q)),
  migrated.join(" → "),
);
check(
  "迁移后仍按音质高低排序",
  migrated[0] === "viper_atmos" && migrated.indexOf("high") > migrated.indexOf("viper_clear"),
  migrated.join(" → "),
);

// ---- 不再传 idempotencyKey（否则文件删除后重下会被宿主 FILE_MISSING 挡住） ----
check(
  "下载请求不携带 idempotencyKey",
  downloadLog.length > 0 && downloadLog.every((d) => d.idempotencyKey === undefined),
  `共 ${downloadLog.length} 次请求，携带 ${downloadLog.filter((d) => d.idempotencyKey !== undefined).length} 次`,
);

// ---- 同一首歌下载不同音质：旧文件保留、新文件自动加序号 ----
const multiSong = {
  hash: "f".repeat(32),
  mixSongId: 555001,
  albumAudioId: 555001,
  albumId: 6666,
  title: "多音质测试",
  artist: "测试歌手",
  album: "测试专辑",
  duration: 200,
};
const mgr = mod.getRuntime().manager;
const jobHigh = mgr.enqueue(multiSong, { source: "manual", quality: "high", directoryId: "dir-1" });
await waitFor(() => ["completed", "failed", "skipped"].includes(mgr.snapshot().find((j) => j.id === jobHigh.id)?.status), 6000);
const firstRel = mgr.snapshot().find((j) => j.id === jobHigh.id)?.relPath;

const jobFlac = mgr.enqueue(multiSong, { source: "manual", quality: "flac", directoryId: "dir-1" });
await waitFor(() => ["completed", "failed", "skipped"].includes(mgr.snapshot().find((j) => j.id === jobFlac.id)?.status), 6000);
const secondRel = mgr.snapshot().find((j) => j.id === jobFlac.id)?.relPath;

check(
  "不同音质都会真实下载",
  mgr.snapshot().find((j) => j.id === jobFlac.id)?.status === "completed",
  mgr.snapshot().find((j) => j.id === jobFlac.id)?.status,
);
check(
  "新音质文件自动加序号且旧文件保留",
  Boolean(firstRel) && Boolean(secondRel) && firstRel !== secondRel && /\(\d+\)\.flac$/.test(secondRel || ""),
  `${firstRel} → ${secondRel}`,
);
const multiRecords = mod.getRuntime().store.getMany(`mx:555001`);
check(
  "索引同时保留多个音质",
  multiRecords.length === 2,
  multiRecords.map((r) => r.quality).join(","),
);
const flacKeys = [...files.keys()].filter((k) => k.includes("多音质测试") && k.endsWith(".flac"));
check("磁盘上两个文件都在", flacKeys.length === 2, flacKeys.map((k) => k.split("/").pop()).join(" | "));

// ---- 删除文件后按指定音质重下 ----
const targetKey = flacKeys.find((k) => k.endsWith(" (1).flac")) || flacKeys[0];
files.delete(targetKey);
const jobAgain = mgr.enqueue(multiSong, { source: "manual", quality: "flac", directoryId: "dir-1" });
await waitFor(() => {
  const j = mgr.snapshot().find((x) => x.id === jobAgain.id);
  return j && ["completed", "failed", "skipped"].includes(j.status);
}, 6000);
const againJob = mgr.snapshot().find((x) => x.id === jobAgain.id);
check(
  "文件删除后按指定音质能重新下载",
  againJob?.status === "completed",
  `${againJob?.status} ${againJob?.error ?? ""}`,
);

// ---- 同曲不同音质：并行入队（去重键含音质） ----
const parSong = {
  hash: "a1".repeat(16),
  mixSongId: 777002,
  albumAudioId: 777002,
  albumId: 3333,
  title: "并行音质测试",
  artist: "测试",
  album: "测试",
  duration: 190,
};
const parA = mgr.enqueue(parSong, { source: "manual", quality: "high", directoryId: "dir-1" });
const parB = mgr.enqueue(parSong, { source: "manual", quality: "flac", directoryId: "dir-1" });
const parC = mgr.enqueue(parSong, { source: "manual", quality: "320", directoryId: "dir-1" });
check(
  "同曲不同音质各自成为独立任务",
  new Set([parA.id, parB.id, parC.id]).size === 3,
  `${parA.id},${parB.id},${parC.id}`,
);
const runningNow = mgr.snapshot().filter(
  (j) => [parA.id, parB.id, parC.id].includes(j.id) && ["resolving", "downloading", "transcoding"].includes(j.status),
);
const queuedNow = mgr.snapshot().filter(
  (j) => [parA.id, parB.id, parC.id].includes(j.id) && j.status === "queued",
);
check(
  "并发上限 2：两个在下、一个排队",
  runningNow.length <= 2 && runningNow.length + queuedNow.length >= 2,
  `进行中 ${runningNow.length}，排队 ${queuedNow.length}`,
);

const dupSong = {
  hash: "a2".repeat(16),
  mixSongId: 777003,
  albumAudioId: 777003,
  albumId: 3334,
  title: "重复音质测试",
  artist: "测试",
  album: "测试",
  duration: 190,
};
const dupA = mgr.enqueue(dupSong, { source: "manual", quality: "flac", directoryId: "dir-1" });
const dupB = mgr.enqueue(dupSong, { source: "manual", quality: "flac", directoryId: "dir-1" });
check("同曲同音质在途复用同一任务", dupA.id === dupB.id, `${dupA.id} / ${dupB.id}`);

await waitFor(() => {
  const ids = [parA.id, parB.id, parC.id];
  return mgr.snapshot().filter((j) => ids.includes(j.id)).every((j) => ["completed", "failed", "skipped"].includes(j.status));
}, 12000);
const parDone = mgr.snapshot().filter((j) => [parA.id, parB.id, parC.id].includes(j.id));
check(
  "三个音质任务最终都完成",
  parDone.length === 3 && parDone.every((j) => j.status === "completed"),
  parDone.map((j) => `${j.quality}:${j.status}`).join(", "),
);

// ---- 下载页「下载设置」不再跳路由，就地切换且能返回 ----
const settingsBtn = [...pageHost.querySelectorAll("button")].find((b) => b.textContent.trim() === "下载设置");
check("找到下载设置按钮", Boolean(settingsBtn), settingsBtn ? "ok" : "未找到");
if (settingsBtn) {
  settingsBtn.click();
  await new Promise((r) => setTimeout(r, 60));
  const afterClick = pageHost.textContent || "";
  check(
    "点击后渲染设置面板（不再白屏）",
    afterClick.includes("保存位置") && afterClick.includes("默认下载目录"),
    afterClick.slice(0, 50).replace(/\s+/g, " "),
  );
  const backBtn = [...pageHost.querySelectorAll("button")].find((b) => (b.textContent || "").includes("返回下载管理"));
  check("设置页有返回按钮", Boolean(backBtn), backBtn?.textContent?.trim());
  if (backBtn) {
    backBtn.click();
    await new Promise((r) => setTimeout(r, 60));
    check("能返回下载管理列表", (pageHost.textContent || "").includes("进行中"), "");
  }
}

// ---- ffmpeg 探测：必须用绝对路径读，不能依赖 stat(字符串) ----
const transcoder = mod.getRuntime().transcoder;

// 先自证宿主的真实语义，避免"测试通过但其实测错了东西"
let statStringRejected = false;
try {
  await ctx.fs.stat("bin/ffmpeg.exe");
} catch (error) {
  statStringRejected = error?.code === "INVALID_ARGUMENT";
}
check("stat 传字符串被宿主拒绝", statStringRejected, "");

let relativeReadFailed = false;
try {
  await ctx.fs.readFileBytes("bin/ffmpeg.exe", { length: 4 });
} catch {
  relativeReadFailed = true;
}
check("相对路径读取按 cwd 解析而失败", relativeReadFailed, "");

const found = await transcoder.detect(true);
check("ffmpeg 探测成功（绝对路径 + 魔数）", found === "bin/ffmpeg.exe", found || transcoder.detectReason);
check("探测阶段不启动外部进程", launches.length === 0, `launched ${launches.length}`);

// 体积明显不对的占位文件必须被拒绝，并给出可读原因
const ffmpegKey = keyOf("plugin", "bin/ffmpeg.exe");
const realFfmpeg = files.get(ffmpegKey);
files.set(ffmpegKey, makeExecutable(1024));
const bogus = await transcoder.detect(true);
check(
  "过小的 ffmpeg 被识别为无效",
  bogus === "" && /体积异常/.test(transcoder.detectReason),
  transcoder.detectReason,
);
files.set(ffmpegKey, realFfmpeg);
await transcoder.detect(true);

// ---- 分块读取：跨过宿主 4 MiB 单次上限 ----
const bigRel = "spec-tmp/big.raw";
const bigSize = 5 * 1024 * 1024 + 123;
{
  const buf = Buffer.alloc(bigSize);
  for (let i = 0; i < bigSize; i += 1) buf[i] = i % 251;
  await ctx.fs.writeFile(bigRel, buf, { overwrite: true, createDirectories: true });
  const read = await mod.getRuntime().analyzer.readAll(absInPluginOf(bigRel), bigSize);
  const headOk = read[0] === 0 && read[1] === 1 && read[2] === 2;
  const tailOk = read[bigSize - 1] === (bigSize - 1) % 251;
  check("跨 4MiB 边界的文件能完整读回", read.length === bigSize && headOk && tailOk, `${read.length} / ${bigSize}`);
  await ctx.fs.deleteFile(bigRel);
}

// ---- 音质体检：分析对象必须标明「是什么档」，不能含糊 ----
const analyzer = mod.getRuntime().analyzer;
// jsdom 没有 canvas 2D 上下文，给一个最小可用的桩，让渲染流程能被真实执行到
const makeFakeCanvas = (w, h) => ({
  width: w,
  height: h,
  getContext: () => ({
    fillStyle: "",
    font: "",
    textBaseline: "",
    strokeStyle: "",
    fillRect() {},
    fillText() {},
    measureText: (t) => ({ width: String(t).length * 6 }),
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    save() {},
    restore() {},
    createImageData: (cw, ch) => ({ width: cw, height: ch, data: new Uint8ClampedArray(cw * ch * 4) }),
    putImageData() {},
  }),
  toDataURL: () => "data:image/png;base64,HARNESS",
});
analyzer.canvasFactory = makeFakeCanvas;
check("体检分析器已创建", Boolean(analyzer) && typeof analyzer.analyze === "function", "");

const specSong = {
  hash: "e".repeat(32),
  mixSongId: 268594504,
  albumAudioId: 268594504,
  albumId: 7777,
  title: "音质对照测试",
  artist: "测试",
  album: "测试",
  duration: 250,
};

// 1) best：走下载同一套优先级，主动解析，标签必须等于实际取到的档位
const bestInput = await analyzer.pickInput(specSong, "best");
check(
  "最高可用模式标注真实音质",
  bestInput?.source === "api" && Boolean(bestInput?.quality),
  `${bestInput?.source} / ${bestInput?.quality} / ${bestInput?.detail}`,
);
check(
  "最高可用模式带音质 hash 便于核对",
  /hash [0-9a-f]{8}/.test(bestInput?.detail || ""),
  bestInput?.detail,
);

// 2) player：没有观测记录时给出可操作提示，而不是空结果
let playerError = "";
try {
  await analyzer.pickInput({ ...specSong, hash: "a9".repeat(16) }, "player");
} catch (error) {
  playerError = error?.message || String(error);
}
check("当前播放模式无观测时提示明确", /先播放几秒|当前播放/.test(playerError), playerError);

// 3) player：有观测时标签必须来自观测，而不是猜
const obs = mod.getRuntime().observer;
obs.record(
  { hash: "b7".repeat(16), title: "观察到的歌" },
  "viper_clear",
  { url: "https://example.invalid/observed.flac", ext: "flac" },
  "catalog",
);
const playerInput = await analyzer.pickInput({ ...specSong, hash: "b7".repeat(16) }, "player");
check("当前播放模式标签来自实际观测", playerInput?.quality === "viper_clear", playerInput?.quality);

// 4) local：没有本地文件时必须明确拒绝
let localError = "";
try {
  // 指纹靠 mixSongId，必须换成没下载过的曲目，否则会命中前面下载的本地文件
  await analyzer.pickInput({ ...specSong, hash: "c8".repeat(16), mixSongId: 888001, albumAudioId: 888001 }, "local");
} catch (error) {
  localError = error?.message || String(error);
}
check("本地文件模式无文件时提示明确", /还没有下载到本地/.test(localError), localError);

// 5) 播放音质与分析音质不同时，必须能对比出来（这正是"显示的音质和我在听的不一样"的场景）
const cmp = mod.getRuntime().observer.playingQualityFor(specSong.hash);
check(
  "能取到播放器当前音质用于对照",
  cmp === null || typeof cmp.quality === "string",
  cmp ? cmp.quality : "无观测",
);

// ---- 体检对话框：双视图 + 音质对照 真渲染 ----
const specTeleport = registered.teleports.find((t) => t.options?.id === "edm-spectrum-dialog");
let specHost = null;
try {
  const mounted = mountComponent(specTeleport.component);
  specHost = mounted.host;
  await new Promise((r) => setTimeout(r, 30));
  check("体检对话框未打开时不渲染", !(specHost.textContent || "").includes("音质体检"), "");

  const ui = mod.getRuntime().ui;
  ui.spectrum.open = true;
  ui.spectrum.loading = false;
  ui.spectrum.error = "";
  ui.spectrum.mode = "best";
  ui.spectrum.view = "bars";
  ui.spectrum.result = {
    track: { title: "对照测试曲", artist: "测试歌手" },
    input: {
      kind: "file",
      quality: "viper_clear",
      label: "本地文件（已是最高档）",
      detail: "蝰蛇超清（viper_clear） · 94.3 MB",
      relPath: "薛之谦/绅士/绅士.flac",
    },
    playing: { quality: "high", stage: "catalog" },
    sameAsPlaying: false,
    trail: [
      { stage: "catalog", quality: "high" },
      { stage: "before-catalog", quality: "flac" },
    ],
    bands: [
      { f: 1000, w: 640, label: "1k", db: -20.5 },
      { f: 4000, w: 2400, label: "4k", db: -33.2 },
      { f: 12000, w: 3000, label: "12k", db: -49.6 },
    ],
    verdict: { level: "ok", title: "未检测到明显频段截断", detail: "有效带宽约 12k。" },
    declaredText: "96 kHz · 24 bit · 2ch",
    screening: { verdict: "upsampled", note: "声明 96.0kHz，但 22.0kHz 以上断了——疑似上采样。" },
    imageUrl: "echo-plugin-media://spec",
    imageRef: null,
  };
  await new Promise((r) => setTimeout(r, 30));

  const text = specHost.textContent || "";
  check("对话框显示分析对象的音质", text.includes("蝰蛇超清"), "");
  check("对话框并列显示播放器音质", text.includes("播放器音质") && text.includes("Hi-Res"), "");
  check("音质不一致时给出提示", text.includes("不是同一档") || text.includes("与本次分析不同"), "");
  check("默认展示分频段强度", text.includes("分频段强度") && text.includes("1k"), "");
  check("显示视图序号 1 / 2", text.includes("1 / 2"), "");
  check("对话框显示筛查结论", text.includes("疑似上采样") && text.includes("声明 96 kHz"), "");

  const arrows = [...specHost.querySelectorAll("button")].filter((b) => ["←", "→"].includes(b.textContent.trim()));
  check("有左右切换按钮", arrows.length === 2, `${arrows.length} 个`);
  if (arrows.length) {
    arrows[0].click();
    await new Promise((r) => setTimeout(r, 40));
    const mapText = specHost.textContent || "";
    check("切到彩色地图视图", mapText.includes("强度-频率-时间") && mapText.includes("2 / 2"), mapText.slice(0, 60));
    const img = specHost.querySelector("img.edm-spectrum-img");
    check("地图视图渲染图片", Boolean(img) && img.getAttribute("src") === "echo-plugin-media://spec", img?.getAttribute("src"));
    arrows[1].click();
    await new Promise((r) => setTimeout(r, 40));
    check("能用右键切回柱状图", (specHost.textContent || "").includes("分频段强度"), "");
  }
} catch (error) {
  check("体检对话框渲染", false, error.stack?.split("\n").slice(0, 3).join(" | "));
} finally {
  const ui2 = mod.getRuntime().ui;
  ui2.spectrum.open = false;
  ui2.spectrum.result = null;
}

// ---- 新分析链路：ffmpeg 只解码，FFT/上色自算 ----
const analyzerPcm = mod.getRuntime().analyzer;
analyzerPcm.pcmSeconds = 900; // 默认安全上限（不等于截断）

const launchesBeforeAnalyze = launches.length;
const specResult = await analyzerPcm.analyze(
  { hash: "e".repeat(32), mixSongId: 268594504, title: "频谱测试", artist: "测试" },
  () => {},
  {
    mode: "local",
    input: {
      kind: "file",
      path: absInPluginOf("sample.flac"),
      quality: "high",
      source: "local",
      label: "测试文件",
      detail: "Hi-Res",
    },
  },
);
check("分析只调用一次 ffmpeg（解码）", launches.length - launchesBeforeAnalyze === 1, `启动 ${launches.length - launchesBeforeAnalyze} 次`);
check("分析结果自带频谱图", /^data:image\/png/.test(specResult.imageUrl || ""), (specResult.imageUrl || "").slice(0, 24));
check("九个频段全部有值", specResult.bands.filter((b) => Number.isFinite(b.db)).length === 9, "");
check(
  "频段随频率衰减（合成信号 1k>4k>16k>30k）",
  specResult.bands.find((b) => b.label === "1k").db > specResult.bands.find((b) => b.label === "4k").db &&
    specResult.bands.find((b) => b.label === "4k").db > specResult.bands.find((b) => b.label === "20k").db,
  specResult.bands.map((b) => `${b.label}:${b.db.toFixed(0)}`).join(" "),
);
check("分析结果带 PCM 时长", specResult.pcmSeconds > 0, String(specResult.pcmSeconds));

// ---- 整首分析：不截断、流式与批量一致、上限保护 ----
{
  const launchesBeforeFull = launches.length;
  const full = await analyzerPcm.analyze(
    { hash: "e".repeat(32), mixSongId: 268594504, title: "整首测试", artist: "测试", duration: 210 },
    () => {},
    { mode: "local", input: { kind: "file", path: absInPluginOf("sample.flac"), quality: "high", label: "测试文件" } },
  );
  const decodeArgs = launches[launches.length - 1]?.args ?? [];
  check(
    "解码命令不再带 -t 截断",
    !decodeArgs.includes("-t"),
    decodeArgs.slice(0, 8).join(" "),
  );
  check(
    "解码统一到 96kHz 单声道 s16le",
    decodeArgs.includes("-ar") && decodeArgs.includes("96000") && decodeArgs.includes("s16le"),
    "",
  );
  check(
    "分析覆盖整个文件时长",
    Math.abs(full.pcmSeconds - 4) < 0.05,
    `${full.pcmSeconds?.toFixed(2)}s（模拟 PCM 4s）`,
  );
  check("整首分析只启动一次 ffmpeg", launches.length - launchesBeforeFull === 1, "");

  // 上限保护：显式把上限压到 2 秒，超长输入才应出现 -t
  const keep = analyzerPcm.maxSeconds;
  analyzerPcm.maxSeconds = 2;
  await analyzerPcm.decodePcm(absInPluginOf("sample.flac"), () => {}, 100);
  const capped = launches[launches.length - 1]?.args ?? [];
  check("超过上限时才截断", capped.includes("-t") && capped[capped.indexOf("-t") + 1] === "2", capped.slice(0, 6).join(" "));
  analyzerPcm.maxSeconds = keep;
}

// ---- 在线缓冲停顿不能被误判为"解码结束" ----
{
  const argsProbe = launches.flatMap((l) => l.args || []);
  check("解码命令带 -progress 输出", argsProbe.includes("-progress"), "");

  // 模拟在线流：文件大小不再增长，但 ffmpeg 只写 progress=continue（还在缓冲）
  mockFlags.progress = "stall";
  const keepTimeout = analyzerPcm.decodeTimeoutMs;
  analyzerPcm.decodeTimeoutMs = 1500;
  const t0 = Date.now();
  const partial = await analyzerPcm.decodePcm(absInPluginOf("sample.flac"), () => {}, 300);
  const waited = Date.now() - t0;
  analyzerPcm.decodeTimeoutMs = keepTimeout;
  mockFlags.progress = "end";
  check(
    "缓冲停顿不会被当成结束（等到超时才收尾）",
    waited >= 1300,
    `等待 ${waited}ms`,
  );
  check("超时后仍返回已解出的数据", partial.size > 4096, `${(partial.size / 1024).toFixed(0)}KB`);
}

// ---- 流式 FFT 必须与一次性批量计算逐位一致 ----
{
  const dsp = await import("./src/dsp.js");
  const sr = 96000;
  const N = sr * 6;
  const x = new Float32Array(N);
  for (let i = 0; i < N; i += 1) {
    x[i] = 0.4 * Math.sin((2 * Math.PI * 1000 * i) / sr) + 0.12 * Math.sin((2 * Math.PI * 7500 * i) / sr);
  }
  const opts = { columns: 120, fftSize: 4096 };
  const batch = dsp.computeSpectrogram(x, sr, opts);
  const acc = dsp.createSpectrogramAccumulator({ ...opts, sampleRate: sr, totalSamples: N });
  const CHUNK = 99991; // 故意用非整除、且与窗口不对齐的块大小
  for (let off = 0; off < N; off += CHUNK) acc.push(x.subarray(off, Math.min(N, off + CHUNK)), off);
  const streamed = acc.finish();
  let maxDiff = 0;
  for (let i = 0; i < batch.db.length; i += 1) {
    const d = Math.abs(batch.db[i] - streamed.db[i]);
    if (d > maxDiff) maxDiff = d;
  }
  check("流式与批量结果逐位一致", maxDiff < 1e-3, `最大差异 ${maxDiff.toExponential(2)} dB`);
  check("跨块窗口不丢采样（峰值一致）", Math.abs(batch.peak - streamed.peak) < 1e-6, "");
}

// ---- 多版本对比：同一坐标系 ----
const cmpRecords = [
  {
    fp: "mx:992001",
    quality: "flac",
    qualityLabel: "无损",
    directory_id: "dir-1",
    rel_path: "对比/a.flac",
    bytes: 4096,
  },
  {
    fp: "mx:992001",
    quality: "high",
    qualityLabel: "Hi-Res",
    directory_id: "dir-1",
    rel_path: "对比/b.flac",
    bytes: 8192,
  },
];
const cmpResult = await analyzerPcm.compareRecords(cmpRecords, () => {});
check("对比返回合成图", /^data:image\/png/.test(cmpResult.imageUrl || ""), (cmpResult.imageUrl || "").slice(0, 24));
check("对比包含全部版本", cmpResult.versions.length === 2, cmpResult.versions.map((v) => v.quality).join(","));
check(
  "对比结果带带宽与高频落差",
  cmpResult.versions.every((v) => Number.isFinite(v.bandwidth) && (v.tilt === null || Number.isFinite(v.tilt))),
  cmpResult.versions.map((v) => `${v.quality}:${v.bandwidth}Hz/${v.tilt?.toFixed(1)}`).join(" "),
);
check("对比使用统一 dB 基准", Number.isFinite(cmpResult.sharedPeak), String(cmpResult.sharedPeak));

let cmpErr = "";
try {
  await analyzerPcm.compareRecords([cmpRecords[0]], () => {});
} catch (error) {
  cmpErr = error?.message || String(error);
}
check("只有一个版本时明确拒绝对比", /至少需要两个/.test(cmpErr), cmpErr);


// ---- 回归：getMany 返回的是驼峰缓存对象，对比不能被它卡住 ----
{
  const rtCmp = mod.getRuntime();
  const cached = rtCmp.store.getMany("mx:555001");
  check(
    "索引缓存是驼峰命名（relPath/directoryId）",
    cached.length >= 2 && Boolean(cached[0].relPath) && Boolean(cached[0].directoryId),
    `${cached.length} 条 / ${Object.keys(cached[0] || {}).join(",")}`,
  );

  // 直接喂缓存对象给对比器（这就是线上真实的数据形态）
  const cmpFromCache = await rtCmp.analyzer.compareRecords(cached, () => {});
  check(
    "缓存对象能直接参与对比",
    cmpFromCache.versions.length === cached.length,
    `${cmpFromCache.versions.length} / ${cached.length}`,
  );

  // 再走一遍 UI 入口：compareRow 拿的是数据库行，内部靠 getMany 取版本
  const dbRow = (await rtCmp.store.list({ limit: 200 })).rows.find((r) => r.fp === "mx:555001");
  rtCmp.ui.spectrum.open = true;
  rtCmp.ui.spectrum.error = "";
  await rtCmp.actions.compareRow(dbRow);
  check(
    "从列表行点对比能拿到全部版本",
    rtCmp.ui.spectrum.compare.ready === true && rtCmp.ui.spectrum.compare.versions.length >= 2,
    `ready=${rtCmp.ui.spectrum.compare.ready} n=${rtCmp.ui.spectrum.compare.versions.length} err=${rtCmp.ui.spectrum.error || "无"}`,
  );
  check("对比没有报“文件不足”", !/不足两个|只有一个音质/.test(rtCmp.ui.spectrum.error || ""), rtCmp.ui.spectrum.error || "无");
  rtCmp.ui.spectrum.open = false;
  rtCmp.ui.spectrum.compare = { ready: false, imageUrl: "", versions: [], error: "" };
}

// ---- 优化项回归：缓存 / 并行解码 / 响度对齐 / 筛查 / CSV / 全库核验 ----
{
  const rt6 = mod.getRuntime();
  // 缓存键用源文件大小，所以探针文件必须真实存在（这里放在插件目录里）
  files.set(keyOf("plugin", "cache-probe.flac"), makeBuffer(5000, 21));
  const oneInput = { kind: "file", path: absInPluginOf("cache-probe.flac"), quality: "high", label: "缓存测试" };
  const first = await analyzerPcm.analyze({ hash: "f1".repeat(8), title: "缓存", duration: 4 }, () => {}, { mode: "local", input: oneInput });
  const launchesAfterFirst = launches.length;
  const second = await analyzerPcm.analyze({ hash: "f1".repeat(8), title: "缓存", duration: 4 }, () => {}, { mode: "local", input: oneInput });
  check("首次分析未命中缓存", first.cacheHit === false, String(first.cacheHit));
  check("再次分析命中缓存", second.cacheHit === true, String(second.cacheHit));
  check("命中缓存时不再启动 ffmpeg", launches.length === launchesAfterFirst, `新增 ${launches.length - launchesAfterFirst} 次`);
  check("缓存命中仍返回完整结果", second.bands.length === 9 && /^data:image\/png/.test(second.imageUrl), "");

  check("分析结果带声明规格字段", "declaredText" in first, String(first.declaredText || "空"));
  check("分析结果带筛查结论", typeof first.screening?.verdict === "string", first.screening?.verdict || "无");

  // 并行解码：三个未缓存的版本应各起一次 ffmpeg
  const mkRec = (i) => ({ fp: `mx:8${i}`, quality: i % 2 ? "flac" : "high", directory_id: "dir-1", rel_path: `并行/${i}.flac`, bytes: 1000 + i, duration: 4 });
  const beforeParallel = launches.length;
  const par = await analyzerPcm.compareRecords([mkRec(1), mkRec(2), mkRec(3)], () => {});
  check("三个版本并行解码（各一次 ffmpeg）", launches.length - beforeParallel === 3, `启动 ${launches.length - beforeParallel} 次`);
  check("对比默认按响度对齐", par.alignLoudness === true && par.versions.every((v) => Number.isFinite(v.loudnessShift)), "");
  check("对比结果带声明与筛查", par.versions.every((v) => "declaredText" in v && "screening" in v), "");

  // CSV 转义
  const { toCsv } = await import("./src/exporter.js");
  const csv = toCsv(["a", "b"], [["x,y", 'he said "hi"']]);
  check("CSV 正确转义逗号与引号", csv === 'a,b\r\n"x,y","he said ""hi"""', JSON.stringify(csv));

  // 全库核验
  await rt6.actions.scanLibrary();
  check("全库核验跑完", rt6.ui.scan.running === false && rt6.ui.scan.done === rt6.ui.scan.total && rt6.ui.scan.total > 0, `${rt6.ui.scan.done}/${rt6.ui.scan.total}`);
  check("全库核验每条都有结论", rt6.ui.scan.items.every((it) => (it.ok ? Boolean(it.verdictLabel) : Boolean(it.error))), "");
  rt6.ui.scan.open = false;
}

// ---- 对比对话框：渲染表格 + 共用坐标系说明 ----
if (specHost) {
  try {
    const uiCmp = mod.getRuntime().ui;
    uiCmp.spectrum.open = true;
    uiCmp.spectrum.mode = "compare";
    uiCmp.spectrum.loading = false;
    uiCmp.spectrum.error = "";
    uiCmp.spectrum.compare = {
      ready: true,
      imageUrl: "data:image/png;base64,HARNESS",
      versions: [
        { quality: "flac", qualityLabel: "无损 · SQ", bytes: 46 * 1024 * 1024, bandwidth: 22050, tilt: -21.4, relPath: "a.flac" },
        { quality: "viper_clear", qualityLabel: "蝰蛇超清 · VPC", bytes: 94 * 1024 * 1024, bandwidth: 47000, tilt: -14.2, relPath: "b.flac" },
      ],
    };
    await new Promise((r) => setTimeout(r, 40));

    const text = specHost.textContent || "";
    check("对比视图显示标题", text.includes("同曲多版本对比"), "");
    check("对比表格有表头", text.includes("声明") && text.includes("带宽") && text.includes("落差"), "");
    check("对比表格列出各版本", text.includes("无损") && text.includes("蝰蛇超清"), "");
    check("对比说明共用坐标系", text.includes("同一个 dB 基准") || text.includes("共用同一条频率轴"), "");
    const rows = specHost.querySelectorAll(".edm-compare-tr");
    check("对比表格行数正确（表头 + 2 版本）", rows.length === 3, `${rows.length} 行`);
    const img = specHost.querySelector("img.edm-spectrum-img");
    check("对比图已渲染", Boolean(img), img?.getAttribute("src")?.slice(0, 20));
  } catch (error) {
    check("对比对话框渲染", false, error.stack?.split("\n").slice(0, 3).join(" | "));
  } finally {
    const uiEnd = mod.getRuntime().ui;
    uiEnd.spectrum.open = false;
    uiEnd.spectrum.mode = "best";
    uiEnd.spectrum.compare = { ready: false, imageUrl: "", versions: [], error: "" };
  }
}

// ---- 下载列表：音质检测入口 + 删除（含歌词） ----
const rt = mod.getRuntime();
const libStore = rt.store;
const dirForTest = rt.directories.findAvailable("dir-1");

// 造一条带歌词的完整记录
const relAudio = "删除测试/测试歌.flac";
const relLyric = "删除测试/测试歌.lrc";
files.set(keyOf("dir-1", relAudio), makeBuffer(4096, 11));
files.set(keyOf("dir-1", relLyric), Buffer.from("[00:00.00]测试歌词", "utf8"));
await libStore.upsert({
  fp: "mx:990001",
  quality: "flac",
  hash: "1a".repeat(16),
  mixSongId: 990001,
  title: "删除测试",
  artist: "测试",
  album: "测试",
  duration: 180,
  format: "native",
  ext: "flac",
  directoryId: "dir-1",
  relPath: relAudio,
  bytes: 4096,
  lyricPath: relLyric,
  status: "completed",
  createdAt: Date.now(),
});
let libRows = (await libStore.list({ limit: 50 })).rows;
const delRow = libRows.find((r) => r.fp === "mx:990001");
check("索引里能读到歌词路径", delRow?.lyric_path === relLyric, delRow?.lyric_path);

// 1) 音质检测：文件不存在时给出明确原因（不静默失败）
await rt.actions.analyzeRow({
  fp: "mx:990002",
  quality: "flac",
  directory_id: "dir-1",
  rel_path: "删除测试/根本没有.flac",
  title: "缺失文件",
  hash: "2b".repeat(16),
});
check(
  "对缺失文件点检测会说明原因",
  !rt.ui.spectrum.loading && /文件已不存在/.test(rt.ui.spectrum.error || ""),
  rt.ui.spectrum.error,
);

// 2) 音质检测：目录授权失效时给出可操作提示
await rt.actions.analyzeRow({
  fp: "mx:990003",
  quality: "flac",
  directory_id: "no-such-dir",
  rel_path: "x.flac",
  title: "失效目录",
  hash: "3c".repeat(16),
});
check(
  "目录失效时提示重新授权",
  /目录授权|重新授权/.test(rt.ui.spectrum.error || ""),
  rt.ui.spectrum.error,
);
rt.ui.spectrum.open = false;
rt.ui.spectrum.error = "";

// 3) 不勾选「同时删除本地文件」：只摘索引，文件保留
await rt.actions.deleteRow(delRow, false);
const stillThere = files.has(keyOf("dir-1", relAudio));
const stillLrc = files.has(keyOf("dir-1", relLyric));
const idxGone = (await libStore.list({ limit: 50 })).rows.every((r) => r.fp !== "mx:990001");
check("仅移除索引时文件保留", stillThere && stillLrc, `音频=${stillThere} 歌词=${stillLrc}`);
check("仅移除索引时索引已删除", idxGone, "");

// 4) 勾选「同时删除本地文件」：音频 + 歌词一起删
await libStore.upsert({
  fp: "mx:990004",
  quality: "flac",
  hash: "4d".repeat(16),
  mixSongId: 990004,
  title: "删除测试2",
  artist: "测试",
  album: "测试",
  duration: 180,
  format: "native",
  ext: "flac",
  directoryId: "dir-1",
  relPath: relAudio,
  bytes: 4096,
  lyricPath: relLyric,
  status: "completed",
  createdAt: Date.now(),
});
libRows = (await libStore.list({ limit: 50 })).rows;
const delRow2 = libRows.find((r) => r.fp === "mx:990004");
await rt.actions.deleteRow(delRow2, true);
check(
  "勾选删除文件时音频与歌词一并删除",
  !files.has(keyOf("dir-1", relAudio)) && !files.has(keyOf("dir-1", relLyric)),
  `音频=${files.has(keyOf("dir-1", relAudio))} 歌词=${files.has(keyOf("dir-1", relLyric))}`,
);

// 5) 歌词文件本就不存在时不应报错（只删存在的那个）
await libStore.upsert({
  fp: "mx:990005",
  quality: "high",
  hash: "5e".repeat(16),
  mixSongId: 990005,
  title: "无歌词测试",
  artist: "测试",
  album: "测试",
  duration: 180,
  format: "native",
  ext: "flac",
  directoryId: "dir-1",
  relPath: relAudio,
  bytes: 4096,
  lyricPath: "删除测试/不存在的歌词.lrc",
  status: "completed",
  createdAt: Date.now(),
});
files.set(keyOf("dir-1", relAudio), makeBuffer(4096, 12));
libRows = (await libStore.list({ limit: 50 })).rows;
const delRow3 = libRows.find((r) => r.fp === "mx:990005");
let lyricErr = "";
try {
  await rt.actions.deleteRow(delRow3, true);
} catch (error) {
  lyricErr = error?.message || String(error);
}
check("歌词缺失时删除不报错", lyricErr === "", lyricErr);

// 6) 删除确认弹窗：勾选状态 + 真删
const delTeleport = registered.teleports.find((t) => t.options?.id === "edm-delete-dialog");
let delHost = null;
try {
  const mounted = mountComponent(delTeleport.component);
  delHost = mounted.host;
  await new Promise((r) => setTimeout(r, 20));
  check("删除弹窗默认不渲染", !(delHost.textContent || "").includes("删除这条下载记录"), "");

  files.set(keyOf("dir-1", relAudio), makeBuffer(3072, 13));
  files.set(keyOf("dir-1", relLyric), Buffer.from("[00:00.00]歌词", "utf8"));
  await libStore.upsert({
    fp: "mx:990006",
    quality: "viper_clear",
    hash: "6f".repeat(16),
    mixSongId: 990006,
    title: "弹窗删除测试",
    artist: "测试",
    album: "测试",
    duration: 200,
    format: "native",
    ext: "flac",
    directoryId: "dir-1",
    relPath: relAudio,
    bytes: 3072,
    lyricPath: relLyric,
    status: "completed",
    createdAt: Date.now(),
  });
  libRows = (await libStore.list({ limit: 50 })).rows;
  const rowForDialog = libRows.find((r) => r.fp === "mx:990006");
  rt.actions.openRowDelete(rowForDialog);
  await new Promise((r) => setTimeout(r, 40));

  const dialogText = delHost.textContent || "";
  check("弹窗显示曲名与音质", dialogText.includes("弹窗删除测试") && dialogText.includes("蝰蛇超清"), "");
  check("弹窗有「同时删除本地文件」复选框", dialogText.includes("同时删除本地文件"), "");

  const box = delHost.querySelector(".edm-check input[type=checkbox]");
  check("默认不勾选删文件", Boolean(box) && box.checked === false, "");

  const confirmBtn = [...delHost.querySelectorAll("button")].find((b) => b.textContent.trim() === "移除索引");
  check("未勾选时按钮文案为「移除索引」", Boolean(confirmBtn), "");
  if (box) {
    box.checked = true;
    box.dispatchEvent(new dom.window.Event("change"));
    await new Promise((r) => setTimeout(r, 40));
  }
  const delBtn = [...delHost.querySelectorAll("button")].find(
    (b) => b.textContent.trim() === "删除文件并移除记录",
  );
  check("勾选后按钮变为删除文件", Boolean(delBtn), "");
  if (delBtn) {
    delBtn.click();
    await new Promise((r) => setTimeout(r, 120));
  }
  const afterRows = (await libStore.list({ limit: 50 })).rows;
  check(
    "从弹窗确认后文件与索引都消失",
    !files.has(keyOf("dir-1", relAudio)) && afterRows.every((r) => r.fp !== "mx:990006"),
    `文件在=${files.has(keyOf("dir-1", relAudio))} 记录在=${afterRows.some((r) => r.fp === "mx:990006")}`,
  );
  check("弹窗已关闭", rt.ui.rowDelete.open === false, "");
} catch (error) {
  check("删除弹窗渲染", false, error.stack?.split("\n").slice(0, 3).join(" | "));
}

// ---- 只移除索引后再次下载：必须接管原文件，不能产生 (1) 副本 ----
const adoptSong = {
  hash: "7a".repeat(16),
  mixSongId: 990100,
  albumAudioId: 990100,
  albumId: 1234,
  title: "接管测试",
  artist: "测试",
  album: "接管",
  duration: 150,
};
const adoptJob1 = mgr.enqueue(adoptSong, { source: "manual", quality: "flac", directoryId: "dir-1" });
await waitFor(() => {
  const j = mgr.snapshot().find((x) => x.id === adoptJob1.id);
  return j && ["completed", "failed", "skipped"].includes(j.status);
}, 8000);
const adoptRel = mgr.snapshot().find((x) => x.id === adoptJob1.id)?.relPath;
check("首次下载落到预期路径", Boolean(adoptRel), adoptRel);

// 模拟"只移除索引、文件保留"
const adoptRow = (await rt.store.list({ limit: 100 })).rows.find((r) => r.fp === "mx:990100");
await rt.actions.deleteRow(adoptRow, false);
check("移除索引后文件仍在", files.has(keyOf("dir-1", adoptRel)), adoptRel);

const downloadCountBefore = downloadLog.length;
const adoptJob2 = mgr.enqueue(adoptSong, { source: "manual", quality: "flac", directoryId: "dir-1" });
await waitFor(() => {
  const j = mgr.snapshot().find((x) => x.id === adoptJob2.id);
  return j && ["completed", "failed", "skipped"].includes(j.status);
}, 8000);
const adoptJob2State = mgr.snapshot().find((x) => x.id === adoptJob2.id);
check(
  "再次下载时接管已有文件而不是重下",
  adoptJob2State?.status === "skipped",
  `${adoptJob2State?.status} ${adoptJob2State?.warning || ""}`,
);
check(
  "接管后不产生 (1) 副本",
  adoptJob2State?.relPath === adoptRel,
  `${adoptRel} → ${adoptJob2State?.relPath}`,
);
check(
  "接管时没有发起新的下载请求",
  downloadLog.length === downloadCountBefore,
  `请求数 ${downloadCountBefore} → ${downloadLog.length}`,
);
const adoptRestored = (await rt.store.list({ limit: 100 })).rows.find((r) => r.fp === "mx:990100");
check("接管后索引记录恢复", Boolean(adoptRestored) && adoptRestored.rel_path === adoptRel, adoptRestored?.rel_path);

// ---- 列表行操作按钮：音质检测 / 重新下载 / 删除 ----
try {
  const libTab = [...pageHost.querySelectorAll("button")].find((b) => (b.textContent || "").includes("已下载"));
  check("找到已下载页签", Boolean(libTab), libTab?.textContent?.trim());
  if (libTab) {
    libTab.click();
    await new Promise((r) => setTimeout(r, 180));
    const rowButtons = [...pageHost.querySelectorAll(".edm-ops button")].map((b) => (b.textContent || "").trim());
    check(
      "列表行有音质检测按钮",
      rowButtons.includes("音质检测"),
      rowButtons.slice(0, 9).join(" | "),
    );
    check(
      "列表行有删除按钮",
      rowButtons.includes("删除"),
      "",
    );
    check(
      "不再保留与删除重复的移除索引",
      !rowButtons.includes("移除索引"),
      "",
    );
  }
} catch (error) {
  check("列表行按钮渲染", false, error.stack?.split("\n").slice(0, 2).join(" | "));
}

// ---- 汇总 ----
console.log("\n--- 下载调用记录 ---");
console.log(downloadLog.map((d) => `${d.target.relativePath} ← ${String(d.url).slice(0, 46)}`).join("\n"));
console.log("\n--- Toast ---");
console.log(toasts.slice(0, 12).map(([k, m]) => `[${k}] ${m}`).join("\n"));

// ---- 本地曲库曲目：核验必须直接按文件分析，不走酷狗取流/下载库 ----
{
  const asLib = mod.getRuntime().analyzer.localLibraryFile({ audioUrl: "file:///E:/Music/a.flac" });
  const norm = (v) => String(v || "").split(String.fromCharCode(92)).join("/");
  check("file:// 曲目被识别为本地文件", norm(asLib?.path) === "E:/Music/a.flac", asLib?.path || "null");

  const byPath = mod.getRuntime().analyzer.localLibraryFile({ filePath: "E:/Music/b.flac" });
  check("带 filePath 的曲目也能识别", norm(byPath?.path) === "E:/Music/b.flac", byPath?.path || "null");

  const notLocal = mod.getRuntime().analyzer.localLibraryFile({ hash: "ABC", audioUrl: "https://x/y.flac" });
  check("在线曲目不会被误判", notLocal === null, String(notLocal));

  const picked = await mod.getRuntime().analyzer.pickInput({ audioUrl: "file:///E:/Music/a.flac", title: "本地曲" }, "best");
  check("本地曲目优先按文件核验", picked?.source === "library" && picked?.kind === "file", picked?.label || "");
}

// ---- 停在「进行中」时，已下载数量也要自动更新（不需要切标签） ----
{
  const tabs = () => [...pageHost.querySelectorAll(".edm-tab")];
  const activeTab = tabs().find((b) => (b.textContent || "").includes("进行中"));
  activeTab?.click();
  await new Promise((r) => setTimeout(r, 80));

  const countOf = (b) => Number(((b?.textContent || "").match(/\((\d+)\)/) || [0, 0])[1]);
  const beforeEl = tabs().find((b) => (b.textContent || "").includes("已下载"));
  const n0 = countOf(beforeEl);

  const freshSong = {
    hash: "c".repeat(32),
    mixSongId: 777001,
    albumAudioId: 777001,
    albumId: 999,
    title: "动态计数测试",
    artist: "测试歌手",
    album: "测试专辑",
    duration: 180,
  };
  const mgr = mod.getRuntime().manager;
  const job = mgr.enqueue(freshSong, { source: "manual", directoryId: "dir-1" });
  await waitFor(() => ["completed", "failed", "skipped"].includes(mgr.snapshot().find((j) => j.id === job.id)?.status), 6000);
  await new Promise((r) => setTimeout(r, 800));

  const afterCount = countOf(tabs().find((b) => (b.textContent || "").includes("已下载")));
  const stillOnActive = (tabs().find((b) => (b.textContent || "").includes("进行中"))?.className || "").includes("active");
  check("下载完成后仍停在「进行中」", stillOnActive, "");
  check("已下载数量无需切标签自动 +1", afterCount === n0 + 1, `${n0} → ${afterCount}`);
}

// ---- 已下载行：播放按钮把本地文件交给宿主播放器 ----
{
  const libTab = [...pageHost.querySelectorAll(".edm-tab")].find((b) => (b.textContent || "").includes("已下载"));
  check("已下载页签可点击", Boolean(libTab), "");
  libTab?.click();
  await new Promise((r) => setTimeout(r, 200));
  // 用刚才「动态计数测试」那条：它的文件确定还在
  const rows = [...pageHost.querySelectorAll(".edm-row")];
  const row = rows.find((r) => (r.querySelector(".edm-title")?.textContent || "").includes("动态计数测试")) || rows[0];
  const title = row?.querySelector(".edm-title")?.textContent?.trim() || "";
  const playBtn = row ? [...row.querySelectorAll(".edm-ops button")].find((b) => (b.textContent || "").trim() === "播放") : null;
  check("已下载行有播放按钮", Boolean(playBtn), "");
  if (playBtn) {
    const keepSong = { id: "keep-1", hash: "keep-1", title: "原有队列曲目", artist: "原有歌手" };
    ctx.playlist.queue = [keepSong];
    const before = ctx.player.played.length;
    playBtn.click();
    await new Promise((r) => setTimeout(r, 600));
    const last = ctx.player.played[ctx.player.played.length - 1];
    check("点播放把文件交给了宿主播放器", ctx.player.played.length === before + 1, `${before} → ${ctx.player.played.length}`);
    check(
      "默认播放模式：追加到当前播放队列并保留原有曲目",
      last?.options?.appended === true &&
        last?.songs?.length === 2 &&
        last.songs[0]?.title === "原有队列曲目" &&
        last?.options?.requestedSong?.localTrack === true,
      `${(last?.songs || []).map((x) => x.title).join(",")}`,
    );
    check(
      "播放项带 file:// 地址与本地标记",
      String(last?.options?.requestedSong?.audioUrl || "").startsWith("file:///") && last?.options?.requestedSong?.localTrack === true,
      String(last?.options?.requestedSong?.audioUrl || ""),
    );
    check("播放的是该行歌曲", last?.options?.requestedSong?.title === title, `${last?.options?.requestedSong?.title || ""} / ${title}`);
    check(
      "播放前自动在线匹配：歌手/专辑/封面写入 Song",
      last?.options?.requestedSong?.artist === "匹配歌手" &&
        last?.options?.requestedSong?.album === "匹配专辑" &&
        String(last?.options?.requestedSong?.coverUrl || "") === "http://cover.test/a.jpg?size=400",
      `${last?.options?.requestedSong?.artist || ""} / ${last?.options?.requestedSong?.album || ""} / ${last?.options?.requestedSong?.coverUrl || ""}`,
    );
    const resolver = registered.lyricResolvers.find((r) => r.id === "echo-download-local-match");
    const resolved = resolver ? await resolver.resolve({ track: last?.options?.requestedSong }) : null;
    check(
      "注册的歌词解析器为本地播放返回匹配歌词",
      Boolean(resolver) &&
        Boolean(resolver.match({ track: last?.options?.requestedSong })) &&
        String(resolved?.lyric || "").includes("测试歌词"),
      String(resolved?.lyric || "").slice(0, 30),
    );
    const rowHashCalls = kugouMusic.lyricCalls.filter((c) => c.hash === "c".repeat(32));
    check(
      "歌词请求不把 Audioid 当 albumAudioId，且 albumAudioId 被拒时去掉参数重试",
      rowHashCalls.length >= 2 &&
        rowHashCalls.every((c) => String(c.albumAudioId ?? "") !== "88") &&
        rowHashCalls.some((c) => c.albumAudioId === undefined),
      JSON.stringify(rowHashCalls.map((c) => ({ duration: c.duration, albumAudioId: c.albumAudioId }))),
    );
    check(
      "匹配歌词落盘为同名 .lrc",
      [...files.entries()].some(([k, buf]) => String(k).endsWith(".lrc") && Buffer.from(buf).toString("utf8").includes("测试歌词")),
      "",
    );
    const matchBtn = row ? [...row.querySelectorAll(".edm-ops button")].find((b) => (b.textContent || "").trim() === "匹配信息") : null;
    check("已下载行有「匹配信息」按钮", Boolean(matchBtn), "");
    if (matchBtn) {
      matchBtn.click();
      await new Promise((r) => setTimeout(r, 500));
      const rowAfter = [...pageHost.querySelectorAll(".edm-row")].find((r) => {
        const t = r.querySelector(".edm-title")?.textContent || "";
        return t.includes("动态计数测试");
      });
      const meta = rowAfter?.querySelector(".edm-meta")?.textContent || "";
      check(
        "手动匹配后行内显示匹配歌手/专辑与封面",
        Boolean(rowAfter?.querySelector(".edm-cover")) &&
          Boolean(rowAfter?.querySelector(".edm-badge.tone-info")) &&
          meta.includes("匹配歌手") &&
          meta.includes("匹配专辑"),
        meta.slice(0, 60),
      );
      check("手动匹配提示成功", toasts.some(([, m]) => String(m).includes("已匹配")), "");
    }
    if (row) {
      const beforeDbl = ctx.player.played.length;
      row.dispatchEvent(new window.MouseEvent("dblclick", { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 400));
      const lastDbl = ctx.player.played[ctx.player.played.length - 1];
      check(
        "双击已下载行直接播放该行",
        ctx.player.played.length === beforeDbl + 1 && lastDbl?.options?.requestedSong?.title === title,
        `${beforeDbl} → ${ctx.player.played.length}`,
      );
      const beforeBtnDbl = ctx.player.played.length;
      playBtn.dispatchEvent(new window.MouseEvent("dblclick", { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 50));
      check("双击行内按钮不触发整行播放", ctx.player.played.length === beforeBtnDbl, `${beforeBtnDbl} → ${ctx.player.played.length}`);
    }
  }
}

// ---- 播放本地已下载曲目：播放页核验四种模式都必须可用 ----
{
  const rtNow = mod.getRuntime();
  const playedSong = ctx.player.played[ctx.player.played.length - 1]?.options?.requestedSong;
  const prevTrack2 = ctx.player.currentTrack;
  // 模拟真实宿主把当前曲目存成快照：只留基础字段，filePath/audioUrl/插件自定义字段都可能丢
  ctx.player.currentTrack = {
    value: {
      id: playedSong.id,
      hash: playedSong.hash,
      title: playedSong.title,
      artist: playedSong.artist,
      album: playedSong.album,
      duration: playedSong.duration,
    },
  };
  const analyzer = rtNow.analyzer;
  const origAnalyze = analyzer.analyze;
  const origCompareRecords = analyzer.compareRecords;
  let captured = null;
  analyzer.analyze = async (track, onProgress, options = {}) => {
    captured = track;
    const input = await analyzer.pickInput(track, options.mode);
    return {
      input,
      mode: options.mode,
      playing: null,
      sameAsPlaying: false,
      trail: [],
      imageUrl: "data:image/png;base64,AA",
      bands: [],
      summary: {},
      declared: null,
      declaredText: "",
      screening: { verdict: "ok", note: "" },
      spectro: null,
      pcmSeconds: 0,
      cacheHit: false,
      verdict: { level: "ok", title: "", detail: "" },
      at: Date.now(),
      track: { title: track.title, artist: track.artist },
    };
  };
  try {
    rtNow.ui.spectrum.mode = "best";
    await rtNow.actions.openSpectrum();
    check(
      "本地播放核验：快照只剩 local hash 也能找回原曲 hash、已下载记录与文件",
      captured?.hash === "c".repeat(32) && Boolean(captured?.filePath) && captured?.localDownloaded === true,
      `hash=${captured?.hash} path=${captured?.filePath} downloaded=${captured?.localDownloaded}`,
    );
    check(
      "最高可用核验：本地已下载曲目可正常出结果，不把 local hash 交给在线接口",
      rtNow.ui.spectrum.error === "" && Boolean(rtNow.ui.spectrum.result?.input) && rtNow.ui.spectrum.result.input.path !== captured?.localHash,
      `err=${rtNow.ui.spectrum.error || "无"} input=${rtNow.ui.spectrum.result?.input?.label || ""}/${rtNow.ui.spectrum.result?.input?.quality || ""}`,
    );
    const playerInput = await analyzer.pickInput(captured, "player");
    check(
      "当前播放模式：直接分析正在播放的本地文件",
      playerInput.kind === "file" && playerInput.source === "local" && playerInput.path === captured.filePath,
      `${playerInput.kind}/${playerInput.source}/${playerInput.path}`,
    );
    const localInput = await analyzer.pickInput(captured, "local");
    check(
      "本地文件模式：按已下载记录找到本地文件与音质",
      localInput.kind === "file" && localInput.source === "local" && Boolean(localInput.quality),
      `${localInput.kind}/${localInput.source}/${localInput.quality}`,
    );

    // 多版本对比：临时补一条同曲不同音质记录，确认按原曲指纹命中索引
    const row = (await rtNow.store.list({ limit: 200 })).rows.find((r) => (r.title || "").includes("动态计数测试"));
    const fp = row?.fp || "";
    const origGetMany = rtNow.store.getMany.bind(rtNow.store);
    let compareRecords = null;
    rtNow.store.getMany = (key) =>
      key === fp
        ? [
            ...origGetMany(key),
            { fp, quality: "320", status: "completed", relPath: `${row.rel_path || "x"}.mp3`, directoryId: row.directory_id, bytes: 1234 },
          ]
        : origGetMany(key);
    analyzer.compareRecords = async (records, onProgress, options) => {
      compareRecords = records;
      return {
        imageUrl: "data:image/png;base64,AA",
        sharedPeak: -1,
        alignLoudness: true,
        versions: records.map((r) => ({
          quality: r.quality,
          qualityLabel: r.quality,
          bytes: Number(r.bytes || 0),
          relPath: r.rel_path || r.relPath || "",
          declared: null,
          declaredText: "",
          screening: { verdict: "ok", note: "" },
          rmsDb: -10,
          loudnessShift: 0,
          bandwidth: 20000,
          tilt: 18,
          bands: [],
        })),
        at: Date.now(),
      };
    };
    try {
      rtNow.ui.spectrum.mode = "compare";
      await rtNow.actions.analyzeSpectrum("compare");
      check(
        "多版本对比：按原曲指纹命中本地记录并完成对比",
        rtNow.ui.spectrum.error === "" &&
          rtNow.ui.spectrum.compare?.ready === true &&
          Array.isArray(compareRecords) &&
          compareRecords.length >= 2 &&
          rtNow.ui.spectrum.compare.versions.length >= 2,
        `fp=${fp} records=${compareRecords?.length || 0} err=${rtNow.ui.spectrum.error || "无"}`,
      );
    } finally {
      rtNow.store.getMany = origGetMany;
    }
    rtNow.ui.spectrum.open = false;
    rtNow.ui.spectrum.compare = { ready: false, imageUrl: "", versions: [], error: "" };
  } finally {
    analyzer.analyze = origAnalyze;
    analyzer.compareRecords = origCompareRecords;
    ctx.player.currentTrack = prevTrack2;
  }
}

// ---- 核验弹窗：取消 / 最小化 / 重新分析 ----
{
  const rt3 = mod.getRuntime();
  const analyzer = rt3.analyzer;
  const origAnalyze = analyzer.analyze.bind(analyzer);
  let calls = [];
  let pending = [];
  analyzer.analyze = (track, onProgress, options = {}) => {
    calls.push({ track, signal: options.signal, mode: options.mode });
    return new Promise((resolve, reject) => {
      pending.push({ resolve, reject });
      options.signal?.addEventListener("abort", () => {
        const e = new Error("分析已取消");
        e.code = "ABORTED";
        reject(e);
      });
    });
  };

  const mkSong = (n) => ({
    id: `s${n}`,
    hash: String(n).repeat(32).slice(0, 32),
    mixSongId: 800000 + n,
    albumAudioId: 800000 + n,
    albumId: 7,
    title: `取消测试${n}`,
    artist: "测试歌手",
    album: "专辑",
    duration: 200,
  });
  const prevTrack = ctx.player.currentTrack;
  ctx.player.currentTrack = { value: mkSong(1) };
  rt3.ui.spectrum.mode = "best";

  // A. 分析中关闭 → 立即打断退出
  let p = rt3.actions.openSpectrum();
  await new Promise((r) => setTimeout(r, 0));
  check("dm 分析中弹窗打开且 loading", rt3.ui.spectrum.open === true && rt3.ui.spectrum.loading === true, "");
  check("dm 分析收到取消信号", Boolean(calls[0]?.signal) && calls[0].signal.aborted === false, "");
  rt3.actions.closeSpectrum();
  check("dm 分析中关闭立即退出", rt3.ui.spectrum.loading === false && rt3.ui.spectrum.open === false, "");
  check("dm 关闭时信号已中止", calls[0].signal.aborted === true, "");
  await p;
  check("dm 取消后无残留错误/结果", rt3.ui.spectrum.error === "" && rt3.ui.spectrum.result === null, "");

  // B. 最小化后分析完成 → 自动重新弹出
  calls = []; pending = [];
  p = rt3.actions.openSpectrum();
  await new Promise((r) => setTimeout(r, 0));
  rt3.actions.minimizeSpectrum();
  check(
    "dm 最小化：隐藏窗口不取消分析",
    rt3.ui.spectrum.open === false && rt3.ui.spectrum.minimized === true && rt3.ui.spectrum.loading === true && calls[0].signal.aborted === false,
    "",
  );
  pending.at(-1).resolve({
    imageUrl: "data:image/png;base64,AA",
    bands: [],
    screening: { verdict: "ok", note: "" },
    track: { title: "取消测试1", artist: "测试歌手" },
    input: { label: "测试", quality: "high" },
  });
  await p;
  check(
    "dm 分析完成自动重新弹出",
    rt3.ui.spectrum.open === true && rt3.ui.spectrum.minimized === false && rt3.ui.spectrum.loading === false && Boolean(rt3.ui.spectrum.result?.imageUrl),
    "",
  );

  // C. 完成后最小化保留结果；重新分析以当前播放曲目为准
  rt3.actions.minimizeSpectrum();
  check("dm 完成后最小化保留结果", rt3.ui.spectrum.open === false && rt3.ui.spectrum.minimized === true && Boolean(rt3.ui.spectrum.result?.imageUrl), "");
  rt3.actions.expandSpectrum();

  calls = [];
  ctx.player.currentTrack = { value: mkSong(2) }; // 模拟播完切到下一首
  p = rt3.actions.reanalyzeSpectrum();
  await new Promise((r) => setTimeout(r, 0));
  check("dm 重新分析以当前播放曲目为对象", calls.length === 1 && calls[0].track?.title === "取消测试2", calls[0]?.track?.title || "");
  rt3.actions.cancelSpectrum();
  await p;
  check("dm 取消回到干净状态", rt3.ui.spectrum.open === false && rt3.ui.spectrum.loading === false && rt3.ui.spectrum.result === null, "");

  analyzer.analyze = origAnalyze;
  ctx.player.currentTrack = prevTrack;
}

// ---- 解码器取消：分块循环里能中止并抛 ABORTED ----
{
  const { decodeBuiltin } = await import("./src/decode.js");
  const chunks = [];
  for (let i = 0; i < 4; i += 1) chunks.push(new Uint8Array(1024).fill(0));
  const ctrl = new AbortController();
  let reads = 0;
  let caught = null;
  try {
    await decodeBuiltin({
      ext: ".flac",
      size: 1024 * 1024,
      expectedSeconds: 60,
      readChunk: async (offset, len) => {
        reads += 1;
        if (reads === 2) ctrl.abort(); // 第二块读取后中止
        return chunks[reads - 1] || new Uint8Array(0);
      },
      createAccumulator: () => ({ push() {}, finish() { return {}; } }),
      signal: ctrl.signal,
    });
  } catch (error) {
    caught = error;
  }
  check("解码循环在取消后抛出 ABORTED", caught?.code === "ABORTED" && reads >= 2, `${caught?.code || "未抛错"} / 读 ${reads} 次`);
}

// ---- 全局歌曲批量操作（1.1.1：列表内工具条 / 队列开关） ----
{
  const mk = (id, title) => ({
    id,
    hash: String(id).padEnd(32, "0").slice(0, 32),
    mixSongId: Number(String(id).replace(/\D/g, "")) || 1,
    albumAudioId: Number(String(id).replace(/\D/g, "")) || 1,
    albumId: 66,
    title,
    artist: "批量歌手",
    album: "批量专辑",
    duration: 180,
  });
  const listA = [mk("b1", "浏览甲"), mk("b2", "浏览乙"), mk("b3", "浏览丙")];
  const listB = [mk("x1", "另一列表甲"), mk("x2", "另一列表乙")];
  const queueSongs = [mk("q1", "队列甲"), mk("q2", "队列乙")];
  const otherQueueSongs = [mk("z1", "别队甲"), mk("z2", "别队乙"), mk("z3", "别队丙")];
  const showQueue = Vue.ref(false);

  const SongList = Vue.defineComponent({
    name: "SongList",
    props: ["songs"],
    setup(props) {
      return () =>
        Vue.h(
          "div",
          { class: "song-list-container" },
          props.songs.map((s) =>
            Vue.h("div", { class: "song-list-row", "data-song-row": "", "data-song-id": String(s.id), key: s.id }, [
              Vue.h("span", {}, s.title),
            ]),
          ),
        );
    },
  });
  const QueueList = Vue.defineComponent({
    name: "PlayerQueueVirtualList",
    props: ["queue"],
    setup(props) {
      return () =>
        Vue.h(
          "div",
          { class: "queue-list" },
          props.queue.songs.map((s) =>
            Vue.h("div", { class: "queue-row", "data-queue-row": "", "data-song-id": String(s.id), key: s.id }, [
              Vue.h("span", {}, s.title),
            ]),
          ),
        );
    },
  });
  const Root = Vue.defineComponent({
    setup() {
      return () =>
        Vue.h("div", { class: "main" }, [
          Vue.h(SongList, { songs: listA }),
          Vue.h(SongList, { songs: listB }),
          showQueue.value ? Vue.h("div", { class: "queue-header" }, [Vue.h("div", { class: "queue-actions" })]) : null,
          showQueue.value
            ? Vue.h("div", { class: "queue-slides" }, [
                Vue.h("div", { class: "queue-track", style: { transform: "translate3d(calc(-100% + 0px), 0, 0)" } }, [
                  Vue.h("section", { class: "queue-slide" }, [Vue.h(QueueList, { key: "other", queue: { id: "q-other", songs: otherQueueSongs } })]),
                  Vue.h("section", { class: "queue-slide" }, [Vue.h(QueueList, { key: "active", queue: { id: "q-test", songs: queueSongs } })]),
                ]),
              ])
            : null,
        ]);
    },
  });
  const host = document.createElement("div");
  host.className = "edm-test-host";
  document.body.appendChild(host);
  const app = Vue.createApp(Root);
  app.mount(host);
  const prevVueApp = document.body.__vue_app__;
  document.body.__vue_app__ = host.__vue_app__;
  await Vue.nextTick();

  const gb = mod.getRuntime().globalBatch;
  const rt5 = mod.getRuntime();
  gb.exitSession();
  gb.scan();

  const containers = [...host.querySelectorAll(".song-list-container")];
  const contA = host.querySelectorAll(".song-list-container")[0];
  const contB = host.querySelectorAll(".song-list-container")[1];
  const headA = contA.querySelector(".edm-list-head");
  const headB = contB.querySelector(".edm-list-head");
  const rowsA = [...contA.querySelectorAll(".song-list-row[data-song-id]")];
  const rowsB = [...contB.querySelectorAll(".song-list-row[data-song-id]")];

  // A. 点击前：每个列表只有一个「批量下载」按钮，没有复选框、没有展开的批量条
  check("每个歌曲列表上方有批量下载入口", containers.length === 2 && Boolean(headA) && Boolean(headB), `${containers.length} 个列表`);
  check("进入批量前列表不注入复选框", host.querySelectorAll("[data-edm-pick]").length === 0, String(host.querySelectorAll("[data-edm-pick]").length));
  check(
    "进入批量前工具条未展开（只有批量下载按钮）",
    !headA.classList.contains("on") && !headB.classList.contains("on") && headA.querySelector(".edm-list-batch-btn")?.textContent === "批量下载",
    "",
  );

  // B. 点列表 A 的批量下载 → 仅列表 A 进入批量：工具条展开、三态全选框、行复选框、高亮下载按钮
  headA.querySelector(".edm-list-batch-btn").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await Vue.nextTick();
  gb.scan();
  const allA = headA.querySelector(".edm-all-box");
  const dlA = headA.querySelector(".edm-global-dl");
  check("点批量下载后该列表工具条展开", headA.classList.contains("on") && document.body.classList.contains("edm-batch-on"), "");
  check("仅该列表注入复选框（不串到别的列表）", rowsA.every((r) => r.querySelector("[data-edm-pick]")) && rowsB.every((r) => !r.querySelector("[data-edm-pick]")), `A=${contA.querySelectorAll("[data-edm-pick]").length} B=${contB.querySelectorAll("[data-edm-pick]").length}`);
  check("全选框初始为未选（空）", allA.getAttribute("aria-checked") === "false" && !allA.classList.contains("on") && !allA.classList.contains("part"), allA.getAttribute("aria-checked"));
  check("未选时高亮下载按钮禁用", dlA.disabled === true, String(dlA.disabled));
  check("别的列表工具条保持未展开", !headB.classList.contains("on"), "");

  // C. 勾选一首 → 部分选中（方块）、计数、下载可用；点复选框不冒泡到行
  rowsA[0].querySelector("[data-edm-pick]").dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
  check("点击行复选框计入已选", gb.session?.selected?.size === 1 && gb.session.selected.has("b1"), [...(gb.session?.selected || [])].join(","));
  check("部分选中时全选框显示方块", allA.getAttribute("aria-checked") === "mixed" && allA.classList.contains("part"), allA.getAttribute("aria-checked"));
  check("工具条计数显示 已选 1 / 3", /已选 1 \/ 3/.test(headA.querySelector(".edm-batch-count").textContent || ""), headA.querySelector(".edm-batch-count").textContent);
  check("选了歌曲后高亮下载按钮可用", dlA.disabled === false && /下载（1）/.test(dlA.textContent || ""), dlA.textContent);
  let bubbled = false;
  rowsA[1].addEventListener("click", () => { bubbled = true; });
  rowsA[1].querySelector("[data-edm-pick]").dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
  check("点复选框不会触发行点击", bubbled === false, "");
  rowsA[1].querySelector("[data-edm-pick]").dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

  // D. 全选三态：全选 → 对钩（3 首）→ 再点 → 全清（空）
  allA.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  check("点全选选中该列表全部 3 首（不含另一列表）", gb.session.selected.size === 3 && allA.getAttribute("aria-checked") === "true" && allA.classList.contains("on"), [...gb.session.selected].join(","));
  check("全选范围没有混入另一列表的 x1", !gb.session.selected.has("x1"), "");
  allA.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  check("再点全选清空（空）", gb.session.selected.size === 0 && allA.getAttribute("aria-checked") === "false", "");

  // E. 选中一首 → 点高亮下载 → 批量下载弹窗；默认音质 = 上次选择
  await rt5.settingsStore.save({ lastQuality: "flac", lastDirectoryId: "dir-1" });
  rowsA[1].querySelector("[data-edm-pick]").dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
  dlA.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 20));
  check("点下载打开批量下载弹窗", rt5.ui.dialog.open === true && rt5.ui.dialog.mode === "batch", `${rt5.ui.dialog.open}/${rt5.ui.dialog.mode}`);
  check("弹窗里正是所选那首", rt5.ui.dialog.songs?.length === 1 && rt5.ui.dialog.songs[0].title === "浏览乙", (rt5.ui.dialog.songs || []).map((x) => x.title).join(","));
  check("批量弹窗默认勾选上次选择的音质", rt5.ui.dialog.selectedQuality === "flac", rt5.ui.dialog.selectedQuality);
  check("默认下载位置沿用上次目录", rt5.ui.dialog.directoryId === "dir-1", rt5.ui.dialog.directoryId);
  rt5.ui.dialog.open = false;
  gb.scan();
  check("下载后退出批量并清掉复选框", gb.session === null && !document.body.classList.contains("edm-batch-on") && host.querySelectorAll("[data-edm-pick]").length === 0 && !headA.classList.contains("on"), "");

  // lastQuality 清洗
  await rt5.settingsStore.save({ lastQuality: "不存在" });
  check("非法 lastQuality 回落到空", rt5.settingsStore.get().lastQuality === "", rt5.settingsStore.get().lastQuality);
  await rt5.settingsStore.save({ lastQuality: "320" });
  check("合法 lastQuality 被保留", rt5.settingsStore.get().lastQuality === "320", rt5.settingsStore.get().lastQuality);

  // F. 另一列表独立进入批量：全选只含它自己的两首
  headB.querySelector(".edm-list-batch-btn").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await Vue.nextTick();
  gb.scan();
  const headB2 = contB.querySelector(".edm-list-head");
  check("另一列表也能独立进入批量", headB2.classList.contains("on") && rowsB.every((r) => r.querySelector("[data-edm-pick]")) && rowsA.every((r) => !r.querySelector("[data-edm-pick]")), "");
  headB2.querySelector(".edm-all-box").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  check("另一列表全选只作用于自己的 2 首", gb.session?.selected?.size === 2 && gb.session.selected.has("x1") && gb.session.selected.has("x2"), [...(gb.session?.selected || [])].join(","));
  // 再点批量下载按钮 → 退出
  headB2.querySelector(".edm-list-batch-btn").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  check("再点批量下载退出该列表批量", gb.session === null && !contB.querySelector(".edm-list-head").classList.contains("on") && host.querySelectorAll("[data-edm-pick]").length === 0, "");

  // G. 播放队列：开关 + 右键单曲下载
  showQueue.value = true;
  await Vue.nextTick();
  gb.scan();
  const sw = host.querySelector(".queue-actions .edm-queue-toggle");
  check("播放队列头部只有图标按钮（无文字，aria-pressed 初始为 false）", Boolean(sw) && sw.getAttribute("aria-pressed") === "false" && sw.textContent.trim() === "" && Boolean(sw.querySelector("svg")) && !sw.querySelector(".edm-switch-track"), sw?.textContent?.trim() || sw?.className || "");
  const qLists = [...host.querySelectorAll(".queue-slides .queue-list")];
  const otherRows = [...qLists[0].querySelectorAll(".queue-row[data-song-id]")];
  const qRows = [...qLists[1].querySelectorAll(".queue-row[data-song-id]")];
  check("队列行渲染（两个队列 slide 同时挂载，激活的是第 2 个）", qRows.length === 2 && otherRows.length === 3, `${qRows.length}/${otherRows.length}`);

  qRows[0].dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 0, clientX: 40, clientY: 60 }));
  check("队列行右键弹出下载菜单（button 0 也触发，适配左手鼠标）", gb.menu?.classList.contains("on") && gb.menuSong?.id === "q1", gb.menuSong?.title || "");
  gb.menu.querySelector('[data-act="download"]').dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 10));
  check("右键单曲下载走单曲下载弹窗", rt5.ui.dialog.open === true && rt5.ui.dialog.mode === "single" && rt5.ui.dialog.song?.title === "队列甲", `${rt5.ui.dialog.mode}/${rt5.ui.dialog.song?.title || ""}`);
  rt5.ui.dialog.open = false;

  // H. 打开队列批量：队列列表上方出现全选/下载条，行前出现复选框
  // 注入宿主官方队列快照（顺序与当前展示不同：另一条队列排在前），验证按当前渲染行识别出正确的队列
  ctx.playlist.queues = { value: [{ id: "q-other", songs: otherQueueSongs }, { id: "q-test", songs: queueSongs }] };
  await rt5.settingsStore.save({ lastQuality: "flac" });
  sw.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await Vue.nextTick();
  gb.scan();
  const sw2 = host.querySelector(".queue-actions .edm-queue-toggle");
  const qbar = host.querySelector(".edm-queue-bar");
  check("点击图标后队列进入批量态", sw2?.getAttribute("aria-pressed") === "true" && sw2.textContent.trim() === "" && qbar?.classList.contains("on") && document.body.classList.contains("edm-batch-on"), "");
  check("队列行注入复选框", qRows.every((r) => r.querySelector("[data-edm-pick]")), `${host.querySelectorAll(".queue-row [data-edm-pick]").length} 个`);
  check("非激活队列 slide 的行不注入复选框", otherRows.every((r) => !r.querySelector("[data-edm-pick]")), `${otherRows.filter((r) => r.querySelector("[data-edm-pick]")).length} 个`);
  check("队列批量条位于激活队列列表上方", qbar.nextElementSibling === qLists[1], qbar.nextElementSibling?.className || "");
  const qAll = qbar.querySelector(".edm-all-box");
  qAll.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  check("队列全选选中整条队列", gb.session?.selected?.size === 2 && qAll.getAttribute("aria-checked") === "true", [...(gb.session?.selected || [])].join(","));
  check("队列全选只含激活队列（不混入另一个队列的 3 首）", gb.session.scopeIds.size === 2 && gb.session.scopeIds.has("q1") && gb.session.scopeIds.has("q2") && !gb.session.scopeIds.has("z1"), [...gb.session.scopeIds].join(","));
  check("队列批量条计数按激活队列显示 已选 2 / 2", /已选 2 \/ 2/.test(qbar.querySelector(".edm-batch-count")?.textContent || ""), qbar.querySelector(".edm-batch-count")?.textContent || "");
  gb.closeQueueMenu();
  qRows[0].dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: 30, clientY: 30 }));
  check("队列批量模式中禁用右键菜单", !gb.menu?.classList.contains("on"), "");
  qbar.querySelector('[data-act="download"]').dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 20));
  check("队列批量下载打开批量弹窗且包含整条队列", rt5.ui.dialog.open === true && rt5.ui.dialog.mode === "batch" && rt5.ui.dialog.songs?.length === 2 && rt5.ui.dialog.songs[0].title === "队列甲", `${rt5.ui.dialog.songs?.length || 0}`);
  check("队列批量默认音质同样取自上次选择", rt5.ui.dialog.selectedQuality === "flac", rt5.ui.dialog.selectedQuality);
  rt5.ui.dialog.open = false;
  gb.scan();
  check("下载后队列批量退出、复选框清理", !host.querySelector(".edm-queue-bar.on") && host.querySelectorAll(".queue-row [data-edm-pick]").length === 0 && !document.body.classList.contains("edm-batch-on"), "");

  // I. 再开一次，用批量条上的退出按钮关掉开关
  host.querySelector(".edm-queue-toggle").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await Vue.nextTick();
  gb.scan();
  host.querySelector(".edm-queue-bar [data-act='exit']").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  check("队列批量条退出后图标按钮复位", host.querySelector(".edm-queue-toggle")?.getAttribute("aria-pressed") === "false" && !host.querySelector(".edm-queue-bar.on"), "");

  // J. 专辑详情页兜底：组件树取不到 SongList 时按路由 id 调宿主酷狗专辑歌曲接口
  ctx.router.currentRoute.value = { name: "album-detail", path: "/main/album/888", params: { id: "888" } };
  const albumBox = document.createElement("div");
  albumBox.className = "song-list-container";
  const mkAlbumRow = (id, title) => {
    const row = document.createElement("div");
    row.className = "song-list-row";
    row.setAttribute("data-song-row", "");
    row.setAttribute("data-song-id", id);
    row.innerHTML = `<span>${title}</span>`;
    albumBox.appendChild(row);
    return row;
  };
  const albumRowA = mkAlbumRow("84578970", "太阳之子");
  const albumRowB = mkAlbumRow("111222", "西西里");
  document.body.appendChild(albumBox);
  gb.scan();
  const albumHead = albumBox.querySelector(".edm-list-head");
  check("专辑页列表头注入", Boolean(albumHead), "");
  albumHead.querySelector(".edm-list-batch-btn").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 120));
  gb.scan();
  check(
    "专辑页路由兜底取到全部歌曲并按 audio_id 对齐行 id",
    gb.session?.kind === "list" && gb.session.scopeIds.size === 2 && gb.session.scopeIds.has("84578970") && gb.session.scopeIds.has("111222"),
    [...(gb.session?.scopeIds || [])].join(","),
  );
  check("专辑页行复选框已注入", Boolean(albumRowA.querySelector("[data-edm-pick]")) && Boolean(albumRowB.querySelector("[data-edm-pick]")), "");
  const albumAll = albumHead.querySelector(".edm-all-box");
  albumAll.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  check(
    "专辑页点全选总勾选框能选中全部",
    gb.session?.selected?.size === 2 && albumAll.getAttribute("aria-checked") === "true" && /已选 2 \/ 2/.test(albumHead.querySelector(".edm-batch-count")?.textContent || ""),
    albumHead.querySelector(".edm-batch-count")?.textContent || "",
  );
  const albumDl = albumHead.querySelector(".edm-global-dl");
  check("专辑页全选后高亮下载按钮可用", albumDl.disabled === false && /下载（2）/.test(albumDl.textContent || ""), albumDl.textContent || "");
  albumDl.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 30));
  check(
    "专辑页批量下载打开弹窗且包含两首",
    rt5.ui.dialog.open === true && rt5.ui.dialog.mode === "batch" && rt5.ui.dialog.songs?.length === 2 && rt5.ui.dialog.songs[0].title === "太阳之子",
    `${rt5.ui.dialog.songs?.length || 0}`,
  );
  rt5.ui.dialog.open = false;
  albumBox.remove();
  gb.exitSession();
  ctx.router.currentRoute.value = { name: "", path: "/main/home", query: {}, params: {} };
  gb.scan();

  app.unmount();
  host.remove();
  if (prevVueApp) document.body.__vue_app__ = prevVueApp;
  else delete document.body.__vue_app__;
  gb.exitSession();
  gb.scan();
}

{
  // 布局约束：下载页根容器撑满宿主给的高度，列表作为弹性项收缩滚动，
  // 避免列表滚动容器底端探到播放栏下面（底行被裁、滚动条被截断）。
  const css = fs.readFileSync(new URL("./src/style.css", import.meta.url), "utf8");
  const pageStart = css.indexOf(".edm-page");
  const pageBlock = pageStart >= 0 ? css.slice(pageStart, css.indexOf("}", pageStart) + 1) : "";
  const listStart = css.indexOf(".edm-list");
  const listBlock = listStart >= 0 ? css.slice(listStart, css.indexOf("}", listStart) + 1) : "";
  check(
    "下载页根容器按宿主可用高度约束并裁剪溢出",
    pageBlock.includes("height: 100%") && pageBlock.includes("max-height: 100%") && pageBlock.includes("min-height: 0") && pageBlock.includes("overflow: hidden"),
    pageBlock.slice(0, 100),
  );
  check(
    "下载/已下载列表作为弹性项占满剩余高度（不再用 62vh 定高）",
    listBlock.includes("flex: 1 1 auto") && listBlock.includes("min-height: 0") && !css.includes("62vh"),
    listBlock.slice(0, 100),
  );
}

console.log(`\n${failures === 0 ? "全部通过" : `${failures} 项失败`}`);
process.exit(failures === 0 ? 0 : 1);

function getJobs() {
  const mgr = mod.getRuntime()?.manager;
  return mgr ? mgr.snapshot() : [];
}

async function waitFor(predicate, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (predicate()) return true;
    await new Promise((r) => setTimeout(r, 40));
  }
  return false;
}
