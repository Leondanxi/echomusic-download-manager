/**
 * 音质核验对话框。
 *
 * 标题按分析对象区分，避免"核验在线流"被误读成"体检这台机器"：
 *   在线源（最高可用 / 当前播放）→ 取流核验
 *   本地文件                      → 音质核验
 *   多版本                        → 同曲多版本对比
 */

import { getVue, h } from "./runtime.js";
import { QUALITY_BY_ID } from "../constants.js";
import { formatBytes } from "../util.js";
import { VERDICT_LABEL, VERDICT_TONE } from "../screening.js";

const MODES = [
  { id: "best", label: "最高可用", hint: "按下载优先级解析账号能拿到的最高音质" },
  { id: "player", label: "当前播放", hint: "播放器此刻实际使用的那条音源" },
  { id: "local", label: "本地文件", hint: "已下载到本地的文件（取其中最高音质）" },
  { id: "compare", label: "多版本对比", hint: "把这首歌在本地各音质版本画进同一坐标系" },
];

function qualityText(id) {
  const key = String(id || "");
  if (!key) return "未标注";
  const meta = QUALITY_BY_ID[key];
  return meta ? `${meta.label} · ${meta.short}` : key;
}

export function createSpectrumDialog({
  ctx,
  ui,
  analyzer,
  onAnalyze,
  onClose,
  onCancel,
  onMinimize,
  onExpand,
  onReanalyze,
  onExportImage,
  onExportCompare,
}) {
  const vue = getVue();
  const { defineComponent } = vue;
  const d = ui.spectrum;

  /** 关闭/✕：分析中 → 强制打断并退出；已完成 → 收起并清空 */
  const close = () => {
    if (onClose) {
      onClose();
      return;
    }
    if (d.loading) {
      onCancel?.();
      return;
    }
    d.open = false;
    d.result = null;
    d.error = "";
    d.progress = "";
    d.view = "bars";
    d.compare = { ready: false, imageUrl: "", versions: [], error: "" };
  };
  const minimize = () => onMinimize?.();
  const expand = () => onExpand?.();
  const reanalyze = () => {
    if (onReanalyze) onReanalyze();
    else void onAnalyze?.(d.mode);
  };

  const hasImage = () => Boolean(d.result?.imageUrl);
  const toggleView = () => {
    if (!d.result) return;
    d.view = d.view === "map" ? "bars" : "map";
  };

  const bar = (band, minDb, maxDb) => {
    const span = Math.max(1, maxDb - minDb);
    const ratio = Number.isFinite(band.db) ? Math.max(0, Math.min(1, (band.db - minDb) / span)) : 0;
    return h("div", { class: "edm-band-row", key: band.label }, [
      h("span", { class: "edm-band-label" }, band.label),
      h("span", { class: "edm-band-track" }, [h("i", { style: { width: `${Math.round(ratio * 100)}%` } })]),
      h("span", { class: "edm-band-db" }, Number.isFinite(band.db) ? `${band.db.toFixed(1)}` : "—"),
    ]);
  };

  const compareRow = (result) => {
    if (!result?.input) return null;
    const analyzed = qualityText(result.input.quality);
    const playing = result.playing?.quality ? qualityText(result.playing.quality) : "";
    const same = result.sameAsPlaying;

    return h("div", { class: ["edm-compare", same ? "is-same" : "is-diff"] }, [
      h("div", { class: "edm-compare-line" }, [
        h("span", { class: "edm-compare-key" }, "本次分析"),
        h("span", { class: "edm-compare-val" }, analyzed),
        h("span", { class: "edm-compare-src" }, result.input.label || ""),
      ]),
      playing
        ? h("div", { class: "edm-compare-line" }, [
            h("span", { class: "edm-compare-key" }, "播放器音质"),
            h("span", { class: "edm-compare-val" }, playing),
            h("span", { class: "edm-compare-src" }, same ? "与本次分析一致" : "与本次分析不同"),
          ])
        : h("div", { class: "edm-compare-line" }, [
            h("span", { class: "edm-compare-key" }, "播放器音质"),
            h("span", { class: "edm-compare-val" }, "未观测到"),
            h("span", { class: "edm-compare-src" }, "本轮没播放过这首；点「当前播放」可看实际音源"),
          ]),
      !same && playing
        ? h(
            "div",
            { class: "edm-compare-note" },
            "两者不是同一档：播放器可能停在较低音质，或先拿了别的档位再降级。想听最高档请在播放器里手动切换，或直接用本插件下载那一档。",
          )
        : null,
      Array.isArray(result.trail) && result.trail.length
        ? h(
            "div",
            { class: "edm-trail" },
            `播放链路（新→旧）：${result.trail
              .slice(0, 4)
              .map((t) => `${t.stage || "?"}→${t.quality || "?"}`)
              .join("  ")}`,
          )
        : null,
    ]);
  };

  /** 声明规格 + 筛查结论：把"看图"变成一句可读的话 */
  const screenRow = (result) => {
    if (!result?.screening) return null;
    const tone = VERDICT_TONE[result.screening.verdict] || "mute";
    return h("div", { class: ["edm-screen", `is-${tone}`] }, [
      h("span", { class: "edm-screen-badge" }, VERDICT_LABEL[result.screening.verdict] || result.screening.verdict),
      h("span", { class: "edm-screen-text" }, result.screening.note),
      result.declaredText ? h("span", { class: "edm-screen-decl" }, `声明 ${result.declaredText}`) : null,
    ]);
  };

  /** 对比视图：一张图 + 一张表，全部来自同一份计算 */
  const compareView = () => {
    const c = d.compare || {};
    if (!c.ready && !d.loading) {
      return c.error ? h("div", { class: "edm-dialog-note" }, c.error) : null;
    }
    return h("div", { class: "edm-compare-view" }, [
      c.imageUrl ? h("img", { class: "edm-spectrum-img", src: c.imageUrl, alt: "多版本对比" }) : null,
      Array.isArray(c.versions) && c.versions.length
        ? h("div", { class: "edm-compare-table" }, [
            h("div", { class: "edm-compare-tr head" }, [
              h("span", {}, "音质 / 结论"),
              h("span", {}, "声明"),
              h("span", {}, "体积"),
              h("span", {}, "带宽"),
              h("span", {}, "落差"),
            ]),
            ...c.versions.map((v) =>
              h("div", { class: "edm-compare-tr", key: `${v.quality}-${v.relPath}` }, [
                h("span", { class: "edm-compare-quality" }, [
                  v.qualityLabel || v.quality || "—",
                  v.screening
                    ? h(
                        "em",
                        { class: `edm-chip tone-${VERDICT_TONE[v.screening.verdict] || "mute"}`, title: v.screening.note },
                        VERDICT_LABEL[v.screening.verdict] || v.screening.verdict,
                      )
                    : null,
                ]),
                h("span", { class: "edm-scan-mono" }, v.declaredText || "—"),
                h("span", {}, v.bytes ? formatBytes(v.bytes) : "—"),
                h("span", {}, v.bandwidth ? `${(v.bandwidth / 1000).toFixed(1)}k` : "—"),
                h("span", {}, v.tilt === null || v.tilt === undefined ? "—" : `${v.tilt.toFixed(1)}`),
              ]),
            ),
          ])
        : null,
      h(
        "div",
        { class: "edm-map-legend" },
        `所有版本共用同一条频率轴与同一个 dB 基准。${
          d.compare?.alignLoudness === false ? "未做响度对齐。" : "已按整段 RMS 对齐响度，避免把“更响”误读成“更好”。"
        }有效带宽 = 相对峰值下降不超过 50 dB 的最高频率；落差 = 16k 以上相对 1–4k 的差值。`,
      ),
    ]);
  };

  return defineComponent({
    name: "EchoSpectrumDialog",
    setup() {
      return () => {
        // 最小化后只留一条浮动条：分析中可展开/取消，完成后可展开/重新分析
        if (!d.open) {
          if (!d.minimized) return null;
          const label = d.targetLabel || "当前曲目";
          const doneCompare = d.mode === "compare" && d.compare?.ready;
          const status = d.loading ? d.progress || "正在分析…" : doneCompare ? "对比完成" : "核验完成";
          return h("div", { class: "edm-mini-pill" }, [
            h("span", { class: "edm-mini-dot" + (d.loading ? " busy" : "") }),
            h("span", { class: "edm-mini-text", title: label }, `${status} · ${label}`),
            h("button", { class: "edm-btn tiny ghost", onClick: expand }, "展开"),
            d.loading
              ? h("button", { class: "edm-btn tiny ghost", onClick: () => onCancel?.() }, "取消")
              : !doneCompare
                ? h("button", { class: "edm-btn tiny ghost", onClick: reanalyze }, "重新分析")
                : null,
            h("button", { class: "edm-btn tiny ghost", title: "关闭", onClick: close }, "✕"),
          ]);
        }
        const isCompare = d.mode === "compare";
        const result = d.result;
        const bars = result?.bands?.filter((b) => Number.isFinite(b.db)) ?? [];
        const minDb = bars.length ? Math.min(...bars.map((b) => b.db)) - 2 : -80;
        const maxDb = bars.length ? Math.max(...bars.map((b) => b.db)) + 2 : 0;
        const verdict = result?.verdict;
        const isMap = d.view === "map" && hasImage();

        return h("div", { class: "edm-overlay", onClick: (e) => e.target === e.currentTarget && close() }, [
          h("div", { class: "edm-dialog edm-spectrum" }, [
            h("div", { class: "edm-dialog-head" }, [
              h("div", { class: "edm-spectrum-head-text" }, [
                h(
                  "div",
                  { class: "edm-dialog-title" },
                  isCompare ? "同曲多版本对比" : d.mode === "local" ? "音质核验" : "取流核验",
                ),
                h(
                  "div",
                  { class: "edm-dialog-sub" },
                  d.loading
                    ? d.progress || "正在分析…"
                    : isCompare
                      ? "同曲多版本对比"
                      : result
                        ? `${result.track.title || "当前曲目"}${result.track.artist ? ` — ${result.track.artist}` : ""}`
                        : "准备中",
                ),
              ]),
              h("div", { class: "edm-dialog-head-ops" }, [
                d.loading || result || d.compare?.ready
                  ? h(
                      "button",
                      { class: "edm-btn ghost tiny", title: "最小化（分析继续，结束后自动弹出）", onClick: minimize },
                      "最小化",
                    )
                  : null,
                h("button", { class: "edm-btn ghost tiny", title: "关闭", onClick: close }, "✕"),
              ]),
            ]),

            h("div", { class: "edm-mode-bar" }, [
              ...MODES.map((m) =>
                h(
                  "button",
                  {
                    class: ["edm-mode-btn", d.mode === m.id ? "active" : ""],
                    title: m.hint,
                    disabled: d.loading,
                    onClick: () => {
                      if (d.loading || d.mode === m.id) return;
                      d.mode = m.id;
                      if (m.id === "compare") d.view = "map";
                      void onAnalyze?.(m.id);
                    },
                  },
                  m.label,
                ),
              ),
              h("span", { class: "edm-mode-hint" }, MODES.find((m) => m.id === d.mode)?.hint || ""),
            ]),

            h("div", { class: "edm-dialog-body" }, [
              d.loading
                ? h("div", { class: "edm-dialog-loading" }, [
                    h("div", {}, d.progress || "正在分析…"),
                    h("div", { class: "edm-bar indeterminate", style: "margin-top:10px" }, [h("i", {})]),
                  ])
                : null,

              d.error ? h("div", { class: "edm-dialog-note" }, d.error) : null,

              !isCompare ? compareRow(result) : null,
              !isCompare ? screenRow(result) : null,

              !isCompare && result
                ? h("div", { class: "edm-view-bar" }, [
                    h("span", { class: "edm-view-title" }, isMap ? "频谱图（强度-频率-时间）" : "分频段强度"),
                    h("div", { class: "edm-view-ops" }, [
                      h("button", { class: "edm-btn tiny ghost", onClick: toggleView }, "←"),
                      h("span", { class: "edm-view-index" }, isMap ? "2 / 2" : "1 / 2"),
                      h("button", { class: "edm-btn tiny ghost", onClick: toggleView }, "→"),
                    ]),
                  ])
                : null,

              isCompare
                ? compareView()
                : isMap
                  ? h("div", { class: "edm-map-wrap" }, [
                      h("img", { class: "edm-spectrum-img", src: result.imageUrl, alt: "频谱图" }),
                      h(
                        "div",
                        { class: "edm-map-legend" },
                        "纵轴 0–48kHz 线性刻度，横轴为整首歌的时间（不是播放到的位置），颜色越亮能量越强。升频或截断会在某个频率处留下一条清晰的水平边界。",
                      ),
                    ])
                  : bars.length
                    ? h("div", { class: "edm-bands" }, bars.map((b) => bar(b, minDb, maxDb)))
                    : null,

              !isCompare && verdict
                ? h("div", { class: ["edm-verdict", `is-${verdict.level}`] }, [
                    h("div", { class: "edm-verdict-title" }, verdict.title),
                    h("div", { class: "edm-verdict-detail" }, verdict.detail),
                  ])
                : null,
            ]),

            h("div", { class: "edm-dialog-foot" }, [
              h(
                "span",
                { class: "edm-dialog-tip" },
                isCompare
                  ? "对比基于本地文件：ffmpeg 只做解码，FFT 与上色由插件自己完成，多版本共用同一套基准。"
                  : result?.input
                    ? `分析对象：${result.input.label}${result.input.detail ? ` · ${result.input.detail}` : ""}`
                    : "柱状图为各频段能量；频谱图为同一份数据的可视化。",
              ),
              h("div", { class: "edm-dialog-actions" }, [
                !d.loading
                  ? h("button", { class: "edm-btn ghost", title: "对当前播放的曲目重新分析", onClick: reanalyze }, "重新分析")
                  : null,
                isCompare && d.compare?.versions?.length
                  ? h("button", { class: "edm-btn ghost", onClick: () => onExportCompare?.(d.compare, result?.track?.title) }, "导出 CSV")
                  : result?.imageUrl
                    ? h("button", { class: "edm-btn ghost", onClick: () => onExportImage?.(result, result.track?.title) }, "导出图片")
                    : null,
                d.loading
                  ? h("button", { class: "edm-btn ghost", onClick: close }, "取消")
                  : h("button", { class: "edm-btn ghost", onClick: close }, "关闭"),
              ]),
            ]),
          ]),
        ]);
      };
    },
  });
}
