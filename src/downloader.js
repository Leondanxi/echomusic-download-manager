/**
 * 下载管理器。
 *
 * 宿主约束（已由主进程源码确认）：
 * - 全局并发 3，单插件并发 2，超出的任务不是排队而是抛 QUEUE_FULL；
 * - 全局队列 100、单插件 50，超额同样抛错。
 * 因此这里自建队列，最多同时发起 2 个 ctx.net.download，其余在本地排队。
 *
 * 另有两条业务规则：
 * - 指纹已存在时先校验文件有效性，有效则跳过，无效则标记并重下；
 * - 同名文件按设置走 rename / replace / skip。
 */

import { FORMAT_BY_ID, QUALITY_BY_ID, QUALITY_RANK } from "./constants.js";
import { buildRelativePath } from "./naming.js";
import { verifyFile, VERIFY_REASON_TEXT } from "./verify.js";
import { isRetryable, messageOf, shortId, sleep } from "./util.js";
import { fingerprintOf } from "./fingerprint.js";

const MAX_CONCURRENT = 2; // 硬上限，不能超过宿主允许的每 owner 2 个
const MAX_QUEUE = 40; // 留出余量，避免触及宿主 50 的上限

export class DownloadManager {
  constructor({ ctx, store, resolver, transcoder, directories, observer, getSettings }) {
    this.ctx = ctx;
    this.store = store;
    this.resolver = resolver;
    this.transcoder = transcoder;
    this.directories = directories;
    this.observer = observer ?? null;
    this.getSettings = getSettings;

    this.jobs = new Map();
    this.order = [];
    this.backlog = []; // 待投递的批量歌曲（超出本地队列容量时暂存，完成后自动续投）
    this.active = 0;
    this.listeners = new Set();
    this.emitTimer = null;
    this.pumping = false;
    this.stopped = false;
  }

  // ---------- 对外接口 ----------

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  snapshot() {
    return this.order.map((id) => this.jobs.get(id)).filter(Boolean).map(publicJob);
  }

  stats() {
    let queued = 0;
    let active = 0;
    let completed = 0;
    let failed = 0;
    for (const job of this.jobs.values()) {
      if (job.status === "queued") queued += 1;
      else if (["resolving", "downloading", "transcoding"].includes(job.status)) active += 1;
      else if (job.status === "completed") completed += 1;
      else if (job.status === "failed") failed += 1;
    }
    return { queued, active, completed, failed, total: this.jobs.size };
  }

  /** 入队，返回 job。重复入队同一指纹会复用在途任务 */
  enqueue(song, options = {}) {
    const fp = fingerprintOf(song);
    if (!fp) return null;
    const wantedQuality = options.quality || "";
    // 去重键是「指纹 + 目标音质」：同一首歌的不同音质是彼此独立的任务，
    // 只按指纹去重会把后两个音质当成重复任务吞掉，表现就是"只能一个接一个下"。
    const existing = [...this.jobs.values()].find(
      (j) =>
        j.fp === fp &&
        (j.qualityHint || "") === wantedQuality &&
        ["queued", "resolving", "downloading", "transcoding"].includes(j.status),
    );
    if (existing) return existing;

    if (this.pendingCount() >= MAX_QUEUE) {
      throw new Error("本地队列已满，请等待当前任务完成");
    }

    const job = {
      id: shortId("dl"),
      fp,
      song: normalizeSong(song),
      title: song.title || song.name || "未知歌曲",
      artist: song.artist || "未知歌手",
      album: song.album || song.albumName || "",
      duration: Number(song.duration ?? 0),
      status: "queued",
      progress: 0,
      received: 0,
      total: 0,
      speed: 0,
      eta: 0,
      quality: "",
      ext: "",
      relPath: "",
      bytes: 0,
      error: "",
      warning: "",
      source: options.source === "auto" ? "auto" : "manual",
      qualityHint: options.quality || "",
      directoryId: options.directoryId || "",
      repair: Boolean(options.repair),
      createdAt: Date.now(),
      finishedAt: 0,
      abort: new AbortController(),
      task: null,
      unsubscribe: null,
    };
    this.jobs.set(job.id, job);
    this.order.unshift(job.id);
    // 只保留最近 200 条内存记录
    if (this.order.length > 200) {
      const dropped = this.order.splice(200);
      for (const id of dropped) {
        const old = this.jobs.get(id);
        if (old && !["queued", "resolving", "downloading", "transcoding"].includes(old.status)) {
          this.jobs.delete(id);
        }
      }
    }
    this.scheduleEmit();
    this.pump();
    return job;
  }

