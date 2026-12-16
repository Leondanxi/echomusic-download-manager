/**
 * 删除某一条下载记录的二次确认。
 *
 * 两种语义（同一入口，靠复选框区分）：
 *   - 不勾选：只移除索引，磁盘文件保留；下次同音质下载会重新落到同一个文件名，
 *             列表里这条记录也就"恢复显示"了（等价于原来的「移除索引」）。
 *   - 勾选：索引 + 本地文件一起删；如果这行存过歌词，歌词文件一并删除。
 */

import { getVue, h } from "./runtime.js";
import { QUALITY_BY_ID } from "../constants.js";
import { formatBytes } from "../util.js";

function qualityText(id) {
  const key = String(id || "");
  if (!key) return "未标注";
  const meta = QUALITY_BY_ID[key];
  return meta ? `${meta.label} · ${meta.short}` : key;
}

export function createDeleteDialog({ ctx, ui, actions }) {
  const vue = getVue();
  const { defineComponent } = vue;
  const d = ui.rowDelete;

  const close = () => {
    if (d.busy) return;
    d.open = false;
    d.row = null;
    d.removeFile = false;
    d.error = "";
  };

  const submit = async () => {
    if (d.busy || !d.row) return;
    d.busy = true;
    d.error = "";
    try {
      await actions.deleteRow(d.row, d.removeFile);
      d.open = false;
      d.row = null;
      d.removeFile = false;
    } catch (error) {
      d.error = error?.message || String(error);
    } finally {
      d.busy = false;
    }
  };

  return defineComponent({
    name: "EchoDeleteDialog",
    setup() {
      return () => {
        if (!d.open || !d.row) return null;
        const row = d.row;
        const hasFile = Boolean(row.rel_path);
        const hasLyric = Boolean(row.lyric_path);

        return h("div", { class: "edm-overlay", onClick: (e) => e.target === e.currentTarget && close() }, [
          h("div", { class: "edm-dialog edm-delete-dialog" }, [
            h("div", { class: "edm-dialog-head" }, [
              h("div", {}, [
                h("div", { class: "edm-dialog-title" }, "删除这条下载记录"),
                h("div", { class: "edm-dialog-sub" }, row.title || "未命名"),
              ]),
              h("button", { class: "edm-btn ghost tiny", onClick: close }, "✕"),
            ]),

            h("div", { class: "edm-dialog-body" }, [
              h("div", { class: "edm-delete-meta" }, [
                h("span", {}, qualityText(row.quality)),
                h("span", {}, row.bytes ? formatBytes(row.bytes) : "大小未知"),
                h("span", { class: "edm-delete-path" }, row.rel_path || "（无文件路径）"),
              ]),

              h(
                "label",
                { class: ["edm-check", !hasFile ? "disabled" : ""] },
                [
                  h("input", {
                    type: "checkbox",
                    checked: d.removeFile,
                    disabled: !hasFile || d.busy,
                    onChange: (e) => {
                      d.removeFile = Boolean(e.target.checked);
                    },
                  }),
                  h("span", {}, "同时删除本地文件"),
                ],
              ),

              h(
                "p",
                { class: "edm-delete-hint" },
                d.removeFile
                  ? `将删除磁盘上的文件${hasLyric ? "，以及同时保存的歌词文件（.lrc）" : ""}。此操作不可撤销，文件不进回收站。`
                  : "只移除索引，磁盘文件保留。下次下载同一音质时会重新落到同一个文件名，这条记录会再次出现。",
              ),

              d.error ? h("div", { class: "edm-dialog-note" }, d.error) : null,
            ]),

            h("div", { class: "edm-dialog-foot" }, [
              h("span", { class: "edm-dialog-tip" }, "按音质分别管理：删掉一个音质不影响同一首歌的其他音质。"),
              h("div", { class: "edm-dialog-actions" }, [
                h("button", { class: "edm-btn ghost", onClick: close, disabled: d.busy }, "取消"),
                h(
                  "button",
                  {
                    class: ["edm-btn", d.removeFile ? "danger" : ""],
                    disabled: d.busy,
                    onClick: submit,
                  },
                  d.busy ? "处理中…" : d.removeFile ? "删除文件并移除记录" : "移除索引",
                ),
              ]),
            ]),
          ]),
        ]);
      };
    },
  });
}
