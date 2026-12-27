/**
 * 音质核验 / 删除记录 的动作集合。
 *
 * 从 index.js 抽出来的原因：入口文件应该只做"接线"（构造依赖、注册 UI），
 * 而这五个动作带完整业务规则（选源、降级、对比、删文件），放在入口里会让
 * 注册代码被业务细节淹没。
 */

import { QUALITY_BY_ID } from "./constants.js";
import { saveCsv, saveDataUrl, safeName } from "./exporter.js";
import { VERDICT_LABEL } from "./screening.js";
import { fingerprintOf, normalizeTrack } from "./fingerprint.js";
import { fileSize } from "./pluginfs.js";
import { formatBytes } from "./util.js";

/** 从播放器曲目里还原本地文件绝对路径（filePath 或 file:// audioUrl） */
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
    /* 保持原样 */
  }
  // file:///E:/x → E:/x（Windows 路径首字符多一个斜杠）
  if (raw.charAt(0) === "/" && raw.charAt(2) === ":") raw = raw.slice(1);
  return raw.split("/").join("\\");
}

/** 路径比较键：Windows 不区分大小写与斜杠方向 */
function pathKey(value) {
  return String(value || "")
    .trim()
    .replace(/\//g, "\\")
    .replace(/\\+/g, "\\")
    .toLowerCase();
}

export function createSpectrumActions({ ctx, ui, store, directories, analyzer, matcher }) {
  /** 当前播放曲目（currentTrack 可能是 computed ref，也可能是裸值） */
  const readCurrentTrack = () => {
    const raw = ctx.player?.currentTrack;
    const value = raw && typeof raw === "object" && "value" in raw ? raw.value : raw;
    return value && typeof value === "object" ? value : null;
  };

  /**
   * 插件自己播放已下载文件时登记的本地播放上下文。
   * 宿主把当前曲目存成快照后可能裁掉自定义字段，但 `local:xxx` 这个曲目 id 仍能对上，
   * 所以这里同时按本地曲目 hash 与绝对路径登记，核验时据此找回原曲身份和文件位置。
   */
  const localPlaybacks = new Map();

  const rememberLocalPlayback = (hash, path, row) => {
    const entry = { hash, path, row };
    if (hash) localPlaybacks.set(hash, entry);
    if (path) localPlaybacks.set(pathKey(path), entry);
  };

  /** 按绝对路径在下载索引里找记录（返回 fp 与完整行，用于核验原曲身份） */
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

  /**
   * 读取当前播放曲目并补齐核验所需上下文：
   * - 本地文件路径 / 已下载记录；
   * - 原曲 hash、mixSongId、albumAudioId、albumId（在线取最高可用音质与多版本对比要用）。
   * 在线曲目保持原样；已下载的本地曲目即使宿主快照丢了字段，也能通过登记表/索引找回。
   */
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
      // 快照里没有路径但有下载行信息：按目录反推路径
      const dir = directories.findAvailable(row?.directory_id || "");
      const rel = row?.rel_path || raw.edmRelPath || "";
      if (dir && rel) path = directories.absolutePathOf(dir, rel);
    }

    const cleanHash = (value) => {
      const h = String(value || "").trim().toLowerCase();
      return /^[0-9a-f]{32}$/.test(h) ? h : "";
    };
    const cleanId = (value) => {
      const x = String(value ?? "").trim();
      return x && x !== "0" && x !== "null" && x !== "undefined" ? x : "";
    };
    const sourceHash =
      cleanHash(row?.hash) ||
      cleanHash(raw.edmSourceHash) ||
      cleanHash(base.edmSourceHash) ||
      "";
    const mixSongId =
      cleanId(row?.mix_song_id) ||
      cleanId(raw.edmMixSongId) ||
      cleanId(base.edmMixSongId) ||
      cleanId(base.mixSongId) ||
      null;
    const albumAudioId =
      cleanId(row?.album_audio_id) ||
      cleanId(raw.edmAlbumAudioId) ||
      cleanId(base.edmAlbumAudioId) ||
      cleanId(base.albumAudioId) ||
      mixSongId ||
      null;
    const albumId =
      cleanId(row?.album_id) || cleanId(raw.edmAlbumId) || cleanId(base.edmAlbumId) || cleanId(base.albumId) || null;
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
      duration: Number(base.duration || row?.duration || 0),
    };
  };

  /** 多版本对比的指纹：优先用曲目身份，其次按正在播放的本地路径反查索引 */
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

  // ---- 分析运行管理：取消 / 最小化 / 重新分析 ----
  // 每次分析一个 run（AbortController + 序号）。关闭要立刻打断；序号用来丢弃过期结果。
  let runSeq = 0;
  let activeRun = null; // { id, ctrl, promise }

  const abortError = () => {
    const error = new Error("分析已取消");
    error.code = "ABORTED";
    return error;
  };
  const throwIfAborted = (signal) => {
    if (signal?.aborted) throw abortError();
  };
  const killActiveRun = () => {
    const run = activeRun;
    activeRun = null;
    try {
      run?.ctrl?.abort();
    } catch {
      /* 忽略 */
    }
    return run;
  };

  /**
   * 统一的核验启动：状态切换、取消信号、过期结果丢弃、最小化后自动回来。
   * 会先中止上一次并等它收尾——analyzer 有 running 守卫，不等会误报"上一个分析还没结束"。
   */
  const launchSpectrum = async ({ mode, label, task, apply }) => {
    const previous = killActiveRun();
    if (previous?.promise) {
      try {
        await previous.promise;
      } catch {
        /* 已中止 */
      }
    }
    const ctrl = new AbortController();
    const run = { id: ++runSeq, ctrl, promise: null };
    activeRun = run;

    const s = ui.spectrum;
    s.open = true;
    s.minimized = false;
    s.mode = mode;
    s.loading = true;
    s.error = "";
    s.progress = "准备中…";
    s.targetLabel = label || "";
    if (mode === "compare") s.compare = { ready: false, imageUrl: "", versions: [], error: "" };
    else s.result = null;

    const current = () => run.id === runSeq && !ctrl.signal.aborted;
    const work = (async () => {
      try {
        throwIfAborted(ctrl.signal);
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
          // 最小化只是隐藏窗口：分析结束自动重新弹出结果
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

  /** 多版本对比：同一首歌在本地的不同音质，画到同一坐标系 */
  const runCompare = async (track, exactFp) => {
    // 优先用记录里现成的 fp：从行字段重建可能因为类型/命名差异得到另一个值
    const fp = exactFp || (track ? fingerprintOf(track) : "");
    await launchSpectrum({
      mode: "compare",
      label: track?.title || "多版本对比",
      task: async (signal) => {
        // 注意：getMany 返回内存索引对象（camelCase: relPath/directoryId），
        // 不是数据库行（snake_case）。两种写法都要接受。
        const records = fp
          ? store.getMany(fp).filter((rec) => (rec.relPath || rec.rel_path) && rec.status !== "invalid")
          : [];
        if (records.length < 2) {
          throw new Error(
            records.length === 1
              ? "这首歌本地只有一个音质，无法对比。先用不同音质各下载一次再来。"
              : "这首歌在本地的记录不足两个：请先用不同音质各下载一次。",
          );
        }
        return analyzer.compareRecords(
          records,
          (message) => {
            if (!signal.aborted) ui.spectrum.progress = message || "分析中…";
          },
          { signal },
        );
      },
      apply: (result) => {
        ui.spectrum.compare = {
          ready: true,
          imageUrl: result.imageUrl,
          versions: result.versions,
          alignLoudness: result.alignLoudness,
          error: "",
        };
      },
    });
  };

  const runSpectrum = async (mode, options = {}) => {
    const target = mode || ui.spectrum.mode || "best";
    ui.spectrum.mode = target;
    const track = options.track || (await resolveCurrentTrack());
    if (!track) {
      ui.spectrum.open = true;
      ui.spectrum.minimized = false;
      ui.spectrum.loading = false;
      ui.spectrum.error = "没有正在播放的歌曲";
      return;
    }
    if (target === "compare") return runCompare(track, options.fp || (await fingerprintForCompare(track)));
    return launchSpectrum({
      mode: target,
      label: track.title || "当前曲目",
      task: (signal) =>
        analyzer.analyze(
          track,
          ({ done, total, band }) => {
            if (!signal.aborted) ui.spectrum.progress = `分析中 ${done}/${total}${band ? ` · ${band}` : ""}`;
          },
          { mode: target, input: options.input, signal },
        ),
      apply: (result) => {
        ui.spectrum.result = result;
        ui.spectrum.view = "bars";
      },
    });
  };

  /** 对下载列表里的某条记录直接核验：不经过播放器，本机播放链路不完善也能用 */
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

    // 先确认文件真在：被手动删掉时要给出明确原因，而不是让 ffmpeg 静默失败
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
        relPath: row.rel_path,
      },
      track: {
        hash: row.hash,
        mixSongId: row.mix_song_id,
        albumAudioId: row.album_audio_id,
        albumId: row.album_id,
        title: row.title,
        artist: row.artist,
        album: row.album,
        duration: row.duration,
      },
    });
  };

  /**
   * 播放已下载的一条：把本地文件交给宿主播放器（不是插件自己造播放器）。
   *
   * 默认播放模式：**把这首歌加到当前播放队列并播放**，保留正在播放队列里的其它曲目
   * （用宿主 `ctx.playlist.playSong()`；没有这个接口的旧宿主才退回替换队列）。
   * 播放前做在线匹配：歌手 / 专辑 / 封面填进 Song，歌词交给已注册的歌词解析器与同名 .lrc。
   */
  const playRow = async (row) => {
    const dir = directories.findAvailable(row?.directory_id);
    const abs = dir && row?.rel_path ? directories.absolutePathOf(dir, row.rel_path) : "";
    if (!abs) {
      ui.toast = "找不到这条记录的保存位置：目录授权可能已失效，请重新授权目录后再试。";
      return false;
    }
    // 存在性用目录引用 stat 判（readFileBytes 对绝对路径在宿主上不保证可读）；
    // 宿主若不支持这个引用形状，就不拦，交给 getFileUrl 给结论。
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

    // 在线匹配（歌手/专辑/封面/歌词）：有缓存直接用；没有就带超时匹配一次，失败静默用本地标签
    let match = null;
    if (matcher) {
      try {
        match = await matcher.matchRow(row, { timeoutMs: 3000 });
      } catch {
        match = null;
      }
    }
    const info = match || row.match || null;

    let key = 0x811c9dc5;
    for (let i = 0; i < abs.length; i += 1) {
      key ^= abs.charCodeAt(i);
      key = Math.imul(key, 0x01000193);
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
      localTrack: true,
    };
    matcher?.rememberLyric(hash, abs, info?.lyric || "");

    const player = ctx.player;
    const playlist = ctx.playlist;
    let played = false;

    // 1) 首选：追加到当前播放列表并播放，保留当前队列已有曲目
    if (typeof playlist?.playSong === "function") {
      try {
        played = (await playlist.playSong(song)) !== false;
      } catch (error) {
        console.warn("[echo-download] 追加到当前队列失败，尝试其它播放方式", error?.message || error);
        played = false;
      }
    }
    if (!played && typeof player?.playSong === "function") {
      try {
        played = (await player.playSong(song)) !== false;
      } catch (error) {
        console.warn("[echo-download] player.playSong 失败", error?.message || error);
        played = false;
      }
    }
    // 2) 旧宿主没有 playSong：退回替换队列（仍尽量带上匹配信息）
    if (!played && typeof player?.replaceQueueAndPlay === "function") {
      await player.replaceQueueAndPlay([song], {
        requestedSong: song,
        queueId: "queue:downloaded",
        title: "已下载",
        subtitle: "",
        type: "manual",
        dynamic: false,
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

  /** 手动匹配一行：强制重新匹配并给出结果提示（播放时也会自动匹配） */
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

  /** 删除某条记录：勾选时连文件与歌词一起删，否则只摘掉索引 */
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
            // 文件本来就不在：视为已完成，继续删索引
            const code = error?.code || "";
            if (code === "FILE_MISSING" || /NOT_FOUND|ENOENT/i.test(`${code} ${error?.message || ""}`)) continue;
            const name = relPath.split(/[\\/]/).pop();
            throw new Error(
              `删除文件失败（${name}）：${error?.message || code || "未知原因"}。` +
                "可能正被其他程序占用；可以取消勾选「同时删除本地文件」后只移除索引。",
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

  /** 关闭：分析中则强制打断退出；已完成则收起并清空 */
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

  /** 强制打断：立即丢弃在途结果并退出（不等待解码/取流跑完） */
  const cancelSpectrum = () => {
    runSeq += 1;
    const run = killActiveRun();
    void run?.promise?.catch?.(() => {});
    const s = ui.spectrum;
    s.loading = false;
    s.progress = "";
    s.error = "";
    s.minimized = false;
    s.open = false;
    s.result = null;
    s.compare = { ready: false, imageUrl: "", versions: [], error: "" };
  };

  /** 最小化：隐藏窗口，分析继续；已完成时保留结果 */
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

  /** 重新分析：以当前播放曲目为准（播完上一首切到下一首后，点它核验新曲） */
  const reanalyzeSpectrum = async () => {
    const track = await resolveCurrentTrack();
    if (!track) {
      ctx.toast?.info?.("当前没有正在播放的歌曲");
      return;
    }
    const mode = ["best", "player", "local"].includes(ui.spectrum.mode) ? ui.spectrum.mode : "best";
    ui.spectrum.mode = mode;
    await runSpectrum(mode);
  };

  /** 整库核验：逐条跑，进度可见，可中途取消 */
  const scanLibrary = async () => {
    ui.scan = { open: true, running: true, cancel: false, done: 0, total: 0, items: [], error: "" };
    const rows = (await store.list({ limit: 1000 })).rows.filter(
      (row) => row.rel_path && row.status !== "invalid",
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
        bytes: Number(row.bytes || 0),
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
          cacheHit: info.cacheHit,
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
          (v.bandwidth / 1000).toFixed(1),
          v.tilt === null || v.tilt === undefined ? "" : v.tilt.toFixed(1),
          (v.loudnessShift || 0).toFixed(1),
          v.relPath || "",
        ]),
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
          it.ok ? (it.bandwidth / 1000).toFixed(1) : "",
          it.ok ? it.note : it.error,
          it.relPath,
        ]),
      );
    },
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
          duration: row.duration,
        },
        row.fp,
      );
    },
    openRowDelete(row) {
      ui.rowDelete.row = row;
      ui.rowDelete.removeFile = false;
      ui.rowDelete.error = "";
      ui.rowDelete.busy = false;
      ui.rowDelete.open = true;
    },
  };
}
