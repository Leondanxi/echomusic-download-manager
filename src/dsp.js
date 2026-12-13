/**
 * 自己算频谱。
 *
 * 为什么不用 ffmpeg 的 showspectrumpic：
 * - 它是 CPU 实现（ffmpeg 里所有 GPU 滤镜都是 V->V，音频滤镜没有 GPU 后端），
 *   而且只能出图，拿不到中间数据，没法做"多版本同坐标系对比"。
 * - 它每次都要重新解码；而解码只需要 196ms（实测 120s → 96kHz 单声道），
 *   真正慢的是它内部的 FFT + 上色 + PNG 编码。
 *
 * 这里的做法：ffmpeg 只负责解码成裸 PCM，FFT、量化、上色、编码都在本进程做，
 * 数据可以直接复用（同一首歌的多个版本用同一套 dB 基准与坐标轴）。
 *
 * 纯计算，不碰 DOM，方便在 node 里做数值验证。
 */

/** 原地 radix-2 Cooley–Tukey FFT */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < half; k += 1) {
        const a = i + k;
        const b = a + half;
        const xr = re[b] * cr - im[b] * ci;
        const xi = re[b] * ci + im[b] * cr;
        const ur = re[a];
        const ui = im[a];
        re[a] = ur + xr;
        im[a] = ui + xi;
        re[b] = ur - xr;
        im[b] = ui - xi;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

/**
 * 设定显示基准（0 = 基准）。**不修改 db**，只记一个参考值，
 * 这样同一份数据可以随时换基准（单图用自身峰值，对比用全局峰值）。
 */
export function applyReference(spec, refDb) {
  if (Number.isFinite(refDb)) spec.refDb = refDb;
  return spec;
}

/** 取相对基准、并夹到地板的 dB */
export function relDb(spec, index) {
  const v = spec.db[index] - (Number.isFinite(spec.refDb) ? spec.refDb : spec.peak);
  return v < spec.floorDb ? spec.floorDb : v;
}

/** 汉宁窗 */
export function hann(n) {
  const w = new Float32Array(n);
  for (let i = 0; i < n; i += 1) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
  return w;
}

/**
 * 计算频谱图。
 * samples: Float32Array（-1..1），单声道
 * 返回 db 为「相对全局峰值」的 dB 值（0 = 最强，floorDb 以下被截断），
 * 这样同一首歌的不同版本用同一个 floor 就能直接比高低。
 */
export function computeSpectrogram(samples, sampleRate, options = {}) {
  const columns = Math.max(8, options.columns ?? 560);
  const fftSize = options.fftSize ?? 4096;
  const floorDb = options.floorDb ?? -110;

  const total = samples.length;
  if (!total) {
    return { columns: 0, bins: 0, db: new Float32Array(0), sampleRate, fftSize, peak: 0, floorDb, seconds: 0 };
  }

  const win = hann(fftSize);
  const hop = total > fftSize ? Math.max(1, Math.floor((total - fftSize) / Math.max(1, columns - 1))) : 1;
  const bins = fftSize >> 1;
  const db = new Float32Array(columns * bins);

  const re = new Float32Array(fftSize);
  const im = new Float32Array(fftSize);

  let peak = -Infinity;
  let sumSquares = 0;
  for (let i = 0; i < total; i += 1) sumSquares += samples[i] * samples[i];
  for (let c = 0; c < columns; c += 1) {
    const start = Math.min(Math.max(0, total - fftSize), c * hop);
    for (let i = 0; i < fftSize; i += 1) {
      const idx = start + i;
      re[i] = idx < total ? samples[idx] * win[i] : 0;
      im[i] = 0;
    }
    fft(re, im);
    const base = c * bins;
    for (let k = 0; k < bins; k += 1) {
      const p = re[k] * re[k] + im[k] * im[k];
      const v = 10 * Math.log10(p + 1e-30);
      db[base + k] = v;
      if (v > peak) peak = v;
    }
  }

  const spec = {
    columns,
    bins,
    db, // 先给原始 dB（相对满量程），由 applyReference 统一归一
    sampleRate,
    fftSize,
    peak,
    floorDb,
    refDb: peak,
    seconds: total / sampleRate,
    binHz: sampleRate / 2 / bins,
    rmsDb: total ? 10 * Math.log10(sumSquares / total + 1e-20) : -Infinity,
  };
  if (Number.isFinite(options.referenceDb)) spec.refDb = options.referenceDb;
  return spec;
}

/**
 * 流式频谱累加器：边读 PCM 边算，内存只占一个窗口 + 一个 chunk。
 *
 * 为什么需要它：整首歌按 96kHz 单声道 s16 是 60MB+（5 分钟），
 * 一次性读进内存既占内存又要多轮 IPC。这里按块喂入，只保留正在算的窗口。
 *
 * 用法：
 *   const acc = createSpectrogramAccumulator({ columns, fftSize, sampleRate, totalSamples });
 *   acc.push(chunkSamples, startSampleIndex);
 *   const spec = acc.finish();
 */
export function createSpectrogramAccumulator({ columns, fftSize, sampleRate, totalSamples, floorDb = -110 }) {
  const cols = Math.max(8, columns);
  const n = fftSize;
  const bins = n >> 1;
  const db = new Float32Array(cols * bins);
  const win = hann(n);

  const usable = Math.max(0, totalSamples);
  const hop = usable > n ? Math.max(1, Math.floor((usable - n) / Math.max(1, cols - 1))) : 1;
  const starts = new Float32Array(cols);
  for (let c = 0; c < cols; c += 1) {
    starts[c] = Math.min(Math.max(0, usable - n), c * hop);
  }

  let next = 0;
  let peak = -Infinity;
  let sumSquares = 0;
  let sampleCount = 0;
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  // 跨块窗口要用到上一块末尾的采样，必须留一段 carry，否则窗口前部会被当成静音
  let carry = new Float32Array(0);
  let carryStart = 0;

  const compute = (start, buf, bufStart) => {
    const local = start - bufStart;
    for (let i = 0; i < n; i += 1) {
      const idx = local + i;
      re[i] = idx >= 0 && idx < buf.length ? buf[idx] * win[i] : 0;
      im[i] = 0;
    }
    fft(re, im);
    const base = next * bins;
    for (let k = 0; k < bins; k += 1) {
      const v = 10 * Math.log10(re[k] * re[k] + im[k] * im[k] + 1e-30);
      db[base + k] = v;
      if (v > peak) peak = v;
    }
  };

  return {
    get processed() {
      return next;
    },
    /** buf 覆盖绝对采样区间 [bufStart, bufStart + buf.length) */
    push(buf, bufStart) {
      // 顺便累计能量：多版本对比时要按响度对齐，否则"更响"会被误当成"更好"
      for (let i = 0; i < buf.length; i += 1) sumSquares += buf[i] * buf[i];
      sampleCount += buf.length;
      let data = buf;
      let base = bufStart;
      if (carry.length) {
        data = new Float32Array(carry.length + buf.length);
        data.set(carry, 0);
        data.set(buf, carry.length);
        base = carryStart;
      }
      while (next < cols && starts[next] + n <= base + data.length) {
        compute(starts[next], data, base);
        next += 1;
      }
      // 保留窗口可能用到的尾部；上限 n-1，避免内存随块数增长
      const keepFrom = Math.max(base, base + data.length - (n - 1));
      const keepTo = base + data.length;
      if (keepTo > keepFrom) {
        carry = data.slice(keepFrom - base, keepTo - base);
        carryStart = keepFrom;
      } else {
        carry = new Float32Array(0);
        carryStart = keepTo;
      }
    },
    /** 收尾：剩余列用零补齐（音频比窗口短，或读取提前结束） */
    finish() {
      const empty = new Float32Array(0);
      while (next < cols) {
        compute(starts[next], empty, 0);
        next += 1;
      }
      return {
        columns: cols,
        bins,
        db,
        sampleRate,
        fftSize: n,
        peak,
        floorDb,
        refDb: peak,
        seconds: usable / sampleRate,
        binHz: sampleRate / 2 / bins,
        // 整段 RMS（dBFS）：0 = 满刻度
        rmsDb: sampleCount ? 10 * Math.log10(sumSquares / sampleCount + 1e-20) : -Infinity,
      };
    },
  };
}

/**
 * 从频谱图算某个频段的平均能量（dB，相对全局峰值）。
 * 用功率平均（能量域求均值），比 dB 直接平均更符合物理意义。
 */
export function bandLevel(spectro, centerHz, widthHz) {
  const { db, bins, binHz } = spectro;
  if (!bins) return null;
  const lo = Math.max(0, Math.floor((centerHz - widthHz / 2) / binHz));
  const hi = Math.min(bins - 1, Math.ceil((centerHz + widthHz / 2) / binHz));
  if (hi < lo) return null;
  let sum = 0;
  let count = 0;
  for (let c = 0; c < spectro.columns; c += 1) {
    const base = c * bins;
    for (let k = lo; k <= hi; k += 1) {
      sum += Math.pow(10, relDb(spectro, base + k) / 10);
      count += 1;
    }
  }
  if (!count) return null;
  return 10 * Math.log10(sum / count + 1e-30);
}

/** 有效带宽：相对峰值下降不超过 dropDb 的最高频率（Hz） */
export function bandwidthOf(spectro, dropDb = 50) {
  const { db, bins, columns, binHz } = spectro;
  if (!bins) return 0;
  for (let k = bins - 1; k >= 0; k -= 1) {
    let ok = false;
    for (let c = 0; c < columns; c += 1) {
      if (relDb(spectro, c * bins + k) > -dropDb) {
        ok = true;
        break;
      }
    }
    if (ok) return Math.round(k * binHz);
  }
  return 0;
}

/** 一组频段的相对电平，用于多版本对比表 */
export const COMPARE_BANDS = [
  { f: 1000, w: 640, label: "1k" },
  { f: 4000, w: 2400, label: "4k" },
  { f: 8000, w: 4000, label: "8k" },
  { f: 12000, w: 3000, label: "12k" },
  { f: 16000, w: 3000, label: "16k" },
  { f: 20000, w: 3000, label: "20k" },
  { f: 30000, w: 4000, label: "30k" },
  { f: 40000, w: 4000, label: "40k" },
];

export function summarize(spectro) {
  const bands = COMPARE_BANDS.map((b) => ({ ...b, db: bandLevel(spectro, b.f, b.w) }));
  const mid = bands.filter((b) => b.f <= 4000 && Number.isFinite(b.db)).map((b) => b.db);
  const high = bands.filter((b) => b.f >= 16000 && Number.isFinite(b.db)).map((b) => b.db);
  const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
  const tilt = mid.length && high.length ? avg(high) - avg(mid) : null;
  return {
    bands,
    tilt,
    bandwidth: bandwidthOf(spectro),
    seconds: spectro.seconds,
    sampleRate: spectro.sampleRate,
  };
}

/** Int16 裸 PCM → Float32（-1..1）。可传入 out 复用缓冲区，避免每块分配 4MB */
export function pcm16ToFloat(buf, out) {
  const view = new DataView(buf.buffer ?? buf, buf.byteOffset ?? 0, buf.byteLength ?? buf.length);
  const n = Math.floor(view.byteLength / 2);
  const dst = out && out.length >= n ? out : new Float32Array(n);
  for (let i = 0; i < n; i += 1) dst[i] = view.getInt16(i * 2, true) / 32768;
  return dst.length === n ? dst : dst.subarray(0, n);
}
