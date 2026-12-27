#!/usr/bin/env node
/**
 * 音频规格检测：判断一个文件到底是 CD 级无损还是 Hi-Res。
 *
 * 用法：
 *   node tools/check-audio.mjs "E:\音乐\薛之谦\绅士\薛之谦 - 绅士.flac"
 *   node tools/check-audio.mjs "E:\音乐" --recursive
 *
 * 关注三项，而不是文件体积：
 *   16bit / 44.1kHz  = CD 级无损（SQ）
 *   24bit 以上        = Hi-Res
 *   体积大不等于音质高，24bit 的压缩率更高，同一首歌体积可能只多几个百分点
 */

import fs from "node:fs";
import path from "node:path";

const MP3_BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const MP3_RATES = [44100, 48000, 32000];

function readFlac(file) {
  const fd = fs.openSync(file, "r");
  const head = Buffer.alloc(64);
  fs.readSync(fd, head, 0, 64, 0);
  fs.closeSync(fd);
  if (head.toString("ascii", 0, 4) !== "fLaC") return null;
  const b = head.subarray(18, 26);
  const sampleRate = (b[0] << 12) | (b[1] << 4) | (b[2] >> 4);
  const channels = ((b[2] >> 1) & 0x07) + 1;
  const bits = (((b[2] & 0x01) << 4) | (b[3] >> 4)) + 1;
  const totalSamples = (b[3] & 0x0f) * 2 ** 32 + b.readUInt32BE(4);
  return { codec: "FLAC", sampleRate, channels, bits, seconds: sampleRate ? totalSamples / sampleRate : 0 };
}

function readMp3(file) {
  const fd = fs.openSync(file, "r");
  const buf = Buffer.alloc(4096);
  const n = fs.readSync(fd, buf, 0, 4096, 0);
  fs.closeSync(fd);
  let offset = 0;
  if (buf.toString("ascii", 0, 3) === "ID3" && n >= 10) {
    const size = ((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f);
    offset = 10 + size;
  }
  for (let i = offset; i < n - 4; i += 1) {
    if (buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) continue;
    const version = (buf[i + 1] >> 3) & 0x03;
    const layer = (buf[i + 1] >> 1) & 0x03;
    const bitrateIndex = (buf[i + 2] >> 4) & 0x0f;
    const rateIndex = (buf[i + 2] >> 2) & 0x03;
    if (layer !== 1 || bitrateIndex === 0 || bitrateIndex === 15 || rateIndex === 3) continue;
    const rate = MP3_RATES[rateIndex] / (version === 3 ? 1 : version === 2 ? 2 : 4);
    const channels = ((buf[i + 3] >> 6) & 0x03) === 3 ? 1 : 2;
    return { codec: "MP3", sampleRate: rate, channels, bits: null, kbps: MP3_BITRATES[bitrateIndex] };
  }
  return { codec: "MP3", sampleRate: 0, channels: 0, bits: null, kbps: 0 };
}

function describe(file) {
  const ext = path.extname(file).toLowerCase();
  const size = fs.statSync(file).size;
  let meta = null;
  try {
    if (ext === ".flac") meta = readFlac(file);
    else if (ext === ".mp3") meta = readMp3(file);
  } catch {
    /* 忽略 */
  }
  if (!meta) {
    return `${path.basename(file)}  无法解析（仅支持 .flac / .mp3）`;
  }
  const seconds = meta.seconds || 0;
  const kbps = meta.kbps || (seconds ? Math.round((size * 8) / seconds / 1000) : 0);
  let verdict = "";
  if (meta.codec === "FLAC") {
    // 先看声道：多声道不是 CD 规格（常见于全景声）
    if (meta.channels > 2) verdict = `多声道 ${meta.channels}ch`;
    else if (meta.bits >= 24 || meta.sampleRate > 48000) verdict = "Hi-Res";
    else verdict = "CD 级无损（SQ）";
  } else {
    verdict = kbps >= 300 ? "高品质 MP3（HQ）" : kbps > 0 ? `MP3 ${kbps}kbps` : "MP3";
  }
  const spec =
    meta.codec === "FLAC"
      ? `${meta.sampleRate / 1000}kHz / ${meta.bits}bit / ${meta.channels}ch`
      : `${meta.sampleRate / 1000}kHz / ${meta.channels}ch / ${kbps}kbps`;
  return [
    path.basename(file),
    `${(size / 1048576).toFixed(1)} MB`,
    seconds ? `${Math.round(seconds)}s` : "-",
    spec,
    `${kbps}kbps`,
    verdict,
  ].join("  |  ");
}

const args = process.argv.slice(2);
const recursive = args.includes("--recursive");
const targets = args.filter((a) => !a.startsWith("--"));
if (!targets.length) {
  console.log("用法: node tools/check-audio.mjs <文件或目录> [--recursive]");
  process.exit(1);
}

const files = [];
for (const target of targets) {
  const stat = fs.statSync(target);
  if (stat.isFile()) {
    files.push(target);
    continue;
  }
  const walk = (dir, depth) => {
    if (depth > 6) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (recursive) walk(full, depth + 1);
      } else if (/\.(flac|mp3)$/i.test(entry.name)) {
        files.push(full);
      }
    }
  };
  walk(target, 0);
}

if (!files.length) {
  console.log("没有找到可解析的 .flac / .mp3 文件");
  process.exit(0);
}

console.log("文件  |  体积  |  时长  |  规格  |  码率  |  判定\n" + "-".repeat(96));
for (const file of files) {
  try {
    console.log(describe(file));
  } catch (error) {
    console.log(`${path.basename(file)}  读取失败: ${error.message}`);
  }
}
