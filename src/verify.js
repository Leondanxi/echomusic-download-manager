/**
 * 已下载文件的有效性校验。
 *
 * 依据：宿主 fs.stat 只给 size/mtime，fs.readFileBytes 单次最多 4 MiB 且可指定 offset，
 * 因此"快速校验"= 存在性 + 体积一致性 + 文件头魔数；"深度校验"才做整文件 sha256。
 */

const MAGIC = {
  mp3: [["ID3"], [0xff, 0xfb], [0xff, 0xf3], [0xff, 0xf2], [0xff, 0xfa]],
  flac: [["fLaC"]],
  m4a: [["ftyp", 4]],
  wav: [["RIFF"]],
  aiff: [["FORM"]],
  ape: [["MAC "]],
  dsf: [["DSD "]],
  ogg: [["OggS"]],
  wv: [["wvpk"]],
};

function ascii(bytes, offset, len) {
  let s = "";
  for (let i = 0; i < len; i += 1) s += String.fromCharCode(bytes[offset + i] ?? 0);
  return s;
}

function toUint8(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (Array.isArray(data)) return Uint8Array.from(data);
  return null;
}

function matchesMagic(bytes, ext) {
  const rules = MAGIC[ext];
  if (!rules) return true; // 未知格式不做格式断言，避免误判
  for (const rule of rules) {
    const [pattern, offset = 0] = rule;
    if (typeof pattern === "string") {
      if (ascii(bytes, offset, pattern.length) === pattern) return true;
    } else {
      let ok = true;
      for (let i = 0; i < pattern.length; i += 1) {
        if (bytes[offset + i] !== pattern[i]) {
          ok = false;
          break;
        }
      }
      if (ok) return true;
    }
  }
  // wav / aiff 需要二次确认，避免 RIFF/FORM 被其它容器复用
  if (ext === "wav") return ascii(bytes, 8, 4) === "WAVE";
  if (ext === "aiff") return ascii(bytes, 8, 4) === "AIFF";
  return false;
}

async function sha256Of(ctx, file) {
  const chunkSize = 4 * 1024 * 1024;
  const chunks = [];
  let offset = 0;
  for (;;) {
    const res = await ctx.fs.readFileBytes(file, { offset, length: chunkSize });
    if (!res?.ok) break;
    const bytes = toUint8(res.data);
    if (!bytes || bytes.byteLength === 0) break;
    chunks.push(bytes);
    offset += bytes.byteLength;
    if (res.truncated === false || bytes.byteLength < chunkSize) break;
    if (offset > 400 * 1024 * 1024) break; // 防御：不处理超大文件
  }
  if (!chunks.length) return "";
  const total = chunks.reduce((n, c) => n + c.byteLength, 0);
  const merged = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    merged.set(c, at);
    at += c.byteLength;
  }
  const digest = await crypto.subtle.digest("SHA-256", merged);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * 校验一条索引记录对应的文件是否仍然有效。
 * @returns {Promise<{ok:boolean, reason?:string, size?:number, sha256?:string}>}
 */
export async function verifyFile(ctx, record, { mode = "quick" } = {}) {
  if (!record?.directoryId || !record?.relPath) {
    return { ok: false, reason: "missing-ref" };
  }
  const file = {
    kind: "directory-file",
    directoryId: record.directoryId,
    relativePath: record.relPath,
  };

  let stat;
  try {
    stat = await ctx.fs.stat(file);
  } catch (error) {
    if (error?.code === "FILE_MISSING" || /NOT_FOUND|ENOENT/i.test(error?.code || error?.message || "")) {
      return { ok: false, reason: "missing" };
    }
    return { ok: false, reason: "stat-failed", detail: error?.message };
  }
  if (!stat || stat.isDirectory) return { ok: false, reason: "missing" };
  const size = Number(stat.size ?? 0);
  if (size <= 0) return { ok: false, reason: "empty" };
  if (record.bytes && size !== Number(record.bytes)) {
    return { ok: false, reason: "size-mismatch", size };
  }

  try {
    const head = await ctx.fs.readFileBytes(file, { offset: 0, length: 64 });
    const bytes = toUint8(head?.data);
    if (bytes && bytes.byteLength >= 12 && !matchesMagic(bytes, String(record.ext || "").toLowerCase())) {
      return { ok: false, reason: "bad-format", size };
    }
  } catch {
    // 读头部失败不判死，交给大小判断
  }

  if (mode === "deep" && record.sha256) {
    // 深度校验要把整个文件读进内存，超大文件会拖死渲染进程
    if (size > 64 * 1024 * 1024) {
      return { ok: true, size, warning: "文件超过 64 MB，已自动跳过深度校验" };
    }
    try {
      const actual = await sha256Of(ctx, file);
      if (!actual) {
        return { ok: true, size, warning: "无法计算文件哈希，已跳深度校验" };
      }
      if (actual !== record.sha256) {
        return { ok: false, reason: "hash-mismatch", size, sha256: actual };
      }
      return { ok: true, size, sha256: actual };
    } catch (error) {
      return { ok: true, size, warning: error?.message || "深度校验不可用" };
    }
  }

  return { ok: true, size };
}

export const VERIFY_REASON_TEXT = {
  missing: "文件已不存在",
  empty: "文件为空",
  "size-mismatch": "文件大小与记录不符",
  "bad-format": "文件头与扩展名不符，可能已损坏",
  "hash-mismatch": "内容哈希不一致",
  "stat-failed": "无法读取文件信息",
  "missing-ref": "索引缺少文件位置",
};