  enqueueMany(songs, options = {}) {
    const created = [];
    let queuedLater = 0;
    for (const song of songs) {
      // 超出本地容量时不阻塞：放进待投递队列，任务完成后自动续投
      if (this.pendingCount() >= MAX_QUEUE - 1) {
        this.backlog.push({ song, options });
        queuedLater += 1;
        continue;
      }
      try {
        const job = this.enqueue(song, options);
        if (job) created.push(job);
      } catch (error) {
        console.warn("[echo-download] 入队失败", error?.message || error);
      }
    }
    if (queuedLater) this.scheduleEmit();
    return { created, queuedLater, total: songs.length };
  }

  /** 把待投递队列补进本地队列 */
  replenish() {
    if (this.stopped) return;
    while (this.backlog.length && this.pendingCount() < MAX_QUEUE - 1) {
      const next = this.backlog.shift();
      try {
        this.enqueue(next.song, next.options);
      } catch {
        /* 单首失败不影响后续 */
      }
    }
  }

  backlogSize() {
    return this.backlog.length;
  }

  cancel(id) {
    const job = this.jobs.get(id);
    if (!job) return false;
    if (job.status === "queued") {
      job.status = "canceled";
      job.finishedAt = Date.now();
      job.abort.abort();
      this.scheduleEmit();
      return true;
    }
    if (["resolving", "downloading", "transcoding"].includes(job.status)) {
      job.abort.abort();
      if (job.task) {
        Promise.resolve(job.task.cancel?.()).catch(() => {});
      }
      if (job.status === "transcoding") this.transcoder.kill(job.id).catch(() => {});
      return true;
    }
    return false;
  }

  retry(id) {
    const job = this.jobs.get(id);
    if (!job || !["failed", "canceled", "skipped"].includes(job.status)) return false;
    job.status = "queued";
    job.error = "";
    job.progress = 0;
    job.received = 0;
    job.total = 0;
    job.speed = 0;
    job.eta = 0;
    job.abort = new AbortController();
    job.finishedAt = 0;
    this.scheduleEmit();
    this.pump();
    return true;
  }

  remove(id) {
    const job = this.jobs.get(id);
    if (!job) return false;
    if (["resolving", "downloading", "transcoding", "queued"].includes(job.status)) return false;
    this.jobs.delete(id);
    this.order = this.order.filter((x) => x !== id);
    this.scheduleEmit();
    return true;
  }

  clearFinished() {
    for (const [id, job] of [...this.jobs.entries()]) {
      if (["completed", "failed", "canceled", "skipped"].includes(job.status)) {
        this.jobs.delete(id);
      }
    }
    this.order = this.order.filter((id) => this.jobs.has(id));
    this.scheduleEmit();
  }

  async stop() {
    this.stopped = true;
    this.backlog.length = 0;
    for (const job of this.jobs.values()) {
      if (["queued", "resolving", "downloading", "transcoding"].includes(job.status)) {
        this.cancel(job.id);
      }
    }
    await this.transcoder.killAll();
    if (this.emitTimer) {
      clearTimeout(this.emitTimer);
      this.emitTimer = null;
    }
    this.listeners.clear();
  }

  // ---------- 调度 ----------

  pendingCount() {
    let n = 0;
    for (const job of this.jobs.values()) {
      if (["queued", "resolving", "downloading", "transcoding"].includes(job.status)) n += 1;
    }
    return n;
  }

  async pump() {
    if (this.pumping || this.stopped) return;
    this.pumping = true;
    try {
      while (this.active < MAX_CONCURRENT) {
        const next = [...this.jobs.values()]
          .filter((j) => j.status === "queued" && !j.abort.signal.aborted)
          .sort((a, b) => a.createdAt - b.createdAt)[0];
        if (!next) break;
        this.active += 1;
        this.run(next)
          .catch((error) => {
            console.error("[echo-download] 任务异常", error);
          })
          .finally(() => {
            this.active -= 1;
            this.scheduleEmit();
            this.pump();
          });
      }
    } finally {
      this.pumping = false;
    }
  }

