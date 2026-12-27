/**
 * 本地歌曲在线匹配：按标题 + 歌手搜索酷狗，取回歌手 / 专辑 / 封面 / 歌词。
 *
 * 两个插件共用（已下载项 / 本地曲库直接播放项），只依赖宿主注入的 `ctx.kugou`，
 * 不读写磁盘、不碰 Vue，方便单元测试。匹配失败返回 null 或抛错，由调用方决定
 * 是静默降级（播放时自动匹配）还是提示用户（手动点「匹配信息」）。
 */

/**
 * 把搜索接口的各种返回包装收敛成数组。
 * 酷狗新版 `/v2/search/song` 返回 `data.lists`，旧接口是 `data.info`；
 * 不同宿主版本还可能再包一层 `data` / `result`。
 */
export function extractSearchItems(payload) {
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
    d,
  ];
  for (const list of candidates) {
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

const isPlainObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const NESTED_KEYS = ["base", "audio_info", "album_info", "info", "trans_param", "rec_song_info", "song", "data"];

/**
 * 搜索条目可能把字段放在 `base` / `audio_info` / `album_info` 等嵌套对象里
 * （宿主自己的归一化就是按这套结构读的）。这里广度优先摊平，取第一个非空值。
 */
function flattenRoots(raw) {
  const roots = [];
  const queue = [raw];
  const seen = new Set();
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
  const text = pickString(value);
  if (!text) return "";
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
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
      if (value === undefined || value === null || value === "") continue;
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
    "file_hash",
  ]);
  if (/^[0-9a-f]{16,64}$/i.test(direct)) return direct.toLowerCase();
  // 有些条目只在 relate_goods[] / HQ.SQ.Res 里带分音质 hash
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
    const h = pickString(g.hash, g.Hash, g.FileHash, g.file_hash, isPlainObject(g.info) ? pickString(g.info.hash, g.info.Hash) : "");
    if (/^[0-9a-f]{16,64}$/i.test(h)) return h.toLowerCase();
  }
  return "";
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

/** 原始搜索条目（酷狗 /search、/v2/search/song 的列表项，或宿主已归一化的 Song）→ 统一结构 */
export function normalizeCandidate(raw) {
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
    "song_name",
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
    "author",
  ]);
  if (!artist) {
    for (const root of roots) {
      const list = root.singerinfo ?? root.authors ?? root.singers ?? root.Singers ?? root.artists;
      if (Array.isArray(list) && list.length) {
        const names = list
          .map((item) => {
            if (typeof item === "string") return item;
            if (!isPlainObject(item)) return "";
            const base = isPlainObject(item.base) ? item.base : item;
            return cleanText(base.name ?? base.singername ?? base.author_name ?? base.AuthorName ?? base.singer);
          })
          .filter(Boolean);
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
    "AlbumImage",
  ]);
  const durationRaw = numberRoots(roots, [
    "duration",
    "Duration",
    "timelength",
    "time_length",
    "TimeLength",
    "duration_128",
    "duration_320",
    "duration_flac",
  ]);
  // 酷狗原始接口的时长多为毫秒；宿主归一化后的 Song.duration 是秒
  const duration = durationRaw > 10000 ? Math.round(durationRaw / 1000) : Math.round(durationRaw);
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
      "AudioId",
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
      "MixSongID",
    ]),
    albumId: pickRoots(roots, ["album_id", "albumId", "AlbumId", "AlbumID", "albumid"]),
    duration,
  };
}

export function normalizeTitle(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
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

const HASH_RE = /^[0-9a-f]{16,64}$/i;

/**
 * 用匹配到的酷狗 hash 取歌词；返回解出来的 KRC/LRC 文本，取不到返回空字符串。
 *
 * 细节：
 * - album_audio_id 传错（如把 Audioid/fileId 当成 album_audio_id）时接口会返回 0 个候选，
 *   逐级退回「去掉 album_audio_id」「只传 hash」重试；
 * - 多个候选时按时长（毫秒）是否接近、歌名/歌手是否一致、官方 score 排序，
 *   避免拿到同名 Live/翻唱版本的歌词导致时间轴对不上。
 */
export async function fetchKugouLyric(ctx, match) {
  const music = ctx?.kugou?.music;
  if (!music?.searchLyric || !music?.getLyric || !match?.hash) return "";
  const requests = [];
  const withAll = { hash: match.hash };
  if (match.duration) withAll.duration = match.duration;
  if (match.albumAudioId) withAll.albumAudioId = match.albumAudioId;
  requests.push(withAll);
  if (match.albumAudioId) requests.push({ hash: match.hash, ...(match.duration ? { duration: match.duration } : {}) });
  if (match.duration) requests.push({ hash: match.hash });

  const expectedMs = Number(match.duration || 0) * 1000;
  const pickCandidate = (candidates) => {
    let best = null;
    let bestScore = -Infinity;
    for (const cand of candidates || []) {
      if (!cand?.id || !cand?.accesskey) continue;
      let score = Number(cand.score || 0) / 10;
      const dur = Number(cand.duration || 0);
      if (expectedMs > 0 && dur > 0) {
        const diff = Math.abs(dur - expectedMs);
        if (diff <= 3000) score += 50;
        else if (diff <= 10000) score += 20;
        else if (diff > 25000) score -= 60;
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
    // 差距过大的同名翻唱/现场版宁可不用，也不要给一份时间轴错位的歌词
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
      /* 换下一组参数重试 */
    }
  }
  return "";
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
    let lyric = "";
    // 已下载文件记录里带着当初下载时用的源 hash：优先用原始 hash 取歌词，时间轴与音频最吻合
    const originalHash = String(track?.hash || "").trim().toLowerCase();
    if (HASH_RE.test(originalHash) && originalHash !== result.hash) {
      lyric = await withTimeout(
        fetchKugouLyric(ctx, {
          ...result,
          hash: originalHash,
          albumAudioId: track?.albumAudioId || result.albumAudioId,
        }),
        timeoutMs,
        "歌词获取",
      );
    }
    if (!lyric) lyric = await withTimeout(fetchKugouLyric(ctx, result), timeoutMs, "歌词获取");
    result.lyric = lyric;
  }
  return result;
}

/** 匹配结果是否还新鲜（默认 30 天内不重复请求） */
export function isMatchFresh(match, maxAgeMs = 30 * 24 * 3600 * 1000) {
  if (!match || typeof match !== "object") return false;
  const at = Number(match.matchedAt || 0);
  return at > 0 && Date.now() - at < maxAgeMs;
}
