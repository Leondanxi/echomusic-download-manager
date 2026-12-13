/**
 * 音源解析层。
 *
 * 链路（与主程序完全一致，已由 server/module 源码确认）：
 *   1. 音质清单：GET /privilege/lite → 每个音质的 exists / size / bitrate / extname / level
 *   2. 取流地址：GET /song/url/auth/merge → 内部 /v1/authorization 换 auth → /tracker/v5/url 取直链
 *   3. 歌词：/search/lyric → /lyric?id&accesskey
 *
 * 插件只需调用 ctx.kugou.music.*，鉴权（token/dfid/auth）由宿主注入。
 */

import { LEVEL_TO_QUALITY, QUALITIES, QUALITY_BY_ID, QUALITY_DESC, QUALITY_RANK } from "./constants.js";
import { normalizeExt } from "./util.js";

const HASH_PATTERN = /^[0-9a-f]{16,128}$/i;
const MAX_CANDIDATE_NODES = 64;
const MAX_CANDIDATE_DEPTH = 8;

function validHash(value) {
  const raw = String(value ?? "").trim();
  return HASH_PATTERN.test(raw) ? raw.toLowerCase() : "";
}

/**
 * 在权限响应里按字段名兜底查找分音质 hash。
 *
 * 上游 relate_goods 的分音质 hash 并不总是挂在 `hash` 字段上，
 * 也可能是 `highHash` / `high_hash` / `hashhigh` 这类命名
 * （EchoMusicKeeper 的 collectCandidatePairs 用的同一套规则）。
 * /privilege/lite 已归一化出 `hash`，这里只作为兜底补充。
 */
export function collectQualityHashes(payload) {
  const found = new Map(); // qualityId -> hash[]（按发现顺序，去重）
  const queue = [];
  const seen = new Set();

  const add = (node, depth) => {
    if (!node || typeof node !== "object" || seen.has(node) || queue.length >= MAX_CANDIDATE_NODES) return;
    seen.add(node);
    queue.push({ node, depth });
  };
  const push = (quality, hash) => {
    if (!quality || !hash) return;
    const list = found.get(quality) ?? [];
    if (!list.includes(hash)) list.push(hash);
    found.set(quality, list);
  };

  add(payload, 0);
  for (let i = 0; i < queue.length; i += 1) {
    const { node, depth } = queue[i];
    if (Array.isArray(node)) {
      if (depth < MAX_CANDIDATE_DEPTH) {
        for (let k = 0; k < node.length && queue.length < MAX_CANDIDATE_NODES; k += 1) add(node[k], depth + 1);
      }
      continue;
    }
    // 形如 { quality, hash } 的成对结构
    const pairQuality = normalizeQualityId(node.quality ?? node.audio_quality ?? node.audioQuality);
    const pairHash = validHash(node.hash ?? node.file_hash ?? node.fileHash);
    if (pairQuality && pairHash) push(pairQuality, pairHash);

    // 形如 { highHash } / { flac_hash } / { hashhigh }
    for (const quality of QUALITY_DESC) {
      const names =
        quality === "128"
          ? ["hash", "fileHash", "file_hash"]
          : [`${quality}Hash`, `${quality}_hash`, `hash${quality}`];
      for (const name of names) {
        const hash = validHash(node[name]);
        if (hash) push(quality, hash);
      }
    }

    if (depth < MAX_CANDIDATE_DEPTH) {
      for (const key of ["data", "relate_goods", "relateGoods", "list", "quality_vip", "qualityVip"]) {
        add(node[key], depth + 1);
      }
    }
  }
  return found;
}

