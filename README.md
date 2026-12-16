# 下载管理 + 音质核验

EchoMusic 插件。按账号可用音质把音乐下载到本地并管理，同时**核验文件的实际规格**——解码后自己算 FFT，给出频谱图与同曲多版本同轴对比。

![version](https://img.shields.io/badge/version-1.0.3-blue)
![license](https://img.shields.io/badge/license-MIT-green)
![platform](https://img.shields.io/badge/platform-Windows-lightgrey)
![tests](https://img.shields.io/badge/assertions-155-success)

![同曲多音质对比](docs/compare.png)

---

## 解决什么问题

音频文件的「24bit / 96kHz」是**容器里写的声明**，不是对内容强度的证明。把 44.1kHz 的素材重采样到 96kHz，文件会如实显示 96kHz，频谱却在 22.05kHz 处戛然而止。

声明可以抄，测量不能。所以这个插件把音频解码成 PCM 后自己算频谱：**带宽到哪、有没有人工截止，图上直接看**；同一首歌的不同版本还能画进同一坐标系，逐项对比。

## 功能

**下载**

- 8 档音质按优先级从高到低尝试，取账号当前能拿到的第一档
- 批量下载（原生批量操作栏 / 播放队列整队导入）
- 指纹去重；文件被删或移动会自动重下；同音质重复下载会校验后接管，不产生 `(1)` 副本
- 可选转码：WAV / ALAC / AIFF / DSD（失败保留原始文件）
- 逐条管理：**播放** / 核验 / 对比 / 重新下载 / 删除（可选同时删音频与歌词）
- 列表自带常驻滚动条（可拖动定位）；搜索支持**拼音与首字母**（输入 `dayu` 找《大鱼》）

**核验**

- 三种对象：账号最高可用 / 播放器当前实际使用的流 / 本地文件
- **本地音乐插件的曲目也能直接核验**：识别 `file://` 地址后直接按文件分析，不走酷狗取流
- FLAC / WAV / MP3 用内置解码（与「本地音乐」插件同一口径），不再强依赖 ffmpeg
- 覆盖整首（在线流同样），柱状图 ⇄ 频谱图两个视图
- 给出**声明规格**（读文件头）与**实测带宽**，并据此筛查
- 同曲多版本对比：同一频率轴、同一 dB 基准，可导出 CSV
- 全库核验：批量扫描已下载文件，列出可疑项

---

## 安装

### 方式一：从插件源在线安装（推荐）

1. 打开 EchoMusic 的插件管理页面，找到「插件源」相关设置（不同版本菜单名称可能略有差异），添加地址：

   ```
   https://github.com/Leondanxi/echomusic-download-manager
   ```

2. 在在线插件列表里找到「下载管理 + 音质核验」，点安装。
3. 还需要一个 `ffmpeg.exe`：下载 [BtbN/FFmpeg-Builds](https://github.com/BtbN/FFmpeg-Builds/releases) 的 **essentials** 包，把其中的 `ffmpeg.exe` 放进插件目录的 `bin\` 子目录（插件管理里可以直接打开插件目录）。
4. 重启 EchoMusic，在插件管理里启用。

> 如果你的 EchoMusic 版本没有「自定义插件源」入口，请直接用方式二。

> 为什么在线安装还要手动放 ffmpeg：插件源只能下发插件自身的文件，而 ffmpeg 单文件超过 100 MB，无法放进代码仓库。想要一步到位请用方式二的全量包。

### 方式二：下载安装包

从 [Releases](https://github.com/Leondanxi/echomusic-download-manager/releases) 下载，二选一：

| 包 | 内容 | 适合 |
|---|---|---|
| `echo-download-manager-1.0.0.zip` | 仅插件本体（约 65 KB） | 已有 ffmpeg，或只想手动放置 |
| `echo-download-manager-1.0.0-full.zip` | 插件 + `bin\ffmpeg.exe`（LGPL 构建，约 50 MB） | 想解压即用 |

解压到插件目录即可：

```
%APPDATA%\echo-music\plugins\echo-download-manager\
├─ manifest.json
├─ index.js
├─ style.css
├─ icon.svg
└─ bin\ffmpeg.exe      ← full 包已附带
```

> 首次转码或核验时，宿主会询问「允许插件启动本地程序？」，点**允许并记住**。该授权按「插件版本 + 程序指纹」记录，插件更新后会再问一次，属宿主机制。

---

## 使用

| 想做的事 | 入口 |
|---|---|
| 下载当前播放的歌 | 播放栏 / 右键菜单的「下载」 |
| 批量下载 | 选中多首 → 原生批量操作栏「下载」 |
| 核验一首歌 | 播放栏「音质核验」，或下载列表每行的「核验」 |
| 对比同曲不同音质 | 各下载一次 → 列表点「对比」 |
| 找出库里可疑文件 | 下载页「全库核验」 |

核验窗口里，「本次分析」与「播放器音质」是两行：前者是你在看的这份文件/流，后者是播放器此刻实际使用的。两者不同不代表出错，播放器可能停在较低档位。

---

## 原理

### 频谱图是什么

把时间切成若干段，每段加窗后做离散傅里叶变换（DFT），得到该段的频率成分强度；把「时间 × 频率 × 强度」画成二维图像，就是频谱图（spectrogram）。插件固定取 640 个时间窗、每窗 4096 点，用汉宁窗抑制截断造成的频谱泄漏，再按 90 分位聚合到 100 Hz 的频率格。

### 为什么能判断「上采样」

采样定理指出：采样率 `fs` 只能表示低于 `fs/2`（奈奎斯特频率）的成分。44.1kHz 的素材上限是 22.05kHz，把它重采样到 96kHz 只是插值放大，**22.05kHz 以上仍然没有内容**，会在频谱图上部留下一条陡降边界。插件统一把音频解码到 96kHz（奈奎斯特 48kHz），因此所有版本共用同一条频率轴，边界位置可以直接比较。

判据与口径：

| 指标 | 定义 |
|---|---|
| 有效带宽 | 相对峰值下降不超过 50 dB 的最高频率 |
| 频带陡降 | 1.2 kHz 窗口内下降 ≥ 20 dB（自然滚降做不到这么快） |
| 高频落差 | 16 kHz 以上相对 1–4 kHz 的能量差 |
| 响应 | 按整段 RMS 补偿各版本电平差，避免「更响=更好」的错觉 |

结论分五档：`高频完整` / `符合声明` / `疑似上采样` / `疑似有损转码` / `无法判断`。判定必须结合**声明采样率**：声明 48kHz 却在 23kHz 截止是正常的（奈奎斯特 24kHz），只有声明 96kHz 却在 22kHz 断掉才可疑。

### 局限

- 这是**筛查**，不是鉴定。安静录音、老模拟母带、刻意的低通都会呈现类似边界。
- 频谱不反映母带质量：重压过的重制版可能「通过检测」却更响更糊。
- 分析在线流得到的是**这一次取流**的结论，不代表平台整体，也不等于你 DAC 收到的信号。
- 分析在线流需完整拉取该曲（数十 MB），首次会等待。

---

## 开发

与「本地音乐」插件共用的核心模块（`dsp/screening/render/audioheader/decode`）必须逐字节一致，
CI 会跑 `npm run shared:check` 拦住漂移；改动共享模块要两个仓库一起改，再用 `npm run shared:write` 更新清单。

```bash
npm install
npm run verify     # 构建 + 155 项断言
```

`build.mjs` 产出 `dist-plugin/`（手动安装用）与 `plugin/`（插件源在线安装直接读取）。
`harness.mjs` 是模拟宿主的集成验证：假文件系统（忠实实现宿主的路径语义）、真实 SQLite、假 ffmpeg、jsdom 渲染真实界面并点击。

技术细节见 [docs/development.md](docs/development.md)，参与开发见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 第三方组件

`-full` 包内附带的 `ffmpeg.exe` 来自 [BtbN/FFmpeg-Builds](https://github.com/BtbN/FFmpeg-Builds) 的 **LGPL** 构建，按其许可证分发，来源与版本见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。可自行替换为任意 ffmpeg 构建。

## 免责声明

仅供个人合法获取与核验自己有权访问的音频。请遵守所在地法律与音乐服务条款；不要用它绕过付费墙或传播版权内容。

## License

[MIT](LICENSE)
