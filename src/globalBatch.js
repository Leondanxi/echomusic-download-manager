/**
 * 全局歌曲批量下载（1.1.1 重做：控件直接做在歌曲列表 / 播放队列里）。
 *
 * 一、浏览页（首页 / 每日推荐 / 探索发现 / 搜索 / 歌手 / 专辑 …）的每个歌曲列表：
 *   - 列表容器顶部右侧常驻一个小按钮「批量下载」；点击前不改列表任何内容。
 *   - 点击后，列表上方（左上角起）出现工具条：三态全选框（空 / 对钩 / 方块）
 *     + 「批量下载」按钮旁新出现的高亮「下载」按钮 + 已选计数；每行前出现复选框。
 *   - 全选范围 = 这个列表 SongList 的 props.songs 全量（虚拟列表滚出屏幕的也算）。
 *   - 点「下载」→ 现有批量下载弹窗（音质/目录/确认；默认音质=上次选择、默认目录=上次选择）。
 *
 * 二、播放队列（当前播放列表）：
 *   - 队列头部注入一个 28px 图标按钮（无文字、无开关样式），与宿主其它图标按钮同尺寸；
 *     单点点击进入/退出批量模式。进入后队列列表上方出现同一套全选/下载条，
 *     队列行前出现复选框；全选范围 = 整条队列。
 *   - 队列行右键（contextmenu，随系统主次键自适应：左手鼠标主键也能触发）→「下载这首歌」。
 *
 * 所有注入控件的配色都取宿主主题变量（--text-main / --border-light / --surface-elevated-base /
 * --color-primary 等，缺省回退 currentColor 半透明），深浅色主题自动适配。
 *
 * 缩进不靠会被宿主重渲染冲掉的 class：CSS 用 [data-song-id]:has(> .edm-pick) 绑复选框存在。
 */

import { collectInstanceSongs, collectQueueEntries, collectSongListEntries } from "./batch.js";
import { extractSearchItems, normalizeCandidate } from "./match.js";

const PICK_ATTR = "data-edm-pick";
const CHECK_SVG =
  '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 4.8"/></svg>';
const DASH_SVG =
  '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 8h8"/></svg>';
/** 队列头部批量下载图标（无文字，单点点击切换批量模式） */
const QUEUE_TOGGLE_SVG =
  '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M3.2 6.2l1.6 1.6 2.8-3"/><path d="M10.2 6.6h6.4"/>' +
  '<path d="M3.2 13.4l1.6 1.6 2.8-3"/><path d="M10.2 13.8h6.4"/></svg>';

const SEL_BROWSE_ROW = ".song-list-row[data-song-id]";
const SEL_QUEUE_ROW = ".queue-row[data-song-id]";

export class GlobalBatchOps {
  constructor({ ctx, ui, actions }) {
    this.ctx = ctx;
    this.ui = ui;
    this.actions = actions;
    this.observer = null;
    this.timer = null;
    this.offRoute = null;
    /** 当前批量会话：{kind:"list"|"queue", container, songs, songsById, scopeIds, selected, ...} */
    this.session = null;
    /** 每个列表容器对应的注入工具条 */
    this.heads = new Map();
    this.busy = false;
    this.menu = null;
    this.menuSong = null;
    this.toggleEl = null;
    this.handlers = {};
  }

  start() {
    if (this.observer || typeof MutationObserver === "undefined") return false;
    this.observer = new MutationObserver(() => this.schedule());
    this.observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    this.handlers.onContextMenu = (e) => this.onContextMenu(e);
    this.handlers.onDocPointer = (e) => this.onDocPointer(e);
    this.handlers.onKey = (e) => {
      if (e.key === "Escape") this.closeQueueMenu();
    };
    document.addEventListener("contextmenu", this.handlers.onContextMenu, true);
    document.addEventListener("pointerdown", this.handlers.onDocPointer, true);
    document.addEventListener("keydown", this.handlers.onKey, true);
    try {
      const off = this.ctx.router?.afterEach?.(() => this.onRouteChange());
      if (typeof off === "function") this.offRoute = off;
    } catch {
      /* 忽略 */
    }
    this.schedule();
    return true;
  }

  stop() {
    try {
      this.observer?.disconnect();
    } catch {
      /* 忽略 */
    }
    this.observer = null;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    try {
      this.offRoute?.();
    } catch {
      /* 忽略 */
    }
    this.offRoute = null;
    if (this.handlers.onContextMenu) document.removeEventListener("contextmenu", this.handlers.onContextMenu, true);
    if (this.handlers.onDocPointer) document.removeEventListener("pointerdown", this.handlers.onDocPointer, true);
    if (this.handlers.onKey) document.removeEventListener("keydown", this.handlers.onKey, true);
    this.handlers = {};
    this.removeInjected();
    this.menu?.remove();
    this.menu = null;
    this.session = null;
    this.toggleEl = null;
  }

