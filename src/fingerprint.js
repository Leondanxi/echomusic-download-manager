/**
 * 下载指纹。
 *
 * 与主程序内部实现保持一致（style-339m3KSM.js 的 Qd）：
 *   mixSongId 有效时用 `mx:<mixSongId>`，否则用 `hash:<hash>`。
 * 这样同一首歌在不同接口返回的 id 形态下仍能命中同一条索引。
 */

export function fingerprintOf(song) {
  if (!song) return "";
  const mixRaw = song.mixSongId ?? song.albumAudioId ?? song.mixsongid ?? song.album_audio_id;
  // 有些路径回来的是浮点形态（555001.0），必须归一，否则会生成两套指纹
  const mix = normalizeId(mixRaw);
  if (mix && mix !== "0" && mix !== "null" && mix !== "undefined") return `mx:${mix}`;
  const hash = String(song.hash ?? "")
    .trim()
    .toLowerCase();
  if (/^[0-9a-f]{32}$/.test(hash)) return `hash:${hash}`;
  if (hash) return `hash:${hash}`;
  const id = String(song.id ?? "").trim();
  return id ? `id:${id}` : "";
}

/** id 归一：整数去掉 .0，空值返回空串 */
function normalizeId(value) {
  const raw = String(value ?? "").trim();
  if (!raw || raw === "0" || raw === "null" || raw === "undefined") return "";
  if (/^\d+\.0+$/.test(raw)) return raw.replace(/\.0+$/, "");
  return raw;
}

/** 把主程序的各种 track 快照归一成下载器需要的形状 */
export function normalizeTrack(track) {
  if (!track || typeof track !== "object") return null;
  const hash = String(track.hash ?? "").toLowerCase();
  const mixSongId = track.mixSongId ?? track.mixsongid ?? track.albumAudioId ?? null;
  if (!hash && !mixSongId) return null;
  const artist =
    track.artist ||
    (Array.isArray(track.artists) ? track.artists.map((a) => a?.name).filter(Boolean).join("、") : "") ||
    (Array.isArray(track.singers) ? track.singers.map((a) => a?.name).filter(Boolean).join("、") : "") ||
    "未知歌手";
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
    edmRelPath: String(track.edmRelPath || ""),
  };
}
