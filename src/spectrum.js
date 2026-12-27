/**
 * 音质核验：解码 → 自算 FFT → 分频段/筛查 → 渲染。
 *
 * 只有解码交给 ffmpeg：它的音频滤镜都是 CPU 实现（GPU 滤镜全是 V->V），
 * 且只能出图拿不到中间数据，多版本就无法共用同一套坐标系。
 *
 * 宿主侧的三个约束（都踩过）：
 * - process.launch 的 stdio 固定 ignore，读不到 ffmpeg 输出 → 用 -progress 文件判断结束；
 * - 读接口按主进程 cwd 解析相对路径，而 stat 只接受授权引用 → 见 pluginfs.js；
 * - 单次读取上限 4MiB → PCM 按块流式读取。
 */

import { QUALITY_BY_ID, QUALITY_RANK, qualityLabelOf } from "./constants.js";
import { fingerprintOf } from "./fingerprint.js";
import { formatBytes } from "./util.js";
import { absInPlugin, fileSize, readBytes, readText, toBytes } from "./pluginfs.js";
import {
  applyReference,
  bandLevel,
  createSpectrogramAccumulator,
  pcm16ToFloat,
  summarize,
} from "./dsp.js";
import { canDecodeBuiltin, decodeBuiltin } from "./decode.js";
import { renderSpectrum } from "./render.js";
import { decodeToPcm, privateTarget, readAllBytes, spectrogramOf } from "./pcm.js";
import { describeDeclared, parseAudioHeader } from "./audioheader.js";
import { screenSpectrum } from "./screening.js";

/** 分析频段：1/3 倍频程附近，覆盖人耳可辨范围与 Hi-Res 边界 */
const BANDS = [
  { f: 1000, w: 640, label: "1k" },
  { f: 2000, w: 1200, label: "2k" },
  { f: 4000, w: 2400, label: "4k" },
  { f: 8000, w: 4000, label: "8k" },
  { f: 12000, w: 3000, label: "12k" },
  { f: 14000, w: 3000, label: "14k" },
  { f: 16000, w: 3000, label: "16k" },
  { f: 18000, w: 3000, label: "18k" },
  { f: 20000, w: 3000, label: "20k" },
];

/** 单曲安全上限（秒）：正常歌曲远小于它，只为挡住异常文件 */
const PCM_MAX_SECONDS = 900;
const DECODE_TIMEOUT_MS = 300000;
const FFT_SIZE = 4096;
const COLUMNS = 640;
/** 分析结果缓存条数：每条含 640×2048 的 dB 表（约 5MB），不宜过多 */
const CACHE_LIMIT = 4;
/** 读文件头用的字节数：FLAC STREAMINFO 在 42 字节内，WAV fmt 也足够 */
const HEADER_BYTES = 8192;

function abortedError() {
  const error = new Error("分析已取消");
  error.code = "ABORTED";
  return error;
}

function throwIfAborted(signal) {
  if (signal?.aborted) throw abortedError();
}

