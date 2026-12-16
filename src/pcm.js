/**
 * 解码与流式频谱：把 ffmpeg 关在一个小盒子里。
 *
 * 只做两件事：
 *   1. 解码整首 → 96kHz 单声道 s16le PCM（落盘，不进内存）；
 *   2. 分块读回，边读边算 FFT（内存恒定）。
 *
 * 宿主约束（都踩过，别改回旧写法）：
 * - `process.launch` 的 stdio 固定 ignore，读不到 ffmpeg 输出 →
 *   用 `-progress` 文件里的 `progress=end` 判断结束；用文件大小稳定去猜会在缓冲时误判。
 * - 单次读取上限 4MiB → 分块。
 */

import { absInPlugin, fileSize, readBytes, readText, toBytes } from "./pluginfs.js";
import { createSpectrogramAccumulator, pcm16ToFloat } from "./dsp.js";

export const PCM_RATE = 96000;
/** 2M 采样 = 4MB，正好是宿主单次读取上限 */
const CHUNK_SAMPLES = 2 * 1024 * 1024;
const POLL_MS = 200;
/** 没有 progress 输出时的兜底：大小稳定这么久才认为结束 */
const STABLE_FALLBACK_MS = 3000;
const MIN_BYTES = 4096;

/** 进度上报节流：只在百分比真的跳变（≥5%）时说话 */
function reporter(onProgress) {
  let last = -1;
  return (pct, text) => {
    if (!onProgress) return;
    if (text) {
      onProgress(text);
      return;
    }
    const v = Math.min(99, Math.max(0, Math.round(pct)));
    if (v !== last && (last < 0 || v - last >= 5 || v >= 99)) {
      last = v;
      onProgress(`正在解码 ${v}%`);
    }
  };
}

/**
 * 解码到私有目录的 PCM 文件。
 * @param slot 并行解码时的文件槽位（0 为单版本），各写各的文件，互不干扰
 */
export async function decodeToPcm({
  ctx,
  ffmpegPath,
  privateAbs,
  inputPath,
  expectedSeconds = 0,
  maxSeconds,
  timeoutMs,
  slot = 0,
  onProgress,
  signal = null,
}) {
  const rel = slot ? `pcm-analysis-${slot}.raw` : "pcm-analysis.raw";
  const abs = `${privateAbs}/${rel}`;
  const progRel = slot ? `pcm-progress-${slot}.txt` : "pcm-progress.txt";
  const progAbs = absInPlugin(ctx, progRel);
  const cap = Math.max(1, Math.round(maxSeconds));

  // 预写令牌：progress 文件若是上一次留下的，令牌还在，不会被当成本次的 end
  const token = `EDM_RUN=${Date.now().toString(36)}`;
  await Promise.resolve(
    ctx.fs.writeFile(progRel, new TextEncoder().encode(`${token}\n`), { overwrite: true }),
  ).catch(() => {});

  const report = reporter(onProgress);
  report(0, "正在解码音频…");

  const args = [
    "-y",
    "-hide_banner",
    "-v",
    "error",
    // 只有已知时长超过安全上限才截断；正常歌曲就是整首
    ...(expectedSeconds > cap ? ["-t", String(cap)] : []),
    "-i",
    inputPath,
    "-ac",
    "1",
    "-ar",
    String(PCM_RATE),
    "-progress",
    progRel,
    "-nostats",
    "-f",
    "s16le",
    abs,
  ];

  let launched = false;
  let pid = 0;
  try {
    const res = await ctx.process.launch({ executable: ffmpegPath, args });
    launched = !(res && res.ok === false);
    pid = Number(res?.pid || 0);
    if (!launched) console.warn("[echo-download] 启动 ffmpeg 失败", res?.error);
  } catch (error) {
    console.warn("[echo-download] 启动 ffmpeg 失败", error?.message || error);
  }
  if (!launched) throw new Error("解码失败：无法启动 ffmpeg");

  const abortErr = () => {
    const error = new Error("分析已取消");
    error.code = "ABORTED";
    return error;
  };
  const kill = () => {
    try {
      if (pid && ctx.process?.terminate) void Promise.resolve(ctx.process.terminate(pid)).catch(() => {});
    } catch {
      /* 进程可能已退出 */
    }
  };
  // 取消时先杀 ffmpeg：拉在线流可能很久，不杀会挂在后台一直写文件
  const onAbort = () => kill();
  if (signal) {
    if (signal.aborted) {
      kill();
      throw abortErr();
    }
    signal.addEventListener?.("abort", onAbort);
  }

  const expectedBytes = expectedSeconds > 0 ? Math.min(expectedSeconds, cap) * PCM_RATE * 2 : 0;
  const started = Date.now();
  let size = 0;
  let done = false;
  let stableSince = 0;
  let lastSize = -1;

  try {
  while (Date.now() - started < timeoutMs) {
    if (signal?.aborted) {
      kill();
      throw abortErr();
    }
    size = await fileSize(ctx, abs);
    const text = await readText(ctx, progAbs, { maxBytes: 64 * 1024 });
    const fresh = text && !text.includes(token);

    if (fresh && /progress=end/.test(text)) {
      done = true;
      break;
    }

    if (fresh) {
      const times = [...text.matchAll(/out_time_us=(\d+)/g)];
      if (times.length) {
        const seconds = Number(times[times.length - 1][1]) / 1e6;
        if (expectedSeconds > 0) report((seconds / Math.min(expectedSeconds, cap)) * 100);
        else if (seconds > 0) report(0, `正在解码 ${seconds.toFixed(0)} 秒…`);
      }
    } else if (size > 0) {
      // 兜底：没有 progress 输出时按大小稳定判定，窗口要长（在线流会缓冲）
      if (size === lastSize) {
        if (!stableSince) stableSince = Date.now();
        if (Date.now() - stableSince > STABLE_FALLBACK_MS) {
          console.warn("[echo-download] 没有 progress 输出，按大小稳定判定解码结束");
          done = true;
          break;
        }
      } else {
        lastSize = size;
        stableSince = 0;
      }
      if (expectedBytes) report((size / expectedBytes) * 100);
    }

    await new Promise((r) => setTimeout(r, POLL_MS));
  }
  } finally {
    signal?.removeEventListener?.("abort", onAbort);
  }
  if (signal?.aborted) throw abortErr();
  if (!done) console.warn("[echo-download] 解码等待超时，按已有数据继续");
  if (!size || size < MIN_BYTES) throw new Error("解码结果为空，可能是音源无法读取");

  return { abs, size, sampleRate: PCM_RATE, samples: Math.floor(size / 2) };
}

