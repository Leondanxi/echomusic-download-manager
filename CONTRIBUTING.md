# 参与开发

## 环境

- Node.js 22+（测试用到 `node:sqlite`）
- Windows（插件本身只支持 Windows 宿主）

```bash
npm install
npm run verify        # 构建 + 184 项断言
```

## 目录

```
src/
  index.js            入口：构造依赖、注册 UI（只做接线）
  spectrumActions.js  核验 / 对比 / 删除 的业务动作
  spectrum.js         解码 + 流式 FFT 流水线
  dsp.js              纯计算：FFT、加窗、频谱累加器、频段统计（无 DOM，可在 node 里验证）
  render.js           纯渲染：栅格化 + canvas 上色（可注入 canvas 工厂）
  pluginfs.js         插件目录文件访问（路径语义的唯一出口）
  store.js            SQLite 索引与内存缓存
  downloader.js       下载队列与落盘
  transcode.js        ffmpeg 转码
  source.js           音质清单与取流
  ui/                 页面与对话框（Vue 渲染函数）
build.mjs             esbuild 打包到 dist-plugin/ 并同步 plugin/
harness.mjs           模拟宿主的集成验证
echo-plugins.json     插件源索引（在线安装读这个）
plugin/               在线安装直接取用的构建产物（需提交）
THIRD-PARTY-NOTICES.md  ffmpeg 等第三方组件声明
```

## 改动约定

1. **不要绕过 `pluginfs.js`** 直接拼路径：宿主的读接口按主进程 cwd 解析相对路径，
   而 `stat` 只接受授权引用。踩这个坑会得到「文件明明在，却检测不到」。
2. **索引用两套字段名**：`store.getMany()` 是 camelCase 缓存对象，`store.list()` 是 snake_case 数据库行。
   跨层传递时要么归一，要么两种都接受。
3. **新增行为请补断言**：`harness.mjs` 里每一段都以 `check(标题, 条件, 实际值)` 结尾，
   失败时会打印实际值，便于定位。
4. **性能相关改动请给出前后对比**：参考 `docs/development.md` 的性能记录表。
5. 提交前跑 `npm run verify`，确保全绿。
6. **改了 `src/` 必须同时提交 `plugin/`**：`npm run build` 会把产物同步过去，
   CI 会校验两者一致，不同步会直接失败（插件源在线安装读的就是 `plugin/`）。

## 提交信息

```
<type>(<scope>): <subject>
```

`type` 用 `feat` / `fix` / `perf` / `refactor` / `docs` / `test` / `chore`。
`scope` 可用 `download` / `spectrum` / `store` / `ui` / `build`。