  removeInjected() {
    for (const el of document.querySelectorAll(`[${PICK_ATTR}]`)) el.remove();
    for (const row of document.querySelectorAll(".edm-pick-row")) row.classList.remove("edm-pick-row");
    for (const head of this.heads.values()) head.remove();
    this.heads.clear();
    for (const el of document.querySelectorAll(".edm-list-head, .edm-queue-bar, .edm-queue-toggle")) el.remove();
    document.body?.classList?.remove("edm-batch-on");
  }

  schedule() {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      try {
        this.scan();
      } catch (error) {
        console.warn("[echo-download] 全局批量扫描失败", error?.message || error);
      }
    }, 90);
  }

  onRouteChange() {
    this.exitSession();
    this.closeQueueMenu();
    this.schedule();
  }

  // ================= 列表头部工具条 =================

  /**
   * 给每个正在显示的歌曲列表注入/维护头部工具条。
   * 未进入批量时只显示一个「批量下载」小按钮（绝对定位在列表右上，不占布局高度）；
   * 进入批量后展开为列表上方的完整工具条（全选框在左 + 批量下载 + 高亮下载 + 计数）。
   */
  ensureListHeads() {
    let entries = [];
    try {
      entries = collectSongListEntries(this.ctx);
    } catch {
      entries = [];
    }
    const entryByEl = new Map(entries.map((it) => [it.el, it]));

    // 文本里的 `.song-list-container`：即使组件树映射拿不到，也保留容器以便兜底
    const containers = [...document.querySelectorAll(".song-list-container")];
    const alive = new Set();

    for (const container of containers) {
      if (container.closest?.(".batch-drawer")) continue;
      const hasRows = Boolean(container.querySelector(`${SEL_BROWSE_ROW}, [data-song-row][data-song-id]`));
      if (!hasRows) continue;
      alive.add(container);

      let head = this.heads.get(container);
      if (!head) {
        head = this.createHead(container);
        this.heads.set(container, head);
      }
      // 组件映射可能在行渲染之后才拿到；每次把 songs 更新到对应的 head 上
      const entry = entryByEl.get(container);
      if (entry?.songs?.length) head.__songs = entry.songs;
      const active = this.session?.kind === "list" && this.session.container === container;
      head.classList.toggle("on", active);
    }

    for (const [container, head] of [...this.heads.entries()]) {
      if (alive.has(container) && container.isConnected) continue;
      head.remove();
      this.heads.delete(container);
      if (this.session?.kind === "list" && this.session.container === container) this.exitSession();
    }
  }

  createHead(container) {
    const head = document.createElement("div");
    head.className = "edm-list-head";
    head.setAttribute("data-edm-head", "1");
    const controls = document.createElement("div");
    controls.className = "edm-list-controls";
    controls.innerHTML =
      '<button type="button" class="edm-all-box" data-act="all" role="checkbox" aria-checked="false" aria-label="全选"></button>' +
      '<button type="button" class="edm-btn edm-list-batch-btn" data-act="toggle">批量下载</button>' +
      '<button type="button" class="edm-btn primary edm-global-dl" data-act="download" disabled>下载</button>' +
      '<span class="edm-batch-count"></span>';
    head.appendChild(controls);

    controls.addEventListener("click", (e) => {
      const btn = e.target?.closest?.("[data-act]");
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const act = btn.getAttribute("data-act");
      if (act === "toggle") {
        if (this.session?.kind === "list" && this.session.container === container) this.exitSession();
        else this.enterList(container, head.__songs || []);
      } else if (act === "all") this.selectAll();
      else if (act === "download") void this.downloadSelected();
    });
    // 工具条上的点击不要冒泡到列表行/宿主容器
    controls.addEventListener("pointerdown", (e) => e.stopPropagation(), true);

    // 放进容器内部最前面：in-flow 时自动出现在列表上方，课件/列表滚动都不会被遮住
    if (container.firstChild) container.insertBefore(head, container.firstChild);
    else container.appendChild(head);
    return head;
  }

  // ================= 播放队列图标按钮 =================

  /**
   * 队列头部只放一个 28px 的图标按钮（无文字、无开关），单点点击进入/退出批量模式，
   * 与宿主 .queue-actions 里的其它图标按钮同尺寸，不会再挤占/遮挡它们。
   */
  ensureQueueToggle() {
    const host = document.querySelector(".queue-actions") || document.querySelector(".queue-header");
    if (!host) {
      this.toggleEl?.remove?.();
      this.toggleEl = null;
      return;
    }
    let btn = this.toggleEl && this.toggleEl.isConnected ? this.toggleEl : host.querySelector(".edm-queue-toggle");
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.className = "edm-queue-toggle";
      btn.setAttribute("aria-label", "批量下载");
      btn.setAttribute("aria-pressed", "false");
      btn.title = "批量下载";
      btn.innerHTML = QUEUE_TOGGLE_SVG;
      btn.addEventListener("pointerdown", (e) => e.stopPropagation());
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.session?.kind === "queue") this.exitSession();
        else this.enterQueue();
      });
      host.appendChild(btn);
    }
    this.toggleEl = btn;
    const on = this.session?.kind === "queue";
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  ensureQueueBar() {
    let bar = document.querySelector(".edm-queue-bar");
    const queueList =
      (this.session?.kind === "queue" && this.session.container?.isConnected ? this.session.container : null) || this.activeQueueList();
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "edm-queue-bar";
      bar.innerHTML =
        '<button type="button" class="edm-all-box" data-act="all" role="checkbox" aria-checked="false" aria-label="全选队列"></button>' +
        '<span class="edm-batch-count"></span>' +
        '<button type="button" class="edm-btn primary edm-global-dl" data-act="download" disabled>下载</button>' +
        '<button type="button" class="edm-bar-btn" data-act="exit">退出批量</button>';
      bar.addEventListener("click", (e) => {
        const btn = e.target?.closest?.("[data-act]");
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        const act = btn.getAttribute("data-act");
        if (act === "all") this.selectAll();
        else if (act === "download") void this.downloadSelected();
        else if (act === "exit") this.exitSession();
      });
      bar.addEventListener("pointerdown", (e) => e.stopPropagation(), true);
    }
    const anchor = queueList && queueList.parentElement ? queueList : null;
    if (anchor) {
      if (bar.parentElement !== anchor.parentElement || bar.nextSibling !== anchor) {
        anchor.parentElement.insertBefore(bar, anchor);
      }
    } else if (!bar.parentElement) {
      const header = document.querySelector(".queue-header");
      if (header) header.parentElement.insertBefore(bar, header.nextSibling);
    }
    return bar;
  }

  // ================= 会话：进入 / 退出 / 扫描 =================

  currentRoute() {
    try {
      const raw = this.ctx?.router?.currentRoute;
      const value = raw && typeof raw === "object" && "value" in raw ? raw.value : raw;
      return value && typeof value === "object" ? value : {};
    } catch {
      return {};
    }
  }

  /**
   * 专辑页兜底取歌：组件树拿不到 SongList 实例（宿主异步路由/Suspense/Tabs 插槽等）时，
   * 按路由里的专辑 id 调宿主酷狗专辑歌曲接口，把条目归一化成下载所需的 Song。
   * 行 id 以 DOM 的 data-song-id 为准（宿主 Song.id 对专辑条目取 audio_id），
   * 同时把 audioId / mixSongId / albumAudioId / hash 都登记为别名，保证勾选能对上。
   */
  async fetchRouteSongs(container) {
    const route = this.currentRoute();
    const name = String(route.name || "");
    const path = String(route.path || "");
    const routeId = String(route.params?.id ?? route.params?.albumId ?? "").trim();
    const isAlbum = name === "album-detail" || /(^|\/)album\//.test(path);
    if (!isAlbum || !routeId) return [];
    const api = this.ctx?.kugou?.album?.getAlbumSongs;
    if (typeof api !== "function") return [];
    const rows = [...container.querySelectorAll(SEL_BROWSE_ROW)];
    const rowIds = new Set(rows.map((r) => String(r.getAttribute("data-song-id") || "")).filter(Boolean));
    const rowByText = rows.map((r) => ({
      id: String(r.getAttribute("data-song-id") || ""),
      text: normalizeCandidateTitle(r.textContent || ""),
      used: false,
    }));
    const out = [];
    const seen = new Set();
    for (let page = 1; page <= 10; page += 1) {
      const res = await api(routeId, page, 30);
      const items = extractSearchItems(res);
      if (!items.length) break;
      for (const item of items) {
        const cand = normalizeCandidate(item);
        if (!cand || !cand.hash) continue;
        const aliases = [cand.audioId, cand.mixSongId, cand.albumAudioId, cand.songId, cand.hash]
          .map((v) => String(v ?? "").trim())
          .filter(Boolean);
        let id = aliases.find((a) => rowIds.has(a)) || "";
        if (!id) {
          // 行已渲染但 id 口径不同：按标题回匹配该行
          const title = normalizeCandidateTitle(cand.title);
          const hit = title ? rowByText.find((r) => !r.used && r.text && r.text.includes(title)) : null;
          if (hit) {
            id = hit.id;
            hit.used = true;
          }
        }
        if (!id) id = cand.audioId || cand.mixSongId || cand.albumAudioId || cand.hash;
        if (!id || seen.has(id)) continue;
        seen.add(id);
        out.push({
          id,
          hash: cand.hash,
          mixSongId: cand.mixSongId || cand.albumAudioId || "",
          albumAudioId: cand.albumAudioId || "",
          albumId: cand.albumId || "",
          audioId: cand.audioId || "",
          songId: cand.songId || "",
          title: cand.title,
          artist: cand.artist,
          album: cand.album,
          duration: cand.duration,
          cover: cand.cover || "",
          coverUrl: cand.coverUrl || "",
        });
      }
      if (items.length < 30) break;
    }
    return out;
  }

  async enterList(container, fallbackSongs) {
    const seq = (this.enterSeq = (this.enterSeq || 0) + 1);
    let songs = [];
    try {
      const entry = collectSongListEntries(this.ctx).find((it) => it.el === container);
      if (entry?.songs?.length) songs = entry.songs;
    } catch {
      /* 忽略 */
    }
    if (!songs.length && Array.isArray(fallbackSongs) && fallbackSongs.length) songs = fallbackSongs;
    if (!songs.length) {
      // 组件树里的所有歌曲 ∩ 容器里渲染出的 id
      const rendered = new Set([...container.querySelectorAll(SEL_BROWSE_ROW)].map((r) => String(r.getAttribute("data-song-id") || "")));
      try {
        const info = collectInstanceSongs(this.ctx);
        songs = [...rendered].map((id) => info.byId.get(id)).filter(Boolean);
      } catch {
        songs = [];
      }
    }
    if (!songs.length) {
      // 组件树拿不到（异步路由 / Tabs 插槽等）：按当前路由用宿主酷狗接口兜底
      try {
        songs = await this.fetchRouteSongs(container);
      } catch (error) {
        console.warn("[echo-download] 路由兜底取歌失败", error?.message || error);
        songs = [];
      }
      if (seq !== this.enterSeq || !container.isConnected) return;
    }
    this.exitSession();
    this.session = this.makeSession("list", container, songs);
    this.scan();
  }

  /**
   * 当前实际显示在队列抽屉里的那个 `.queue-list`。
   * 抽屉里的队列是分页滑动（多个 `.queue-slide` 同时挂载），必须只认当前可见的那一页：
   *   1) 有布局时按与 `.queue-slides` 的可视重叠宽度取最大者；
   *   2) 没布局（测试 / 尚未绘制）时按 `.queue-track` 的 translate3d 位移算出第几页。
   */
  activeQueueList() {
    const slides = document.querySelector(".queue-slides");
    const scope = slides || document;
    const lists = [...scope.querySelectorAll(".queue-list")];
    if (!lists.length) return null;
    if (!slides) return lists[0];

    const box = typeof slides.getBoundingClientRect === "function" ? slides.getBoundingClientRect() : null;
    if (box && box.width > 0) {
      let best = null;
      let bestScore = -1;
      for (const el of lists) {
        const r = typeof el.getBoundingClientRect === "function" ? el.getBoundingClientRect() : null;
        if (!r || r.width <= 0) continue;
        const overlap = Math.min(r.right, box.right) - Math.max(r.left, box.left);
        if (overlap > bestScore) {
          bestScore = overlap;
          best = el;
        }
      }
      if (best && bestScore > 0) return best;
    }

    const track = slides.querySelector(".queue-track");
    const transform = track?.style?.transform || "";
    const m = transform.match(/translate3d\(\s*calc\(\s*-\s*(-?\d+)\s*%/);
    let index = m ? Math.round(Math.abs(Number(m[1])) / 100) : 0;
    const slideEls = [...slides.querySelectorAll(".queue-slide")];
    if (!slideEls.length) return lists[0];
    if (!Number.isFinite(index) || index < 0 || index >= slideEls.length) index = 0;
    return slideEls[index]?.querySelector(".queue-list") || lists[0];
  }

  /**
   * 收集宿主所有播放队列（含歌曲对象）。
   * 首选宿主官方 `ctx.playlist`（内部直接读 Pinia 队列 store，不依赖组件树能否遍历到抽屉）：
   * `queues` 是全部队列快照，`getActiveQueue()` 是当前活动队列。
   * 再补上 Pinia store 原始字段与组件树实例，作为旧宿主 / 测试环境兜底。
   */
  collectQueueCandidates() {
    const out = [];
    const seen = new Set();
    const add = (queue) => {
      if (!queue || !Array.isArray(queue.songs) || !queue.songs.length) return;
      const key = queue.id != null ? String(queue.id) : `len:${queue.songs.length}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ id: key, songs: queue.songs });
    };
    const deref = (value) => {
      if (value && typeof value === "object" && "value" in value) return value.value;
      return value;
    };

    try {
      const api = this.ctx?.playlist;
      if (api) {
        const queues = deref(api.queues);
        if (Array.isArray(queues)) queues.forEach(add);
        add(deref(api.activeQueue));
        if (typeof api.getActiveQueue === "function") add(api.getActiveQueue());
        if (typeof api.getQueue === "function") {
          for (const id of [...seen]) {
            try {
              add(api.getQueue(id));
            } catch {
              /* 忽略单条读取失败 */
            }
          }
        }
      }
    } catch {
      /* 忽略 */
    }

    try {
      for (const name of ["player", "playlist"]) {
        const store = this.ctx?.stores?.[name];
        if (!store) continue;
        if (Array.isArray(store.playbackQueues)) store.playbackQueues.forEach(add);
        if (Array.isArray(store.recentPlaybackQueues)) store.recentPlaybackQueues.forEach(add);
        if (store.activeQueue) add(store.activeQueue);
        if (store.customPlaybackQueue) add(store.customPlaybackQueue);
        const curId = store.currentSourceQueueId;
        if (curId != null && typeof store.getQueueById === "function") add(store.getQueueById(curId));
      }
    } catch {
      /* 忽略 */
    }

    // 宿主官方 API 已给出队列时不必再遍历组件树（整树遍历较重，也避开宿主结构差异）
    if (out.length) return out;

    try {
      for (const entry of collectQueueEntries(this.ctx)) {
        if (entry?.songs?.length) add({ id: null, songs: entry.songs });
      }
    } catch {
      /* 忽略 */
    }

    try {
      const info = collectInstanceSongs(this.ctx);
      for (const it of info.lists || []) {
        if (it.kind === "queue" && it.songs?.length) add({ id: null, songs: it.songs });
      }
    } catch {
      /* 忽略 */
    }

    return out;
  }

  /**
   * 用当前激活队列列表里实际渲染出来的行 id，去匹配候选队列的歌单。
   * 多个 queue-slide 同时挂载时，只有当前可见页的队列会命中这些行。
   */
  pickQueueSongs(renderedIds) {
    const candidates = this.collectQueueCandidates();
    if (!candidates.length) return [];
    const rendered = [...renderedIds].filter(Boolean);
    if (!rendered.length) return [];
    const renderedSet = new Set(rendered);
    let best = null;
    let bestScore = 0;
    for (const cand of candidates) {
      const songs = cand.songs || [];
      const pos = new Map();
      let hits = 0;
      for (let i = 0; i < songs.length; i += 1) {
        const id = String(songs[i]?.id ?? "");
        if (!id) continue;
        if (!pos.has(id)) pos.set(id, i);
        if (renderedSet.has(id)) hits += 1;
      }
      if (!hits) continue;
      // 先看命中数量，再看渲染行是否按候选歌单的先后顺序出现（区分歌单相同但顺序不同的队列）
      let last = -1;
      let ordered = 0;
      for (const id of rendered) {
        const p = pos.get(id);
        if (p == null) continue;
        if (p > last) ordered += 1;
        last = p;
      }
      const score = hits * 1000 + ordered;
      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }
    return best ? best.songs : [];
  }

  enterQueue() {
    const listEl = this.activeQueueList();
    const queueRows = listEl ? [...listEl.querySelectorAll(SEL_QUEUE_ROW)] : [...document.querySelectorAll(SEL_QUEUE_ROW)];
    const renderedIds = queueRows.map((r) => String(r.getAttribute("data-song-id") || "")).filter(Boolean);
    let songs = [];
    try {
      // 1) 官方 ctx.playlist / Pinia 队列 store：按当前可见列表的渲染行匹配出正确的那条队列
      songs = this.pickQueueSongs(renderedIds);
      // 2) 组件树实例配对（旧宿主 / 测试环境没有 ctx.playlist 时）
      if (!songs.length) {
        const entries = collectQueueEntries(this.ctx);
        const matched = listEl ? entries.find((it) => it.el === listEl) : null;
        if (matched?.songs?.length) songs = matched.songs;
        if (!songs.length && renderedIds.length) {
          const rendered = new Set(renderedIds);
          let best = null;
          let bestHit = 0;
          for (const it of entries) {
            const listSongs = it.songs || [];
            let hit = 0;
            for (const s of listSongs) if (rendered.has(String(s?.id ?? ""))) hit += 1;
            if (hit > bestHit) {
              bestHit = hit;
              best = it;
            }
          }
          if (best && bestHit > 0) songs = best.songs;
        }
      }
      // 3) 只有渲染行时按 id 从组件树逐首兜底（至少能下载已渲染出的歌）
      if (!songs.length && renderedIds.length) {
        const info = collectInstanceSongs(this.ctx);
        songs = renderedIds.map((id) => info.byId.get(id)).filter(Boolean);
      }
    } catch {
      songs = [];
    }
    if (!songs.length && !queueRows.length) return;
    this.exitSession();
    this.session = this.makeSession("queue", listEl, songs);
    this.scan();
  }

  makeSession(kind, container, songs) {
    const songsById = new Map();
    const scopeIds = new Set();
    for (const song of songs || []) {
      const id = song?.id != null ? String(song.id) : "";
      if (!id) continue;
      if (!songsById.has(id)) songsById.set(id, song);
      scopeIds.add(id);
    }
    const aliasToId = new Map();
    for (const song of songs || []) {
      const id = song?.id != null ? String(song.id) : "";
      if (!id) continue;
      for (const alias of [song.audioId, song.mixSongId, song.mix_song_id, song.albumAudioId, song.album_audio_id, song.songId, song.hash]) {
        const key = alias == null ? "" : String(alias).trim();
        if (key && !aliasToId.has(key)) aliasToId.set(key, id);
      }
    }
    const session = { kind, container, songsById, scopeIds, aliasToId, selected: new Set() };
    if (kind === "queue") {
      // 队列里组件树完全拿不到时，至少把当前这条队列列表里渲染出的行收进范围（不可下载会提示）
      if (!scopeIds.size) {
        const root = container || document;
        for (const row of root.querySelectorAll(SEL_QUEUE_ROW)) {
          const id = String(row.getAttribute("data-song-id") || "");
          if (id) scopeIds.add(id);
        }
      }
    }
    return session;
  }

  exitSession() {
    if (!this.session) {
      document.body?.classList?.remove("edm-batch-on");
      return;
    }
    this.session = null;
    for (const el of document.querySelectorAll(`[${PICK_ATTR}]`)) el.remove();
    for (const row of document.querySelectorAll(".edm-pick-row")) row.classList.remove("edm-pick-row");
    document.body?.classList?.remove("edm-batch-on");
    for (const head of this.heads.values()) {
      head.classList.remove("on");
      this.updateHead(head);
    }
    const qbar = document.querySelector(".edm-queue-bar");
    qbar?.classList?.remove("on");
    if (this.toggleEl) {
      this.toggleEl.classList.remove("on");
      this.toggleEl.setAttribute("aria-pressed", "false");
    }
    void qbar; // 保留节点以便复用；隐藏由样式 .edm-queue-bar{display:none} / .on 控制
  }

  /** 主扫描：维护各列表头、队列开关、当前会话的复选框与工具条状态 */
  scan() {
    this.ensureListHeads();
    this.ensureQueueToggle();

    const session = this.session;
    if (session) {
      // 会话容器从 DOM 消失（切页等）→ 自动退出；
      // 队列批量时切到别的队列 slide（容器变了）也退出，避免选中的歌属于上一条队列
      const activeQueue = session.kind === "queue" ? this.activeQueueList() : null;
      const queueSwitched = session.kind === "queue" && session.container && activeQueue && activeQueue !== session.container;
      if (session.kind === "list" && (!session.container || !session.container.isConnected)) {
        this.exitSession();
      } else if (queueSwitched || (session.kind === "queue" && session.container && !session.container.isConnected)) {
        this.exitSession();
      } else {
        document.body?.classList?.add("edm-batch-on");
        this.injectBoxes(session);
      }
    }

    if (this.session?.kind === "queue") {
      const bar = this.ensureQueueBar();
      bar?.classList?.add("on");
    } else {
      document.querySelector(".edm-queue-bar")?.classList?.remove("on");
    }

    for (const head of this.heads.values()) this.updateHead(head);
    if (this.session?.kind === "queue") this.updateQueueBar();
    this.syncBoxes();
    this.closeOrphanMenus();
  }

  injectBoxes(session) {
    const selector = session.kind === "queue" ? SEL_QUEUE_ROW : SEL_BROWSE_ROW;
    const roots = session.kind === "queue" ? [session.container || document] : [session.container];
    for (const root of roots) {
      if (!root) continue;
      for (const row of root.querySelectorAll(selector)) {
        if (row.closest?.(".batch-drawer")) continue;
        if (row.closest?.(".edm-list-head") || row.closest?.(".edm-queue-bar")) continue;
        const id = String(row.getAttribute("data-song-id") || "");
        if (!id) continue;
        const existing = row.querySelector(`[${PICK_ATTR}]`);
        if (existing) {
          if (!row.classList.contains("edm-pick-row")) row.classList.add("edm-pick-row");
          continue;
        }
        this.injectBox(row, id);
      }
    }
  }

  injectBox(row, id) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "edm-pick";
    btn.setAttribute(PICK_ATTR, "1");
    btn.setAttribute("aria-label", "选择这首歌");
    btn.setAttribute("aria-pressed", "false");
    btn.innerHTML = CHECK_SVG;
    const stop = (e) => {
      e.stopPropagation();
      e.preventDefault();
    };
    btn.addEventListener("pointerdown", stop, true);
    btn.addEventListener("mousedown", stop, true);
    btn.addEventListener("dblclick", stop, true);
    btn.addEventListener("contextmenu", stop, true);
    btn.addEventListener(
      "click",
      (e) => {
        stop(e);
        this.toggle(id);
      },
      true,
    );
    row.classList.add("edm-pick-row");
    row.appendChild(btn);
    const key = this.session?.aliasToId?.get(id) || id;
    const on = this.session?.selected?.has(key);
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  toggle(id) {
    const session = this.session;
    if (!session) return;
    const raw = String(id ?? "");
    if (!raw) return;
    const key = session.aliasToId?.get(raw) || raw;
    if (session.selected.has(key)) session.selected.delete(key);
    else session.selected.add(key);
    this.syncBoxes();
    for (const head of this.heads.values()) this.updateHead(head);
    if (session.kind === "queue") this.updateQueueBar();
  }

  selectAll() {
    const session = this.session;
    if (!session) return;
    const scope = [...session.scopeIds];
    if (!scope.length) return;
    const allSelected = scope.every((id) => session.selected.has(id));
    if (allSelected) for (const id of scope) session.selected.delete(id);
    else for (const id of scope) session.selected.add(id);
    this.syncBoxes();
    for (const head of this.heads.values()) this.updateHead(head);
    if (session.kind === "queue") this.updateQueueBar();
  }

  syncBoxes() {
    const session = this.session;
    for (const btn of document.querySelectorAll(`[${PICK_ATTR}]`)) {
      const row = btn.parentElement;
      const rawId = String(row?.getAttribute?.("data-song-id") ?? "");
      const id = (session?.aliasToId?.get(rawId) || rawId);
      const on = Boolean(session && session.selected.has(id));
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  /** 更新一个列表头：三态框 / 计数 / 下载按钮 / 是否处于批量态 */
  updateHead(head) {
    if (!head) return;
    const controls = head.querySelector(".edm-list-controls") || head;
    // 只有「当前会话就是这个 head 所属容器」时才把工具条展开成批量操作条
    const active = Boolean(this.session?.kind === "list" && head.closest(".song-list-container") === this.session.container);
    head.classList.toggle("on", active);
    if (!active) return;
    const session = this.session;
    this.applyBarControls(controls, session);
  }

  updateQueueBar() {
    const bar = document.querySelector(".edm-queue-bar");
    const session = this.session;
    if (!bar || !session || session.kind !== "queue") return;
    this.applyBarControls(bar, session);
  }

  applyBarControls(root, session) {
    const scope = [...session.scopeIds];
    const total = scope.length;
    const picked = session ? scope.filter((id) => session.selected.has(id)).length : 0;
    const state = total === 0 || picked === 0 ? "none" : picked === total ? "all" : "some";
    const box = root.querySelector('[data-act="all"], .edm-all-box');
    if (box) {
      box.classList.toggle("on", state === "all");
      box.classList.toggle("part", state === "some");
      box.setAttribute("aria-checked", state === "all" ? "true" : state === "some" ? "mixed" : "false");
      box.innerHTML = state === "all" ? CHECK_SVG : state === "some" ? DASH_SVG : "";
    }
    const countEl = root.querySelector(".edm-batch-count");
    if (countEl) {
      countEl.textContent = this.busy ? "处理中…" : state === "none" || !total ? "未选择" : `已选 ${picked} / ${total}`;
    }
    const dl = root.querySelector('[data-act="download"], .edm-global-dl');
    if (dl) {
      dl.disabled = this.busy || picked === 0;
      dl.textContent = this.busy ? "处理中…" : picked ? `下载（${picked}）` : "下载";
    }
    const toggle = root.querySelector('[data-act="toggle"]');
    if (toggle) toggle.classList.toggle("active", true);
  }

  closeOrphanMenus() {
    if (this.menu && !this.menu.classList.contains("on")) this.menuSong = null;
  }

  /** 下载选中：走现有批量弹窗（默认音质 / 目录沿用上次选择，自动降级由下载器处理） */
  async downloadSelected() {
    const session = this.session;
    if (this.busy || !session || session.selected.size === 0) return;
    const songs = [];
    const seen = new Set();
    // 勾选之后队列对象可能被宿主整体替换（播放会重建 queue.songs），会话里缓存的 Song 找不到时
    // 再从实时组件树按 id 取一次，避免「明明勾了歌却提示读不到数据」。
    let liveById = null;
    const resolveLive = () => {
      if (liveById) return liveById;
      liveById = new Map();
      try {
        for (const [k, v] of collectInstanceSongs(this.ctx).byId || []) liveById.set(k, v);
      } catch {
        /* 忽略 */
      }
      try {
        for (const cand of this.collectQueueCandidates()) {
          for (const s of cand.songs || []) {
            const id = s?.id != null ? String(s.id) : "";
            if (id && !liveById.has(id)) liveById.set(id, s);
          }
        }
      } catch {
        /* 忽略 */
      }
      return liveById;
    };
    for (const id of session.selected) {
      if (session.kind !== "queue" && session.scopeIds.size && !session.scopeIds.has(id)) continue;
      let song = session.songsById.get(id);
      if (!song) song = resolveLive().get(id);
      if (song && !seen.has(id)) {
        seen.add(id);
        songs.push(song);
      }
    }
    if (!songs.length) {
      this.ctx.toast?.warning?.("没有读到所选歌曲的数据，请刷新页面或重新勾选后再试");
      return;
    }
    if (songs.length < session.selected.size) {
      this.ctx.toast?.info?.(`已识别 ${songs.length} 首（共选 ${session.selected.size} 首）`);
    }
    this.busy = true;
    this.syncBusy();
    try {
      const count = songs.length;
      const scopeLabel = `已选 ${count} 首`;
      this.busy = false;
      this.exitSession();
      await this.actions.openBatchDialog?.(songs, scopeLabel);
    } catch (error) {
      this.ctx.toast?.danger?.(`打开下载弹窗失败：${error?.message || "未知原因"}`);
    } finally {
      this.busy = false;
      this.syncBusy();
    }
  }

  syncBusy() {
    for (const head of this.heads.values()) this.updateHead(head);
    if (this.session?.kind === "queue") this.updateQueueBar();
  }

  // ================= 播放队列：右键单曲下载 =================

  /**
   * 用 contextmenu 事件：浏览器按系统「主/次键」设置派发。Windows 里开启「交换主次鼠标键」
   * （左手鼠标）后，主键按下去就会触发 contextmenu；这里刻意不判断 e.button。
   */
  onContextMenu(e) {
    if (this.session) return; // 批量模式里禁右键，避免与勾选冲突
    const row = e.target?.closest?.(SEL_QUEUE_ROW);
    if (!row) return;
    const id = String(row.getAttribute("data-song-id") || "");
    if (!id) return;
    let info = { byId: new Map(), lists: [] };
    try {
      info = collectInstanceSongs(this.ctx);
    } catch {
      /* 忽略 */
    }
    let song = info.byId?.get(id);
    if (!song) {
      const q = (info.lists || []).find((it) => it.kind === "queue");
      song = (q?.songs || []).find((s) => String(s?.id ?? "") === id);
    }
    if (!song) return;
    e.preventDefault();
    e.stopPropagation();
    this.openQueueMenu(e.clientX || 0, e.clientY || 0, song);
  }

  ensureQueueMenu() {
    if (this.menu) return this.menu;
    const menu = document.createElement("div");
    menu.id = "edm-queue-menu";
    menu.className = "edm-queue-menu";
    menu.setAttribute("role", "menu");
    menu.innerHTML = '<button type="button" class="edm-queue-menu-item" data-act="download" role="menuitem">下载这首歌</button>';
    menu.addEventListener("click", (e) => {
      const btn = e.target?.closest?.("[data-act]");
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const song = this.menuSong;
      this.closeQueueMenu();
      if (song) void this.actions.openDownloadDialog?.(song);
    });
    document.body.appendChild(menu);
    this.menu = menu;
    return menu;
  }

  openQueueMenu(x, y, song) {
    const menu = this.ensureQueueMenu();
    this.menuSong = song;
    menu.classList.add("on");
    menu.style.left = `${Math.round(x)}px`;
    menu.style.top = `${Math.round(y)}px`;
    const rect = menu.getBoundingClientRect?.();
    if (rect && rect.width) {
      const maxX = (window.innerWidth || 0) - rect.width - 8;
      const maxY = (window.innerHeight || 0) - rect.height - 8;
      if (x > maxX) menu.style.left = `${Math.max(8, maxX)}px`;
      if (y > maxY) menu.style.top = `${Math.max(8, maxY)}px`;
    }
  }

  closeQueueMenu() {
    this.menu?.classList?.remove("on");
    this.menuSong = null;
  }

  onDocPointer(e) {
    if (!this.menu?.classList?.contains("on")) return;
    if (this.menu.contains?.(e.target)) return;
    this.closeQueueMenu();
  }
}

function normalizeCandidateTitle(value) {
  return String(value || "")
    .replace(/\s+/g, "")
    .toLowerCase();
}

export function createGlobalBatchOps(deps) {
  return new GlobalBatchOps(deps);
}
