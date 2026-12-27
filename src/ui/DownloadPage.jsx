/** 下载管理页：进行中任务 + 已下载索引库 */

import { getVue, h } from "./runtime.js";
import { formatBytes, formatDuration, formatEta, formatSpeed } from "../util.js";
import { QUALITY_BY_ID } from "../constants.js";

const STATUS_TEXT = {
  queued: "排队中",
  resolving: "解析音源",
  downloading: "下载中",
  transcoding: "转码中",
  completed: "已完成",
  failed: "失败",
  canceled: "已取消",
  skipped: "已存在",
};

const STATUS_TONE = {
  queued: "muted",
  resolving: "info",
  downloading: "info",
  transcoding: "info",
  completed: "ok",
  failed: "danger",
  canceled: "muted",
  skipped: "ok",
};

export function createDownloadPage(deps) {
  const { manager, store, directories, settingsStore, ui, actions, settingsComponent } = deps;
  const vue = getVue();
  const { defineComponent, ref, computed, onMounted, onUnmounted } = vue;

  return defineComponent({
    name: "EchoDownloadPage",
    setup() {
      const jobs = ref([]);
      const stats = ref({ queued: 0, active: 0, completed: 0, failed: 0 });
      const tab = ref("active");
      const view = ref("list"); // list | settings
      const library = ref({ rows: [], total: 0 });
      const page = ref(0);
      const pageSize = 30;
      const keyword = ref("");
      const dirLabel = ref("");
      const storeStats = ref({ total: 0, bytes: 0, invalid: 0 });
      const busy = ref(false);
      const matching = ref({});
      let unsubscribe = null;
      let refreshTimer = null;

      const loadDir = async () => {
        const dir = await directories.resolveTarget();
        dirLabel.value = dir ? `${dir.name || "已授权目录"}${dir.displayPath ? ` · ${dir.displayPath}` : ""}` : "";
      };

      const loadLibrary = async () => {
        try {
          const kw = keyword.value.trim();
          if (kw) {
            // 带关键词：取一页大的回来本地过滤，否则拼音命中会散落在别的页
            const all = await store.list({ offset: 0, limit: 2000, keyword: "" });
            const hit = all.rows.filter((row) => matchKeyword(row, kw));
            const start = page.value * pageSize;
            library.value = { rows: hit.slice(start, start + pageSize), total: hit.length };
          } else {
            const res = await store.list({ offset: page.value * pageSize, limit: pageSize, keyword: "" });
            library.value = { rows: res.rows, total: res.total };
          }
          storeStats.value = await store.stats();
        } catch (error) {
          console.warn("[echo-download] 读取索引失败", error?.message || error);
        }
      };

      const refreshAll = async () => {
        await Promise.all([loadDir(), loadLibrary()]);
      };

      let statsTimer = null;
      let lastCompleted = -1;

      const refreshCounts = async () => {
        try {
          // 不管当前停在哪个标签，索引统计都要更新：否则在「进行中」等下载完成时
          // 「已下载 (N)」的 N 不会动，要切一次标签才变。
          storeStats.value = await store.stats();
        } catch (error) {
          console.warn("[echo-download] 刷新索引统计失败", error?.message || error);
        }
      };

      onMounted(() => {
        const initial = manager.stats();
        lastCompleted = initial.completed;
        unsubscribe = manager.subscribe((snapshot, s) => {
          jobs.value = snapshot;
          stats.value = s;

          // 有任务完成 → 索引可能多了一条：只有这时才去查库，避免进度事件把数据库当轮询
          if (s.completed !== lastCompleted) {
            lastCompleted = s.completed;
            if (statsTimer) clearTimeout(statsTimer);
            statsTimer = setTimeout(async () => {
              statsTimer = null;
              await refreshCounts();
              if (tab.value === "library") await loadLibrary();
            }, 250);
          } else if (tab.value === "library") {
            if (refreshTimer) clearTimeout(refreshTimer);
            refreshTimer = setTimeout(loadLibrary, 500);
          }
        });
        jobs.value = manager.snapshot();
        stats.value = manager.stats();
        void refreshAll();
      });

      onUnmounted(() => {
        unsubscribe?.();
        if (refreshTimer) clearTimeout(refreshTimer);
        if (statsTimer) clearTimeout(statsTimer);
      });

      const activeJobs = computed(() => jobs.value.filter((j) => j.status !== "completed" && j.status !== "skipped"));
      const activeCount = computed(() => activeJobs.value.length);

      const pickDirectory = async () => {
        busy.value = true;
        try {
          const dir = await actions.pickDirectory();
          if (dir) {
            await loadDir();
            ui.toast = `下载目录已设为：${dir.name || dir.displayPath || "已选目录"}`;
          }
        } catch (error) {
          ui.toast = error?.message || "选择目录失败";
        } finally {
          busy.value = false;
        }
      };

      const switchTab = (next) => {
        tab.value = next;
        if (next === "library") void loadLibrary();
      };

      const doSearch = async () => {
        page.value = 0;
        await loadLibrary();
      };

      const changePage = async (delta) => {
        const maxPage = Math.max(0, Math.ceil(library.value.total / pageSize) - 1);
        const next = Math.min(maxPage, Math.max(0, page.value + delta));
        if (next === page.value) return;
        page.value = next;
        await loadLibrary();
      };

      // 删除已迁到带复选框的二次确认弹窗（actions.openRowDelete）：
      // 勾选=连文件与歌词一起删；不勾选=仅移除索引，等效于原来的「移除索引」。

      const redownload = async (row) => {
        await store.remove(row.fp, row.quality);
        const job = manager.enqueue(
          {
            hash: row.hash,
            mixSongId: row.mix_song_id,
            albumAudioId: row.album_audio_id,
            albumId: row.album_id,
            title: row.title,
            artist: row.artist,
            album: row.album,
            duration: row.duration,
          },
          { source: "manual", quality: row.quality || "", directoryId: row.directory_id || "" },
        );
        if (job) tab.value = "active";
        await loadLibrary();
      };

      // 已下载行：双击行播放（点在按钮/输入框上时交给按钮自己的点击，不触发播放）
      const isRowControl = (target) =>
        Boolean(target?.closest?.("button, a, input, select, textarea, [role='button'], [contenteditable='true']"));
      const onLibraryRowDblClick = (event, row) => {
        if (isRowControl(event?.target)) return;
        try {
          window.getSelection?.()?.removeAllRanges?.();
        } catch {
          /* 忽略 */
        }
        void actions.playRow(row);
      };

      const renderRow = (job) => {
        const percent = Math.round((job.progress || 0) * 100);
        const quality = QUALITY_BY_ID[job.quality];
        const meta = [
          job.artist,
          job.total ? `${formatBytes(job.received)} / ${formatBytes(job.total)}` : job.received ? formatBytes(job.received) : "",
          job.speed ? formatSpeed(job.speed) : "",
          job.eta ? `剩 ${formatEta(job.eta)}` : "",
        ]
          .filter(Boolean)
          .join(" · ");

        return h("div", { class: ["edm-row", `is-${job.status}`], key: job.id }, [
          h("div", { class: "edm-thumb" }, quality ? quality.short : "♪"),
          h("div", { class: "edm-main" }, [
            h("div", { class: "edm-titleline" }, [
              h("span", { class: "edm-title", title: job.title }, job.title),
              quality ? h("span", { class: "edm-chip" }, quality.label) : null,
              job.source === "auto" ? h("span", { class: "edm-chip ghost" }, "自动") : null,
              job.repair ? h("span", { class: "edm-chip warn" }, "失效重下") : null,
              h("span", { class: ["edm-badge", `tone-${STATUS_TONE[job.status] || "muted"}`] }, STATUS_TEXT[job.status] || job.status),
            ]),
            h("div", { class: "edm-meta" }, job.error ? h("span", { class: "edm-error" }, job.error) : meta || job.warning || job.relPath || ""),
            h("div", { class: ["edm-bar", job.status === "transcoding" ? "indeterminate" : ""] }, [
              h("i", { style: { width: `${job.status === "transcoding" && !job.progress ? 100 : percent}%` } }),
            ]),
          ]),
          h("div", { class: "edm-side" }, [
            h("div", { class: "edm-pct" }, job.status === "downloading" ? `${percent}%` : ""),
          ]),
          h("div", { class: "edm-ops" }, [
            ["resolving", "downloading", "transcoding", "queued"].includes(job.status)
              ? h("button", { class: "edm-btn", onClick: () => manager.cancel(job.id) }, "取消")
              : null,
            ["failed", "canceled", "skipped"].includes(job.status)
              ? h("button", { class: "edm-btn", onClick: () => manager.retry(job.id) }, "重试")
              : null,
            ["completed", "failed", "canceled", "skipped"].includes(job.status)
              ? h("button", { class: "edm-btn ghost", onClick: () => manager.remove(job.id) }, "移除")
              : null,
          ]),
        ]);
      };

      const matchRow = async (row) => {
        const fp = row?.fp;
        if (!fp || matching.value[fp]) return;
        matching.value = { ...matching.value, [fp]: true };
        try {
          const res = await actions.matchRow(row);
          if (res) await loadLibrary();
        } catch (error) {
          ui.toast = error?.message || "在线匹配失败";
        } finally {
          const next = { ...matching.value };
          delete next[fp];
          matching.value = next;
        }
      };

      const renderLibraryRow = (row) => {
        const m = row.match || null;
        const title = m?.title || row.title || "未知歌曲";
        const artist = m?.artist || row.artist || "未知歌手";
        const album = m?.album || row.album || "";
        const isMatching = Boolean(matching.value[row.fp]);
        return h(
          "div",
          {
            class: "edm-row is-library",
            key: `${row.fp}|${row.quality}`,
            title: "双击播放",
            onDblclick: (event) => onLibraryRowDblClick(event, row),
            // 双击时不要顺带把行里的文字选中（第二次按下就拦掉默认选区）
            onMousedown: (event) => {
              if (event.detail >= 2 && !isRowControl(event.target)) event.preventDefault();
            },
          },
          [
            h("div", { class: ["edm-thumb", m?.coverUrl ? "has-cover" : ""] }, [
              m?.coverUrl
                ? h("img", {
                    class: "edm-cover",
                    src: m.coverUrl,
                    alt: "",
                    loading: "lazy",
                    onError: (event) => {
                      event.target.style.visibility = "hidden";
                    },
                  })
                : null,
              h("span", { class: "edm-thumb-text" }, QUALITY_BY_ID[row.quality]?.short || "♪"),
            ]),
            h("div", { class: "edm-main" }, [
              h("div", { class: "edm-titleline" }, [
                h("span", { class: "edm-title" }, title),
                h("span", { class: "edm-chip" }, QUALITY_BY_ID[row.quality]?.label || row.quality || "—"),
                m ? h("span", { class: "edm-badge tone-info", title: "在线匹配：歌手 / 专辑 / 封面 / 歌词" }, m.lyric ? "已匹配 · 歌词" : "已匹配") : null,
                row.status === "invalid" ? h("span", { class: "edm-badge tone-danger" }, "文件失效") : null,
              ]),
              h(
                "div",
                { class: "edm-meta", title: row.rel_path },
                [artist, album, formatBytes(row.bytes), row.rel_path || ""].filter(Boolean).join(" · "),
              ),
            ]),
            h("div", { class: "edm-side" }, [h("div", { class: "edm-pct" }, formatDuration(row.duration))]),
            h("div", { class: "edm-ops" }, [
              h("button", { class: "edm-btn", onClick: () => actions.playRow(row) }, "播放"),
              h("button", { class: "edm-btn ghost", disabled: isMatching, onClick: () => matchRow(row) }, isMatching ? "匹配中…" : "匹配信息"),
              h("button", { class: "edm-btn ghost", onClick: () => actions.analyzeRow(row) }, "音质检测"),
              h("button", { class: "edm-btn ghost", onClick: () => actions.compareRow(row) }, "对比"),
              h("button", { class: "edm-btn ghost", onClick: () => redownload(row) }, "重新下载"),
              h("button", { class: "edm-btn ghost danger", onClick: () => actions.openRowDelete(row) }, "删除"),
            ]),
          ],
        );
      };

      return () => {
        if (view.value === "settings") {
          return h("div", { class: "edm-settings-view" }, [
            h("div", { class: "edm-crumb" }, [
              h(
                "button",
                { class: "edm-btn ghost tiny", onClick: () => (view.value = "list") },
                "← 返回下载管理",
              ),
            ]),
            h(settingsComponent),
          ]);
        }
        return h("div", { class: "edm-page" }, [
          h("header", { class: "edm-head" }, [
            h("div", {}, [
              h("h2", {}, "下载管理"),
              h("p", { class: "edm-sub" }, dirLabel.value ? `保存到：${dirLabel.value}` : "尚未选择保存目录，点击右侧「选择目录」开始"),
            ]),
            h("div", { class: "edm-head-ops" }, [
              h("button", { class: "edm-btn", onClick: () => actions.importQueue() }, "导入播放队列"),
              h("button", { class: "edm-btn primary", disabled: busy.value, onClick: pickDirectory }, busy.value ? "处理中…" : "选择目录"),
              h("button", { class: "edm-btn ghost", onClick: () => actions.scanLibrary() }, "全库核验"),
              h("button", { class: "edm-btn ghost", onClick: () => (view.value = "settings") }, "下载设置"),
            ]),
          ]),

          h("section", { class: "edm-cards" }, [
            card("进行中", String(stats.value.queued + stats.value.active), "个任务"),
            card("已完成", String(storeStats.value.total), "个文件"),
            card("占用空间", formatBytes(storeStats.value.bytes), "本插件下载"),
            card("失败", String(stats.value.failed), stats.value.failed ? "可重试" : "无异常"),
          ]),

          h("div", { class: "edm-tabs" }, [
            h("button", { class: ["edm-tab", tab.value === "active" ? "active" : ""], onClick: () => switchTab("active") }, `进行中${activeCount.value ? ` (${activeCount.value})` : ""}`),
            h("button", { class: ["edm-tab", tab.value === "library" ? "active" : ""], onClick: () => switchTab("library") }, `已下载 (${storeStats.value.total})`),
            h("div", { class: "edm-spacer" }),
            tab.value === "library"
              ? h("div", { class: "edm-search" }, [
                  h("input", {
                    class: "edm-input",
                    placeholder: "搜索标题 / 歌手 / 专辑",
                    value: keyword.value,
                    onInput: (e) => {
                      keyword.value = e.target.value;
                      page.value = 0;
                      void loadLibrary();
                    },
                    onKeydown: (e) => {
                      if (e.key === "Enter") void doSearch();
                    },
                  }),
                  h("button", { class: "edm-btn", onClick: doSearch }, "搜索"),
                ])
              : h("button", { class: "edm-btn ghost", onClick: () => manager.clearFinished() }, "清空列表"),
          ]),

          h("div", { class: "edm-list" }, [
            tab.value === "active"
              ? activeJobs.value.length
                ? activeJobs.value.map(renderRow)
                : empty("暂无下载任务", "在歌曲上右键选择「下载到本地」，或在设置中开启「播放时自动下载」")
              : library.value.rows.length
                ? library.value.rows.map(renderLibraryRow)
                : empty("索引为空", "下载完成的歌曲会出现在这里，用于去重与失效检测"),
          ]),

          tab.value === "library" && library.value.total > pageSize
            ? h("div", { class: "edm-pager" }, [
                h("button", { class: "edm-btn ghost", disabled: page.value === 0, onClick: () => changePage(-1) }, "上一页"),
                h("span", {}, `${page.value + 1} / ${Math.max(1, Math.ceil(library.value.total / pageSize))}`),
                h("button", {
                  class: "edm-btn ghost",
                  disabled: (page.value + 1) * pageSize >= library.value.total,
                  onClick: () => changePage(1),
                }, "下一页"),
              ])
            : null,
        ]);
      };
    },
  });
}

function card(label, value, hint) {
  return h("div", { class: "edm-card" }, [
    h("div", { class: "edm-card-label" }, label),
    h("div", { class: "edm-card-value" }, value),
    h("div", { class: "edm-card-hint" }, hint),
  ]);
}

function empty(title, desc) {
  return h("div", { class: "edm-empty" }, [h("div", { class: "edm-empty-title" }, title), h("div", { class: "edm-empty-desc" }, desc)]);
}
