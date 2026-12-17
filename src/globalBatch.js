/**
 * 全局歌曲批量下载：
 *   1) 任何带歌曲列表的浏览页（首页 / 每日推荐 / 探索发现 / 搜索 / 歌手 / 专辑…）
 *      ── 边上常驻一个小「批量下载」入口；点击前不改动任何列表 DOM。
 *      点击后：列表左上角出现全选（三态）+ 已选数量 + 高亮「下载」按钮；
 *      每行左侧出现复选框；选好点下载 → 走现有批量下载弹窗（音质 / 目录 / 确认）。
 *   2) 播放队列（当前播放列表）：
 *      ── 队列行右键（contextmenu，随系统「交换主次键」自适应：左手鼠标也用主键触发）
 *         出现「下载这首歌」；队列头部注入「批量下载」，进入与浏览页同一套选择逻辑。
 *
 * 关键取舍：
 * - 勾选状态按歌曲 id 记在 Set 里，虚拟列表滚出屏幕也不会丢；
 * - 歌曲对象（完整 Song，含 hash）从组件树里取（SongList / PlayerQueueVirtualList 的 props），
 *   不是从 DOM 拼；因此点击复选框绝不触发宿主播放。
 * - 行上的缩进用 CSS :has(> .edm-pick) 绑定复选框存在，不依赖会被宿主重渲染冲掉的 class。
 */

import { collectInstanceSongs } from "./batch.js";

const PICK_ATTR = "data-edm-pick";
const CHECK_SVG =
  '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 4.8"/></svg>';
