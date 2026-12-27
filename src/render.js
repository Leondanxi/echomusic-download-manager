/**
 * 自己渲染频谱图（canvas → data URL）。
 *
 * 相比 ffmpeg 的 showspectrumpic：
 * - 数据本来就算好了，画图只是上色，不需要再跑一次 ffmpeg；
 * - 同一首歌的多个版本可以画到**同一张图、同一坐标系**下（同样的频率轴、同样的 dB 基准），
 *   这正是"对比不同音质"需要的；
 * - 不落盘、不走私有目录，省掉 openMedia 和目录创建的坑。
 */

/** 画布工厂：浏览器里用 document，测试里可以注入假的 */
export function defaultCanvasFactory() {
  if (typeof document === "undefined") return null;
  return (w, h) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
}

/** 强度色带（暗紫→洋红→橙→白），与常见频谱图观感一致 */
const STOPS = [
  [0.0, 10, 8, 28],
  [0.18, 46, 12, 78],
  [0.36, 96, 22, 104],
  [0.54, 158, 42, 92],
  [0.7, 214, 88, 56],
  [0.84, 246, 150, 40],
  [0.94, 252, 216, 120],
  [1.0, 255, 252, 232],
];

const LUT = (() => {
  const size = 256;
  const table = new Uint8Array(size * 3);
  for (let i = 0; i < size; i += 1) {
    const t = i / (size - 1);
    let a = STOPS[0];
    let b = STOPS[STOPS.length - 1];
    for (let s = 0; s < STOPS.length - 1; s += 1) {
      if (t >= STOPS[s][0] && t <= STOPS[s + 1][0]) {
        a = STOPS[s];
        b = STOPS[s + 1];
        break;
      }
    }
    const span = b[0] - a[0] || 1;
    const k = (t - a[0]) / span;
    table[i * 3] = Math.round(a[1] + (b[1] - a[1]) * k);
    table[i * 3 + 1] = Math.round(a[2] + (b[2] - a[2]) * k);
    table[i * 3 + 2] = Math.round(a[3] + (b[3] - a[3]) * k);
  }
  return table;
})();

function colorAt(t) {
  const i = Math.max(0, Math.min(255, Math.round(t * 255)));
  return [LUT[i * 3], LUT[i * 3 + 1], LUT[i * 3 + 2]];
}

/**
 * 把频谱数据栅格化成 RGBA 像素（纯函数，方便在 node 里直接验证/导出）。
 * 纵轴：底部 0Hz，顶部 freqMax；横轴：整段时间。
 */
export function rasterize(spec, w, h, refDb, freqMax) {
  const out = new Uint8ClampedArray(w * h * 4);
  if (!spec?.bins || !spec?.columns) return out;
  const floor = spec.floorDb;
  const span = -floor || 1;

  for (let py = 0; py < h; py += 1) {
    const freq = (1 - (py + 0.5) / h) * freqMax;
    let bin = Math.round(freq / spec.binHz);
    if (bin < 0) bin = 0;
    if (bin >= spec.bins) bin = spec.bins - 1;
    for (let px = 0; px < w; px += 1) {
      const col = Math.min(spec.columns - 1, Math.floor((px / w) * spec.columns));
      const db = spec.db[col * spec.bins + bin] - refDb;
      let t = (db - floor) / span;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const [r, g, b] = colorAt(t);
      const o = (py * w + px) * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = 255;
    }
  }
  return out;
}

/** 把频谱数据画进指定区域 */
function paintPanel(ctx, spec, x, y, w, h, refDb, freqMax) {
  if (!spec?.bins || !spec?.columns) return;
  const img = ctx.createImageData(w, h);
  img.data.set(rasterize(spec, w, h, refDb, freqMax));
  ctx.putImageData(img, x, y);
}

