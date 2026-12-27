/**
 * 转码后处理：flac/mp3 → WAV / ALAC / AIFF / DSD。
 *
 * 硬约束（来自主进程实现）：
 * - ctx.process.launch 只能启动插件目录内的 .exe/.com，stdio 固定为 ignore，
 *   读不到 ffmpeg 的 stdout/stderr，因此进度只能靠 ffmpeg 自己写 -progress 文件，再由插件轮询。
 * - 没有退出码回调，只能用"输出文件大小连续稳定"判断结束。
 * - 输入输出需要绝对路径，而宿主只给 directoryId + relativePath，
 *   所以这里依赖 DirectoryRef.displayPath。取不到或不可写时，降级为"保留原始格式"。
 */

import { FORMAT_BY_ID } from "./constants.js";
import { sleep, formatBytes } from "./util.js";
import { absInPlugin, fileSize, readText, probeExecutable } from "./pluginfs.js";

const FFMPEG_CANDIDATES =
  typeof navigator !== "undefined" && /win/i.test(navigator.platform || "")
    ? ["bin/ffmpeg.exe", "bin/ffmpeg"]
    : ["bin/ffmpeg", "bin/ffmpeg.exe"];

/**
 * ffmpeg 体积下限。
 * essentials/full 这类静态构建是 60MB 以上，而 shared 构建的 exe 只有几百 KB（依赖同目录 DLL），
 * 两者都合法。这里只用来挡住"下载了一半"或"占位文件"，所以取 512KB 这个很保守的值。
 */
const MIN_FFMPEG_BYTES = 512 * 1024;

const CODEC_ARGS = {
  wav: ["-c:a", "pcm_s24le", "-f", "wav"],
  aiff: ["-c:a", "pcm_s24be", "-f", "aiff"],
  flac: ["-c:a", "flac", "-compression_level", "8", "-f", "flac"],
  alac: ["-c:a", "alac", "-movflags", "+faststart", "-f", "ipod"],
  dsd: ["-c:a", "dsd_lsbf_planar", "-ar", "2822400", "-f", "dsf"],
};

export class Transcoder {
  constructor(ctx) {
    this.ctx = ctx;
    this.ffmpegPath = "";
    this.probeDone = false;
    this.probeNotes = []; // 探测过程记录，用于在 UI 里给出可定位的失败原因
    this.running = new Map(); // jobId -> { pid, progressFile }
    this.pluginDir = String(ctx?.descriptor?.directory ?? "").replace(/[\\/]+$/, "");
  }

  /**
   * 探测插件目录内是否带 ffmpeg；结果缓存。
   *
   * 注意：不能用 ctx.fs.stat("bin/ffmpeg.exe")——字符串引用会被主进程拒绝，
   * 也不能用相对路径读文件（读接口按主进程 cwd 解析）。必须走绝对路径。
   */
  async detect(force = false) {
    if (this.probeDone && !force) return this.ffmpegPath;
    this.probeDone = true;
    this.ffmpegPath = "";
    this.probeNotes = [];

    if (!this.pluginDir) {
      this.probeNotes.push("拿不到插件目录路径（ctx.descriptor.directory 为空）");
      return "";
    }

    for (const candidate of FFMPEG_CANDIDATES) {
      const probe = await probeExecutable(this.ctx, candidate);
      if (!probe.ok) {
        this.probeNotes.push(`${candidate}: ${probe.reason}`);
        continue;
      }
      if (probe.size < MIN_FFMPEG_BYTES) {
        this.probeNotes.push(
          `${candidate}: 只有 ${formatBytes(probe.size)}，体积异常，可能是下载不完整或占位文件`,
        );
        continue;
      }
      this.ffmpegPath = candidate;
      this.probeNotes.push(`${candidate}: 就绪（${formatBytes(probe.size)}）`);
      return candidate;
    }
    return "";
  }

  get available() {
    return Boolean(this.ffmpegPath);
  }

  /** 探测失败的完整原因，直接可展示给用户 */
  get detectReason() {
    return this.probeNotes.length ? this.probeNotes.join("；") : "插件目录内没有找到 ffmpeg";
  }

  /** 目标格式是否需要转码 */
  needsTranscode(formatId, sourceExt) {
    const fmt = FORMAT_BY_ID[formatId];
    if (!fmt || !fmt.needsFfmpeg) return false;
    // 源已是目标容器则跳过（例如 flac → flac）
    return String(sourceExt || "").toLowerCase() !== String(fmt.ext || "").toLowerCase();
  }

  /**
   * 执行转码。成功返回 { ok:true, outputPath }；失败抛错。
   * onProgress(0..1, detailText)
   */
  async convert({ jobId, inputPath, outputPath, formatId, onProgress, signal }) {
    if (!(await this.detect())) {
      const error = new Error("插件目录内未找到 FFmpeg，已在设置中保留原始格式");
      error.code = "FFMPEG_MISSING";
      throw error;
    }
    if (!inputPath || !outputPath) {
      const error = new Error("无法解析目标目录的绝对路径，已保留原始格式");
      error.code = "NO_ABS_PATH";
      throw error;
    }
    if (signal?.aborted) throw Object.assign(new Error("已取消"), { code: "ABORTED" });

    const args = [
      "-hide_banner",
      "-nostdin",
      "-y",
      "-i",
      inputPath,
      "-map",
      "0:a:0",
      "-map_metadata",
      "0",
      ...(CODEC_ARGS[formatId] || CODEC_ARGS.flac),
      "-progress",
      this.progressAbsPath(jobId),
      "-nostats",
      outputPath,
    ];

    const launched = await this.ctx.process.launch({
      executable: this.ffmpegPath,
      args,
    });
    if (!launched?.ok) {
      const error = new Error(launched?.error || "启动 FFmpeg 失败");
      error.code = "FFMPEG_LAUNCH_FAILED";
      error.canceled = launched?.canceled;
      throw error;
    }
    this.running.set(jobId, { pid: launched.pid });

    try {
      const result = await this.waitForCompletion(jobId, outputPath, signal, onProgress);
      return result;
    } finally {
      this.running.delete(jobId);
      this.cleanupProgress(jobId);
    }
  }

