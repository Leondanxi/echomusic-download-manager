/**
 * 播放链路观察器（借鉴 EchoMusicKeeper 的 audioSource 接入方式）。
 *
 * 宿主在音源解析的每个阶段都会把当前候选交给 `transform`：
 *   transform({ track, quality, source, stage })
 * 返回 `null` 表示"不改动"，播放继续使用宿主原本的候选。
 *
 * 所以我们只读不写：把"播放器实际请求的音质 + 实际拿到的地址"记下来，
 * 用于两件事：
 *   1. 诊断——判断拿不到 Hi-Res 是账号权限问题还是插件参数问题；
 *   2. 复用——同一首歌刚刚播过且地址足够新时，下载可以直接用这条地址。
 *
 * 注意：绝不能抛错、绝不能返回非 null，否则会影响正常播放。
 */

const STAGES = ["before-catalog", "catalog", "after-catalog", "cloud", "final-fallback"];
const MAX_ENTRIES = 80;
const URL_FRESH_MS = 10 * 60 * 1000;

export class SourceObserver {
  constructor(ctx) {
    this.ctx = ctx;
    this.recent = new Map(); // hash -> { quality, url, ext, stage, at }
    this.trail = new Map(); // hash -> [entry...]，同一首的各阶段观测（诊断用）
    this.seen = []; // 最近的观测记录（调试用）
  }

  get options() {
    return {
      id: "echo-download-observer",
      order: 900,
      // 只做 transform，不提供 resolve，永远不会接管播放
      transformStages: [...STAGES],
      match: ({ track } = {}) => {
        try {
          return Boolean(track && (track.hash || track.mixSongId));
        } catch {
          return false;
        }
      },
      transform: async ({ track, quality, source, stage } = {}) => {
        try {
          this.record(track, quality, source, stage);
        } catch {
          /* 观测失败绝不影响播放 */
        }
        return null;
      },
    };
  }

  record(track, quality, source, stage) {
    const hash = String(track?.hash ?? "")
      .trim()
      .toLowerCase();
    if (!hash) return;
    const url = firstUrl(source);
    const q = String(quality ?? "").trim();
    const entry = {
      hash,
      quality: q,
      url,
      ext: String(source?.ext || source?.extension || "").toLowerCase(),
      stage: String(stage || ""),
      title: String(track?.title ?? track?.name ?? ""),
      at: Date.now(),
    };
    // 只有拿到真实地址的观测才有复用价值
    if (url) this.recent.set(hash, entry);

    // 同时保留同一首的各阶段轨迹：宿主会按阶段反复尝试不同音质，
    // 只看"最后一条"会把中间阶段误当成最终结果，导致音质标签说谎。
    const list = this.trail.get(hash) ?? [];
    list.push(entry);
    if (list.length > 12) list.shift();
    this.trail.set(hash, list);

    if (this.recent.size > MAX_ENTRIES) {
      const oldest = [...this.recent.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (oldest) this.recent.delete(oldest[0]);
    }
    this.seen.unshift(entry);
    if (this.seen.length > MAX_ENTRIES) this.seen.pop();
  }

  /** 取一条足够新的播放地址（10 分钟内），供下载复用 */
  freshSource(hash) {
    const entry = this.recent.get(String(hash ?? "").toLowerCase());
    if (!entry || !entry.url) return null;
    if (Date.now() - entry.at > URL_FRESH_MS) return null;
    return entry;
  }

  /** 同一首最近的所有阶段观测（新的在前），用于如实说明"播的是什么、按什么阶段拿到的" */
  trailFor(hash) {
    const list = this.trail.get(String(hash ?? "").toLowerCase()) ?? [];
    return [...list].reverse();
  }

  /** 播放器最近一次真正拿到的音质（不做新鲜度过滤，仅供对照显示） */
  playingQualityFor(hash) {
    const entry = this.recent.get(String(hash ?? "").toLowerCase());
    return entry ? { quality: entry.quality || "", at: entry.at, stage: entry.stage || "" } : null;
  }

  /** 诊断用：这台客户端最近一次为这首歌拿到的最高音质 */
  bestQualityFor(hash) {
    const target = String(hash ?? "").toLowerCase();
    const hits = this.seen.filter((item) => item.hash === target && item.quality);
    return hits[0]?.quality || "";
  }

  snapshot() {
    return {
      observed: this.seen.length,
      recent: this.seen.slice(0, 10).map((item) => ({
        title: item.title,
        hash: item.hash.slice(0, 8),
        quality: item.quality,
        ext: item.ext,
        stage: item.stage,
        at: new Date(item.at).toISOString(),
      })),
    };
  }
}

function firstUrl(source) {
  if (!source || typeof source !== "object") return "";
  const direct = source.url;
  if (typeof direct === "string" && /^https?:/i.test(direct)) return direct;
  const list = source.urls;
  if (Array.isArray(list)) {
    const hit = list.find((u) => typeof u === "string" && /^https?:/i.test(u));
    if (hit) return hit;
  }
  return "";
}