/** 提取安全验证挑战标识（ssaCode / eventId） */
function challengeOf(payload) {
  if (!payload || typeof payload !== "object") return "";
  for (const node of [payload, payload.data]) {
    if (!node || typeof node !== "object") continue;
    for (const key of ["ssaCode", "ssa_code", "eventId", "event_id"]) {
      const value = node[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }
  return "";
}

/**
 * 包一层酷狗请求：命中安全验证时交给宿主完成验证，然后重试一次。
 * 没有这层时，请求 Hi-Res 一旦被风控拦下就会被当成"该音质不可用"，
 * 直接降级到 SQ —— 表现就是"永远只能拿到无损"。
 */
async function withVerification(ctx, run) {
  const first = await run();
  const challenge = challengeOf(first);
  if (!challenge) return first;
  const verify = ctx?.kugouVerification?.request;
  if (typeof verify !== "function") return first;
  console.info("[echo-download] 触发酷狗安全验证，交由宿主处理");
  try {
    const result = await verify(challenge);
    if (!result?.ok) return first;
  } catch {
    return first;
  }
  return run();
}

/** 递归提取所有可用直链 */
export function extractUrls(payload, depth = 0) {
  if (!payload || depth > 5) return [];
  if (typeof payload === "string") {
    const s = payload.trim();
    return /^https?:\/\//i.test(s) ? [s] : [];
  }
  if (Array.isArray(payload)) {
    return payload.flatMap((item) => extractUrls(item, depth + 1));
  }
  if (typeof payload !== "object") return [];

  const out = [];
  const push = (value) => {
    if (typeof value === "string") {
      const s = value.trim();
      if (/^https?:\/\//i.test(s)) out.push(s);
    } else if (Array.isArray(value)) {
      value.forEach(push);
    }
  };
  push(payload.url);
  push(payload.play_url);
  push(payload.playUrl);
  push(payload.backup_url);
  push(payload.backupUrl);
  push(payload.backupUrls);
  push(payload.backupurl);
  if (out.length) return [...new Set(out)];
  if ("data" in payload) return extractUrls(payload.data, depth + 1);
  if ("info" in payload) return extractUrls(payload.info, depth + 1);
  if (Array.isArray(payload.list)) return extractUrls(payload.list, depth + 1);
  return [];
}

function pickNumber(...values) {
  for (const v of values) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return 0;
}

function pickString(...values) {
  for (const v of values) {
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

/** 从取流响应中读取体积/编码等元信息（上游字段名不统一，全部兼容） */
export function extractStreamMeta(payload) {
  const node =
    payload && typeof payload === "object"
      ? payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)
        ? { ...payload, ...payload.data }
        : payload
      : {};
  return {
    size: pickNumber(node.fileSize, node.file_size, node.filesize, node.size),
    ext: normalizeExt(pickString(node.extName, node.extname, node.ext, node.format), ""),
    bitrate: pickNumber(node.bitrate, node.bit_rate),
    durationMs: pickNumber(node.timeLength, node.timelength, node.duration),
    hash: pickString(node.hash, node.hash_128),
  };
}

/** 解析上游错误/权限提示（status=2 时的 auth_through 结构） */
export function describeFailure(payload) {
  const node = payload?.data && typeof payload.data === "object" ? { ...payload, ...payload.data } : payload ?? {};
  const status = Number(node.status ?? 0);
  const auth = node.auth_through ?? node.authThrough ?? {};
  const payType = Number(auth.pay_type ?? node.pay_type ?? 0);
  const goods = auth.goods_type ?? auth.goodsType ?? "";
  if (Number(auth.all_quality_free ?? 0) === 1) return "此音源需要额外的播放授权";
  if (goods === "album") return "需要购买专辑后才能获取该音质";
  if (payType & 1) return "该音质需要 VIP 权限";
  if (payType & 2) return "需要购买歌曲后才能获取该音质";
  if (status === 2) return "音源需要付费授权";
  return node.error || node.msg || "";
}

export class SourceResolver {
  constructor(ctx, getSettings) {
    this.ctx = ctx;
    this.getSettings = getSettings;
    this.privilegeCache = new Map(); // `${hash}:${albumId}` -> { at, list }
    /**
     * 档位可用性记忆（会话级）。
     *
     * /privilege/lite 的 `obtainable` 只看"资源是否会员专属"，不看"当前账号是不是会员"，
     * 所以蝰蛇母带/超清/全景声这些会员档位永远是 obtainable=false。
     * 早期版本据此把它们排到最后，结果永远轮不到它们被尝试——这就是"识别不到蝰蛇"的根因。
     *
     * 现在改为：所有存在的档位都按音质顺序真实尝试一次，
     * 只有连续失败（确认账号无权限）才短期跳过，避免批量时每首都白试。
     */
    this.qualityProbe = new Map(); // qualityId -> { available, failures, blockedUntil }
  }

  /** 该档位当前是否已知不可用（短期封锁） */
  isBlocked(qualityId) {
    const probe = this.qualityProbe.get(qualityId);
    if (!probe) return false;
    if (probe.available) return false;
    return Date.now() < (probe.blockedUntil ?? 0);
  }

  /** 供 UI 显示：available / blocked / unknown */
  availabilityOf(qualityId) {
    const probe = this.qualityProbe.get(qualityId);
    if (!probe) return "unknown";
    if (probe.available) return "available";
    return Date.now() < (probe.blockedUntil ?? 0) ? "blocked" : "unknown";
  }

  noteQualityResult(qualityId, ok, reason = "") {
    const prev = this.qualityProbe.get(qualityId) ?? { available: false, failures: 0, blockedUntil: 0 };
    if (ok) {
      this.qualityProbe.set(qualityId, { available: true, failures: 0, blockedUntil: 0 });
      return;
    }
    if (!/VIP|会员|付费|购买|权限|授权/.test(String(reason))) return;
    const failures = prev.failures + 1;
    this.qualityProbe.set(qualityId, {
      available: false,
      failures,
      // 连续两首拿不到就短期跳过，10 分钟后自动重试
      blockedUntil: failures >= 2 ? Date.now() + 10 * 60 * 1000 : 0,
    });
  }

  get music() {
    const music = this.ctx.kugou?.music;
    if (!music) throw new Error("酷狗接口不可用，请确认插件已启用 kugouApi 能力并已登录");
    return music;
  }

  /**
   * 获取音质清单。返回按音质从高到低排序的数组：
   * [{ id, label, exists, obtainable, size, bitrate, ext, level, hash, needVip, reason }]
   *
   * 关键点：/privilege/lite 为每个音质返回**该音质专属的 hash**（relate_goods[].hash
   * 经服务端归一化后的 quality.hash），取流时必须用它而不是歌曲主 hash，
   * 否则 Hi-Res / 母带等档位会取不到。
   */
  async listQualities(song) {
    const hash = (song.hash || "").toLowerCase();
    if (!hash) return [];
    const albumId = song.albumId || song.album_id || 0;
    const cacheKey = `${hash}:${albumId}`;
    const cached = this.privilegeCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.list;

    let raw = null;
    try {
      raw = await withVerification(this.ctx, () => this.music.getSongPrivilegeLite(hash, albumId));
    } catch (error) {
      // 权限接口失败不阻塞：调用方会退化为逐档探测
      console.warn("[echo-download] privilege/lite 失败", error?.message || error);
    }

    const list = normalizePrivilegeList(raw);

    // 兜底：从原始响应里按字段名找分音质 hash，并补上 quality_vip 漏掉的档位
    const extra = collectQualityHashes(raw);
    for (const item of list) {
      if (!item.hash) {
        const candidates = extra.get(item.id);
        if (candidates?.length) item.hash = candidates[0];
      }
    }
    for (const [qualityId, hashes] of extra) {
      if (!hashes.length) continue;
      if (list.some((item) => item.id === qualityId)) continue;
      list.push({
        id: qualityId,
        label: QUALITY_BY_ID[qualityId]?.label ?? qualityId,
        exists: true,
        obtainable: true,
        size: 0,
        sizeText: "",
        bitrate: 0,
        ext: "",
        level: 0,
        hash: hashes[0],
        needVip: false,
        reason: "",
        payType: -1,
        inferred: true,
      });
    }
    list.sort((a, b) => (QUALITY_RANK[b.id] ?? 0) - (QUALITY_RANK[a.id] ?? 0));

    this.privilegeCache.set(cacheKey, { at: Date.now(), list });
    return list;
  }

  /** 取指定音质的直链；失败抛错并带上可读原因 */
  async resolveUrl(song, qualityId, qualityHash) {
    const hash = (qualityHash || song.hash || "").toLowerCase();
    if (!hash) throw new Error("歌曲缺少 hash，无法获取音源");
    const options = {};
    if (song.albumId) options.albumId = song.albumId;
    if (song.albumAudioId) options.albumAudioId = song.albumAudioId;

    const call = (useHash) => () => this.music.getSongUrl(useHash, qualityId, undefined, options);

    let response;
    try {
      response = await withVerification(this.ctx, call(hash));
    } catch (error) {
      // 音质专属 hash 失败时退回主 hash 再试一次
      if (qualityHash && qualityHash !== String(song.hash || "").toLowerCase()) {
        response = await withVerification(this.ctx, call(String(song.hash || "").toLowerCase()));
      } else {
        throw error;
      }
    }

    const urls = extractUrls(response);
    if (!urls.length) {
      const reason = describeFailure(response) || "该音质暂无可用音源";
      const error = new Error(reason);
      error.code = "NO_SOURCE";
      throw error;
    }
    const meta = extractStreamMeta(response);
    return {
      urls,
      size: meta.size,
      ext: meta.ext,
      bitrate: meta.bitrate,
      durationMs: meta.durationMs,
    };
  }

  /**
   * 按优先音质顺序挑一个可用音源。
   * 返回 { quality, qualityHash, urls, size, ext, bitrate, attempts: [{quality, reason}] }
   */
  async pickSource(song, { priority, minQuality = "", pinned = "", skipProbe = false } = {}) {
    const priorityList = normalizePriority(priority);
    const minRank = minQuality ? (QUALITY_RANK[minQuality] ?? 0) : 0;
    const effective = priorityList.filter((q) => (QUALITY_RANK[q] ?? 0) >= minRank);
    let order = effective.length ? effective : priorityList;
    // 用户手动指定的音质必须排在第一位，不能被"按音质高低排序"覆盖，
    // 否则"我要下 flac"会被 high 抢先，等于指定无效。
    if (pinned) order = [pinned, ...order.filter((q) => q !== pinned)];

    const qualities = skipProbe ? [] : await this.listQualities(song);
    const infoMap = new Map(qualities.map((q) => [q.id, q]));
    const attempts = [];

    // 候选构造：
    // - 拿到权限清单时，只试清单里"确实存在"的档位。清单里没有就说明这首歌没有这个音质，
    //   盲试会拿到无权限的报错，还会把档位错误地记成"不可用"，反过来连累后面真有该档位的歌。
    // - 清单为空（接口失败/未登录）时才退回按 priority 盲试，保证仍有可能取到源。
    // - obtainable 不参与排除：它只表示"资源是会员专属"，服务端不判断账号 VIP 类型，
    //   蝰蛇母带/超清/全景声恒为 false，早期版本据此把它们全漏掉了。
    const hasList = qualities.length > 0;
    const candidates = order.filter((q) => {
      const info = infoMap.get(q);
      if (hasList) {
        if (!info) return false;
        if (info.exists === false) return false;
      }
      return !this.isBlocked(q);
    });

    for (const qualityId of candidates) {
      const info = infoMap.get(qualityId);
      if (info && info.exists === false) {
        attempts.push({ quality: qualityId, reason: "该歌曲没有这个音质" });
        continue;
      }
      try {
        const url = await this.resolveUrl(song, qualityId, info?.hash);
        this.noteQualityResult(qualityId, true);
        const ext = url.ext || info?.ext || QUALITY_BY_ID[qualityId]?.guessExt || "flac";
        return {
          quality: qualityId,
          qualityHash: info?.hash || "",
          urls: url.urls,
          size: url.size || info?.size || 0,
          ext: normalizeExt(ext),
          bitrate: url.bitrate || info?.bitrate || 0,
          attempts,
        };
      } catch (error) {
        const reason = error?.message || String(error);
        this.noteQualityResult(qualityId, false, reason);
        attempts.push({ quality: qualityId, reason });
      }
    }
    const lastReason = attempts.length ? attempts[attempts.length - 1].reason : "没有可用音质";
    const error = new Error(
      attempts.some((a) => /VIP|付费|购买/.test(a.reason))
        ? `没有可下载的音质：${attempts.filter((a) => /VIP|付费|购买/.test(a.reason))[0].reason}`
        : `所有音质均不可用：${lastReason}`,
    );
    error.code = "NO_SOURCE";
    error.attempts = attempts;
    throw error;
  }

  /** 搜索并取回 LRC 文本（失败返回 null，不影响下载） */
  async fetchLyric(song) {
    const hash = (song.hash || "").toLowerCase();
    if (!hash) return null;
    try {
      // 注意：真实签名是单个对象参数（api/music.ts 的 searchLyric({hash,duration,albumAudioId})），
      // 文档示例里的位置参数写法与实际实现不一致，这里以源码为准。
      const search = await this.music.searchLyric({
        hash,
        ...(song.duration ? { duration: song.duration } : {}),
        ...(song.albumAudioId ? { albumAudioId: song.albumAudioId } : {}),
      });
      const candidates = search?.candidates || search?.data?.candidates || [];
      const first = candidates[0];
      if (!first?.id || !first?.accesskey) return null;
      const detail = await this.music.getLyric(String(first.id), String(first.accesskey));
      const content =
        detail?.decodeContent || detail?.content || detail?.data?.decodeContent || detail?.data?.content || "";
      if (!content || typeof content !== "string") return null;
      return content.trim() ? content : null;
    } catch (error) {
      console.warn("[echo-download] 歌词获取失败", error?.message || error);
      return null;
    }
  }
}

/** 归一化 /privilege/lite 的返回：可能是数组，也可能包在 data.quality_vip / list 里 */
export function normalizePrivilegeList(payload) {
  const container = payload?.data ?? payload;
  const arr = Array.isArray(container)
    ? container
    : Array.isArray(container?.quality_vip)
      ? container.quality_vip
      : Array.isArray(container?.qualityVip)
        ? container.qualityVip
        : Array.isArray(container?.list)
          ? container.list
          : Array.isArray(payload?.quality_vip)
            ? payload.quality_vip
            : Array.isArray(payload?.list)
              ? payload.list
              : [];
  const out = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const rawQuality = String(item.quality ?? item.quality_id ?? "").trim();
    const level = Number(item.level ?? 0);
    const id = normalizeQualityId(rawQuality) || LEVEL_TO_QUALITY[level] || "";
    if (!id) continue;

    const existsRaw = item.exists ?? item.is_exists ?? (Number(item.status ?? 1) === 1);
    const exists = existsRaw === true || Number(existsRaw) === 1;
    // obtainable：当前账号是否真的能拿到（服务端已把免费/VIP/付费算进去）
    const obtainableRaw = item.obtainable ?? item.can_obtain;
    const obtainable = obtainableRaw === undefined ? exists : obtainableRaw === true || Number(obtainableRaw) === 1;
    const needVip = Boolean(item.need_vip ?? item.needVip ?? false);

    out.push({
      id,
      label: QUALITY_BY_ID[id]?.label ?? id,
      exists,
      obtainable,
      size: pickNumber(item.size, item.filesize, item.file_size),
      sizeText: typeof item.size_text === "string" ? item.size_text : "",
      bitrate: pickNumber(item.bitrate),
      ext: normalizeExt(item.extname ?? item.ext ?? "", ""),
      level,
      // 该音质专属文件 hash，取流时必须用它
      hash: pickString(item.hash, item.hash_std),
      needVip,
      reason: pickString(item.msg, ""),
      payType: Number(item.pay_type ?? item.payType ?? -1),
    });
  }
  return out.sort((a, b) => (QUALITY_RANK[b.id] ?? 0) - (QUALITY_RANK[a.id] ?? 0));
}

function normalizeQualityId(raw) {
  if (!raw) return "";
  const key = raw.toLowerCase();
  if (QUALITY_BY_ID[key]) return key;
  if (key === "dsd") return "high";
  if (key === "hires" || key === "hi_res") return "high";
  if (key === "lossless") return "flac";
  if (key === "sq") return "flac";
  if (key === "hq") return "320";
  if (key === "sd") return "128";
  if (/^\d+$/.test(key)) {
    const n = Number(key);
    if (n >= 300) return "320";
    if (n > 0) return "128";
  }
  return "";
}

/**
 * 优先音质顺序：保留用户启用的档位集合，但**强制按音质高低排序**。
 *
 * 这一条是"只能下到 SQ"的根因修复：旧配置把 flac 排在 high 前面，
 * 一旦 flac 取流成功就直接返回，Hi-Res 永远不会被尝试。
 * 现在顺序只表达"启用哪些档位"，实际尝试顺序由 rank 决定。
 */
export function normalizePriority(priority) {
  const list = Array.isArray(priority) ? priority.filter((q) => QUALITY_BY_ID[q]) : [];
  const unique = [...new Set(list)];
  if (!unique.length) return [...QUALITY_DESC];
  return unique.sort((a, b) => (QUALITY_RANK[b] ?? 0) - (QUALITY_RANK[a] ?? 0));
}
