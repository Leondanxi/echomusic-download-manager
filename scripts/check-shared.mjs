/**
 * 同源校验：两个插件共用的核心模块必须逐字节一致。
 *
 * 为什么用哈希清单而不是"复制时检查"：插件各自打包、互不 import，
 * 唯一能防止两边悄悄走偏的机械手段就是把这个约定写进 CI。
 * 改共享模块时必须两个仓库一起改、一起更新清单——这是有意为之的摩擦。
 *
 * 用法：node scripts/check-shared.mjs [--write]
 */

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const MANIFEST = ".shared-sync.json";
const write = process.argv.includes("--write");

if (!fs.existsSync(MANIFEST)) {
  console.error(`缺少 ${MANIFEST}；先执行 node scripts/check-shared.mjs --write 生成`);
  process.exit(1);
}

const map = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const keys = Object.keys(map.files).sort();

if (write) {
  const next = { ...map, files: {} };
  for (const file of keys.length ? keys : map.files ? Object.keys(map.files) : []) {
    if (!fs.existsSync(file)) continue;
    next.files[file] = hash(file);
  }
  fs.writeFileSync(MANIFEST, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`已写入 ${MANIFEST}`);
  process.exit(0);
}

let bad = 0;
for (const file of keys) {
  if (!fs.existsSync(file)) {
    console.error(`✗ 缺少共享模块：${file}`);
    bad += 1;
    continue;
  }
  const actual = hash(file);
  if (actual !== map.files[file]) {
    console.error(`✗ ${file} 与基准不一致\n    期望 ${map.files[file]}\n    实际 ${actual}`);
    bad += 1;
  }
}

if (bad) {
  console.error(
    `\n同源校验失败（${bad} 个文件）。若确实要改共享模块：\n` +
      "  1) 在另一个仓库同步同样的改动；\n" +
      "  2) 两边都执行 npm run shared:write 更新清单；\n" +
      "  3) 两个仓库的改动一起提交。",
  );
  process.exit(1);
}

console.log(`同源校验通过（${keys.length} 个模块）`);

function hash(file) {
  // 按 LF 归一化后再哈希：仓库里存的是 LF，工作区可能是 CRLF，
  // 不归一化会让本地通过、CI 失败（踩过一次）。
  const text = fs.readFileSync(file, "utf8").split("\r\n").join("\n");
  return createHash("sha256").update(text, "utf8").digest("hex");
}
