/**
 * 本地歌曲在线匹配：按标题 + 歌手搜索酷狗，取回歌手 / 专辑 / 封面 / 歌词。
 *
 * 两个插件共用（已下载项 / 本地曲库直接播放项），只依赖宿主注入的 `ctx.kugou`，
 * 不读写磁盘、不碰 Vue，方便单元测试。匹配失败返回 null 或抛错，由调用方决定
 * 是静默降级（播放时自动匹配）还是提示用户（手动点「匹配信息」）。
 */

/** 把搜索接口的各种返回包装收敛成数组 */
export function extractSearchItems(payload) {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  const data = payload.data ?? payload;
  const lists = [
    data?.info,
    data?.lists,
    data?.list,
    payload.info,
    payload.lists,
    payload.list,
    data,
  ];
  for (const list of lists) {
    if (Array.isArray(list)) return list;
  }
  return [];
}

function pickString(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return "";
}

function pickNumber(...values) {
  for (const value of values) {
    if (value === undefined || value === null || value === "") continue;
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

/** 封面：补齐 `{size}`、协议相对地址；已经是完整 URL 的直接用 */
export function normalizeCoverUrl(raw) {
  const text = pickString(raw);
  if (!text) return "";
  let url = text.replaceAll("{size}", "400");
  if (url.startsWith("//")) url = `https:${url}`;
  if (/^(https?:|data:)/i.test(url)) return url;
  // 酷狗有时只给封面哈希/相对路径
  if (/^[0-9a-f]{32}$/i.test(url)) return `https://imge.kugou.com/stdmusic/400/${url}.jpg`;
  if (url.startsWith("/")) return `https://imge.kugou.com${url}`;
  return "";
}

/** 原始搜索条目（酷狗 /search 的 info[]，或宿主已归一化的 Song）→ 统一结构 */
export function normalizeCandidate(raw) {
  if (!raw || typeof raw !== "object") return null;
  const title = pickString(raw.songname, raw.songName, raw.filename, raw.name, raw.audio_name, raw.title);
  if (!title) return null;
  const artist = pickString(
    raw.singername,
    raw.singerName,
    raw.singer,
    raw.author_name,
    raw.AuthorName,
    raw.artist,
    Array.isArray(raw.singers) ? raw.singers.map((s) => s?.name).filter(Boolean).join(" / ") : "",
  );
  const album = pickString(raw.album_name, raw.albumname, raw.albumName, raw.album);
  const cover = pickString(
    raw.coverUrl,
    raw.album_sizable_cover,
    raw.sizable_cover,
    raw.cover,
    raw.imgurl,
    raw.pic,
    raw.img,
  );
  const durationRaw = pickNumber(
    raw.duration,
    raw.time_length,
    raw.timelength,
    raw.duration_128,
    raw.duration_320,
    raw.duration_flac,
  );
  // 酷狗原始接口的时长多为毫秒；宿主归一化后的 Song.duration 是秒
  const duration = durationRaw > 10000 ? Math.round(durationRaw / 1000) : Math.round(durationRaw);
  return {
    title,
    artist,
    album,
    cover,
    coverUrl: normalizeCoverUrl(cover),
    hash: pickString(raw.hash, raw.hash_128, raw.FileHash, raw.file_hash).toLowerCase(),
    mixSongId: pickString(raw.mixsongid, raw.mixSongId, raw.audio_id),
    albumAudioId: pickString(raw.album_audio_id, raw.albumAudioId, raw.audio_id, raw.mixsongid),
    albumId: pickString(raw.album_id, raw.albumId, raw.albumid),
    duration,
  };
}

export function normalizeTitle(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\([^)]*\)|（[^）]*）|\[[^\]]*\]|【[^】]*】/g, "")
    .replace(/\s*[-–—]\s*(live|remix|伴奏|纯音乐|现场|版).*$/i, "")
    .replace(/[\s\-_—–·.,，。!！?？'"“”‘’:：;；/\\]+/g, "")
    .trim();
}

function artistTokens(value) {
  return String(value || "")
    .toLowerCase()
    .split(/[\/&、,，;；+x×]|\s+feat\.?\s+|\s+ft\.?\s+/i)
    .map((s) => s.replace(/[\s\-_—–·.]+/g, ""))
    .filter(Boolean);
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

/** 给候选打分：标题为主，歌手为辅，时长做校验 */
export function scoreCandidate(track, candidate) {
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

export function pickBestCandidate(track, candidates) {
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
      },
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

/** 调用酷狗搜索，返回归一化候选列表 */
export async function searchSongs(ctx, keyword, limit = 12) {
  const api = requireSearch(ctx);
  const raw = await api(String(keyword || "").trim(), "song", 1, Math.max(1, Math.min(30, limit)));
  return extractSearchItems(raw).map(normalizeCandidate).filter(Boolean);
}

/** 用匹配到的酷狗 hash 取 LRC 文本；取不到返回空字符串 */
export async function fetchKugouLyric(ctx, match) {
  const music = ctx?.kugou?.music;
  if (!music?.searchLyric || !music?.getLyric || !match?.hash) return "";
  try {
    const search = await music.searchLyric({
      hash: match.hash,
      ...(match.duration ? { duration: match.duration } : {}),
      ...(match.albumAudioId ? { albumAudioId: match.albumAudioId } : {}),
    });
    const candidates = search?.candidates || search?.data?.candidates || [];
    const first = candidates[0];
    if (!first?.id || !first?.accesskey) return "";
    const detail = await music.getLyric(String(first.id), String(first.accesskey));
    const content = detail?.decodeContent || detail?.content || detail?.data?.decodeContent || detail?.data?.content || "";
    return typeof content === "string" ? content.trim() : "";
  } catch {
    return "";
  }
}

/**
 * 在线匹配一首本地/已下载歌曲。
 * 返回 { source:"kugou", ...候选字段, lyric }；匹配不到返回 null。
 * 接口不可用或网络异常会抛错（调用方按场景自行决定静默或提示）。
 */
export async function matchOnline(ctx, track, { withLyric = true, timeoutMs = 0, limit = 12 } = {}) {
  const title = pickString(track?.title, track?.name);
  if (!title) return null;
  const artist = pickString(track?.artist);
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
    kugouId: pickString(candidate.mixSongId, candidate.hash),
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
    lyric: "",
  };
  if (withLyric) {
    result.lyric = await withTimeout(fetchKugouLyric(ctx, result), timeoutMs, "歌词获取");
  }
  return result;
}

/** 匹配结果是否还新鲜（默认 30 天内不重复请求） */
export function isMatchFresh(match, maxAgeMs = 30 * 24 * 3600 * 1000) {
  if (!match || typeof match !== "object") return false;
  const at = Number(match.matchedAt || 0);
  return at > 0 && Date.now() - at < maxAgeMs;
}
