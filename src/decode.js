/**
 * 内置解码：不依赖 ffmpeg，用 WASM 解码器把音频解成单声道 float PCM。
 *
 * 关键约束：
 * - 宿主单次读取上限 4MiB → 按块读、按块解、边解边喂累加器，内存不随文件大小增长；
 * - 所有文件统一到 96kHz，频率轴才对得齐。上采样用线性插值（不影响带宽判断）。
 */

import { FLACDecoder } from "@wasm-audio-decoders/flac";
import { MPEGDecoder } from "mpg123-decoder";
import { parseAudioHeader } from "./audioheader.js";

/** 能内置解码的扩展名 */
export const BUILTIN_EXT = new Set([".flac", ".wav", ".mp3"]);

/**
 * 分析采样率：**不重采样**，直接用文件原生采样率。
 * 上采样会在原 Nyquist 之上造出镜像，让 CD 文件看起来有 40kHz 带宽——那正是我们要判断的东西，不能自己造。
 */
/**
 * 单次请求长度。宿主的 readFileBytes 有 maxBytes 上限（默认 1MB，最大 4MB），
 * 返回的字节数可能少于请求值，所以推进偏移必须用**实际读到的长度**，不能用请求值。
 */
const CHUNK_BYTES = 1024 * 1024;

/** 取消：统一抛带 code 的错误，调用方据此静默退出而不是当失败提示 */
function abortError() {
  const error = new Error("分析已取消");
  error.code = "ABORTED";
  return error;
}

function checkAborted(signal) {
  if (signal && signal.aborted) throw abortError();
}

/**
 * 让出主线程再继续。
 * 不加这个，长文件的解码 + 逐列 FFT 会长时间占住渲染进程，用户点关闭/取消根本没反应。
 */
async function breathe(signal) {
  checkAborted(signal);
  await new Promise((resolve) => setTimeout(resolve, 0));
  checkAborted(signal);
}

export function canDecodeBuiltin(ext) {
  return BUILTIN_EXT.has(String(ext || "").toLowerCase());
}

/** 多声道等权平均下混 */
function downmix(channelData) {
  if (!channelData?.length) return null;
  if (channelData.length === 1) return channelData[0];
  const n = channelData[0].length;
  const out = new Float32Array(n);
  for (const ch of channelData) {
    for (let i = 0; i < n; i += 1) out[i] += ch[i];
  }
  for (let i = 0; i < n; i += 1) out[i] /= channelData.length;
  return out;
}

/** WAV：读出 fmt/data，把 PCM 转 float */
async function decodeWav({ readChunk, size, emit, ensure, signal }) {
  await breathe(signal);
  const head = await readChunk(0, Math.min(size, 64 * 1024));
  if (head.length < 44) throw new Error("WAV 文件过短");
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength);
  let offset = 12;
  let fmt = null;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= head.length) {
    const id = String.fromCharCode(head[offset], head[offset + 1], head[offset + 2], head[offset + 3]);
    const len = view.getUint32(offset + 4, true);
    if (id === "fmt ") {
      fmt = {
        channels: view.getUint16(offset + 10, true),
        sampleRate: view.getUint32(offset + 12, true),
        bits: view.getUint16(offset + 22, true),
      };
    } else if (id === "data") {
      dataOffset = offset + 8;
      dataSize = Math.min(len, size - dataOffset);
      break;
    }
    offset += 8 + len + (len % 2);
  }
  if (!fmt || dataOffset < 0) throw new Error("WAV 结构不完整（缺少 fmt 或 data）");

  const bytesPerSample = fmt.bits / 8;
  const frameBytes = bytesPerSample * fmt.channels;
  const seconds = dataSize / (fmt.sampleRate * frameBytes);
  ensure(fmt.sampleRate, seconds);

  let cursor = dataOffset;
  const end = dataOffset + dataSize;
  while (cursor < end) {
    await breathe(signal);
    const len = Math.min(CHUNK_BYTES, end - cursor);
    const buf = await readChunk(cursor, len);
    cursor += len;
    const frames = Math.floor(buf.length / frameBytes);
    if (!frames) continue;
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const mono = new Float32Array(frames);
    for (let f = 0; f < frames; f += 1) {
      let sum = 0;
      for (let c = 0; c < fmt.channels; c += 1) {
        const at = f * frameBytes + c * bytesPerSample;
        let v;
        if (fmt.bits === 16) v = dv.getInt16(at, true) / 32768;
        else if (fmt.bits === 24) {
          let x = buf[at] | (buf[at + 1] << 8) | (buf[at + 2] << 16);
          if (x & 0x800000) x -= 1 << 24;
          v = x / 8388608;
        } else if (fmt.bits === 32) v = dv.getInt32(at, true) / 2147483648;
        else if (fmt.bits === 8) v = (buf[at] - 128) / 128;
        else throw new Error(`不支持的 WAV 位深：${fmt.bits}`);
        sum += v;
      }
      mono[f] = sum / fmt.channels;
    }
    emit(mono);
  }
}

