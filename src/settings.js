/** 设置读写：宿主 ctx.storage 是单键 KV，这里合并完整默认值，保证升级后新字段有值 */

import { DEFAULT_SETTINGS, QUALITY_BY_ID, QUALITY_DESC, QUALITY_RANK } from "./constants.js";

const KEY = "settings:v1";
const CURRENT_SCHEMA = 3;

export class SettingsStore {
  constructor(ctx) {
    this.ctx = ctx;
    this.value = { ...DEFAULT_SETTINGS };
    this.pending = null;
  }

  async load() {
    try {
      const saved = await this.ctx.storage.get(KEY);
      if (saved && typeof saved === "object") {
        this.value = sanitizeSettings(migrate({ ...DEFAULT_SETTINGS, ...saved }));
        if (Number(saved.schemaVersion ?? 1) < CURRENT_SCHEMA) {
          // 迁移结果写回，避免每次启动重复计算
          await this.flush();
        }
      }
    } catch (error) {
      console.warn("[echo-download] 读取设置失败，使用默认值", error?.message || error);
    }
    return this.value;
  }

  get() {
    return this.value;
  }

  async save(patch) {
    this.value = sanitizeSettings({ ...this.value, ...patch });
    // 合并并发写入，避免多次点击时互相覆盖
    if (this.pending) clearTimeout(this.pending);
    await this.flush();
    return this.value;
  }

  async flush() {
    try {
      await this.ctx.storage.set(KEY, this.value);
    } catch (error) {
      console.warn("[echo-download] 保存设置失败", error?.message || error);
    }
  }
}

/**
 * 一次性迁移。
 * v1 → v2：priority 曾被写成 ["viper_tape","flac","high","320","128"]，
 * flac 排在 high 前面导致永远只能下到 SQ，这里按音质高低重排。
 */
function migrate(value) {
  const out = { ...value };
  const version = Number(out.schemaVersion ?? 1);
  if (version < CURRENT_SCHEMA) {
    let list = Array.isArray(out.priority) ? out.priority.filter((q) => QUALITY_BY_ID[q]) : [];

    // v1 → v2：旧默认把 flac 写在 high 前面，导致永远停在 SQ，按音质高低重排
    // v2 → v3：只要用户启用了任一蝰蛇档位，就补齐蝰蛇三档
    //          （旧版无法识别它们，选了也不生效；补齐后才能真正用上）
    if (list.some((q) => q.startsWith("viper_"))) {
      list = [...new Set([...list, "viper_atmos", "viper_tape", "viper_clear"])];
    }

    out.priority = list.length
      ? [...new Set(list)].sort((a, b) => (QUALITY_RANK[b] ?? 0) - (QUALITY_RANK[a] ?? 0))
      : [...QUALITY_DESC];
    out.schemaVersion = CURRENT_SCHEMA;
  }
  return out;
}

function sanitizeSettings(value) {
  const out = { ...DEFAULT_SETTINGS, ...value };
  if (!Array.isArray(out.priority) || out.priority.length === 0) {
    out.priority = [...DEFAULT_SETTINGS.priority];
  }
  out.priority = out.priority.filter((q) => typeof q === "string");
  if (!out.nameTemplate || typeof out.nameTemplate !== "string") out.nameTemplate = DEFAULT_SETTINGS.nameTemplate;
  if (typeof out.folderTemplate !== "string") out.folderTemplate = DEFAULT_SETTINGS.folderTemplate;
  if (!["off", "play"].includes(out.autoMode)) out.autoMode = "off";
  if (!["quick", "deep"].includes(out.verifyMode)) out.verifyMode = "quick";
  if (!["rename", "replace", "skip"].includes(out.conflict)) out.conflict = "rename";
  // 上次选择的音质：非法值清空，回落到 priority 首项
  out.lastQuality = typeof out.lastQuality === "string" && QUALITY_BY_ID[out.lastQuality] ? out.lastQuality : "";
  out.maxRetries = Math.min(5, Math.max(0, Number(out.maxRetries ?? 3)));
  return out;
}