function drawGrid(ctx, x, y, w, h, freqMax, seconds) {
  const marks = [0, 5000, 10000, 15000, 20000, 24000, 30000, 40000, 48000].filter(
    (f) => f <= freqMax * 1.0001,
  );
  ctx.save();
  ctx.font = "10px ui-monospace, monospace";
  ctx.textBaseline = "middle";
  for (const f of marks) {
    const py = y + h - (f / freqMax) * h;
    ctx.strokeStyle = f === 22050 || f === 24000 ? "rgba(255,255,255,0.34)" : "rgba(255,255,255,0.13)";
    ctx.beginPath();
    ctx.moveTo(x, py + 0.5);
    ctx.lineTo(x + w, py + 0.5);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillText(f >= 1000 ? `${(f / 1000).toFixed(f % 1000 ? 1 : 0)}k` : "0", x + w + 6, py);
  }
  // 时间刻度
  const tMarks = 4;
  for (let i = 0; i <= tMarks; i += 1) {
    const px = x + (w * i) / tMarks;
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.beginPath();
    ctx.moveTo(px + 0.5, y);
    ctx.lineTo(px + 0.5, y + h);
    ctx.stroke();
    if (i < tMarks) {
      ctx.fillStyle = "rgba(255,255,255,0.42)";
      ctx.fillText(`${Math.round((seconds * i) / tMarks)}s`, px + 4, y + h + 10);
    }
  }
  ctx.restore();
}

/**
 * 画一张（或多张叠放的）频谱图，返回 data URL。
 * panels: [{ spec, label, sub }]，多张时纵轴、dB 基准完全一致，可直接对比。
 */
export function renderSpectrum(panels, options = {}) {
  const factory = options.canvasFactory || defaultCanvasFactory();
  if (!factory) return "";
  const list = (panels || []).filter((p) => p?.spec?.bins);
  if (!list.length) return "";

  const width = options.width ?? 1000;
  const marginLeft = 10;
  const marginRight = 56; // 右侧留频率刻度
  const plotWidth = width - marginLeft - marginRight;

  const headerHeight = options.headerHeight ?? 72;
  const panelHeight = options.panelHeight ?? (list.length > 1 ? 190 : 400);
  const gap = 34; // 面板之间留出时间刻度与下一个面板标签
  const legendHeight = 30;
  const totalHeight = headerHeight + list.length * panelHeight + (list.length - 1) * gap + gap + legendHeight;

  const canvas = factory(width, totalHeight);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0b0b12";
  ctx.fillRect(0, 0, width, totalHeight);

  const freqMax = options.freqMax ?? Math.min(48000, list[0].spec.sampleRate / 2);
  const refDb = Number.isFinite(options.refDb) ? options.refDb : Math.max(...list.map((p) => p.spec.peak));

  // 标题区：标题一行、副标题一行，面板标签再从面板上方 14px 处开始，互不重叠
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = "14px system-ui, sans-serif";
  ctx.fillText(options.title || "频谱", marginLeft, 24);
  ctx.font = "11px ui-monospace, monospace";
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.fillText(options.subtitle || `0–${(freqMax / 1000).toFixed(0)}kHz · 相对峰值 dB`, marginLeft, 46);

  list.forEach((panel, index) => {
    const y = headerHeight + index * (panelHeight + gap);

    ctx.font = "12px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    const label = panel.label || `#${index + 1}`;
    ctx.fillText(label, marginLeft, y - 12);
    if (panel.sub) {
      const labelWidth = ctx.measureText(label).width;
      ctx.font = "10px ui-monospace, monospace";
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillText(panel.sub, marginLeft + labelWidth + 12, y - 12);
    }

    paintPanel(ctx, panel.spec, marginLeft, y, plotWidth, panelHeight, refDb, freqMax);
    drawGrid(ctx, marginLeft, y, plotWidth, panelHeight, freqMax, panel.spec.seconds);
  });

  // dB 色标
  const legendY = totalHeight - legendHeight + 6;
  const legendW = 180;
  for (let i = 0; i < legendW; i += 1) {
    const t = i / (legendW - 1);
    const [r, g, b] = colorAt(t);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(marginLeft + i, legendY, 1, 8);
  }
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.font = "10px ui-monospace, monospace";
  const floor = list[0].spec.floorDb;
  ctx.fillText(`${floor} dB`, marginLeft, legendY + 22);
  ctx.fillText("0 dB（峰值）", marginLeft + legendW - 62, legendY + 22);

  try {
    return canvas.toDataURL("image/png");
  } catch {
    return "";
  }
}
