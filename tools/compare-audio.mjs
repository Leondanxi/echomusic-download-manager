#!/usr/bin/env node
/**
 * 对比两个音频文件是不是"同一份东西"。
 *
 * 用途：Keeper 缓存下来的 Hi-Res 与下载插件下到的 Hi-Res 是不是同源？
 *
 * 用法：
 *   node tools/compare-audio.mjs "E:\音乐\Cache\audio\xxx.high.none.flac" "E:\音乐\薛之谦\绅士\薛之谦 - 绅士.flac"
 *
 * 判定口径：
 *   - 大小 + MD5 都相同  → 字节级一致，就是 CDN 上的同一个文件
 *   - MD5 不同但规格相同 → 不是同一份流（可能不同音质档位，或写了不同标签）
 *   - 规格不同           → 音质档位不同，体积没有可比性
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

function flacSpec(file) {
  const fd = fs.openSync(file, "r");
  const head = Buffer.alloc(26);
  fs.readSync(fd, head, 0, 26, 0);
  fs.closeSync(fd);
  if (head.toString("ascii", 0, 4) !== "fLaC") return null;
  const b = head.subarray(18, 26);
  const sampleRate = (b[0] << 12) | (b[1] << 4) | (b[2] >> 4);
  const channels = ((b[2] >> 1) & 0x07) + 1;
  const bits = (((b[2] & 0x01) << 4) | (b[3] >> 4)) + 1;
  const totalSamples = (b[3] & 0x0f) * 2 ** 32 + b.readUInt32BE(4);
  return {
    sampleRate,
    channels,
    bits,
    seconds: sampleRate ? totalSamples / sampleRate : 0,
  };
}

function md5(file) {
  const hash = crypto.createHash("md5");
  const chunk = Buffer.alloc(1024 * 1024);
  const fd = fs.openSync(file, "r");
  try {
    for (;;) {
      const read = fs.readSync(fd, chunk, 0, chunk.length, null);
      if (!read) break;
      hash.update(chunk.subarray(0, read));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest("hex");
}

function describe(file) {
  const size = fs.statSync(file).size;
  const spec = flacSpec(file);
  const digest = md5(file);
  const seconds = spec?.seconds ?? 0;
  return {
    file,
    name: path.basename(file),
    size,
    md5: digest,
    spec,
    kbps: seconds ? Math.round((size * 8) / seconds / 1000) : 0,
    seconds,
  };
}

const [a, b] = process.argv.slice(2, 4);
if (!a || !b) {
  console.log('用法: node tools/compare-audio.mjs "<文件A>" "<文件B>"');
  process.exit(1);
}

const left = describe(a);
const right = describe(b);

for (const item of [left, right]) {
  const spec = item.spec
    ? `${item.spec.sampleRate / 1000}kHz / ${item.spec.bits}bit / ${item.spec.channels}ch`
    : "非 FLAC，未解析";
  console.log(
    [
      item.name,
      `${(item.size / 1048576).toFixed(2)} MB`,
      item.seconds ? `${Math.round(item.seconds)}s` : "-",
      spec,
      `${item.kbps}kbps`,
      `md5 ${item.md5.slice(0, 12)}…`,
    ].join("  |  "),
  );
}

console.log("-".repeat(96));
const sameMd5 = left.md5 === right.md5;
const sameSpec =
  left.spec &&
  right.spec &&
  left.spec.sampleRate === right.spec.sampleRate &&
  left.spec.bits === right.spec.bits &&
  left.spec.channels === right.spec.channels;
const sizeDiff = right.size ? ((left.size - right.size) / right.size) * 100 : 0;

if (sameMd5) {
  console.log(`结论：字节完全一致（MD5 相同），是同一个上游文件。体积差 ${sizeDiff.toFixed(2)}%`);
} else if (sameSpec) {
  console.log(
    `结论：规格相同（同档音质），但内容不是同一份流。体积差 ${sizeDiff.toFixed(2)}%，` +
      `差异通常来自标签/容器写入或不同 CDN 切片。`,
  );
} else {
  const l = left.spec ? `${left.spec.bits}bit/${left.spec.sampleRate}` : "?";
  const r = right.spec ? `${right.spec.bits}bit/${right.spec.sampleRate}` : "?";
  console.log(`结论：音质档位不同（A=${l}，B=${r}），体积不可比。`);
}
