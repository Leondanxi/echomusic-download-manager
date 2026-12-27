/**
 * 原生批量操作栏接入。
 *
 * 背景：宿主没有批量操作的插件扩展点，`.batch-actions` 里的"播放/添加到/删除"
 * 是 BatchActionDrawer 内部渲染的，且选中集合是该组件 setup 闭包里的 ref，
 * 生产构建移除了 `__vueParentComponent`，setupState 里也拿不到（setup 直接返回 render 函数）。
 *
 * 因此采用两级取证：
 *   1. 通过 `container.__vue_app__._instance` 深度遍历组件树，找到 BatchActionDrawer 的
 *      内部实例，读 `props.songs` 拿到列表全量（props 名不会被压缩）；
 *   2. 选中范围优先读"全选"复选框状态，否则读取当前已渲染行里带 is-selected 的标题，
 *      回匹配到 songs；虚拟列表只渲染可见行，所以匹配不到时退回全量。
 *
 * 两条路都失败时按钮不出现，绝不让用户点了没反应。
 */

const DRAWER_NAME = "BatchActionDrawer";
const BUTTON_FLAG = "data-edm-batch";
const MAX_WALK = 4000;

export class BatchActionBridge {
  constructor({ ctx, ui, actions }) {
    this.ctx = ctx;
    this.ui = ui;
    this.actions = actions;
    this.observer = null;
    this.timer = null;
    this.enabled = true;
    this.pending = new Set();
  }

  start() {
    if (this.observer || typeof MutationObserver === "undefined") return false;
    this.observer = new MutationObserver(() => this.schedule());
    this.observer.observe(document.body, { childList: true, subtree: true });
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
    for (const el of document.querySelectorAll(`[${BUTTON_FLAG}]`)) {
      el.remove();
    }
    this.pending.clear();
  }

  schedule() {
    if (this.timer || !this.enabled) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.scan();
    }, 220);
  }

  scan() {
    let hosts = [];
    try {
      hosts = [...document.querySelectorAll(".batch-actions")];
    } catch {
      return;
    }
    for (const host of hosts) {
      if (host.querySelector(`[${BUTTON_FLAG}]`)) continue;
      this.inject(host);
    }
  }

  inject(host) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "edm-batch-action";
    button.setAttribute(BUTTON_FLAG, "1");
    button.title = "下载当前列表";
    button.innerHTML =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 3v11"/><path d="m7.5 9.5 4.5 4.5 4.5-4.5"/>' +
      '<path d="M4 17v1.5A2.5 2.5 0 0 0 6.5 21h11A2.5 2.5 0 0 0 20 18.5V17"/></svg>' +
      "<span>下载</span>";
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.handle(host, button);
    });
    // 放在"删除"左侧：播放 / 添加到 / 下载 / （靠右）删除
    const danger = host.querySelector(".batch-action.danger");
    if (danger && danger.parentElement === host) host.insertBefore(button, danger);
    else host.appendChild(button);
  }

  async handle(host, button) {
    const original = button.innerHTML;
    button.disabled = true;
    button.innerHTML = "<span>读取中…</span>";
    try {
      const result = this.collect(host);
      if (!result.songs.length) {
        if (result.partialUnknown) {
          this.ctx.toast?.warning?.("选中的歌曲在滚动区域外，暂时识别不全：请点抽屉顶部的「全选」后再下载，或把列表滚回顶部重试");
        } else {
          this.ctx.toast?.warning?.("没有读到可下载的歌曲");
        }
        return;
      }
      await this.actions.openBatchDialog(result.songs, result.scopeLabel);
    } catch (error) {
      console.warn("[echo-download] 批量读取失败", error?.message || error);
      this.ctx.toast?.danger?.("读取批量列表失败，请改用下载页的「导入播放队列」");
    } finally {
      button.disabled = false;
      button.innerHTML = original;
    }
  }

  /** 从抽屉里取出歌曲列表与选中范围 */
  collect(host) {
    const drawer = findDrawerInstance();
    const all = Array.isArray(drawer?.props?.songs) ? drawer.props.songs : [];
    if (!all.length) return { songs: [], scopeLabel: "" };

    // 全选状态：宿主的 Checkbox 是 Reka UI 的 <button role="checkbox" aria-checked>，
    // 不是 input[type=checkbox]（旧写法永远匹配不到，全选会被漏判成「未识别」）。
    // 而且它在 .batch-selection 里，不在 .batch-actions 的父级里，必须从抽屉根节点找。
    const drawerEl = host.closest?.(".batch-drawer") || host.ownerDocument?.querySelector?.(".batch-drawer");
    const selectState = readSelectAllState(drawerEl);
    if (selectState === "all") {
      return { songs: all, scopeLabel: `列表全部 ${all.length} 首` };
    }
    if (selectState === "none") {
      return { songs: [], scopeLabel: "" };
    }

    const expected = readSelectedCount(drawerEl);
    const selected = matchSelectedRows(host, all);
    if (selected.length > 0 && selected.length < all.length && (expected == null || selected.length === expected)) {
      return { songs: selected, scopeLabel: `已勾选 ${selected.length} 首` };
    }
    if (selected.length === all.length) {
      return { songs: all, scopeLabel: `列表全部 ${all.length} 首` };
    }
    // 部分选中且虚拟列表导致匹配不全：宁可报错也不把整张列表当成已选去下载
    return { songs: [], scopeLabel: "", partialUnknown: true };
  }
}