/** 分块读 PCM，边读边算频谱；内存只占一个块 + 一个窗口 */
export async function spectrogramOf({ ctx, pcm, columns, fftSize, onProgress, signal = null }) {
  const abortErr = () => {
    const error = new Error("分析已取消");
    error.code = "ABORTED";
    return error;
  };
  const accumulator = createSpectrogramAccumulator({
    columns,
    fftSize,
    sampleRate: pcm.sampleRate,
    totalSamples: pcm.samples,
  });

  const chunkBytes = CHUNK_SAMPLES * 2;
  let scratch = new Float32Array(CHUNK_SAMPLES);
  let offset = 0;
  let lastReport = 0;

  while (offset < pcm.size) {
    if (signal?.aborted) throw abortErr();
    const length = Math.min(chunkBytes, pcm.size - offset);
    const res = await readBytes(ctx, pcm.abs, { offset, length });
    if (!res.ok) throw new Error(`读取 PCM 失败：${res.reason}`);
    const bytes = toBytes(res.data);
    if (!bytes || !bytes.length) break;

    const even = bytes.length - (bytes.length % 2); // 末块可能奇数长，按采样对齐
    scratch = pcm16ToFloat(bytes.subarray(0, even), scratch);
    accumulator.push(scratch, Math.floor(offset / 2));
    offset += even;

    const pct = Math.round((offset / pcm.size) * 100);
    if (pct - lastReport >= 10) {
      lastReport = pct;
      onProgress?.(`正在计算频谱 ${Math.min(99, pct)}%`);
    }
  }
  if (signal?.aborted) throw abortErr();
  return accumulator.finish();
}

/** 按块读完整文件（测试与少量场景用） */
export async function readAllBytes(ctx, absPath, size) {
  const chunk = 4 * 1024 * 1024;
  const out = new Uint8Array(size);
  let offset = 0;
  while (offset < size) {
    const length = Math.min(chunk, size - offset);
    const res = await readBytes(ctx, absPath, { offset, length });
    if (!res.ok) throw new Error(`读取 PCM 失败：${res.reason}`);
    const part = toBytes(res.data);
    if (!part || !part.length) break;
    out.set(part.subarray(0, Math.min(part.length, size - offset)), offset);
    offset += part.length;
  }
  return out.subarray(0, offset);
}

/**
 * 私有目录的引用与绝对路径。
 * 绝对路径必须是**目录本身**（ffmpeg 不会自建子目录），所以这里不拼子路径。
 */
export async function privateTarget(ctx, directories) {
  const priv = await ctx.fs.getPrivateDirectory({ kind: "cache" });
  // 引用由调用方持有（用于 openMedia/deleteFile），这里只需要绝对路径
  return { privateAbs: directories.absolutePathOf(priv, "") };
}
