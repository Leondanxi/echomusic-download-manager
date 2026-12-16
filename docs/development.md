| 做法 | 耗时 |
|---|---|
| 9 个频段各起一次 ffmpeg + ffmpeg 出图 | 2606 ms |
| ffmpeg 单进程 `asplit` 多分支 + 按需出图 | 2880 ms |
| ffmpeg 只解码 + 自算 FFT（前 120 秒） | 741 ms |
| 同上，但分析整首（300 秒 / 55MB PCM） | 1035 ms |
| 上述 + 缓冲停顿修复 + 4MB 分块 | 350–1000 ms（视磁盘缓存） |
| 加缓存 / 并行解码 / 筛查 | 首次 560–800 ms；缓存命中 43–64 ms；两版本对比 959 ms |



**并行解码**：对比多个版本时每个版本写自己的 ，
 同时启动，FFT 仍串行（CPU 密集，串行更稳）。

**响度对齐**：对比时按整段 RMS 差补偿 ，并**在 spec 的浅拷贝上操作**，
避免污染缓存里的原始数据。# 开发笔记

## 宿主文件接口的路径语义（踩过的坑，维护必读）

宿主对「字符串路径」的处理**读写不一致**，这是 EchoMusic 插件开发最容易踩的坑，本仓库的代码全部按下面的实测结论写：

| 接口 | 传字符串时 |
|---|---|
| `writeFile` / `deleteFile` | 相对**插件目录**解析，并做越界检查 |
| `readFileBytes` / `readTextFile` / `listFiles` | 按**主进程 cwd** 解析（= 应用安装目录），所以相对路径读不到插件目录里的文件 |
| `stat` / `mkdir` / `copyFile` / `openMedia` | **直接抛 `INVALID_ARGUMENT`（"文件引用无效"）**，只接受 `{kind,directoryId,relativePath}` |

结论：

- 插件目录内的**读**一律用绝对路径（`ctx.descriptor.directory` + 相对路径）
- **写/删**用相对路径
- **stat / openMedia** 用授权引用

封装集中在 `src/pluginfs.js`（`pluginDirOf` / `absInPlugin` / `readBytes` / `fileSize` / `readText` / `probeExecutable`）。

交叉验证来源：官方 marketplace 里能正常工作的 `echo-music-download` 插件，读日志用 `readTextFile(logAbs)`（绝对路径），
`stat` 用 `{kind:'directory-file'}` 对象。

## 索引缓存的字段形态

`store.getMany(fp)` 返回的是**内存索引对象（camelCase）**，不是数据库行（snake_case）：

```js
{ fp, quality, status, duration, relPath, bytes, ext, directoryId, sha256, title, artist }
```

`store.list()` 返回的才是数据库行（`rel_path` / `directory_id`）。
两者混用会导致「记录明明存在却被过滤成 0 条」——「对比报文件不足」就是这个原因。
现在 `compareRecords` 与 `runCompare` 两种命名都接受，并且优先用记录里现成的 `fp`，不重建。

## 音质核验的流水线

```
input(文件/URL)                                  spectrum.js
  → pcm.js: ffmpeg 解码整首 → 私有目录 pcm-analysis-<slot>.raw
  → pcm.js: 等 -progress 出现 progress=end（不能靠文件大小猜，在线流会缓冲）
  → pcm.js: 按 4MB 分块读回 → 流式 FFT（640 列 × 4096 点，汉宁窗）
  → audioheader.js: 读文件头拿声明规格（FLAC STREAMINFO / WAV fmt）
  → dsp.js: 分频段能量、有效带宽、高频落差、整段 RMS
  → screening.js: 频带陡降 + 声明规格 → 筛查结论
  → render.js: canvas 上色 → toDataURL（data URL 直接给 img，不落盘）
  → spectrum.js: LRU 缓存（键 = 路径 + 源文件字节数），命中时连解码都跳过
```

**并行解码**：对比多个版本时每个版本写自己的 `pcm-analysis-<slot>.raw`，
`Promise.all` 同时启动；FFT 仍串行（CPU 密集，串行更稳）。

**响度对齐**：对比时按整段 RMS 差补偿 `refDb`，并且只在 spec 的**浅拷贝**上操作，
避免把缓存里的原始数据改坏。

### 为什么不用 ffmpeg 的 showspectrumpic

- `ffmpeg -hwaccels` 列出的 cuda/qsv/d3d11va 只作用于**视频解码**；`-filters` 里 GPU 滤镜全部是 `V->V`，
  而 `astats` / `bandpass` / `showspectrum(pic)` 是 `A->A` / `A->V`，纯 CPU