  async run(job) {
    const settings = this.getSettings();
    const signal = job.abort.signal;
    let taskHandle = null;
    try {
      job.status = "resolving";
      this.scheduleEmit();

      // 1) 去重 + 有效性校验
      const existing = await this.evaluateExisting(job, settings);
      if (existing.skip) {
        job.status = "skipped";
        job.relPath = existing.relPath || "";
        job.quality = existing.quality || "";
        job.bytes = existing.bytes || 0;
        job.finishedAt = Date.now();
        return;
      }
      if (existing.repair) job.repair = true;

      // 2) 目录
      const dir = await this.directories.resolveTarget(job.directoryId || settings.lastDirectoryId);
      if (!dir) {
        const error = new Error("尚未授权下载目录，请先选择保存位置");
        error.code = "NO_DIRECTORY";
        throw error;
      }
      job.directoryId = dir.id;

      // 3) 音源
      const source = await this.resolver.pickSource(job.song, {
        priority: settings.priority,
        pinned: job.qualityHint,
      });
      if (signal.aborted) throw Object.assign(new Error("已取消"), { code: "ABORTED" });

      // 自动模式下，可用音质低于用户设定的门槛就跳过，避免把低质文件写进库
      if (job.source === "auto" && settings.autoMinQuality) {
        const minRank = QUALITY_RANK[settings.autoMinQuality] ?? 0;
        const actualRank = QUALITY_RANK[source.quality] ?? 0;
        if (actualRank < minRank) {
          job.status = "skipped";
          job.warning = `可用音质为「${QUALITY_BY_ID[source.quality]?.label ?? source.quality}」，低于自动下载门槛`;
          job.finishedAt = Date.now();
          return;
        }
      }
      job.quality = source.quality;
      job.total = source.size || 0;

      // 4) 目标路径与格式
      const formatId = settings.outputFormat || "native";
      const fmt = FORMAT_BY_ID[formatId] || FORMAT_BY_ID.native;
      const willTranscode =
        fmt.needsFfmpeg &&
        this.transcoder.needsTranscode(formatId, source.ext) &&
        this.transcoder.available;
      const downloadExt = source.ext;
      const finalExt = willTranscode ? fmt.ext : downloadExt;
      const qualityLabel = QUALITY_BY_ID[source.quality]?.label || "";
      const relPath = buildRelativePath(job.song, {
        nameTemplate: settings.nameTemplate,
        folderTemplate: settings.folderTemplate,
        ext: downloadExt,
        qualityId: source.quality,
        qualityLabel,
      });
      job.relPath = relPath;
      job.ext = finalExt;

      // 5) 接管磁盘上已有的同音质文件
      //    典型场景：之前在列表里"只移除索引（没勾删除文件）"，或用户自己把文件放回原位。
      //    这时索引里没有记录，但目标文件就在那里——直接校验并接管，
      //    否则会因为同名冲突再下一份 "(1)" 副本，既浪费流量又不是用户要的结果。
      //
      //    关键约束：默认命名模板不含音质，同一首歌的不同音质会落到**同一个路径**。
      //    所以不能只看"路径存在就接管"，必须用上游给出的体积做一致性校验，
      //    否则会把 Hi-Res 的文件误标成 flac。
      if (!this.store.getMany(job.fp).some((rec) => (rec.quality || "") === (job.quality || ""))) {
        const expectedSize = Number(source.size || 0);
        const adopted = await verifyFile(
          this.ctx,
          { directoryId: dir.id, relPath, bytes: 0, ext: downloadExt },
          { mode: "quick" },
        );
        const sizeMatches = expectedSize > 0 && Number(adopted.size ?? 0) === expectedSize;
        if (adopted.ok && sizeMatches) {
          await this.store.upsert({
            fp: job.fp,
            hash: job.song.hash,
            mixSongId: job.song.mixSongId,
            albumAudioId: job.song.albumAudioId,
            albumId: job.song.albumId,
            title: job.title,
            artist: job.artist,
            album: job.album,
            duration: job.duration,
            quality: job.quality,
            format: formatId,
            ext: downloadExt,
            directoryId: dir.id,
            relPath,
            bytes: adopted.size ?? 0,
            sourceBytes: adopted.size ?? 0,
            sha256: "",
            lyricPath: "",
            status: "completed",
            error: "",
            attempts: 0,
            createdAt: Date.now(),
            verifiedAt: Date.now(),
          });
          job.status = "skipped";
          job.relPath = relPath;
          job.bytes = adopted.size ?? 0;
          job.warning = "磁盘上已有该音质文件，已直接接管（未重复下载）";
          job.finishedAt = Date.now();
          console.info(`[echo-download] 接管已存在的同音质文件：${relPath}`);
          return;
        }
      }

      // 6) 下载
      job.status = "downloading";
      this.scheduleEmit();
      const result = await this.transfer(job, source, dir, relPath, signal, (handle) => {
        taskHandle = handle;
      });

      // 宿主在 await 窗口内被取消时不会抛错，这里必须复查
      if (signal.aborted) throw Object.assign(new Error("已取消"), { code: "ABORTED" });

      // conflict=skip 时 transfer 会以 skipped 返回，而不是假装失败
      if (result?.skipped) {
        job.status = "skipped";
        job.warning = "目标文件已存在，按设置跳过";
        job.finishedAt = Date.now();
        return;
      }

      // 同名文件触发 rename 时，真实落盘路径在 result.file 里，不能用请求路径
      const actualRel = result?.file?.relativePath || relPath;
      if (actualRel !== relPath) {
        console.info(`[echo-download] 同名文件已存在，实际保存为 ${actualRel}`);
      }

      job.received = Number(result.bytes ?? 0) || job.received;
      job.bytes = job.received;
      job.progress = 1;

      // 6) 歌词
      let lyricPath = "";
      if (settings.saveLyric) {
        lyricPath = await this.writeLyric(job, dir, actualRel).catch(() => "");
      }

      // 7) 转码
      let finalRelPath = actualRel;
      let finalBytes = job.bytes;
      let finalSha = result.sha256 || "";
      let warning = "";
      if (willTranscode) {
        if (signal.aborted) throw Object.assign(new Error("已取消"), { code: "ABORTED" });
        job.status = "transcoding";
        job.progress = 0;
        job.speed = 0;
        job.eta = 0;
        this.scheduleEmit();
        try {
          const inputPath = this.directories.absolutePathOf(dir, actualRel);
          const outRel = actualRel.replace(/\.[^./]+$/, `.${fmt.ext}`);
          const outputPath = this.directories.absolutePathOf(dir, outRel);
          // 先清掉可能残留的旧输出，否则轮询会看到"稳定的旧文件"而误判成功
          try {
            await this.ctx.fs.deleteFile({
              kind: "directory-file",
              directoryId: dir.id,
              relativePath: outRel,
            });
          } catch {
            /* 不存在即正常 */
          }
          const converted = await this.transcoder.convert({
            jobId: job.id,
            inputPath,
            outputPath,
            formatId,
            signal,
            onProgress: (percent, detail) => {
              job.progress = percent ?? 0;
              job.warning = detail || "";
              this.scheduleEmit();
            },
          });
          finalRelPath = outRel;
          finalBytes = converted.size || finalBytes;
          // 转码产物的哈希与源文件不同，入库时必须清空，否则深度校验永远失败
          finalSha = "";
          if (!settings.keepSourceAfterTranscode && outRel !== actualRel) {
            try {
              await this.ctx.fs.deleteFile({
                kind: "directory-file",
                directoryId: dir.id,
                relativePath: actualRel,
              });
            } catch {
              warning = "源文件删除失败，已同时保留原始文件";
            }
          }
        } catch (error) {
          if (error?.code === "ABORTED" || signal.aborted) throw error;
          warning = `${messageOf(error)}（已保留原始格式）`;
        }
      }

      if (signal.aborted) throw Object.assign(new Error("已取消"), { code: "ABORTED" });

      // 8) 入库
      await this.store.upsert({
        fp: job.fp,
        hash: job.song.hash,
        mixSongId: job.song.mixSongId,
        albumAudioId: job.song.albumAudioId,
        albumId: job.song.albumId,
        title: job.title,
        artist: job.artist,
        album: job.album,
        duration: job.duration,
        quality: job.quality,
        format: formatId,
        ext: finalRelPath.split(".").pop(),
        directoryId: dir.id,
        relPath: finalRelPath,
        bytes: finalBytes,
        sourceBytes: job.bytes,
        sha256: finalSha,
        lyricPath,
        status: "completed",
        error: "",
        attempts: 0,
        createdAt: Date.now(),
        verifiedAt: Date.now(),
      });

      job.relPath = finalRelPath;
      job.ext = finalRelPath.split(".").pop();
      job.bytes = finalBytes;
      job.warning = warning;
      job.status = "completed";
      job.progress = 1;
      job.eta = 0;
      job.speed = 0;
      job.finishedAt = Date.now();
    } catch (error) {
      const aborted = error?.code === "ABORTED" || signal.aborted || error?.name === "AbortError";
      job.status = aborted ? "canceled" : "failed";
      job.error = aborted ? "" : messageOf(error);
      // 取源失败时补一条来自播放链路的诊断：播放器能拿到而下载拿不到，说明是请求侧问题
      if (!aborted && error?.code === "NO_SOURCE" && this.observer) {
        try {
          const observed = this.observer.bestQualityFor(job.song.hash);
          if (observed) {
            job.error += `｜播放器此前获取到「${observed}」，可先播放该曲目再重试下载`;
          }
        } catch {
          /* 诊断失败忽略 */
        }
      }
      job.finishedAt = Date.now();
      job.speed = 0;
      job.eta = 0;
      if (!aborted) console.warn("[echo-download] 下载失败", job.title, error);
    } finally {
      if (taskHandle) {
        try {
          job.unsubscribe?.();
        } catch {
          /* 忽略 */
        }
      }
      job.task = null;
      job.unsubscribe = null;
      this.replenish();
      this.scheduleEmit();
    }
  }

