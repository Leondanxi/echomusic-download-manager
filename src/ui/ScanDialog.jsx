/** 整库核验：把已下载的所有文件跑一遍，给出声明规格与筛查结论 */

import { getVue, h } from "./runtime.js";
import { VERDICT_LABEL, VERDICT_TONE } from "../screening.js";
import { formatBytes } from "../util.js";

export function createScanDialog({ ctx, ui, actions }) {
  const vue = getVue();
  const { defineComponent } = vue;
  const s = ui.scan;

  const close = () => {
    s.open = false;
    s.cancel = true;
  };

  return defineComponent({
    name: "EchoScanDialog",
    setup() {
      return () => {
        if (!s.open) return null;
        const items = s.items || [];
        const flagged = items.filter((i) => i.ok && (i.verdict === "upsampled" || i.verdict === "lossy")).length;
        const percent = s.total ? Math.round((s.done / s.total) * 100) : 0;

        return h("div", { class: "edm-overlay", onClick: (e) => e.target === e.currentTarget && close() }, [
          h("div", { class: "edm-dialog edm-scan" }, [
            h("div", { class: "edm-dialog-head" }, [
              h("div", {}, [
                h("div", { class: "edm-dialog-title" }, "全库核验"),
                h("div", { class: "edm-dialog-sub" }, s.running ? `进行中 ${s.done}/${s.total}` : `已完成 ${s.done}/${s.total}`),
              ]),
              h("button", { class: "edm-btn ghost tiny", onClick: close }, "✕"),
            ]),

            h("div", { class: "edm-dialog-body" }, [
              s.running
                ? h("div", { class: "edm-bar", style: "margin-bottom:10px" }, [h("i", { style: `width:${percent}%` })])
                : null,
              s.error ? h("div", { class: "edm-dialog-note" }, s.error) : null,
              items.length
                ? h("div", { class: "edm-scan-summary" }, [
                    h("span", {}, `共 ${items.length} 个文件`),
                    h("span", { class: flagged ? "edm-scan-flag" : "" }, `可疑 ${flagged} 个`),
                  ])
                : null,

              items.length
                ? h("div", { class: "edm-compare-table edm-scan-table" }, [
                    h("div", { class: "edm-compare-tr head" }, [
                      h("span", {}, "歌曲"),
                      h("span", {}, "声明"),
                      h("span", {}, "结论"),
                      h("span", {}, "带宽"),
                    ]),
                    ...items.map((it) =>
                      h(
                        "div",
                        { class: "edm-compare-tr", key: `${it.relPath}` },
                        [
                          h("span", { class: "edm-compare-quality", title: it.relPath }, [
                            it.title,
                            h("em", { class: "edm-scan-quality" }, ` ${it.quality || ""}`),
                          ]),
                          h("span", { class: "edm-scan-mono" }, it.declaredText || "—"),
                          it.ok
                            ? h("span", { class: `edm-chip tone-${VERDICT_TONE[it.verdict] || "mute"}`, title: it.note }, VERDICT_LABEL[it.verdict] || it.verdict)
                            : h("span", { class: "edm-chip tone-danger", title: it.error }, "无法分析"),
                          h("span", { class: "edm-scan-mono" }, it.ok && it.bandwidth ? `${(it.bandwidth / 1000).toFixed(1)}k` : "—"),
                        ],
                      ),
                    ),
                  ])
                : null,
            ]),

            h("div", { class: "edm-dialog-foot" }, [
              h("span", { class: "edm-dialog-tip" }, "结论基于频谱断崖与声明规格，「疑似」不等于证据，需结合来源判断。"),
              h("div", { class: "edm-dialog-actions" }, [
                items.length ? h("button", { class: "edm-btn ghost", onClick: () => actions.exportScan() }, "导出 CSV") : null,
                s.running
                  ? h("button", { class: "edm-btn ghost danger", onClick: close }, "中止")
                  : h("button", { class: "edm-btn", onClick: close }, "关闭"),
              ]),
            ]),
          ]),
        ]);
      };
    },
  });
}