- 它只能出图，拿不到中间数据 → 多版本无法共用同一 dB 基准
- 它内部要重新解码 + FFT + 上色 + PNG 编码，比「只解码 + 自己算」慢 2–3 倍

### 流式 FFT 的关键细节

窗口**跨块**时必须保留上一块尾部的采样（carry），否则窗口前部会被当成静音。
第一版漏了这一步，与批量计算差了 149 dB；加上 carry 后，任意块大小都与批量结果**逐位一致（0.00e+0 dB）**。

## 解码结束判定

**不要**用「PCM 文件大小连续若干次不变」判断结束。在线流一缓冲停顿，文件大小就短暂不动，
会被误判成写完——现象是刚播放时分析只出 60 秒左右，播一会儿再跑才完整。

正解：`-progress <file>` + 等 `progress=end`；`out_time_us` 用来算进度百分比。
兜底：progress 文件始终没内容时，要求大小稳定 **3 秒**（而非 0.6 秒）才收尾。

## DSP 自证

合成信号验证（`docs/` 外的临时脚本，逻辑已固化进 harness 断言）：

| 用例 | 期望 | 实测 |
|---|---|---|
| 1kHz 正弦 FFT 峰值 bin | 1000 Hz | 1008 Hz（bin 分辨率 23.4Hz） |
| 两个正弦幅度比 10:1 | 20.0 dB | 20.0 dB |
| 白噪声各频段离散度 | < 2 dB | 1.4 dB |
| 无内容频段 | 落到 −110 dB 地板 | −110.0 dB |

与 ffmpeg `astats` 的差异解释：`bandpass` 是两极巴特沃斯，裙边很宽，所谓「20k 频段」会混入大量 8–20k 能量，
本实现用矩形 bin 平均，在频谱意义上更准。

## 插件源与发布

宿主的在线插件市场读的是一个 GitHub 仓库根目录的 `echo-plugins.json`：

```json
{
  "name": "源名称",
  "homepage": "https://github.com/<owner>/<repo>",
  "plugins": [
    { "id": "echo-download-manager", "path": "plugin",
      "repo": "https://github.com/<owner>/<repo>", "homepage": "...", "tags": ["..."] }
  ]
}
```

- `path` 指向仓库内**含 manifest.json 的目录**；本仓库用 `plugin/`，由 `build.mjs` 在构建后同步，
  所以插件源拿到的永远是可直接运行的四个文件，而不是源码。
- 用户添加源时填的是仓库根地址（`https://github.com/Leondanxi/echomusic-download-manager`）。
- ffmpeg 无法随在线安装下发（单文件 >100 MB，且仓库不适合放二进制），
  因此另有 `-full` 包：CI 从 BtbN 拉 LGPL 构建、只取 `ffmpeg.exe`，连同 `THIRD-PARTY-NOTICES.md` 一起打包。

## 测试策略

`harness.mjs` 不是纯单测，而是**模拟宿主**的集成验证：

- 假 fs：忠实实现上面那张表的语义（`stat` 拒绝字符串、读按 cwd 解析）
- 假 sqlite：真实 `node:sqlite`，可以用真 SQL 查询
- 假 ffmpeg：`process.launch` 被调用时按参数写出合成 PCM / 频谱统计 / `progress=end`
- jsdom：真实渲染页面与对话框，点击按钮验证交互（含对比表格、视图切换、删除确认）

> 注意：用 `stdio: "pipe"` 抓 ffmpeg 输出会因 astats 输出背压把耗时放大 2–6 倍，
> 真实宿主是 `stdio: "ignore"`，测性能时要按宿主行为来。

## 性能记录（同一台机器，94MB FLAC）

| 做法 | 耗时 |
|---|---|
| 9 个频段各起一次 ffmpeg + ffmpeg 出图 | 2606 ms |
| ffmpeg 单进程 `asplit` 多分支 + 按需出图 | 2880 ms |
| ffmpeg 只解码 + 自算 FFT（前 120 秒） | 741 ms |
| 同上，但分析整首（300 秒 / 55MB PCM） | 1035 ms |
| 上述 + 缓冲停顿修复 + 4MB 分块 | 350–1000 ms（视磁盘缓存） |
| 加缓存 / 并行解码 / 筛查 | 首次 560–800 ms；缓存命中 43–64 ms；两版本对比 959 ms |