  progressFileName(jobId) {
    const safe = String(jobId).replace(/[^\w.-]/g, "_").slice(-40);
    return `progress-${safe}.txt`;
  }

  /** ffmpeg 需要绝对路径；插件目录可由 ctx.descriptor.directory 得到 */
  progressAbsPath(jobId) {
    return absInPlugin(this.ctx, this.progressFileName(jobId));
  }

  /**
   * 双重判断结束：progress 文件出现 progress=end，或输出文件大小连续 1.5s 不变。
   * 两者都不成立时保持等待，直到超时上限。
   */
  async waitForCompletion(jobId, outputPath, signal, onProgress) {
    const started = Date.now();
    const maxWaitMs = 20 * 60 * 1000;
    const startupGraceMs = 12000; // ffmpeg 12 秒内既无 progress 也无输出，基本可判启动失败
    let lastSize = -1;
    let stableSince = Date.now();
    let lastProgressAt = 0;
    let sawProgressFile = false;
    let sawOutput = false;

    for (;;) {
      if (signal?.aborted) {
        await this.kill(jobId);
        throw Object.assign(new Error("已取消"), { code: "ABORTED" });
      }
      const elapsed = Date.now() - started;
      if (elapsed > maxWaitMs) {
        await this.kill(jobId);
        throw Object.assign(new Error("转码超时"), { code: "TRANSCODE_TIMEOUT" });
      }

      if (Date.now() - lastProgressAt > 400) {
        lastProgressAt = Date.now();
        const text = await this.readProgress(jobId);
        if (text) {
          sawProgressFile = true;
          const parsed = parseProgress(text);
          // 只有 ffmpeg 明确报 end 才算完成，避免把半成品当成功
          if (parsed.end) {
            const size = await this.sizeOf(outputPath);
            if (size > 0) return { ok: true, size, outputPath };
          }
          if (parsed.percent !== null) onProgress?.(parsed.percent, parsed.detail);
          else if (parsed.outBytes) onProgress?.(null, `已写入 ${formatBytes(parsed.outBytes)}`);
        }
      }

      const size = await this.sizeOf(outputPath);
      if (size > 0) sawOutput = true;
      if (size !== lastSize) {
        lastSize = size;
        stableSince = Date.now();
      } else if (size > 0 && Date.now() - stableSince > 8000) {
        // 输出稳定 8 秒且已有内容：作为 progress=end 缺失时的兜底判据
        return { ok: true, size, outputPath };
      }

      // 快速失败：启动阶段完全没有任何迹象，直接报错而不是空等 20 分钟
      if (!sawProgressFile && !sawOutput && elapsed > startupGraceMs) {
        await this.kill(jobId);
        throw Object.assign(new Error("FFmpeg 启动后没有产生任何输出，请检查输入路径与编码器支持"), {
          code: "TRANSCODE_NO_OUTPUT",
        });
      }

      await sleep(250, signal).catch(() => {});
    }
  }

  async readProgress(jobId) {
    // 必须用绝对路径：宿主读接口按主进程 cwd 解析相对路径，拿不到插件目录里的文件
    return readText(this.ctx, this.progressAbsPath(jobId), { maxBytes: 64 * 1024 });
  }

  async cleanupProgress(jobId) {
    try {
      // 删除走相对路径（写/删接口以插件目录为根，且会做越界检查）
      await this.ctx.fs.deleteFile(this.progressFileName(jobId));
    } catch {
      /* 忽略 */
    }
  }

  async sizeOf(pathOrRef) {
    return fileSize(this.ctx, pathOrRef);
  }

  async kill(jobId) {
    const entry = this.running.get(jobId);
    if (!entry?.pid) return;
    try {
      await this.ctx.process.terminate(entry.pid);
    } catch {
      /* 忽略 */
    }
    this.running.delete(jobId);
  }

  async killAll() {
    for (const jobId of [...this.running.keys()]) {
      await this.kill(jobId);
    }
  }
}

/** 解析 ffmpeg -progress 输出 */
export function parseProgress(text) {
  const lines = String(text).split(/\r?\n/);
  const map = {};
  for (const line of lines) {
    const idx = line.indexOf("=");
    if (idx > 0) map[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  const outBytes = Number(map.total_size ?? 0) || 0;
  const outTimeMs = Number(map.out_time_ms ?? 0) || 0;
  const durationMs = Number(map.duration_ms ?? 0) || 0;
  const end = map.progress === "end";
  // 只有 ffmpeg 给出了总时长才计算百分比，否则返回 null 让 UI 显示不确定进度
  const percent = durationMs > 0 && outTimeMs > 0 ? Math.min(1, outTimeMs / durationMs) : null;
  return {
    end,
    outBytes,
    outTimeMs,
    percent,
    detail: outBytes ? `已写入 ${formatBytes(outBytes)}` : "",
  };
}