/**
 * 解码为频谱。
 * @param readChunk (offset, length) => Promise<Uint8Array>
 * @param createAccumulator (totalSamples) => accumulator
 */
export async function decodeBuiltin({
  ext,
  size,
  readChunk,
  expectedSeconds = 0,
  createAccumulator,
  onProgress,
  signal = null,
}) {
  checkAborted(signal);
  const e = String(ext || "").toLowerCase();
  // 先探出真实时长：累加器要按总样本分配时间列，估错会让整首歌被压到一秒里
  const head = await readChunk(0, Math.min(size, 64 * 1024));
  const declared = parseAudioHeader(head);
  const totalSeconds =
    declared?.sampleRate && declared?.totalSamples
      ? declared.totalSamples / declared.sampleRate
      : expectedSeconds;

  let accumulator = null;
  let rate = 0;
  let written = 0;

  const ensure = (sampleRate, seconds) => {
    if (accumulator) return;
    rate = sampleRate || 48000;
    const span = seconds || totalSeconds || expectedSeconds || 1;
    accumulator = createAccumulator(Math.max(rate, Math.round(span * rate)), rate);
  };

  const emit = (mono) => {
    if (!accumulator) ensure(rate || 48000, totalSeconds);
    accumulator.push(mono, written);
    written += mono.length;
    if (onProgress && written % (rate * 5) < mono.length) {
      onProgress(`解码 ${(written / rate).toFixed(0)}s`);
    }
  };

  if (e === ".wav") {
    await decodeWav({ readChunk, size, emit, ensure, signal });
  } else {
    const decoder = e === ".flac" ? new FLACDecoder() : new MPEGDecoder();
    try {
      await decoder.ready;
      checkAborted(signal);
      let offset = 0;
      while (offset < size) {
        await breathe(signal);
        const len = Math.min(CHUNK_BYTES, size - offset);
        const bytes = await readChunk(offset, len);
        if (!bytes || !bytes.length) break; // 读不到就停，避免死循环
        offset += bytes.length; // 用实际长度推进：宿主可能只给一部分
        const out = await decoder.decode(new Uint8Array(bytes));
        checkAborted(signal);
        if (!out?.samplesDecoded) continue;
        if (!accumulator) ensure(out.sampleRate, expectedSeconds);
        const mono = downmix(out.channelData);
        if (mono) emit(mono);
      }
    } finally {
      // 取消时也必须释放 WASM 实例，否则下一次分析会占着内存
      if (typeof decoder.free === "function") await Promise.resolve(decoder.free()).catch(() => {});
    }
  }

  checkAborted(signal);
  if (!accumulator || written === 0) throw new Error("没有解出任何音频样本");

  // 自检：解出的时长明显短于声明，说明读取/解码被截断，宁可报错也不要出一张错图
  if (totalSeconds > 0 && written < totalSeconds * rate * 0.97) {
    const error = new Error(
      `解码被截断：声明 ${totalSeconds.toFixed(1)}s，实际只解出 ${(written / rate).toFixed(1)}s`,
    );
    error.code = "DECODE_TRUNCATED";
    throw error;
  }
  return accumulator.finish();
}
