/** 插件设置页 */

import { getVue, h } from "./runtime.js";
import { OUTPUT_FORMATS, QUALITIES, QUALITY_BY_ID, QUALITY_DESC } from "../constants.js";
import { buildRelativePath } from "../naming.js";

export function createSettingsPage(deps) {
  const { settingsStore, directories, ui, actions } = deps;
  const vue = getVue();
  const { defineComponent, ref, computed, onMounted, onUnmounted } = vue;

  return defineComponent({
    name: "EchoDownloadSettings",
    setup() {
      const draft = ref({ ...settingsStore.get() });
      const dirLabel = ref("");
      const ffmpeg = ref({ available: false, checked: false });
      const sample = ref("");
      const saving = ref(false);
      let saveTimer = null;

      const persist = async (patch) => {
        Object.assign(draft.value, patch);
        clearTimeout(saveTimer);
        saveTimer = setTimeout(async () => {
          saving.value = true;
          await settingsStore.save(patch);
          saving.value = false;
          refreshSample();
        }, 250);
      };

      const refreshSample = () => {
        const fake = {
          title: "以父之名",
          artist: "周杰伦",
          album: "叶惠美",
          duration: 327,
          hash: "abc",
        };
        const fmt = OUTPUT_FORMATS.find((f) => f.id === draft.value.outputFormat) || OUTPUT_FORMATS[0];
        sample.value = buildRelativePath(fake, {
          nameTemplate: draft.value.nameTemplate,
          folderTemplate: draft.value.folderTemplate,
          ext: fmt.ext || "flac",
          qualityId: draft.value.priority?.[0] || "flac",
          qualityLabel: QUALITY_BY_ID[draft.value.priority?.[0]]?.label,
        });
      };

      onUnmounted(() => {
        if (saveTimer) clearTimeout(saveTimer);
      });

      onMounted(async () => {
        const dir = await directories.resolveTarget();
        dirLabel.value = dir ? `${dir.name || "已授权目录"}${dir.displayPath ? ` · ${dir.displayPath}` : ""}` : "";
        ffmpeg.value = await actions.checkFfmpeg();
        refreshSample();
      });

      const pickDirectory = async () => {
        try {
          const dir = await actions.pickDirectory();
          if (dir) {
            dirLabel.value = `${dir.name || "已授权目录"}${dir.displayPath ? ` · ${dir.displayPath}` : ""}`;
            draft.value.directoryId = dir.id;
            ui.toast = "默认下载目录已更新";
          }
        } catch (error) {
          ui.toast = error?.message || "选择目录失败";
        }
      };

      const toggleQuality = (id) => {
        const list = new Set(draft.value.priority);
        if (list.has(id)) {
          if (list.size === 1) {
            ui.toast = "至少保留一个可用音质";
            return;
          }
          list.delete(id);
        } else {
          list.add(id);
        }
        const ordered = QUALITIES.filter((q) => list.has(q.id)).map((q) => q.id);
        void persist({ priority: ordered });
      };

      const row = (label, hint, control, extra) =>
        h("div", { class: "edm-field" }, [
          h("div", { class: "edm-field-main" }, [
            h("div", { class: "edm-field-label" }, label),
            hint ? h("div", { class: "edm-field-hint" }, hint) : null,
            extra || null,
          ]),
          h("div", { class: "edm-field-control" }, control),
        ]);

      const sw = (checked, onChange) =>
        h("button", {
          class: ["edm-switch", checked ? "on" : ""],
          role: "switch",
          "aria-checked": String(checked),
          onClick: () => onChange(!checked),
        }, h("i", {}));

      const select = (value, options, onChange) =>
        h("select", {
          class: "edm-select",
          value,
          onChange: (e) => onChange(e.target.value),
        }, options.map((o) => h("option", { value: o.value, selected: o.value === value }, o.label)));

      return () =>
        h("div", { class: "edm-page edm-settings" }, [
          h("header", { class: "edm-head" }, [
            h("div", {}, [
              h("h2", {}, "下载设置"),
              h("p", { class: "edm-sub" }, saving.value ? "正在保存…" : "修改后自动保存"),
            ]),
          ]),

          h("section", { class: "edm-group" }, [
            h("h3", { class: "edm-group-title" }, "保存位置"),
            row(
              "默认下载目录",
              dirLabel.value || "尚未授权目录",
              h("button", { class: "edm-btn", onClick: pickDirectory }, "更改目录"),
            ),
            row(
              "子目录结构",
              "留空表示平铺。可用变量：{artist} {album} {title} {quality}",
              h("input", {
                class: "edm-input",
                value: draft.value.folderTemplate,
                placeholder: "例如 {artist}/{album}",
                onInput: (e) => {
                  draft.value.folderTemplate = e.target.value;
                  refreshSample();
                },
                onChange: (e) => void persist({ folderTemplate: e.target.value.trim() }),
              }),
            ),
            row(
              "文件名模板",
              "不含扩展名。可用变量：{title} {artist} {album} {quality} {duration}",
              h("input", {
                class: "edm-input",
                value: draft.value.nameTemplate,
                onInput: (e) => {
                  draft.value.nameTemplate = e.target.value;
                  refreshSample();
                },
                onChange: (e) => void persist({ nameTemplate: e.target.value.trim() || "{artist} - {title}" }),
              }),
              h("div", { class: "edm-preview" }, `预览：${sample.value}`),
            ),
          ]),

          h("section", { class: "edm-group" }, [
            h("div", { class: "edm-group-head" }, [
              h("h3", { class: "edm-group-title" }, "音质"),
              h("button", {
                class: "edm-btn tiny ghost",
                onClick: () => {
                  void persist({ priority: [...QUALITY_DESC] });
                  ui.toast = "已启用全部音质档位";
                },
              }, "全部启用"),
            ]),
            h(
              "p",
              { class: "edm-field-hint" },
              "下载时按音质从高到低尝试，取第一个当前账号能拿到的档位。关闭某项表示不使用该档位；顺序固定按音质高低，不能手改（避免低音质挡住高音质）。",
            ),
            // 状态行：一眼看出"高音质是否已经全开"，避免以为存在一个隐藏的上限开关
            h("div", { class: "edm-quality-status" }, [
              h("strong", {}, `已启用 ${draft.value.priority.length} / ${QUALITIES.length} 档`),
              h(
                "span",
                {},
                draft.value.priority.length === QUALITIES.length
                  ? `最高优先：${QUALITY_BY_ID[draft.value.priority[0]]?.label || draft.value.priority[0]}（全部档位已打开，无上限限制）`
                  : `最高优先：${QUALITY_BY_ID[draft.value.priority[0]]?.label || draft.value.priority[0]} · 还有档位未启用`,
              ),
            ]),
            h("div", { class: "edm-quality-list" }, QUALITIES.map((q) => {
              const enabled = draft.value.priority.includes(q.id);
              const rank = draft.value.priority.filter((id) => (QUALITY_BY_ID[id]?.rank ?? 0) >= q.rank).length;
              return h("div", { class: ["edm-quality-row", enabled ? "" : "off"] }, [
                h("span", { class: "edm-quality-rank" }, enabled ? String(rank) : "—"),
                h("span", { class: "edm-quality-name" }, q.label),
                h("span", { class: "edm-quality-short" }, q.short),
                h("span", { class: "edm-quality-note" }, q.note),
                h("span", { class: "edm-quality-ops" }, [
                  h("button", { class: "edm-btn tiny ghost", onClick: () => toggleQuality(q.id) }, enabled ? "停用" : "启用"),
                ]),
              ]);
            })),
            h(
              "p",
              { class: "edm-field-hint" },
              "提示：能否拿到 Hi-Res / 母带取决于账号权限。若始终只拿到无损，先确认客户端播放该曲时能切到 Hi-Res。",
            ),
          ]),

          h("section", { class: "edm-group" }, [
            h("h3", { class: "edm-group-title" }, "格式"),
            row(
              "保存格式",
              OUTPUT_FORMATS.find((f) => f.id === draft.value.outputFormat)?.desc || "",
              select(
                draft.value.outputFormat,
                OUTPUT_FORMATS.map((f) => ({ value: f.id, label: f.needsFfmpeg ? `${f.label}（需 FFmpeg）` : f.label })),
                (v) => void persist({ outputFormat: v }),
              ),
            ),
            row(
              "转码后保留源文件",
              "关闭时，转码成功会删除原始文件；转码失败始终保留原始文件",
              sw(draft.value.keepSourceAfterTranscode, (v) => void persist({ keepSourceAfterTranscode: v })),
            ),
            h("div", { class: "edm-ffmpeg" }, [
              h("strong", {}, ffmpeg.value.available ? "FFmpeg：已就绪" : "FFmpeg：未安装"),
              h("p", {}, ffmpeg.value.available
                ? "已检测到插件目录内的 bin/ffmpeg，可输出 WAV / ALAC / AIFF / DSD，也可用于「音质核验」。"
                : "WAV / ALAC / AIFF / DSD 与「音质核验」都需要 FFmpeg。请下载 Windows 版 ffmpeg.exe 放到插件的 bin 目录（与 manifest.json 同级目录下的 bin 文件夹），然后点击下方按钮重新检测。原始格式下载不需要 FFmpeg。"),
              !ffmpeg.value.available && ffmpeg.value.reason
                ? h("p", { class: "edm-ffmpeg-why" }, `检测结果：${ffmpeg.value.reason}`)
                : null,
              h("div", { class: "edm-ffmpeg-ops" }, [
                h("button", {
                  class: "edm-btn",
                  onClick: async () => {
                    ffmpeg.value = await actions.checkFfmpeg(true);
                    ui.toast = ffmpeg.value.available ? "已检测到 FFmpeg" : "仍未检测到可用的 ffmpeg";
                  },
                }, "重新检测"),
                h("button", { class: "edm-btn ghost", onClick: () => actions.openFfmpegHelp() }, "查看获取方式"),
              ]),
            ]),
          ]),

          h("section", { class: "edm-group" }, [
            h("h3", { class: "edm-group-title" }, "自动下载"),
            row(
              "播放时自动下载",
              "播放一首歌时自动下载。已下载且文件有效的歌曲会被跳过；文件失效会自动重新下载",
              sw(draft.value.autoMode === "play", (v) => void persist({ autoMode: v ? "play" : "off" })),
            ),
            row(
              "自动下载的最低音质",
              "实际可用音质低于该档位时，自动模式会跳过这首歌",
              select(
                draft.value.autoMinQuality,
                QUALITIES.map((q) => ({ value: q.id, label: q.label })),
                (v) => void persist({ autoMinQuality: v }),
              ),
            ),
            row(
              "同时保存歌词",
              "下载时尝试获取同名 .lrc 歌词文件",
              sw(draft.value.saveLyric, (v) => void persist({ saveLyric: v })),
            ),
          ]),

          h("section", { class: "edm-group" }, [
            h("h3", { class: "edm-group-title" }, "文件与校验"),
            row(
              "同名文件处理",
              "目标位置已存在同名文件时的行为",
              select(
                draft.value.conflict,
                [
                  { value: "rename", label: "自动重命名（推荐）" },
                  { value: "replace", label: "覆盖旧文件" },
                  { value: "skip", label: "跳过不下载" },
                ],
                (v) => void persist({ conflict: v }),
              ),
            ),
            row(
              "失效检测强度",
              "快速：存在性 + 体积 + 文件头；深度：整文件 SHA-256（较慢，适合存储不可靠时）",
              select(
                draft.value.verifyMode,
                [
                  { value: "quick", label: "快速（推荐）" },
                  { value: "deep", label: "深度（SHA-256）" },
                ],
                (v) => void persist({ verifyMode: v }),
              ),
            ),
            row(
              "失败重试次数",
              "单曲下载失败后的重试上限",
              select(
                String(draft.value.maxRetries),
                ["0", "1", "2", "3", "4", "5"].map((v) => ({ value: v, label: `${v} 次` })),
                (v) => void persist({ maxRetries: Number(v) }),
              ),
            ),
          ]),

          h("section", { class: "edm-group" }, [
            h("h3", { class: "edm-group-title" }, "关于"),
            h("p", { class: "edm-field-hint" }, "下载的音源来自你当前登录的酷狗账号，受账号权限限制；本插件不提供任何绕过付费的能力。请遵守平台服务条款，仅用于个人合法备份。"),
          ]),
        ]);
    },
  });
}
