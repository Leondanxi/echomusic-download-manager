/**
 * 行内批量选择：在「搜索结果」「歌手歌曲」两页给歌曲行加复选框，
 * 底部浮出「已选 N 首 / 全选 / 清空 / 下载所选」。
 *
 * 为什么不直接复用宿主的批量抽屉：
 *   抽屉的选中集合是组件闭包里的 ref，生产构建拿不到；而且虚拟列表只渲染可见行。
 *   行内勾选由插件自己记（按 data-song-id），滚动不丢；点下载时再通过抽屉组件的
 *   props.songs 把 id 还原成完整 Song 对象（同一份数据，不会错配）。
 */

import { findDrawerInstancePublic, isBatchRoute, pickSongsByIds } from "./batch.js";

const PICK_ATTR = "data-edm-pick";
const BAR_ID = "edm-batch-bar";

export class InlineBatchSelect {
  constructor({ ctx, ui, actions }) {
    this.ctx = ctx;
    this.ui = ui;
    this.actions = actions;
    this.observer = null;
    this.timer = null;
    this.offRoute = null;
    this.bar = null;
    this.countEl = null;
    this.selected = new Set();
    this.boxes = new Map(); // songId -> button
    this.active = false;
    this.busy = false;
  }

  supported() {
    try {
      return isBatchRoute(this.ctx);
    } catch {
      return false;
    }
  }

  start() {
    if (this.observer || typeof MutationObserver === "undefined") return false;
    this.observer = new MutationObserver(() => this.schedule());
    this.observer.observe(document.body, { childList: true, subtree: true });
    try {
      const off = this.ctx.router?.afterEach?.(() => this.onRouteChange());
      if (typeof off === "function") this.offRoute = off;
    } catch {
      /* 路由钩子不可用就靠扫描时判断 */
    }
    this.ensureBar();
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
    this.bar?.remove();
    this.bar = null;
    for (const el of document.querySelectorAll(`[${PICK_ATTR}]`)) el.remove();
    for (const row of document.querySelectorAll(".edm-pick-row")) row.classList.remove("edm-pick-row");
    document.body?.classList?.remove("edm-batch-on");
    this.boxes.clear();
    this.selected.clear();
  }

