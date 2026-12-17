/**
 * 全局常量与音质定义。
 *
 * 音质 id 与主程序 QualityPopover 的取值完全一致（见 QualityPopover-t1Z-cqP8.js）：
 *   128 / 320 / flac / high / viper_tape / viper_clear / viper_atmos
 * server 端 /privilege/lite 用 level 表示音质，映射关系取自 privilege_lite.js 与 zp()：
 *   level 1、2 → 128；4 → 320；5 → flac；6 → high；7 → DSD
 */

export const PLUGIN_ID = "echo-download-manager";

/** 音质档位，rank 越大音质越高，用于"优先音质"排序与降级挑选 */
export const QUALITIES = [
  {
    id: "super",
    label: "DSD / 超清母带",
    short: "DSD",
    rank: 80,
    guessExt: "flac",
    note: "上游 level 7，通常是 DSD 或超高采样母带",
  },
  {
    id: "viper_atmos",
    label: "蝰蛇全景声",
    short: "VPA",
    rank: 70,
    guessExt: "m4a",
    note: "沉浸式声场，通常为多声道，体积最大",
  },
  {
    id: "viper_tape",
    label: "蝰蛇母带",
    short: "VPT",
    rank: 65,
    guessExt: "flac",
    note: "24bit 高采样母带",
  },
  {
    id: "viper_clear",
    label: "蝰蛇超清",
    short: "VPC",
    rank: 60,
    guessExt: "flac",
    note: "增强解析的超清版本",
  },
  {
    id: "high",
    label: "Hi-Res",
    short: "HR",
    rank: 50,
    guessExt: "flac",
    note: "高解析度",
  },
  { id: "flac", label: "无损", short: "SQ", rank: 40, guessExt: "flac", note: "CD 级无损" },
  { id: "320", label: "高品质", short: "HQ", rank: 30, guessExt: "mp3", note: "320 kbps MP3" },
  { id: "128", label: "标准", short: "SD", rank: 20, guessExt: "mp3", note: "128 kbps MP3" },
];

export const QUALITY_BY_ID = Object.fromEntries(QUALITIES.map((q) => [q.id, q]));
export const QUALITY_RANK = Object.fromEntries(QUALITIES.map((q) => [q.id, q.rank]));

/** 音质从高到低的默认顺序，priority 的基准 */
export const QUALITY_DESC = [...QUALITIES].sort((a, b) => b.rank - a.rank).map((q) => q.id);

/** /privilege/lite 的 level → 音质 id（7 = DSD/超清母带） */
export const LEVEL_TO_QUALITY = {
  1: "128",
  2: "128",
  3: "128",
  4: "320",
  5: "flac",
  6: "high",
  7: "super",
};

/** 音质排序：高 → 低 */
export function sortQualityIds(ids) {
  return [...new Set(ids)].sort((a, b) => (QUALITY_RANK[b] ?? 0) - (QUALITY_RANK[a] ?? 0));
}

/**
 * 输出格式。
 * native 表示保持音源原始容器与编码；其余为转码产物，需要插件目录内提供 ffmpeg。
 */
export const OUTPUT_FORMATS = [
  {
    id: "native",
    label: "原始格式（推荐）",
    desc: "按音源实际格式原样保存，无损音质零损耗，不需要任何外部程序",
    ext: null,
    needsFfmpeg: false,
  },
  { id: "flac", label: "FLAC", desc: "无损压缩容器，源为 mp3 时需转码", ext: "flac", needsFfmpeg: true },
  { id: "wav", label: "WAV", desc: "未压缩 PCM，体积约为 FLAC 的 2 倍", ext: "wav", needsFfmpeg: true },
  { id: "alac", label: "ALAC (m4a)", desc: "Apple 无损，需 ffmpeg 编码", ext: "m4a", needsFfmpeg: true },
  { id: "aiff", label: "AIFF", desc: "Apple 未压缩 PCM", ext: "aiff", needsFfmpeg: true },
  {
    id: "dsd",
    label: "DSD (dsf)",
    desc: "1bit/2.8MHz 封装。由 PCM 升频而来，不增加信息量，体积极大",
    ext: "dsf",
    needsFfmpeg: true,
  },
];

export const FORMAT_BY_ID = Object.fromEntries(OUTPUT_FORMATS.map((f) => [f.id, f]));

/** 常见音频扩展名 → 规范化 */
export const AUDIO_EXT_ALIASES = {
  mp3: "mp3",
  flac: "flac",
  m4a: "m4a",
  mp4: "m4a",
  aac: "m4a",
  ape: "ape",
  wav: "wav",
  ogg: "ogg",
  dsf: "dsf",
  dff: "dff",
  aiff: "aiff",
  aif: "aiff",
  alac: "m4a",
  wv: "wv",
};

export const DEFAULT_SETTINGS = {
  /** 配置结构版本，用于一次性迁移旧默认值 */
  schemaVersion: 2,
  /** 默认下载目录授权 id */
  directoryId: "",
  directoryName: "",
  /** 记忆最近一次使用的目录（手动下载时优先） */
  lastDirectoryId: "",
  lastDirectoryName: "",
  /** 记忆最近一次选择的音质（批量/单曲弹窗默认勾选） */
  lastQuality: "",
  /**
   * 优先音质顺序，从高到低尝试。
   * 必须按音质高低排列：早期版本把 flac 写在 high 前面，
   * 导致有声源时永远停在 SQ，永远拿不到 Hi-Res。
   */
  priority: [...QUALITY_DESC],
  /** 输出格式 id */
  outputFormat: "native",
  /** 文件名模板，不含扩展名 */
  nameTemplate: "{artist} - {title}",
  /** 子目录模板，空字符串表示平铺 */
  folderTemplate: "{artist}/{album}",
  /** 自动下载：关闭 / 播放时 / 播放时且仅收藏（收藏由主程序队列决定，这里简化为播放时） */
  autoMode: "off",
  /** 自动下载的最低音质，低于该档位不自动下载 */
  autoMinQuality: "128",
  /** 下载后写入同名 .lrc 歌词 */
  saveLyric: true,
  /** 校验策略：quick（大小+文件头）/ deep（分块 sha256，慢） */
  verifyMode: "quick",
  /** 同名文件处理：rename / replace / skip */
  conflict: "rename",
  /** 每个任务的失败重试次数 */
  maxRetries: 3,
  /** 播放触发自动下载的去抖窗口（毫秒） */
  autoDebounceMs: 5000,
  /** 转码保留源文件 */
  keepSourceAfterTranscode: false,
  /** 是否已提示过 ffmpeg 安装 */
  ffmpegAcknowledged: false,
};

/** 音质 id → 可读名；未知时原样返回，绝不编造 */
export function qualityLabelOf(id) {
  const key = String(id || "");
  if (!key) return "未标注音质";
  const meta = QUALITY_BY_ID[key];
  return meta?.label ? `${meta.label}（${key}）` : key;
}
