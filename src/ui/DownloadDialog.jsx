/** 下载对话框：单曲（可选音质/目录）与批量（队列投递）共用 */

import { getVue, h } from "./runtime.js";
import { QUALITIES, QUALITY_BY_ID } from "../constants.js";
import { formatBytes } from "../util.js";

export function createDownloadDialog(deps) {
  const { ui, actions, resolver, directories, settingsStore } = deps;
  const vue = getVue();
  const { defineComponent, ref, watch } = vue;

  return defineComponent({
    name: "EchoDownloadDialog",
    setup() {
      const dirLabel = ref("");
      const d = ui.dialog;

      const refreshDir = async (preferred) => {
        const dir = await directories.resolveTarget(preferred || d.directoryId || "");
        if (!dir) {
          dirLabel.value = "";
          return null;
        }
        d.directoryId = dir.id;
        d.directoryName = dir.name || "";
        dirLabel.value = `${dir.name || "已授权目录"}${dir.displayPath ? ` · ${dir.displayPath}` : ""}`;
        return dir;
      };

      watch(
        () => d.open,
        async (open) => {
          if (!open) return;

          if (d.mode === "batch") {
            d.loading = true;
            d.note = "";
            try {
              await refreshDir(d.directoryId);
            } catch (error) {
              d.note = error?.message || "读取下载目录失败";
            } finally {
              d.loading = false;
            }
            return;
          }

          if (!d.song) return;
          d.loading = true;
          d.note = "";
          d.qualities = [];
          try {
            const list = await resolver.listQualities(d.song).catch(() => []);
            await refreshDir(d.directoryId);
            d.qualities = list.length
              ? list
              : actions.fallbackQualities().map((q) => ({ ...q, exists: true, size: 0, ext: "" }));
            // 默认勾选上次选择的音质；没有记录/已不存在时才回落到本曲最高可用档
            const lastQ = String(settingsStore?.get?.().lastQuality || "");
            const fromLast = lastQ ? d.qualities.find((q) => q.id === lastQ && q.exists !== false) : null;
            const preferred = fromLast || d.qualities.find((q) => q.exists !== false);
            d.selectedQuality = preferred?.id || d.qualities[0]?.id || "";
            d.selectedQualities = d.selectedQuality ? [d.selectedQuality] : [];
          } catch (error) {
            d.note = error?.message || "读取音质信息失败";
          } finally {
            d.loading = false;
          }
        },
      );

      const pickDir = async () => {
        try {
          const dir = await actions.pickDirectory();
          if (dir) {
            d.directoryId = dir.id;
            d.directoryName = dir.name || "";
            dirLabel.value = `${dir.name || "已授权目录"}${dir.displayPath ? ` · ${dir.displayPath}` : ""}`;
          }
        } catch (error) {
          d.note = error?.message || "选择目录失败";
        }
      };

      const close = () => {
        if (d.busy) return;
        d.open = false;
        d.song = null;
        d.songs = [];
        d.mode = "single";
      };

      const start = async () => {
        if (!d.directoryId) {
          d.note = "请先选择下载目录";
          return;
        }
        d.busy = true;
        try {
          if (d.mode === "batch") {
            await actions.startBatchDownload([...d.songs], d.selectedQuality, d.directoryId);
          } else {
            if (!d.song) return;
            const picks = d.selectedQualities.length ? d.selectedQualities : [d.selectedQuality];
            for (const quality of picks) {
              await actions.startManualDownload(d.song, quality, d.directoryId);
            }
          }
          d.busy = false;
          close();
        } catch (error) {
          d.note = error?.message || "加入下载队列失败";
          d.busy = false;
        }
      };

      const isBatchMode = () => d.mode === "batch";
      const isPicked = (id) => (isBatchMode() ? d.selectedQuality === id : d.selectedQualities.includes(id));
      const togglePick = (id, disabled) => {
        if (disabled) return;
        if (isBatchMode()) {
          d.selectedQuality = id;
          return;
        }
        // 单曲：多选音质，一次可以排入多个任务（并发上限由宿主决定）
        const next = new Set(d.selectedQualities);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        d.selectedQualities = [...next];
        d.selectedQuality = d.selectedQualities.includes(d.selectedQuality)
          ? d.selectedQuality
          : d.selectedQualities[0] || "";
      };

      const renderQualityCard = (q, sizeText, disabled, extraClass = "", title = "") =>
        h("button", {
          class: ["edm-quality-card", isPicked(q.id) ? "active" : "", disabled ? "disabled" : "", extraClass],
          title,
          onClick: () => togglePick(q.id, disabled),
        }, [
          h("span", { class: "edm-quality-card-name" }, QUALITY_BY_ID[q.id]?.label || q.label || q.id),
          h("span", { class: "edm-quality-card-short" }, QUALITY_BY_ID[q.id]?.short || q.short || ""),
          h("span", { class: "edm-quality-card-size" }, sizeText),
        ]);

      const renderSingleBody = () =>
        d.loading
          ? h("div", { class: "edm-dialog-loading" }, "正在读取可用音质…")
          : h("div", { class: "edm-quality-pick" }, d.qualities.map((q) => {
              const unavailable = q.exists === false;
              const state = resolver.availabilityOf?.(q.id) || "unknown";
              const blocked = state === "blocked";
              // 会员档位不再一律标"需会员"：只有真正试过失败过才提示，取到过就不标
              const member = !unavailable && !blocked && state !== "available" && (q.needVip || q.obtainable === false);
              const sizeText = unavailable
                ? "不可用"
                : q.size
                  ? formatBytes(q.size)
                  : q.ext
                    ? `.${q.ext}`
                    : "大小未知";
              const hint = blocked
                ? "近期请求被拒绝，10 分钟后会自动重试"
                : member
                  ? "会员音质，需要对应会员权限；仍可尝试"
                  : q.note || "";
              return renderQualityCard(
                q,
                blocked ? "近期不可用" : member ? `${sizeText} · 会员` : sizeText,
                unavailable,
                blocked ? "blocked" : member ? "vip" : "",
                hint,
              );
            }));

      const renderBatchBody = () =>
        h("div", { class: "edm-quality-pick" }, QUALITIES.map((q) => renderQualityCard(q, q.short, false, "", q.note)));

      return () => {
        if (!d.open) return null;
        const isBatch = d.mode === "batch";
        const song = d.song || {};
        return h("div", { class: "edm-overlay", onClick: (e) => e.target === e.currentTarget && close() }, [
          h("div", { class: "edm-dialog" }, [
            h("div", { class: "edm-dialog-head" }, [
              h("div", {}, [
                h("div", { class: "edm-dialog-title" }, isBatch ? "批量下载" : "下载到本地"),
                h(
                  "div",
                  { class: "edm-dialog-sub" },
                  isBatch
                    ? `${d.scopeLabel || `共 ${d.count} 首`} · 队列自动分批`
                    : `${song.title || "未知歌曲"} · ${song.artist || "未知歌手"}`,
                ),
              ]),
              h("button", { class: "edm-btn ghost tiny", onClick: close }, "✕"),
            ]),

            h("div", { class: "edm-dialog-body" }, [
              h("div", { class: "edm-dialog-label" }, isBatch ? "目标音质（优先使用，不可用时自动降级）" : "选择音质（可多选，分别下载）"),
              isBatch ? renderBatchBody() : renderSingleBody(),

              h("div", { class: "edm-dialog-label" }, "保存位置"),
              h("div", { class: "edm-dialog-dir" }, [
                h("span", { class: "edm-dialog-dir-text", title: dirLabel.value }, dirLabel.value || "尚未选择目录"),
                h("button", { class: "edm-btn tiny", onClick: pickDir }, "更改"),
              ]),

              d.note ? h("div", { class: "edm-dialog-note" }, d.note) : null,
            ]),

            h("div", { class: "edm-dialog-foot" }, [
              h(
                "span",
                { class: "edm-dialog-tip" },
                isBatch
                  ? "已下载且文件有效的歌曲会自动跳过；文件失效会自动重新下载"
                  : "下载使用当前账号权限，付费歌曲可能只能获取试听片段",
              ),
              h("div", { class: "edm-dialog-actions" }, [
                h("button", { class: "edm-btn ghost", onClick: close }, "取消"),
                h(
                  "button",
                  {
                    class: "edm-btn primary",
                    disabled:
                      d.busy ||
                      (isBatch ? !d.selectedQuality || !d.songs?.length : !d.selectedQualities.length),
                    onClick: start,
                  },
                  d.busy
                    ? "处理中…"
                    : isBatch
                      ? `开始下载 ${d.count} 首`
                      : d.selectedQualities.length > 1
                        ? `下载选中 ${d.selectedQualities.length} 个音质`
                        : "开始下载",
                ),
              ]),
            ]),
          ]),
        ]);
      };
    },
  });
}