/** 遍历组件树找 BatchActionDrawer 内部实例 */
function findDrawerInstance() {
  const roots = [];
  for (const el of [document.querySelector("#app"), document.body]) {
    const app = el?.__vue_app__;
    const instance = app?._instance;
    if (instance) roots.push(instance);
  }
  let visited = 0;
  const seen = new Set();

  const walk = (instance) => {
    if (!instance || visited > MAX_WALK || seen.has(instance)) return null;
    seen.add(instance);
    visited += 1;
    const type = instance.type;
    if (type && (type.__name === DRAWER_NAME || type.name === DRAWER_NAME)) return instance;
    const found = walkVNode(instance.subTree);
    return found;
  };

  const walkVNode = (vnode) => {
    if (!vnode || visited > MAX_WALK) return null;
    if (vnode.component) return walk(vnode.component);
    const children = vnode.children;
    if (Array.isArray(children)) {
      for (const child of children) {
        if (child && typeof child === "object") {
          const found = walkVNode(child);
          if (found) return found;
        }
      }
    }
    return null;
  };

  for (const root of roots) {
    const found = walk(root);
    if (found) return found;
  }
  return null;
}

/** 用已渲染行的标题回匹配 songs（虚拟列表只渲染可见区域） */
function matchSelectedRows(host, all) {
  const rows = [...host.ownerDocument.querySelectorAll(".batch-row.is-selected")];
  if (!rows.length) return [];
  const titles = rows
    .map((row) => normalizeText(row.textContent || ""))
    .filter(Boolean);
  if (!titles.length) return [];

  const matched = [];
  const used = new Set();
  for (const song of all) {
    const title = normalizeText(song?.title || song?.name || "");
    if (!title) continue;
    const index = titles.findIndex((text, i) => !used.has(i) && text.includes(title));
    if (index >= 0) {
      used.add(index);
      matched.push(song);
    }
  }
  return matched;
}

/** 读全选复选框的三态：all / some / none / null（找不到） */
export function readSelectAllState(root) {
  const scope = root || document;
  const box =
    scope.querySelector?.('.batch-selection [role="checkbox"]') ||
    scope.querySelector?.('.batch-selection input[type="checkbox"]');
  if (!box) return null;
  const aria = box.getAttribute?.("aria-checked");
  if (aria === "true") return "all";
  if (aria === "false") return "none";
  if (aria === "mixed") return "some";
  if (box.indeterminate) return "some";
  if (typeof box.checked === "boolean") return box.checked ? "all" : "none";
  return null;
}

