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

import { collectInstanceSongs, collectSongListEntries } from "./batch.js";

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
      entries = collectSongListEntries();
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
    const queueList = document.querySelector(".queue-list");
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

  enterList(container, fallbackSongs) {
    let songs = [];
    try {
      const entry = collectSongListEntries().find((it) => it.el === container);
      if (entry?.songs?.length) songs = entry.songs;
    } catch {
      /* 忽略 */
    }
    if (!songs.length && Array.isArray(fallbackSongs) && fallbackSongs.length) songs = fallbackSongs;
    if (!songs.length) {
      // 最后兜底：组件树里的所有歌曲 ∩ 容器里渲染出的 id
      const rendered = new Set([...container.querySelectorAll(SEL_BROWSE_ROW)].map((r) => String(r.getAttribute("data-song-id") || "")));
      try {
        const info = collectInstanceSongs();
        songs = [...rendered].map((id) => info.byId.get(id)).filter(Boolean);
      } catch {
        songs = [];
      }
    }
    this.exitSession();
    this.session = this.makeSession("list", container, songs);
    this.scan();
  }

  enterQueue() {
    const queueRows = [...document.querySelectorAll(SEL_QUEUE_ROW)];
    let songs = [];
    try {
      const info = collectInstanceSongs();
      const queueLists = (info.lists || []).filter((it) => it.kind === "queue");
      // 有多个队列列表（预览队列等）时，选与当前渲染行匹配的那条；否则取最长的
      let picked = null;
      for (const it of queueLists) {
        if (it.songs.some((s) => queueRows.some((r) => r.getAttribute("data-song-id") === String(s?.id ?? "")))) {
          if (!picked || it.songs.length > picked.songs.length) picked = it;
        }
      }
      if (!picked && queueLists.length) picked = [...queueLists].sort((a, b) => b.songs.length - a.songs.length)[0];
      if (picked) songs = picked.songs;
      if (!songs.length) {
        const rendered = new Set(queueRows.map((r) => String(r.getAttribute("data-song-id") || "")));
        songs = [...rendered].map((id) => info.byId.get(id)).filter(Boolean);
      }
    } catch {
      songs = [];
    }
    if (!songs.length && !queueRows.length) return;
    this.exitSession();
    this.session = this.makeSession("queue", null, songs);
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
    const session = { kind, container, songsById, scopeIds, selected: new Set() };
    if (kind === "queue") {
      // 队列里组件树完全拿不到时，至少把当前渲染的 queue-row 收进范围（不可下载会提示）
      if (!scopeIds.size) {
        for (const row of document.querySelectorAll(SEL_QUEUE_ROW)) {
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
      // 会话容器从 DOM 消失了（切页等）→ 自动退出
      if (session.kind === "list" && (!session.container || !session.container.isConnected)) {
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
    const roots = session.kind === "queue" ? [document] : [session.container];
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
    const on = this.session?.selected?.has(id);
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  toggle(id) {
    const session = this.session;
    if (!session) return;
    const key = String(id ?? "");
    if (!key) return;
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
      const id = String(row?.getAttribute?.("data-song-id") ?? "");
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
    for (const id of session.selected) {
      if (session.scopeIds.size && !session.scopeIds.has(id)) continue;
      const song = session.songsById.get(id);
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

export function createGlobalBatchOps(deps) {
  return new GlobalBatchOps(deps);
}
