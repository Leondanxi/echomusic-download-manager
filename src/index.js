/**
 * EchoMusic 下载管理插件 —— 入口。
 *
 * 结构：
 *   settings  → 配置读写
 *   store     → SQLite 索引（指纹去重 + 失效检测）
 *   resolver  → 音质清单与取流地址
 *   downloader→ 本地队列（宿主单插件只允许 2 个并发）
 *   transcode → ffmpeg 后处理（WAV / ALAC / AIFF / DSD）
 *   ui        → 下载页 / 设置页 / 手动下载对话框
 */

import { PLUGIN_ID, QUALITIES, QUALITY_BY_ID } from "./constants.js";
import { SettingsStore } from "./settings.js";
import { DownloadStore } from "./store.js";
import { DirectoryManager } from "./directory.js";
import { SourceResolver } from "./source.js";
import { Transcoder } from "./transcode.js";
import { DownloadManager } from "./downloader.js";
import { SourceObserver } from "./observe.js";
import { SpectrumAnalyzer } from "./spectrum.js";
import { BatchActionBridge } from "./batch.js";
import { GlobalBatchOps } from "./globalBatch.js";
import { normalizeTrack } from "./fingerprint.js";
import { setVue, createUIState, getVue, h } from "./ui/runtime.js";
import { createDownloadPage } from "./ui/DownloadPage.jsx";
import { createSettingsPage } from "./ui/SettingsPage.jsx";
import { createDownloadDialog } from "./ui/DownloadDialog.jsx";
import { createSpectrumDialog } from "./ui/SpectrumDialog.jsx";
import { createSpectrumActions } from "./spectrumActions.js";
import { createLocalMatcher } from "./localMatch.js";
import { createDeleteDialog } from "./ui/DeleteDialog.jsx";
import { createScanDialog } from "./ui/ScanDialog.jsx";

let runtime = null;

