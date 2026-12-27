/**
 * 频谱筛查：把"看图"变成"给结论"。
 *
 * 判据是**频带断崖**：44.1k 源在 22.05k 断，有损编码在 11–19.5k 断。
 * 但断崖本身不能定性——必须和**声明采样率**一起看：
 *   声明 96k 却在 22k 断 → 疑似上采样；
 *   声明 48k 在 23k 断 → 正常（Nyquist 就是 24k）。
 *
 * 只能叫「筛查」：安静录音、老模拟母带、刻意的低通都会长得像假 Hi-Res。
 */

const STEP_HZ = 100;

/** 每 100Hz 一个点，取各列能量的 90 分位（比中位数抗静音、比峰值抗瞬态） */
function profileOf(spec) {
  const { db, bins, columns, binHz } = spec;
  const pts = [];
  for (let hz = 0; hz < binHz * bins; hz += STEP_HZ) {
    const lo = Math.floor(hz / binHz);
    const hi = Math.min(bins - 1, Math.ceil((hz + STEP_HZ) / binHz) - 1);
    if (hi < lo) continue;
    const perColumn = new Float32Array(columns);
    for (let c = 0; c < columns; c += 1) {
      let peak = -Infinity;
      const base = c * bins;
      for (let k = lo; k <= hi; k += 1) {
        const v = db[base + k] - spec.refDb;
        if (v > peak) peak = v;
      }
      perColumn[c] = peak;
    }
    perColumn.sort();
    pts.push({ hz, db: perColumn[Math.floor(columns * 0.9)] });
  }
  return pts;
}

function median(pts, fromHz, toHz) {
  const list = [];
  for (const p of pts) if (p.hz >= fromHz && p.hz <= toHz) list.push(p.db);
  if (!list.length) return -Infinity;
  list.sort((a, b) => a - b);
  return list[Math.floor(list.length / 2)];
}

/**
 * @param spec      频谱（db / refDb / binHz / bins / columns）
 * @param declared  parseAudioHeader 的结果，可为 null
 */
export function screenSpectrum(spec, declared = null) {
  const pts = profileOf(spec);
  const nyquist = spec.binHz * spec.bins;
  const limit = Math.min(nyquist, 48000);

  // 找最陡的**窄窗口**陡降：左侧 800–200Hz，右侧 200–1000Hz。
  // 自然滚降在 1.2kHz 内掉不到 20dB，编码/上采样的墙会。
  let cutoffHz = 0;
  let dropDb = 0;
  for (let hz = 10000; hz <= Math.min(24500, limit - 1000); hz += STEP_HZ) {
    const drop = median(pts, hz - 800, hz - 200) - median(pts, hz + 200, hz + 1000);
    if (drop > dropDb) {
      dropDb = drop;
      cutoffHz = hz;
    }
  }
  const cliff = dropDb >= 20;
  const declaredRate = Number(declared?.sampleRate || 0);
  const highBand = median(pts, Math.max(24000, limit * 0.5), limit);

  let verdict = "inconclusive";
  let note = "";

  if (cliff && cutoffHz < 19500) {
    verdict = "lossy";
    note = `在 ${(cutoffHz / 1000).toFixed(1)}kHz 出现 ${dropDb.toFixed(0)}dB 陡降，符合有损编码带宽。`;
  } else if (cliff && declaredRate >= 88000) {
    verdict = "upsampled";
    note = `声明 ${(declaredRate / 1000).toFixed(1)}kHz，但 ${(cutoffHz / 1000).toFixed(1)}kHz 以上断了——疑似上采样。`;
  } else if (cliff) {
    verdict = "expected";
    note = declaredRate
      ? `在 ${(cutoffHz / 1000).toFixed(1)}kHz 截止，与声明的 ${(declaredRate / 1000).toFixed(1)}kHz 相符。`
      : `在 ${(cutoffHz / 1000).toFixed(1)}kHz 截止，属 CD/48k 级带宽。`;
  } else if (declaredRate >= 88000) {
    verdict = "clean";
    note = "高频延伸到 Nyquist 附近，未见人工截止。";
  } else if (declaredRate > 0) {
    verdict = "expected";
    note = "未见陡降，属自然滚降，与声明带宽不矛盾。";
  } else if (highBand > -45) {
    verdict = "clean";
    note = "高频延伸自然，未见人工截止。";
  } else {
    verdict = "inconclusive";
    note = "高频本就很少（安静录音或老母带常见），无法据此判断来源。";
  }

  return { verdict, cutoffHz: cliff ? cutoffHz : 0, dropDb: cliff ? dropDb : 0, note };
}

export const VERDICT_LABEL = {
  clean: "高频完整",
  expected: "符合声明",
  upsampled: "疑似上采样",
  lossy: "疑似有损转码",
  inconclusive: "无法判断",
};

export const VERDICT_TONE = {
  clean: "ok",
  expected: "ok",
  upsampled: "danger",
  lossy: "danger",
  inconclusive: "mute",
};
