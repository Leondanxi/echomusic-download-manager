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
        this.ctx.toast?.warning?.("没有读到可下载的歌曲");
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

    const selectAll = host.parentElement?.querySelector?.('.batch-selection input[type="checkbox"]');
    const fullySelected = Boolean(selectAll && selectAll.checked && !selectAll.indeterminate);
    if (fullySelected) {
      return { songs: all, scopeLabel: `列表全部 ${all.length} 首` };
    }

    const selected = matchSelectedRows(host, all);
    if (selected.length > 0 && selected.length < all.length) {
      return { songs: selected, scopeLabel: `已勾选 ${selected.length} 首（可见范围）` };
    }
    if (selected.length === all.length) {
      return { songs: all, scopeLabel: `列表全部 ${all.length} 首` };
    }
    return { songs: all, scopeLabel: `列表全部 ${all.length} 首（未识别到勾选）` };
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

function normalizeText(value) {
  return String(value ?? "")
    .replace(/\s+/g, "")
    .trim();
}