/** 本地路径比较：Windows 不区分大小写与斜杠方向 */
function sameLocalPath(a, b) {
  const norm = (value) =>
    String(value || "")
      .trim()
      .replace(/\//g, "\\")
      .replace(/\\+/g, "\\")
      .toLowerCase();
  return Boolean(norm(a)) && norm(a) === norm(b);
}

export class SpectrumAnalyzer {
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
    this.specCache = new Map(); // key: `${path}|${bytes}` → { spec, summary, bands, declared, screening }
    // 可覆盖的安全上限；默认不截断（整首）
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
    const records = this.store
      .getMany(fp)
      .filter((rec) => rec.status !== "invalid" && rec.relPath)
      .sort((a, b) => (QUALITY_RANK[b.quality] ?? 0) - (QUALITY_RANK[a.quality] ?? 0));
    for (const rec of records) {
      const dir = this.directories.findAvailable(rec.directoryId);
      if (!dir) continue;
      const abs = this.directories.absolutePathOf(dir, rec.relPath);
      if (!abs) continue;
      // 本地文件直接按绝对路径分析，无需 stat 授权引用
      return {
        kind: "file",
        path: abs,
        quality: rec.quality || "",
        source: "local",
        label: "已下载的本地文件",
        detail: `${rec.quality || "未知音质"} · ${formatBytes(rec.bytes)}`,
        relPath: rec.relPath,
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
      /* 保持原样 */
    }
    if (p.charAt(0) === "/" && p.charAt(2) === ":") p = p.slice(1); // /E:/x → E:/x
    p = p.split("/").join("\\");
    if (!p) return null;
    return {
      kind: "file",
      path: p,
      quality: "",
      source: "library",
      label: "本地音乐（当前播放）",
      detail: "来自本地曲库，按文件自身规格分析",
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
      const records = this.store
        .getMany(fp)
        .filter((rec) => rec.status !== "invalid" && rec.relPath);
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
        relPath: String(track?.localRelPath || track?.edmRelPath || ""),
      };
    }
    return base;
  }

  /** 当前播放器实际使用的音源：本地文件直接指向文件；在线曲目看观察器有没有拿到流 */
  async playerInput(track, localFile) {
    if (localFile) {
      return {
        ...localFile,
        label: localFile.source === "local" ? "播放器当前播放的本地文件" : "播放器当前播放的本地音乐",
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
      at: hit.at,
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

  async pickInput(track, mode = "best") {
    const wanted = ["best", "player", "local"].includes(mode) ? mode : "best";
    const localFile = this.localFileInput(track) || this.localLibraryFile(track);
    // 已下载的最高音质记录（含当前播放的文件本身）
    const downloaded = track ? this.findLocal(track) : null;
    const local = downloaded || localFile;

    if (wanted === "player") {
      // 正在播放本地文件时，"当前播放"就是这份本地文件，不依赖在线观测缓存
      return this.playerInput(track, localFile);
    }

    if (wanted === "local") {
      if (!local) throw new Error("这首歌还没有下载到本地，无法按「本地文件」分析");
      return local;
    }

    // best：先看本地最高是否已经是最高档，能省一次取流；否则按优先级主动解析
    const settings = this.getSettings?.() ?? {};
    const priority = settings.priority ?? [];
    const topWanted = priority[0] || "";
    if (local && local.quality && local.quality === topWanted) {
      return { ...local, label: "本地文件（已是最高档）" };
    }

    // 只有在拿到真实的 32 位在线 hash 时才请求在线接口；
    // local:xxx 这类本地曲目 id 绝不能发给在线接口（会直接 502）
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
            detail: `${qualityLabelOf(picked.quality)}${picked.bitrate ? ` · ${Math.round(picked.bitrate / 1000)}kbps` : ""}${
              picked.qualityHash ? ` · hash ${picked.qualityHash.slice(0, 8)}` : ""
            }`,
          };
        }
      } catch (error) {
        // 取流失败不要直接报死：依次退到本地、再退到播放器流，并保留原因
        const reason = error?.message || String(error);
        if (local) return { ...local, fallbackReason: reason };
        const hit = this.freshObserved(track);
        if (hit?.url) {
          return {
            kind: "url",
            path: hit.url,
            quality: hit.quality || "",
            source: "player",
            label: "播放器当前使用的流（最高音质取流失败）",
            detail: `${hit.quality || "未知音质"} · 原因：${reason}`,
            at: hit.at,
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
        at: hit.at,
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
      readChunk: async (offset, length) => {
        const res = await readBytes(this.ctx, inputPath, { offset, length });
        if (!res.ok) throw new Error(`读取文件失败：${res.reason}`);
        return toBytes(res.data);
      },
      createAccumulator: (totalSamples, sampleRate) =>
        createSpectrogramAccumulator({
          columns: this.columns,
          fftSize: FFT_SIZE,
          sampleRate,
          totalSamples,
        }),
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
      signal,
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
      signal,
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
          sub: input.label || "",
        },
      ],
      {
        title: "频谱",
        subtitle: `0–${Math.round(Math.min(48000, spec.sampleRate / 2) / 1000)}kHz · ${Math.round(
          spec.seconds,
        )}s · 相对峰值 dB`,
        canvasFactory: this.canvasFactory,
      },
    );
  }

  /** 缓存：同一文件（路径 + 字节数）不必反复解码 */
  cacheGet(key) {
    const hit = this.specCache.get(key);
    if (!hit) return null;
    this.specCache.delete(key); // 触达即刷新 LRU 顺序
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
    // 缓存键统一用**源文件字节数**（本地文件）；URL 拿不到，退化为解码后的大小。
    // 两边必须同口径，否则永远命中不了。
    const srcSize = input?.kind === "file" ? await fileSize(this.ctx, input.path) : 0;
    if (srcSize) {
      const hit = this.cacheGet(`${input.path}|${srcSize}`);
      if (hit) return { ...hit, cacheHit: true };
    }

    const ext = String(input.path.match(/\.[^.\\/]+$/)?.[0] || "").toLowerCase();
    let spec;
    let pcmSize = 0;

    if (input.kind === "file" && canDecodeBuiltin(ext)) {
      // 与本地音乐插件同一口径：原生采样率、不重采样、不依赖 ffmpeg。
      // 内置解码失败（文件被占用、读到一半失败）则退回 ffmpeg —— 两条路读同一个文件，
      // 能出结果就不该因为解码器差异让用户看不到图。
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
      screening: screenSpectrum(spec, declared),
    };
    this.cachePut(key, entry);
    return { ...entry, cacheHit: false };
  }

  /** 只出数据不出图：整库扫描用它，避免为每首歌都渲染一张 PNG */
  async inspectFile({ path, quality = "", duration = 0 }) {
    const ext = String(path.match(/\.[^.\\/]+$/)?.[0] || "").toLowerCase();
    if (!canDecodeBuiltin(ext) && !(await this.transcoder.detect())) {
      throw new Error(`没有可用的 ffmpeg。${this.transcoder.detectReason}`);
    }
    const data = await this.analyzeInput({ kind: "file", path, quality, label: "本地文件" }, { duration }, null);
    return {
      declared: data.declared,
      declaredText: data.declaredText,
      screening: data.screening,
      summary: data.summary,
      seconds: data.spec.seconds,
      cacheHit: data.cacheHit,
    };
  }

  async analyze(track, onProgress, options = {}) {
    if (this.running) throw new Error("上一个分析还没结束");
    this.running = true;
    const signal = options.signal || null;
    try {
      throwIfAborted(signal);
      const mode = options.mode || "best";
      // options.input：调用方已经明确指定了要分析哪个文件（下载列表里点核验就是这种）
      const input = options.input || (await this.pickInput(track, mode));
      throwIfAborted(signal);

      // 本地文件且是内置可解的格式时不需要 ffmpeg
      const ext = String(input?.path || "").match(/\.[^.\\/]+$/)?.[0]?.toLowerCase() || "";
      const builtinReady = input?.kind === "file" && canDecodeBuiltin(ext);
      if (!builtinReady && !(await this.transcoder.detect())) {
        throw new Error(`没有可用的 ffmpeg，无法分析。${this.transcoder.detectReason}`);
      }
      const data = await this.analyzeInput(input, track, onProgress, signal);
      throwIfAborted(signal);

      const playing = this.observer?.playingQualityFor?.(track?.hash) ?? null;
      return {
        input,
        mode,
        playing,
        sameAsPlaying: Boolean(playing?.quality && playing.quality === input.quality),
        trail: this.observer?.trailFor?.(track?.hash)?.slice(0, 5) ?? [],
        imageUrl: this.renderSingle(data.spec, input, track),
        bands: data.bands,
        summary: data.summary,
        declared: data.declared,
        declaredText: data.declaredText,
        screening: data.screening,
        spectro: data.spec,
        pcmSeconds: data.spec.seconds,
        cacheHit: data.cacheHit,
        verdict: verdictOf(data.bands),
        at: Date.now(),
        track: { title: track?.title || "", artist: track?.artist || "" },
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
      directory_id: rec?.directory_id ?? rec?.directoryId ?? "",
    });
    const list = (records || []).map(normalize).filter((r) => r.rel_path && r.directory_id);
    if (list.length < 2) throw new Error("至少需要两个本地文件才能对比");
    this.running = true;
    try {
      if (!(await this.transcoder.detect())) {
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
        files.map((f, index) => this.decodePcm(f.abs, null, Number(f.rec.duration || 0), index, compareSignal)),
      );

      const items = [];
      for (let i = 0; i < files.length; i += 1) {
        const { rec, abs } = files[i];
        const key = `${abs}|${pcms[i].size}`;
        let data = this.cacheGet(key);
        if (!data) {
          onProgress?.(`分析 ${i + 1}/${files.length}：${qualityLabelOf(rec.quality)}`);
          const spec = await this.computeStream(pcms[i], null);
          const declared = await this.readHeader({ kind: "file", path: abs });
          this.cachePut(key, {
            spec,
            summary: summarize(spec),
            declared,
            declaredText: describeDeclared(declared),
            screening: screenSpectrum(spec, declared),
          });
          data = this.cacheGet(key);
        }
        // 拷贝一层：applyReference 会改 refDb，不能污染缓存里的原始 spec
        items.push({ rec, abs, ...data, spec: { ...data.spec } });
      }

      const sharedPeak = Math.max(...items.map((i) => i.spec.peak));
      const maxRms = Math.max(...items.map((i) => i.spec.rmsDb));
      const align = options.alignLoudness !== false;
      for (const item of items) {
        // 补偿各自的响度差：更安静的版本右移，抵消"更响=更好"的错觉
        item.loudnessShift = align ? Math.max(0, maxRms - item.spec.rmsDb) : 0;
        applyReference(item.spec, sharedPeak - item.loudnessShift);
        item.alignedSummary = summarize(item.spec); // 表格与图必须同一口径
      }

      const panels = items.map((item) => ({
        spec: item.spec,
        label: qualityLabelOf(item.rec.quality),
        sub: `${formatBytes(item.rec.bytes)}${item.declaredText ? ` · ${item.declaredText}` : ""} · 带宽 ${(
          item.alignedSummary.bandwidth / 1000
        ).toFixed(1)}kHz`,
        summary: item.alignedSummary,
        row: item.rec,
      }));

      const imageUrl = renderSpectrum(panels, {
        title: "同曲多音质对比",
        subtitle: align
          ? "同一频率轴、同一 dB 基准；已按响度对齐（RMS 差已补偿）"
          : "同一频率轴、同一 dB 基准；未做响度对齐",
        panelHeight: 190,
        canvasFactory: this.canvasFactory,
        refDb: sharedPeak,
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
          bands: item.alignedSummary.bands,
        })),
        at: Date.now(),
      };
    } finally {
      this.running = false;
    }
  }
}

