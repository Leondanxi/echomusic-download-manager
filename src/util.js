/** 通用工具：格式化、路径安全、模板渲染、并发闸门、错误分类 */

export function formatBytes(n) {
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

export function formatDuration(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function formatSpeed(bytesPerSecond) {
  if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) return "";
  return `${formatBytes(bytesPerSecond)}/s`;
}

export function formatEta(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  if (seconds < 60) return `${Math.round(seconds)} 秒`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  if (m < 60) return `${m} 分 ${s} 秒`;
  return `${Math.floor(m / 60)} 小时 ${m % 60} 分`;
}

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
// 主进程 pm() 会拒绝段内冒号、段尾点/空格、空段。这里提前清理，避免入队后才失败。
const ILLEGAL_CHARS = /[\\/:*?"<>|\u0000-\u001f]/g;

/** 把任意字符串净化成单段合法文件名 */
export function sanitizeSegment(input, fallback = "未命名", maxLen = 80) {
  let s = String(input ?? "")
    .replace(ILLEGAL_CHARS, "_")
    // 全角与常见替换
    .replace(/[／]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    // 段尾的点与空格会被主进程拒绝
    .replace(/[. ]+$/g, "")
    .trim();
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

/** 净化相对路径（多段），返回 "a/b/c" 形式 */
export function sanitizeRelativePath(relPath, fallback = "未命名") {
  const segs = String(relPath ?? "")
    .split(/[\\/]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => sanitizeSegment(s, fallback));
  return segs.join("/") || sanitizeSegment(fallback, "未命名");
}

/** 模板渲染：{artist} - {title} */
export function renderTemplate(template, vars, fallbackKey = "title") {
  const raw = String(template ?? "").replace(/\{(\w+)\}/g, (m, key) => {
    const v = vars[key];
    return v === undefined || v === null || v === "" ? "" : String(v);
  });
  const collapsed = raw
    .replace(/\s*\/\s*/g, "/")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s\-_.]+|[\s\-_.]+$/g, "")
    .trim();
  return collapsed || String(vars[fallbackKey] ?? "未命名");
}

/** 由歌曲对象拼出模板变量 */
export function buildTemplateVars(song, qualityId, qualityLabel) {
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
    id: song.hash || song.mixSongId || "",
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
    128: "SD",
  };
  return map[id] || "";
}

/** 扩展名规范化 */
export function normalizeExt(ext, fallback = "flac") {
  const clean = String(ext ?? "")
    .trim()
    .toLowerCase()
    .replace(/^\./, "");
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
    alac: "m4a",
  };
  return alias[clean] || clean || fallback;
}

/** 简单并发闸门：确保同时最多 n 个任务 */
export function createLimiter(n) {
  let active = 0;
  const waiting = [];
  const next = () => {
    if (active >= n || waiting.length === 0) return;
    active += 1;
    const { fn, resolve, reject } = waiting.shift();
    Promise.resolve()
      .then(fn)
      .then(resolve, reject)
      .finally(() => {
        active -= 1;
        next();
      });
  };
  return (fn) =>
    new Promise((resolve, reject) => {
      waiting.push({ fn, resolve, reject });
      next();
    });
}

export function sleep(ms, signal) {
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

export function abortError(message = "已取消") {
  const err = new Error(message);
  err.name = "AbortError";
  err.code = "ABORTED";
  return err;
}

/** 统一错误信息提取，避免把堆栈或内部结构透给界面 */
export function messageOf(error) {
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
    TIMEOUT: "请求超时",
  };
  if (code && friendly[code]) return friendly[code];
  return raw.length > 160 ? `${raw.slice(0, 157)}...` : raw;
}

/** 判断是否可重试的错误 */
export function isRetryable(error) {
  const code = error?.code || "";
  if (["ABORTED", "FILE_EXISTS", "PATH_OUTSIDE_ROOT", "DIRECTORY_UNAVAILABLE", "INVALID_ARGUMENT"].includes(code)) {
    return false;
  }
  if (code === "CHECKSUM_MISMATCH" || code === "SIZE_MISMATCH") return true;
  return true;
}

/** 稳定的短 id */
export function shortId(prefix = "t") {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${rand}`;
}
