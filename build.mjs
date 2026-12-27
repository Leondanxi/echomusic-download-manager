import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";

const outDir = "dist-plugin";
/** 仓库里给「插件源」直接取用的目录：只含运行所需文件 */
const pluginDir = "plugin";
const distOnly = process.argv.includes("--dist-only");

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const result = await esbuild.build({
  entryPoints: ["src/index.js"],
  bundle: true,
  format: "esm",
  outfile: path.join(outDir, "index.js"),
  jsx: "transform",
  jsxFactory: "h",
  jsxFragment: "Fragment",
  loader: { ".jsx": "jsx" },
  target: ["chrome120"],
  charset: "utf8",
  legalComments: "none",
  minify: process.argv.includes("--minify"),
  metafile: true,
  logLevel: "info",
});

fs.copyFileSync("src/style.css", path.join(outDir, "style.css"));
fs.copyFileSync("manifest.json", path.join(outDir, "manifest.json"));
if (fs.existsSync("icon.svg")) fs.copyFileSync("icon.svg", path.join(outDir, "icon.svg"));

// 插件源（在线安装）直接读仓库里的 plugin/，所以构建后同步一份
if (!distOnly) {
  fs.rmSync(pluginDir, { recursive: true, force: true });
  fs.mkdirSync(pluginDir, { recursive: true });
  for (const name of fs.readdirSync(outDir)) {
    fs.copyFileSync(path.join(outDir, name), path.join(pluginDir, name));
  }
}

const bytes = fs.statSync(path.join(outDir, "index.js")).size;
console.log(`\n构建完成 → ${outDir}/index.js  (${(bytes / 1024).toFixed(1)} KB)`);
if (!distOnly) console.log(`已同步在线安装目录 → ${pluginDir}/`);
console.log("手动安装：把 dist-plugin 整个目录复制到 EchoMusic 插件目录。\n");