  /**
   * 已下载判断（支持同一首歌多音质并存）。
   *
   * - 用户明确指定了音质：只有"该音质"已存在且文件有效才跳过；
   *   没有该音质记录、或文件已失效 → 继续下载（旧音质文件保留，新文件按 rename 自动加序号）。
   * - 自动模式：取已记录的最高音质校验一次，有效即跳过。
   */
  async evaluateExisting(job, settings) {
    const records = this.store.getMany(job.fp);
    if (!records.length) return { skip: false };

    const check = async (rec) => {
      const verdict = await verifyFile(
        this.ctx,
        {
          directoryId: rec.directoryId,
          relPath: rec.relPath,
          bytes: rec.bytes,
          ext: rec.ext,
          sha256: rec.sha256,
        },
        { mode: settings.verifyMode },
      );
      if (verdict.ok) {
        if (rec.status !== "completed") {
          this.store.setStatus(job.fp, rec.quality, "completed").catch(() => {});
        }
        return { skip: true, relPath: rec.relPath, quality: rec.quality, bytes: verdict.size ?? rec.bytes };
      }
      const reason = VERIFY_REASON_TEXT[verdict.reason] || "文件校验未通过";
      await this.store.setStatus(job.fp, rec.quality, "invalid", { error: reason }).catch(() => {});
      console.info(`[echo-download] 索引命中但文件失效（${reason}），将重新下载：${job.title} [${rec.quality}]`);
      return null;
    };

    if (job.qualityHint) {
      const same = records.filter((rec) => rec.quality === String(job.qualityHint));
      for (const rec of same) {
        const hit = await check(rec);
        if (hit) return hit;
      }
      // 该音质没有可用文件 → 下载；已有同音质但失效时标记为修复
      return { skip: false, repair: same.length > 0 };
    }

    const sorted = [...records].sort((a, b) => (QUALITY_RANK[b.quality] ?? 0) - (QUALITY_RANK[a.quality] ?? 0));
    for (const rec of sorted) {
      const hit = await check(rec);
      if (hit) return hit;
    }
    return { skip: false, repair: true };
  }