const DASH_SVG =
  '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 8h8"/></svg>';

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
    this.mode = null; // null | "browse" | "queue"
    this.selected = new Set();
    this.songsById = new Map();
    this.scopeIds = new Set();
    this.busy = false;
    this.tab = null;
    this.bar = null;
    this.menu = null;
    this.menuSong = null;
    this.handlers = {};
  }

  start() {
    if (this.observer || typeof MutationObserver === "undefined") return false;
    this.ensureElements();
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
      /* 路由钩子不可用就靠扫描检查 */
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
    for (const [ev, fn] of Object.entries(this.handlers)) {
      try {
        document.removeEventListener(ev === "onContextMenu" ? "contextmenu" : ev === "onDocPointer" ? "pointerdown" : "keydown", fn, true);
      } catch {
        /* 忽略 */
      }
    }
    this.handlers = {};
    this.tab?.remove();
    this.bar?.remove();
    this.menu?.remove();
    this.tab = this.bar = this.menu = null;
    this.removeInjected();
    document.body?.classList?.remove("edm-batch-on");
    this.selected.clear();
    this.mode = null;
  }

  removeInjected() {
    for (const el of document.querySelectorAll(`[${PICK_ATTR}]`)) el.remove();
    for (const row of document.querySelectorAll(".edm-pick-row")) row.classList.remove("edm-pick-row");
    for (const btn of document.querySelectorAll(".edm-queue-batch-btn")) btn.remove();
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
    if (this.mode) this.exitBatch();
    this.closeQueueMenu();
    this.schedule();
  }

  ensureElements() {
    if (!this.tab) {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.id = "edm-batch-tab";
      tab.className = "edm-batch-tab";
      tab.textContent = "批量下载";
      tab.title = "批量下载列表里的歌曲";
      tab.addEventListener("click", (e) => {
        e.stopPropagation();
        this.enterBrowse();
      });
      document.body.appendChild(tab);
      this.tab = tab;
    }
    if (!this.bar) {
      const bar = document.createElement("div");
      bar.id = "edm-batch-bar";
      bar.className = "edm-batch-bar edm-global-bar";
      bar.innerHTML =
        '<button type="button" class="edm-all-box" data-act="all" role="checkbox" aria-checked="false" aria-label="全选"></button>' +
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
        else if (act === "exit") this.exitBatch();
      });
      document.body.appendChild(bar);
      this.bar = bar;
    }
    if (!this.menu) {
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
    }
  }

  hasBrowseRows() {
    return Boolean(document.querySelector(SEL_BROWSE_ROW));
  }

  queueIsVisible() {
    return [...document.querySelectorAll(".queue-row")].some((el) => {
      const r = el.getBoundingClientRect?.();
      return r && (r.width > 0 || r.height > 0);
    });
  }

  /** 扫描：维护入口可见性 / 注入队列按钮 / 批量模式下的复选框与工具条 */
  scan() {
    this.ensureElements();
    const browseRows = document.querySelectorAll(SEL_BROWSE_ROW).length;

    // 队列头部「批量下载」按钮：始终注入，点击切换队列批量模式
    this.injectQueueButtons();

    if (this.mode === "browse") {
      document.body?.classList?.add("edm-batch-on");
      this.injectRowBoxes(SEL_BROWSE_ROW);
    } else if (this.mode === "queue") {
      document.body?.classList?.add("edm-batch-on");
      this.injectRowBoxes(SEL_QUEUE_ROW);
    } else {
      document.body?.classList?.remove("edm-batch-on");
    }

    // 右侧入口：仅浏览页、未进入批量、且队列抽屉没挡在前面时出现
    const showTab = !this.mode && browseRows > 0 && !this.queueIsVisible();
    this.tab?.classList?.toggle("on", showTab);
    this.bar?.classList?.toggle("on", Boolean(this.mode));
    this.syncBoxes();
    this.updateBar();
  }

  injectQueueButtons() {
    const host = document.querySelector(".queue-actions") || document.querySelector(".queue-header");
    if (!host) return;
    let btn = host.querySelector(".edm-queue-batch-btn");
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.className = "edm-queue-batch-btn";
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (this.mode === "queue") this.exitBatch();
        else this.enterQueue();
      });
      host.appendChild(btn);
    }
    btn.textContent = this.mode === "queue" ? "退出批量" : "批量下载";
    btn.title = this.mode === "queue" ? "退出批量选择" : "批量选择队列里的歌曲下载";
  }

  injectRowBoxes(selector) {
    const rows = document.querySelectorAll(selector);
    for (const row of rows) {
      if (row.closest?.(".batch-drawer")) continue;
      const id = String(row.getAttribute("data-song-id") || "");
      if (!id) continue;
      const existing = row.querySelector(`[${PICK_ATTR}]`);
      if (existing) {
        // 宿主播放时会重渲染整行并覆盖 class —— 每次都把缩进类补回来（之前在搜索页踩过）
        if (!row.classList.contains("edm-pick-row")) row.classList.add("edm-pick-row");
        continue;
      }
      this.injectBox(row, id);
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
    const on = this.selected.has(id);
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  enterBrowse() {
    if (!this.hasBrowseRows()) return;
    this.mode = "browse";
    this.selected.clear();
    this.rebuildScope("browse");
    this.closeQueueMenu();
    this.scan();
  }

  enterQueue() {
    if (!document.querySelector(SEL_QUEUE_ROW) && !document.querySelector(".queue-list")) return;
    this.mode = "queue";
    this.selected.clear();
    this.rebuildScope("queue");
    this.closeQueueMenu();
    this.scan();
  }

  exitBatch() {
    const was = this.mode;
    this.mode = null;
    this.selected.clear();
    this.scopeIds.clear();
    this.removeInjected();
    document.body?.classList?.remove("edm-batch-on");
    this.bar?.classList?.remove("on");
    this.schedule();
    if (was) {
      // 退出后右侧入口立即恢复（不必等下一轮 90ms 扫描）
      this.tab?.classList?.toggle("on", this.hasBrowseRows() && !this.queueIsVisible());
    }
  }

  /**
   * 确定「全选」的范围与歌曲对象。
   * 浏览页：取组件树里 SongList 的 songs；只采纳「有行正在 DOM 渲染」的列表（避免把隐藏列表/其它页面缓存算进来）。
   * 队列：PlayerQueueVirtualList 的 queue.songs 全量（虚拟列表只渲染可见行，全选要覆盖整条队列）。
   */
  rebuildScope(mode) {
    this.songsById.clear();
    this.scopeIds.clear();
    const rendered = new Set(
      [...document.querySelectorAll(mode === "queue" ? SEL_QUEUE_ROW : SEL_BROWSE_ROW)].map((r) =>
        String(r.getAttribute("data-song-id") || ""),
      ),
    );
    let info = { byId: new Map(), lists: [] };
    try {
      info = collectInstanceSongs();
    } catch (error) {
      console.warn("[echo-download] 读取页面歌曲列表失败", error?.message || error);
    }
    const lists = info.lists || [];
    if (mode === "queue") {
      const queueLists = lists.filter((it) => it.kind === "queue");
      const chosen = queueLists.length ? queueLists : lists;
      for (const it of chosen) {
        for (const song of it.songs || []) {
          const id = song?.id != null ? String(song.id) : "";
          if (!id) continue;
          if (!this.songsById.has(id)) this.songsById.set(id, song);
          this.scopeIds.add(id);
        }
      }
    } else {
      const browseLists = lists.filter((it) => it.kind === "list" || it.kind === "drawer");
      for (const it of browseLists) {
        const songs = it.songs || [];
        const hit = songs.some((s) => rendered.has(String(s?.id ?? "")));
        if (!hit) continue;
        for (const song of songs) {
          const id = song?.id != null ? String(song.id) : "";
          if (!id) continue;
          if (!this.songsById.has(id)) this.songsById.set(id, song);
          this.scopeIds.add(id);
        }
      }
    }
    // 兜底：组件树没给出范围时，只对当前 DOM 行生效（至少能选、能下）
    if (!this.scopeIds.size) {
      for (const id of rendered) {
        this.scopeIds.add(id);
        if (!this.songsById.has(id) && info.byId?.has(id)) this.songsById.set(id, info.byId.get(id));
      }
    } else {
      // 给没有列进任何列表的渲染行也放进范围
      for (const id of rendered) {
        if (!this.scopeIds.has(id) && info.byId?.has(id)) {
          this.scopeIds.add(id);
          this.songsById.set(id, info.byId.get(id));
        }
      }
    }
  }

  toggle(id) {
    const key = String(id ?? "");
    if (!key) return;
    if (this.selected.has(key)) this.selected.delete(key);
    else this.selected.add(key);
    this.syncBoxes();
    this.updateBar();
  }

  /** 全选 / 取消全选（按当前范围） */
  selectAll() {
    const scope = [...this.scopeIds];
    if (!scope.length) return;
    const allSelected = scope.every((id) => this.selected.has(id));
    if (allSelected) {
      for (const id of scope) this.selected.delete(id);
    } else {
      for (const id of scope) this.selected.add(id);
    }
    this.syncBoxes();
    this.updateBar();
  }

  syncBoxes() {
    for (const btn of document.querySelectorAll(`[${PICK_ATTR}]`)) {
      const id = String(btn.parentElement?.getAttribute("data-song-id") ?? "");
      const on = this.selected.has(id);
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  updateBar() {
    if (!this.bar) return;
    const scope = [...this.scopeIds];
    const total = scope.length;
    const picked = scope.filter((id) => this.selected.has(id)).length;
    const state = total === 0 || picked === 0 ? "none" : picked === total ? "all" : "some";
    const box = this.bar.querySelector('[data-act="all"]');
    if (box) {
      box.classList.toggle("on", state === "all");
      box.classList.toggle("part", state === "some");
      box.setAttribute("aria-checked", state === "all" ? "true" : state === "some" ? "mixed" : "false");
      box.innerHTML = state === "all" ? CHECK_SVG : state === "some" ? DASH_SVG : "";
    }
    const countEl = this.bar.querySelector(".edm-batch-count");
    if (countEl) countEl.textContent = this.busy ? "处理中…" : `已选 ${this.selected.size} / ${total || "—"}`;
    const dl = this.bar.querySelector('[data-act="download"]');
    if (dl) {
      dl.disabled = this.busy || this.selected.size === 0;
      dl.textContent = this.busy ? "处理中…" : `下载${this.selected.size ? `（${this.selected.size}）` : ""}`;
    }
  }

  /** 下载选中：与单曲下载一致，打开现有批量下载弹窗（音质/目录/确认） */
  async downloadSelected() {
    if (this.busy || this.selected.size === 0) return;
    const songs = [];
    const seen = new Set();
    for (const id of this.selected) {
      if (this.scopeIds.size && !this.scopeIds.has(id)) continue;
      const song = this.songsById.get(id);
      if (song && !seen.has(id)) {
        seen.add(id);
        songs.push(song);
      }
    }
    if (!songs.length) {
      this.ctx.toast?.warning?.("没有读到所选歌曲的数据，请刷新页面或重新勾选后再试");
      return;
    }
    if (songs.length < this.selected.size) {
      this.ctx.toast?.info?.(`已识别 ${songs.length} 首（共选 ${this.selected.size} 首）`);
    }
    this.busy = true;
    this.updateBar();
    try {
      const count = songs.length;
      this.busy = false;
      this.exitBatch();
      await this.actions.openBatchDialog?.(songs, `已选 ${count} 首`);
    } catch (error) {
      this.ctx.toast?.danger?.(`打开下载弹窗失败：${error?.message || "未知原因"}`);
    } finally {
      this.busy = false;
      this.updateBar();
    }
  }

  // ---------- 播放队列：右键单曲下载 ----------

  /**
   * contextmenu 事件：浏览器按系统「主/次键」设置派发（左手鼠标把主次对调后，
   * 按次键的那个物理键依然是「次键」）；Windows/macOS 的左右手设置都会反映到这个事件，
   * 所以不要自己判断 e.button === 2 —— 那会让左手用户必须按右键。
   */
  onContextMenu(e) {
    if (this.mode) return; // 批量模式里禁用右键，避免和勾选冲突
    const row = e.target?.closest?.(SEL_QUEUE_ROW);
    if (!row) return;
    const id = String(row.getAttribute("data-song-id") || "");
    if (!id) return;
    let info = { byId: new Map(), lists: [] };
    try {
      info = collectInstanceSongs();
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

  openQueueMenu(x, y, song) {
    this.ensureElements();
    if (!this.menu) return;
    this.menuSong = song;
    this.menu.classList.add("on");
    this.menu.style.left = `${Math.round(x)}px`;
    this.menu.style.top = `${Math.round(y)}px`;
    // 贴边时翻到鼠标左/上方
    const rect = this.menu.getBoundingClientRect?.();
    if (rect && rect.width) {
      const maxX = (window.innerWidth || 0) - rect.width - 8;
      const maxY = (window.innerHeight || 0) - rect.height - 8;
      if (x > maxX) this.menu.style.left = `${Math.max(8, maxX)}px`;
      if (y > maxY) this.menu.style.top = `${Math.max(8, maxY)}px`;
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

export function createGlobalBatchOps(deps) {
  return new GlobalBatchOps(deps);
}