/** 抽屉头部 "3/30" 里的已选数量 */
export function readSelectedCount(root) {
  const text = root?.querySelector?.(".batch-count")?.textContent || "";
  const m = text.match(/^\s*(\d+)\s*\//);
  return m ? Number(m[1]) : null;
}

/** 行内批量选择：按 DOM 的 data-song-id 从宿主列表里取出完整 Song 对象 */
export function pickSongsByIds(list, ids) {
  const songs = Array.isArray(list) ? list : [];
  const want = new Set([...(ids || [])].map((id) => String(id)));
  if (!songs.length || !want.size) return [];
  const out = [];
  const seen = new Set();
  for (const song of songs) {
    const id = song?.id != null ? String(song.id) : "";
    if (!id || !want.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(song);
  }
  return out;
}


/**
 * 从宿主组件树里收集歌曲对象（Song -> 完整对象，含 hash / mixSongId 等）。
 *
 * 为什么走组件树而不是只读 DOM：行上只有 data-song-id；下载要用完整 Song。
 * 宿主页面渲染歌曲列表的组件名是 `SongList`，队列是 `PlayerQueueVirtualList`
 * （props.queue.songs），下载弹窗/批量抽屉是 `BatchActionDrawer`。
 * 生产构建里 type.__name 与 instance.props 都还在（之前找抽屉已验证过）。
 *
 * 返回 { byId: Map(id → song), lists: [{ kind: "list" | "drawer" | "queue", songs }] }
 */
/** 宿主 Vue 应用根实例：优先用宿主上下文给的 app，再退回 DOM 上的 __vue_app__ */
function rootInstances(ctx) {
  const roots = [];
  const push = (inst) => {
    if (inst && !roots.includes(inst)) roots.push(inst);
  };
  try {
    push(ctx?.app?._instance);
  } catch {
    /* 忽略 */
  }
  if (typeof document !== "undefined") {
    for (const el of [document.querySelector("#app"), document.body]) {
      try {
        push(el?.__vue_app__?._instance);
      } catch {
        /* 忽略 */
      }
    }
  }
  return roots;
}

export function collectInstanceSongs(ctx) {
  const byId = new Map();
  const lists = [];
  let visited = 0;
  const seen = new Set();
  const MAX = 30000;

  const remember = (songs) => {
    for (const song of songs || []) {
      const id = song?.id != null ? String(song.id) : "";
      if (id && !byId.has(id)) byId.set(id, song);
    }
  };

  const visitInstance = (inst) => {
    if (!inst || seen.has(inst) || visited > MAX) return;
    seen.add(inst);
    visited += 1;
    const type = inst.type || {};
    const name = type.__name || type.name || "";
    const props = inst.props || {};
    if (name === "SongList" || name === "BatchActionDrawer") {
      const songs = Array.isArray(props.songs) ? props.songs : [];
      if (songs.length) {
        lists.push({ kind: name === "SongList" ? "list" : "drawer", songs });
        remember(songs);
      }
    } else if (name === "PlayerQueueVirtualList") {
      const songs = Array.isArray(props.queue?.songs)
        ? props.queue.songs
        : Array.isArray(props.songs)
          ? props.songs
          : [];
      if (songs.length) {
        lists.push({ kind: "queue", songs });
        remember(songs);
      }
    }
    visitVNode(inst.subTree);
  };

  const visitVNode = (vnode) => {
    if (!vnode || typeof vnode !== "object" || visited > MAX) return;
    if (vnode.component) visitInstance(vnode.component);
    if (vnode.suspense) {
      visitVNode(vnode.suspense.activeBranch);
      visitVNode(vnode.suspense.pendingBranch);
    }
    const children = vnode.children;
    if (Array.isArray(children)) {
      for (const child of children) visitVNode(child);
    }
    const dynamic = vnode.dynamicChildren;
    if (Array.isArray(dynamic)) {
      for (const child of dynamic) visitVNode(child);
    }
    if (vnode.ssContent) visitVNode(vnode.ssContent);
    if (vnode.ssFallback) visitVNode(vnode.ssFallback);
  };

  for (const inst of rootInstances(ctx)) visitInstance(inst);
  return { byId, lists };
}


/**
 * 把每个 `SongList` 实例渲染出的 `.song-list-container` DOM 与它的 `props.songs` 对上。
 *
 * 多个列表同页时（首页多个推荐区块、搜索结果里的多个 song list 等），
 * 「全选」必须只作用在当前操作的列表上，不能混到别的列表。
 */
export function collectSongListEntries(ctx) {
  const entries = [];
  const seenInst = new Set();
  const seenEl = new Set();
  let visited = 0;
  const MAX = 30000;

  const containersOf = (inst) => {
    const found = [];
    const walk = (vnode) => {
      if (!vnode || typeof vnode !== "object" || found.length > 4) return;
      const el = vnode.el;
      if (el && el.nodeType === 1 && el.classList && el.classList.contains("song-list-container") && !found.includes(el)) {
        found.push(el);
      }
      if (vnode.suspense) {
        walk(vnode.suspense.activeBranch);
        walk(vnode.suspense.pendingBranch);
      }
      const ch = vnode.children;
      if (Array.isArray(ch)) for (const c of ch) walk(c);
      const dyn = vnode.dynamicChildren;
      if (Array.isArray(dyn)) for (const c of dyn) walk(c);
    };
    walk(inst.subTree);
    return found;
  };

  const visitInstance = (inst) => {
    if (!inst || seenInst.has(inst) || visited > MAX) return;
    seenInst.add(inst);
    visited += 1;
    const type = inst.type || {};
    const name = type.__name || type.name || "";
    if (name === "SongList") {
      const songs = Array.isArray(inst.props?.songs) ? inst.props.songs : [];
      for (const el of containersOf(inst)) {
        if (!songs.length || seenEl.has(el)) continue;
        seenEl.add(el);
        entries.push({ el, songs });
      }
    }
    visitVNode(inst.subTree);
  };

  const visitVNode = (vnode) => {
    if (!vnode || typeof vnode !== "object" || visited > MAX) return;
    if (vnode.component) visitInstance(vnode.component);
    if (vnode.suspense) {
      visitVNode(vnode.suspense.activeBranch);
      visitVNode(vnode.suspense.pendingBranch);
    }
    const ch = vnode.children;
    if (Array.isArray(ch)) for (const c of ch) visitVNode(c);
    const dyn = vnode.dynamicChildren;
    if (Array.isArray(dyn)) for (const c of dyn) visitVNode(c);
    if (vnode.ssContent) visitVNode(vnode.ssContent);
    if (vnode.ssFallback) visitVNode(vnode.ssFallback);
  };

  for (const inst of rootInstances(ctx)) visitInstance(inst);
  return entries;
}

/**
 * 把每个 `PlayerQueueVirtualList` 实例渲染出的 `.queue-list` DOM 与它的 `queue.songs` 对上。
 *
 * 队列抽屉是左右分页的：`.queue-slides > .queue-track > section.queue-slide` 里同时挂着
 * 当前队列、自定义队列和最近队列的多个虚拟列表（每个 slide 一个 `.queue-list`，都能在
 * DOM 里查到行）。只按「哪个队列更长」或「第一张 slide」取歌会拿错队列：工具条显示
 * 别的队列的总数，勾了当前队列的歌后按 id 找不到 → 下载报「没有读到所选歌曲的数据」。
 * 所以必须把实例和它自己的 DOM 元素配对，由调用方按当前可见 slide 精确取歌。
 */
export function collectQueueEntries(ctx) {
  const entries = [];
  const seenInst = new Set();
  const seenEl = new Set();
  let visited = 0;
  const MAX = 30000;

  const listsOf = (inst) => {
    const found = [];
    const walk = (vnode) => {
      if (!vnode || typeof vnode !== "object" || found.length > 8) return;
      const el = vnode.el;
      if (el && el.nodeType === 1 && el.classList && el.classList.contains("queue-list") && !found.includes(el)) {
        found.push(el);
      }
      // 真实宿主的 PlayerQueueVirtualList 根节点是 ScrollArea 组件（.queue-list 在子组件/Slot 里），
      // 必须进入子组件已渲染的 subTree 才能找到 DOM 元素。
      if (vnode.component) walk(vnode.component.subTree);
      if (vnode.suspense) {
        walk(vnode.suspense.activeBranch);
        walk(vnode.suspense.pendingBranch);
      }
      const ch = vnode.children;
      if (Array.isArray(ch)) for (const c of ch) walk(c);
      const dyn = vnode.dynamicChildren;
      if (Array.isArray(dyn)) for (const c of dyn) walk(c);
      if (vnode.ssContent) walk(vnode.ssContent);
    };
    walk(inst.subTree);
    return found;
  };

  const visitInstance = (inst) => {
    if (!inst || seenInst.has(inst) || visited > MAX) return;
    seenInst.add(inst);
    visited += 1;
    const type = inst.type || {};
    const name = type.__name || type.name || "";
    if (name === "PlayerQueueVirtualList") {
      const props = inst.props || {};
      const songs = Array.isArray(props.queue?.songs)
        ? props.queue.songs
        : Array.isArray(props.songs)
          ? props.songs
          : [];
      for (const el of listsOf(inst)) {
        if (!songs.length || seenEl.has(el)) continue;
        seenEl.add(el);
        entries.push({ el, songs });
      }
    }
    visitVNode(inst.subTree);
  };

  const visitVNode = (vnode) => {
    if (!vnode || typeof vnode !== "object" || visited > MAX) return;
    if (vnode.component) visitInstance(vnode.component);
    if (vnode.suspense) {
      visitVNode(vnode.suspense.activeBranch);
      visitVNode(vnode.suspense.pendingBranch);
    }
    const ch = vnode.children;
    if (Array.isArray(ch)) for (const c of ch) visitVNode(c);
    const dyn = vnode.dynamicChildren;
    if (Array.isArray(dyn)) for (const c of dyn) visitVNode(c);
    if (vnode.ssContent) visitVNode(vnode.ssContent);
    if (vnode.ssFallback) visitVNode(vnode.ssFallback);
  };

  for (const inst of rootInstances(ctx)) visitInstance(inst);
  return entries;
}

/** 搜索页、歌手页、专辑页的路由判定（行内批量勾选只在这几处出现） */
export function isBatchRoute(ctx) {
  const r = ctx?.router?.currentRoute?.value ?? ctx?.router?.currentRoute ?? {};
  const name = String(r.name || "");
  const path = String(r.path || "");
  if (name === "search" || name === "artist-detail" || name === "album-detail") return true;
  return /(^|\/)search(\/|$)/.test(path) || /\/artist\//.test(path) || /\/album\//.test(path);
}

export function findDrawerInstancePublic() {
  return findDrawerInstance();
}

function normalizeText(value) {
  return String(value ?? "")
    .replace(/\s+/g, "")
    .trim();
}
