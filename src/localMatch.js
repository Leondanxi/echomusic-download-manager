/**
 * 已下载歌曲的在线匹配调度：
 * - 匹配结果按指纹缓存进 SQLite（歌手 / 专辑 / 封面 / 歌词），同一首歌不同音质共用；
 * - 歌词同时写回音频同目录同名 .lrc，并注册宿主歌词解析器，让本地播放的歌词页能直接显示；
 * - 播放时自动匹配（带超时，失败静默降级用本地标签）；手动点「匹配信息」强制刷新并给出提示。
 */

import { isMatchFresh, matchOnline } from "./match.js";

const pathKey = (p) => String(p || "").replace(/\\/g, "/").toLowerCase();

export function createLocalMatcher({ ctx, ui, store, directories }) {
  const inFlight = new Map();
  const lyricById = new Map();
  const lyricByPath = new Map();

  const rememberLyric = (songKey, absPath, lyric) => {
    if (!lyric) return;
    if (songKey) lyricById.set(String(songKey), lyric);
    if (absPath) lyricByPath.set(pathKey(absPath), lyric);
  };

  const lyricForTrack = (track) => {
    if (!track) return "";
    const id = String(track.hash || track.id || "");
    if (id && lyricById.has(id)) return lyricById.get(id);
    const p = track.filePath || track.path || "";
    if (p && lyricByPath.has(pathKey(p))) return lyricByPath.get(pathKey(p));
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
        { overwrite: true },
      );
      return res?.ok ? rel : "";
    } catch {
      return "";
    }
  };

  /**
   * 匹配一条已下载记录。
   * manual=true 时超时/错误会抛出（由调用方提示）；自动匹配返回 null 表示放弃。
   */
  const matchRow = async (row, { manual = false, force = false, timeoutMs = 0 } = {}) => {
    const fp = String(row?.fp || "");
    if (!fp) return null;
    const cached = store.getMatch(fp);
    // 老版本可能存过「有歌手/专辑但没有歌词」的结果：缺歌词时自动重匹配一次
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
          albumAudioId: row.album_audio_id,
        },
        { withLyric: true, timeoutMs: manual ? timeoutMs : timeoutMs || 3000 },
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

  /** 宿主歌词解析器：只认本地播放曲目，返回缓存/匹配好的 LRC */
  const lyricResolverOptions = () => ({
    id: "echo-download-local-match",
    order: 60,
    match({ track }) {
      return Boolean(
        track &&
          (track.localTrack ||
            track.source === "local-media" ||
            String(track.hash || "").startsWith("local:") ||
            track.filePath),
      );
    },
    async resolve({ track }) {
      const lyric = lyricForTrack(track);
      return lyric ? { source: "酷狗", lyric } : null;
    },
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
    registerLyricResolver,
  };
}