export async function activate(ctx) {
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
    (patch) => settingsStore.save(patch),
  );
  await directories.refresh();

  const resolver = new SourceResolver(ctx, () => settingsStore.get());
  const transcoder = new Transcoder(ctx);
  await transcoder.detect();

  // 只读观察播放链路：拿到"播放器实际请求/实际得到的音质"，用于诊断取流问题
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
    getSettings: () => settingsStore.get(),
  });

  const manager = new DownloadManager({
    ctx,
    store,
    resolver,
    transcoder,
    directories,
    observer,
    getSettings: () => settingsStore.get(),
  });

  if (transcoder.available) {
    ui.ffmpeg = { available: true, checked: true };
  }

  // ---------- actions ----------

  const openDownloadsPage = () => {
    try {
      ctx.router.push(`/main/plugin/${ctx.id}/downloads`);
    } catch (error) {
      ctx.toast?.warning?.("请从侧边栏「下载管理」打开");
    }
  };

  const openSettings = () => {
    // 宿主设置页路由不稳定（跳过去会白屏），统一引导到下载页内的设置面板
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

  // 在线匹配（已下载项：歌手 / 专辑 / 封面 / 歌词）+ 本地播放歌词解析器
  const matcher = createLocalMatcher({ ctx, ui, store, directories });
  matcher.registerLyricResolver();

  // 核验 / 删除 / 对比这组动作带完整业务规则，放到独立模块，入口只负责接线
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
      // 默认勾选上次选择过的音质（没有记录时才用优先列表最高档）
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
      // 记住这次选的音质：下次批量/单曲弹窗默认勾选它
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
        const ok = window.confirm(`${title}\n\n${message}`);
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
        reason: path ? "" : transcoder.detectReason,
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
    ui,
  };

  // ---------- UI 注册 ----------

  const deps = { ctx, manager, store, directories, settingsStore, resolver, transcoder, ui, actions };

  // 设置页既注册到插件管理，也内嵌进下载页（点「下载设置」就地切换，
  // 避免跳转到宿主设置路由导致白屏且无法返回）
  const settingsComponent = withErrorBoundary(createSettingsPage(deps), "下载设置");
  deps.settingsComponent = settingsComponent;

  ctx.ui.addPage({
    id: "downloads",
    title: "下载管理",
    icon: "tabler:download",
    order: 60,
    component: withErrorBoundary(createDownloadPage(deps), "下载页"),
    sidebar: { section: "plugins", sectionTitle: "插件", order: 60 },
  });

  ctx.ui.settings.define({
    title: "下载设置",
    description: "下载目录、优先音质、自动下载与格式转换",
    component: settingsComponent,
  });

  // 手动下载对话框挂在 body 上，随插件卸载自动清理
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

  // 队列右键「下载这首歌」/ 全局批量走这个单曲弹窗入口
  actions.openDownloadDialog = openDialog;

  ctx.ui.addSongContextMenuItem({
    id: "edm-download",
    label: "下载到本地…",
    order: 300,
    onSelect: openDialog,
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
    },
  });

  ctx.ui.playerbar.register({
    id: "edm-open",
    title: "下载管理",
    icon: "tabler:download",
    defaultPlacement: "more",
    onClick: openDownloadsPage,
  });

  ctx.ui.playerbar.register({
    id: "edm-spectrum",
    title: "音质核验",
    icon: "tabler:wave-sine",
    defaultPlacement: "right",
    onClick: () => spectrumActions.openSpectrum(),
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
      onExportCompare: spectrumActions.exportCompare,
    }),
    {
      id: "edm-spectrum-dialog",
    },
  );

  ctx.ui.teleport(createDeleteDialog({ ctx, ui, actions }), { id: "edm-delete-dialog" });

  ctx.ui.teleport(createScanDialog({ ctx, ui, actions }), { id: "edm-scan-dialog" });

  // 原生批量操作栏注入「下载」按钮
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
      /* 忽略 */
    }
  });

  // 全局歌曲批量操作：浏览页列表 / 播放队列（含队列右键单曲下载）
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
      /* 忽略 */
    }
  });

  // ---------- 自动下载 ----------

  const seenAt = new Map();
  const offTrackChange = ctx.events.onTrackChange((track) => {
    try {
      const settings = settingsStore.get();
      if (settings.autoMode !== "play") return;
      const song = normalizeTrack(track);
      if (!song) return;
      const now = Date.now();
      const last = seenAt.get(song.hash || song.mixSongId);
      if (last && now - last < (settings.autoDebounceMs || 5000)) return;
      seenAt.set(song.hash || song.mixSongId, now);
      if (seenAt.size > 500) seenAt.clear();
      const job = manager.enqueue(song, { source: "auto" });
      if (job && job.status === "queued") {
        ctx.toast?.info?.(`已加入下载队列：${job.title}`);
      }
    } catch (error) {
      // 队列满等异常不打扰用户，仅记录
      console.warn("[echo-download] 自动下载跳过", error?.message || error);
    }
  });

  ctx.dispose?.(() => {
    try {
      offTrackChange?.();
    } catch {
      /* 忽略 */
    }
  });

  runtime = { manager, store, directories, settingsStore, resolver, transcoder, ui, observer, batchBridge, globalBatch, inlineBatch: globalBatch, analyzer, actions, matcher };

  // 启动提示：没有可用目录时给出一次性引导
  const target = await directories.resolveTarget();
  if (!target) {
    ctx.toast?.info?.("下载插件已启用，请先在「下载管理」中选择保存目录");
  } else if (!transcoder.available && settingsStore.get().outputFormat !== "native") {
    ctx.toast?.warning?.("当前格式需要 FFmpeg，已临时按原始格式保存");
  }

  // 自检文件：插件目录下的 .last-activation.json，便于用户与排查时确认插件是否真的加载成功
  await writeActivationRecord(ctx, {
    at: new Date().toISOString(),
    version: ctx.manifest?.version || "",
    echoMusicVersion: ctx.electron?.appVersion || "",
    directory: target ? { id: target.id, name: target.name, path: target.displayPath } : null,
    ffmpeg: transcoder.available,
    indexed: store.countCache,
    autoMode: settingsStore.get().autoMode,
    priority: settingsStore.get().priority,
    observed: observer.snapshot(),
  });

  console.info(`[${PLUGIN_ID}] activated`, {
    directory: target?.name ?? null,
    ffmpeg: transcoder.available,
    autoMode: settingsStore.get().autoMode,
  });
}

/**
 * 页面错误边界：任何渲染异常都落成可读提示，
 * 而不是整页白屏（白屏时用户完全拿不到线索）。
 */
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
      return () =>
        message.value
          ? h("div", { class: "edm-page" }, [
              h("div", { class: "edm-empty" }, [
                h("div", { class: "edm-empty-title" }, `${label}渲染出错`),
                h("div", { class: "edm-empty-desc" }, message.value),
                h("div", { class: "edm-empty-desc" }, "可在插件管理中停用后重新启用；若持续出现请把此信息反馈给作者。"),
              ]),
            ])
          : h(component);
    },
  });
}

/** 读取当前播放队列（字段形态在宿主内部有过变化，这里做容错） */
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

/** 写插件目录内的自检文件（失败静默，不影响主流程） */
async function writeActivationRecord(ctx, payload) {
  try {
    const body = new TextEncoder().encode(JSON.stringify(payload, null, 2));
    await ctx.fs.writeFile(".last-activation.json", body, { overwrite: true });
  } catch {
    /* 某些宿主版本不支持插件目录写入，忽略 */
  }
}

export async function deactivate(ctx) {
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

/** 供本地验证宿主读取内部实例；宿主本身不会调用 */
export function getRuntime() {
  return runtime;
}
