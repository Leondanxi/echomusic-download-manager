/**
 * Vue 运行时桥。
 *
 * 插件入口是 Blob URL 加载的 ESM，不能 bare import 'vue'，只能用 ctx.vue。
 * 所以这里做一个延迟绑定的 h / Fragment：esbuild 把 JSX 编译成 h(...)，运行时才注入真正的 Vue。
 */

let V = null;

export let Fragment = null;

export function setVue(vue) {
  V = vue;
  Fragment = vue.Fragment ?? "fragment";
}

export function getVue() {
  if (!V) throw new Error("Vue 运行时尚未注入，插件初始化未完成");
  return V;
}

export function h(...args) {
  if (!V) throw new Error("Vue 运行时尚未注入，插件初始化未完成");
  return V.h(...args);
}

export function createReactive(initial) {
  return getVue().reactive(initial);
}

export function ref(value) {
  return getVue().ref(value);
}

export function computed(getter) {
  return getVue().computed(getter);
}

export function watch(source, cb, options) {
  return getVue().watch(source, cb, options);
}

/** 交互状态：手动下载对话框（单曲 / 批量共用） */
export function createUIState() {
  const { reactive } = getVue();
  return reactive({
    dialog: {
      open: false,
      mode: "single", // single | batch
      song: null,
      songs: [],
      count: 0,
      scopeLabel: "",
      loading: false,
      qualities: [],
      selectedQuality: "",
      /** 单曲模式可多选音质，一次排入多个任务 */
      selectedQualities: [],
      directoryId: "",
      directoryName: "",
      note: "",
      busy: false,
    },
    spectrum: {
      open: false,
      /** 最小化：窗口藏起来，分析继续；分析结束自动重新弹出；完成后最小化则保留结果 */
      minimized: false,
      /** 正在/最近分析的对象（最小化条上显示） */
      targetLabel: "",
      loading: false,
      progress: "",
      error: "",
      result: null,
      // 分析对象：best=插件按最高优先级解析 / player=播放器当前流 / local=已下载文件
      mode: "best",
      // 展示形态：bars=分频段强度（默认） / map=强度-频率-时间彩色地图
      view: "bars",
      // 多版本对比（同一首歌的多个本地音质）
      compare: {
        ready: false,
        imageUrl: "",
        versions: [],
        error: "",
      },
    },
    // 整库核验：逐条跑，可中途取消
    scan: {
      open: false,
      running: false,
      cancel: false,
      done: 0,
      total: 0,
      items: [],
      error: "",
    },
    // 删除某一行下载记录时的二次确认（带"同时删除本地文件"复选框）
    rowDelete: {
      open: false,
      row: null,
      removeFile: false,
      busy: false,
      error: "",
    },
    toast: "",
    ffmpeg: { available: false, checked: false, reason: "" },
  });
}