/**
 * 把频段数据翻译成可读结论。
 *
 * 注意分寸：**单文件无法断定"是否升频"**——那需要与同曲的已知真无损版本对比。
 * 单文件能可靠判断的只有两件事：有没有突然截断、带宽到哪。
 * 高频落差（14k 以上相对中频）只作为"亮度参考"展示，不据此下"有音染"的结论，
 * 因为不同歌曲本身的配器差异就足以造成 10dB 级别的差别。
 */
export function verdictOf(bands) {
  const valid = bands.filter((b) => Number.isFinite(b.db));
  if (!valid.length) {
    return {
      level: "unknown",
      title: "无法分析",
      detail: "没有取到有效的音频样本，可能是音源无法解码或地址已过期。",
    };
  }

  const peak = Math.max(...valid.map((b) => b.db));
  // 相对峰值 -50dB 以下视作已无内容，用它来估有效带宽
  const threshold = peak - 50;
  const audible = valid.filter((b) => b.db > threshold);
  const bandwidth = audible.length ? audible[audible.length - 1].label : valid[0].label;

  let maxDrop = 0;
  let dropTo = "";
  for (let i = 1; i < valid.length; i += 1) {
    const d = valid[i - 1].db - valid[i].db;
    if (d > maxDrop) {
      maxDrop = d;
      dropTo = valid[i].label;
    }
  }

  const mid = average(valid.filter((b) => b.f <= 4000));
  const high = average(valid.filter((b) => b.f >= 14000));
  const tilt = Number.isFinite(mid) && Number.isFinite(high) ? high - mid : null;
  const stats = { maxDrop, bandwidth, tilt };

  if (maxDrop >= 15 && dropTo) {
    return {
      level: "warn",
      title: `在 ${dropTo} 处出现 ${maxDrop.toFixed(1)} dB 陡降`,
      detail: `相邻频段落差过大，常见于带宽截断或低码率源。有效带宽约 ${bandwidth}。可以对照同曲的更高音质版本再确认。`,
      stats,
    };
  }

  return {
    level: "ok",
    title: "未检测到明显频段截断",
    detail:
      `有效带宽约 ${bandwidth}；14k 以上比中频低 ${tilt === null ? "未知" : `${Math.abs(tilt).toFixed(1)} dB`}` +
      `（自然音乐通常在 15 dB 以上，数值越小听感越亮）。`,
    stats,
  };
}

function average(list) {
  const nums = list.map((b) => b.db).filter((n) => Number.isFinite(n));
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}