  schedule() {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      try {
        this.scan();
      } catch (error) {
        console.warn("[echo-download] 行内批量扫描失败", error?.message || error);
      }
    }, 180);
  }

  onRouteChange() {
    if (!this.supported()) {
      this.selected.clear();
      this.syncBoxes();
    }
    this.schedule();
  }

  /** 扫描当前页面的歌曲行，缺复选框的补上；离开支持页面时收起 */
  scan() {
    const active = this.supported();
    if (active !== this.active) {
      this.active = active;
      if (!active) this.selected.clear();
    }
    document.body?.classList?.toggle("edm-batch-on", active);

    if (active) {
      const rows = document.querySelectorAll("[data-song-id]");
      for (const row of rows) {
        if (row.closest?.(".batch-drawer")) continue; // 抽屉里的行不重复加
        const id = String(row.getAttribute("data-song-id") || "");
        if (!id) continue;
        const existing = row.querySelector(`[${PICK_ATTR}]`);
        if (existing) {
          this.boxes.set(id, existing);
          continue;
        }
        this.inject(row, id);
      }
    }

    this.syncBoxes();
    this.updateBar();
  }

  inject(row, id) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "edm-pick";
    btn.setAttribute(PICK_ATTR, "1");
    btn.setAttribute("aria-label", "选择这首歌");
    btn.setAttribute("aria-pressed", "false");
    btn.innerHTML =
      '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 4.8"/></svg>';

    // 点复选框不能触发行本身的点击（播放）与双击
    const stop = (e) => {
      e.stopPropagation();
      e.preventDefault();
    };
    btn.addEventListener("pointerdown", stop, true);
    btn.addEventListener("mousedown", stop, true);
    btn.addEventListener("dblclick", stop, true);
    btn.addEventListener("click", (e) => {
      stop(e);
      this.toggle(id);
    }, true);

    row.classList.add("edm-pick-row");
    row.appendChild(btn);
    this.boxes.set(id, btn);
    btn.classList.toggle("on", this.selected.has(id));
    btn.setAttribute("aria-pressed", this.selected.has(id) ? "true" : "false");
  }

  toggle(id) {
    if (this.selected.has(id)) this.selected.delete(id);
    else this.selected.add(id);
    this.syncBoxes();
    this.updateBar();
  }

  syncBoxes() {
    for (const [id, btn] of this.boxes) {
      const on = this.selected.has(id);
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  ensureBar() {
    if (this.bar) return;
    const bar = document.createElement("div");
    bar.id = BAR_ID;
    bar.className = "edm-batch-bar";
    bar.innerHTML =
      '<span class="edm-batch-count"></span>' +
      '<button type="button" class="edm-bar-btn" data-act="all">全选本页</button>' +
      '<button type="button" class="edm-bar-btn" data-act="clear">清空</button>' +
      '<button type="button" class="edm-bar-btn primary" data-act="download">下载所选</button>' +
      '<button type="button" class="edm-bar-close" data-act="close" aria-label="关闭">✕</button>';
    bar.addEventListener("click", (e) => {
      const t = e.target?.closest?.("[data-act]");
      if (!t) return;
      e.preventDefault();
      e.stopPropagation();
      const act = t.getAttribute("data-act");
      if (act === "all") this.selectAllVisible();
      else if (act === "clear") this.clear();
      else if (act === "download") void this.downloadSelected();
      else if (act === "close") this.clear();
    });
    document.body.appendChild(bar);
    this.bar = bar;
    this.countEl = bar.querySelector(".edm-batch-count");
  }

  updateBar() {
    if (!this.bar) return;
    const show = this.active && this.selected.size > 0;
    this.bar.classList.toggle("on", show);
    if (this.countEl) {
      this.countEl.textContent = this.busy ? `处理中…（已选 ${this.selected.size} 首）` : `已选 ${this.selected.size} 首`;
    }
    const dl = this.bar.querySelector('[data-act="download"]');
    if (dl) dl.disabled = this.busy;
  }

  selectAllVisible() {
    const rows = document.querySelectorAll("[data-song-id]");
    for (const row of rows) {
      if (row.closest?.(".batch-drawer")) continue;
      const id = String(row.getAttribute("data-song-id") || "");
      if (id) this.selected.add(id);
    }
    this.syncBoxes();
    this.updateBar();
  }

  clear() {
    this.selected.clear();
    this.syncBoxes();
    this.updateBar();
  }

  /** 用宿主抽屉组件里的 songs（与列表同源）按 id 还原完整歌曲对象 */
  async downloadSelected() {
    if (this.busy || this.selected.size === 0) return;
    this.busy = true;
    this.updateBar();
    try {
      const drawer = findDrawerInstancePublic();
      const all = Array.isArray(drawer?.props?.songs) ? drawer.props.songs : [];
      if (!all.length) {
        this.ctx.toast?.warning?.("没读到当前列表的歌曲数据，请刷新页面后再试");
        return;
      }
      const songs = pickSongsByIds(all, this.selected);
      if (!songs.length) {
        this.ctx.toast?.warning?.("选中的歌曲不在当前列表里，请重新勾选");
        return;
      }
      if (songs.length < this.selected.size) {
        this.ctx.toast?.info?.(`已识别 ${songs.length} 首（共选 ${this.selected.size} 首）`);
      }
      this.busy = false;
      this.updateBar();
      await this.actions.openBatchDialog(songs, `已选 ${songs.length} 首`);
      this.clear();
    } catch (error) {
      this.ctx.toast?.danger?.(`读取所选歌曲失败：${error?.message || "未知原因"}`);
    } finally {
      this.busy = false;
      this.updateBar();
    }
  }
}

export function createInlineBatchSelect(deps) {
  return new InlineBatchSelect(deps);
}