  /** 实际传输：多 URL 轮换 + 指数退避重试 */
  async transfer(job, source, dir, relPath, signal, onHandle) {
    const settings = this.getSettings();
    const urls = source.urls?.length ? source.urls : [];
    if (!urls.length) throw Object.assign(new Error("没有可用下载地址"), { code: "NO_SOURCE" });
    const maxRetries = Math.max(0, Number(settings.maxRetries ?? 3));
    const conflict = settings.conflict === "skip" ? "fail" : settings.conflict || "rename";
    const skipOnExists = settings.conflict === "skip";
    let lastError = null;
    let queueWaitMs = 0;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      if (signal.aborted) throw Object.assign(new Error("已取消"), { code: "ABORTED" });
      const url = urls[Math.min(attempt, urls.length - 1)];
      let task = null;
      let watchdog = null;
      let stalled = false;
      try {
        task = await this.ctx.net.download({
          url,
          target: { directoryId: dir.id, relativePath: relPath },
          name: job.title,
          sourceKey: job.fp,
          // 不传 idempotencyKey：宿主会按它复用旧任务记录，
          // 文件被用户删掉后重下会直接抛 FILE_MISSING「已下载的文件不存在」，
          // 根本走不到重新下载。去重由插件自己的指纹索引负责。
          ...(source.size ? { expectedBytes: source.size } : {}),
          conflict,
          resume: true,
          // 宿主默认 30s/60s 太长，下载直链卡住时用户会以为死机
          connectTimeoutMs: 12000,
          idleTimeoutMs: 20000,
        });
        onHandle(task);
        job.task = task;

        let lastBytes = -1;
        let lastChangeAt = Date.now();
        watchdog = setInterval(() => {
          if (job.received > lastBytes) {
            lastBytes = job.received;
            lastChangeAt = Date.now();
            return;
          }
          // 45 秒没有任何字节增长：主动取消，交给外层退避重试
          if (!stalled && Date.now() - lastChangeAt > 45000 && job.status === "downloading") {
            stalled = true;
            job.warning = "下载停滞，正在重试";
            try {
              task?.cancel?.();
            } catch {
              /* 忽略 */
            }
          }
        }, 2500);

        job.unsubscribe = task.subscribe((snap) => {
          job.status = "downloading";
          job.received = Number(snap.receivedBytes ?? 0);
          job.total = Number(snap.totalBytes ?? 0) || source.size || 0;
          job.speed = Number(snap.bytesPerSecond ?? 0);
          job.eta = Number(snap.remainingSeconds ?? 0);
          job.progress = job.total > 0 ? Math.min(1, job.received / job.total) : 0;
          if (snap.totalBytes === undefined) job.progress = 0;
          this.scheduleEmit();
        });
        const result = await this.awaitWithAbort(task, signal);
        job.unsubscribe?.();
        job.unsubscribe = null;
        return {
          ...result,
          bytes: Number(result?.bytes ?? 0) || job.received,
        };
      } catch (error) {
        try {
          job.unsubscribe?.();
        } catch {
          /* 忽略 */
        }
        job.unsubscribe = null;
        job.task = null;

        // 用户主动取消
        if (signal.aborted) throw error;

        // 目标已存在且设置为跳过：这是正常终态，不是失败
        if (skipOnExists && (error?.code === "FILE_EXISTS" || /FILE_EXISTS|已存在/.test(String(error?.message || "")))) {
          return { skipped: true };
        }

        // 看门狗取消导致的 ABORTED 不是用户取消，按可重试的停滞处理
        if (stalled) {
          lastError = Object.assign(new Error("下载停滞超过 45 秒"), { code: "STALL_TIMEOUT" });
          job.warning = `下载停滞，正在第 ${attempt + 1} 次重试`;
          this.scheduleEmit();
          await sleep(Math.min(6000, 800 * 2 ** attempt), signal);
          continue;
        }
        if (error?.code === "ABORTED") throw error;

        lastError = error;

        // 队列满不是真失败：等待后重试，但必须有总预算，否则会无限占用并发槽
        if (error?.code === "QUEUE_FULL") {
          queueWaitMs += 1500;
          if (queueWaitMs > 120000) {
            throw Object.assign(new Error("宿主下载队列持续繁忙，请稍后重试"), { code: "QUEUE_FULL_TIMEOUT" });
          }
          job.warning = "宿主下载队列繁忙，正在排队";
          this.scheduleEmit();
          await sleep(1500 + Math.random() * 1000, signal);
          attempt -= 1;
          continue;
        }
        if (!isRetryable(error)) throw error;
        if (attempt < maxRetries) {
          const backoff = Math.min(8000, 600 * 2 ** attempt);
          job.warning = `第 ${attempt + 1} 次尝试失败：${messageOf(error)}，${Math.round(backoff / 1000)} 秒后重试`;
          this.scheduleEmit();
          await sleep(backoff, signal);
        }
      } finally {
        if (watchdog) clearInterval(watchdog);
      }
    }
    throw lastError ?? new Error("下载失败");
  }

  /**
   * 等待下载结束，同时让取消动作真正生效。
   * 宿主 wait() 是否响应 signal 在不同版本上不一致，这里用 race 兜底：
   * 取消时主动 cancel 任务并立即结束等待。
   */
  async awaitWithAbort(task, signal) {
    if (signal.aborted) {
      try {
        await task.cancel?.();
      } catch {
        /* 忽略 */
      }
      throw Object.assign(new Error("已取消"), { code: "ABORTED" });
    }
    let onAbort = null;
    const abortPromise = new Promise((_, reject) => {
      onAbort = () => {
        try {
          // cancel 可能是 async，返回值是 rejected promise，try/catch 抓不到，必须单独接住
          Promise.resolve(task.cancel?.()).catch(() => {});
        } catch {
          /* 同步抛错同样忽略 */
        }
        reject(Object.assign(new Error("已取消"), { code: "ABORTED" }));
      };
      signal.addEventListener("abort", onAbort, { once: true });
    });
    // race 只有一个赢家，输掉的一方必须自带处理器，否则会产生 unhandledRejection
    abortPromise.catch(() => {});
    try {
      return await Promise.race([task.wait(), abortPromise]);
    } finally {
      if (onAbort) signal.removeEventListener("abort", onAbort);
    }
  }

  /** 写同名 .lrc */
  async writeLyric(job, dir, relPath) {
    const text = await this.resolver.fetchLyric(job.song);
    if (!text) return "";
    const lrcRel = `${relPath.replace(/\.[^./]+$/, "")}.lrc`;
    const res = await this.ctx.fs.writeFile(
      { kind: "directory-file", directoryId: dir.id, relativePath: lrcRel },
      new TextEncoder().encode(text),
      { overwrite: true },
    );
    return res?.ok ? lrcRel : "";
  }

  scheduleEmit() {
    if (this.emitTimer) return;
    this.emitTimer = setTimeout(() => {
      this.emitTimer = null;
      const snapshot = this.snapshot();
      for (const listener of this.listeners) {
        try {
          listener(snapshot, this.stats());
        } catch (error) {
          console.warn("[echo-download] 订阅者异常", error);
        }
      }
    }, 180);
  }
}

function publicJob(job) {
  return {
    id: job.id,
    fp: job.fp,
    title: job.title,
    artist: job.artist,
    album: job.album,
    duration: job.duration,
    status: job.status,
    progress: job.progress,
    received: job.received,
    total: job.total,
    speed: job.speed,
    eta: job.eta,
    quality: job.quality,
    ext: job.ext,
    relPath: job.relPath,
    bytes: job.bytes,
    error: job.error,
    warning: job.warning,
    source: job.source,
    repair: job.repair,
    createdAt: job.createdAt,
    finishedAt: job.finishedAt,
  };
}

function normalizeSong(song) {
  return {
    hash: (song.hash || "").toLowerCase(),
    mixSongId: song.mixSongId ?? null,
    albumAudioId: song.albumAudioId ?? null,
    albumId: song.albumId ?? null,
    title: song.title || song.name || "",
    artist: song.artist || "",
    album: song.album || song.albumName || "",
    duration: Number(song.duration ?? 0),
  };
}

export { MAX_CONCURRENT, MAX_QUEUE, QUALITY_RANK };
