/**
 * 读音频文件头，拿到**声明**的采样率/位深/声道。
 *
 * 为什么需要：所有分析都统一重采样到 96kHz，所以"频谱在 22.05k 处断崖"这件事本身
 * 无法区分「本来就是 CD」和「CD 上采样后当 Hi-Res 卖」。
 * 判断真伪必须把**声明值**和**实测带宽**放在一起看。
 */

const asciiz = (bytes, offset, len) =>
  String.fromCharCode(...bytes.subarray(offset, offset + len));

/**
 * @returns {{container:string, sampleRate:number, bitsPerSample:number, channels:number, totalSamples:number}|null}
 */
export function parseAudioHeader(bytes) {
  if (!bytes || bytes.length < 32) return null;
  const head = asciiz(bytes, 0, 4);
  if (head === "fLaC") return parseFlac(bytes);
  if (head === "RIFF" && asciiz(bytes, 8, 4) === "WAVE") return parseWav(bytes);
  if (asciiz(bytes, 4, 4) === "ftyp") return { container: "m4a", sampleRate: 0, bitsPerSample: 0, channels: 0, totalSamples: 0 };
  if (head.startsWith("ID3")) return { container: "mp3", sampleRate: 0, bitsPerSample: 0, channels: 0, totalSamples: 0 };
  return null;
}

function parseFlac(bytes) {
  // 4B "fLaC" + 4B 块头（type/len）+ 34B STREAMINFO
  if (bytes.length < 42) return null;
  const b = bytes.subarray(18, 26); // STREAMINFO 的 64 位打包区
  const sampleRate = (b[0] << 12) | (b[1] << 4) | (b[2] >> 4);
  const channels = ((b[2] >> 1) & 0x07) + 1;
  const bitsPerSample = (((b[2] & 0x01) << 4) | (b[3] >> 4)) + 1;
  const totalSamples = (b[3] & 0x0f) * 2 ** 32 + ((b[4] << 24) >>> 0) + (b[5] << 16) + (b[6] << 8) + b[7];
  return { container: "flac", sampleRate, bitsPerSample, channels, totalSamples };
}

function parseWav(bytes) {
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = asciiz(bytes, offset, 4);
    const size = bytes[offset + 4] | (bytes[offset + 5] << 8) | (bytes[offset + 6] << 16) | (bytes[offset + 7] << 24);
    if (id === "fmt " && offset + 24 <= bytes.length) {
      const p = offset + 8;
      return {
        container: "wav",
        channels: bytes[p + 2] | (bytes[p + 3] << 8),
        sampleRate: bytes[p + 4] | (bytes[p + 5] << 8) | (bytes[p + 6] << 16) | (bytes[p + 7] << 24),
        bitsPerSample: bytes[p + 14] | (bytes[p + 15] << 8),
        totalSamples: 0,
      };
    }
    offset += 8 + size + (size % 2);
  }
  return { container: "wav", sampleRate: 0, bitsPerSample: 0, channels: 0, totalSamples: 0 };
}

/** 人类可读的声明规格，例如 "96 kHz · 24 bit · 2ch" */
export function describeDeclared(declared) {
  if (!declared) return "";
  const { sampleRate, bitsPerSample, channels } = declared;
  if (!sampleRate) return declared.container ? `${declared.container}（未能读出规格）` : "";
  const khz = sampleRate % 1000 === 0 ? `${sampleRate / 1000}` : `${(sampleRate / 1000).toFixed(1)}`;
  return `${khz} kHz · ${bitsPerSample || "?"} bit${channels ? ` · ${channels}ch` : ""}`;
}
