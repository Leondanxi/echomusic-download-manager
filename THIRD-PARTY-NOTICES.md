# 第三方组件声明

本项目的源代码以 MIT 许可证发布（见 `LICENSE`）。

## ffmpeg

`echo-download-manager-*-full.zip` 内含的 `bin/ffmpeg.exe` **不是本项目的产物**，它来自：

- 项目：FFmpeg — https://ffmpeg.org/
- 构建来源：BtbN/FFmpeg-Builds — https://github.com/BtbN/FFmpeg-Builds
- 构建类型：`ffmpeg-master-latest-win64-lgpl`（LGPL 构建，未启用 GPL 组件）
- 许可证：LGPL v3（详见 FFmpeg 源码树中的 `COPYING.LGPLv3`）

分发说明：

- 该二进制以**独立可执行文件**形式随包提供，本插件通过子进程调用它，不与其静态链接。
- 对应源代码可从上述构建仓库获取；如需自行编译，请参考 FFmpeg 官方文档。
- 你也可以不使用随包附带的版本，把它替换为任意自行获取的 ffmpeg 构建——插件只要求 `bin/ffmpeg.exe` 存在且可执行。

`echo-download-manager-*.zip`（不含 `-full`）**不包含**任何 ffmpeg 二进制，仅含本项目代码。

## 运行环境依赖

本插件依赖宿主 EchoMusic 提供的 Vue 运行时与插件接口，不额外打包第三方 JavaScript 库；构建期使用 esbuild 进行打包，测试期使用 jsdom 与 vue，均为开发依赖，不进入分发包。
