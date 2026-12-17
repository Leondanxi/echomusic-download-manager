/**
 * 插件目录内的文件访问。
 *
 * 为什么要单独一层：宿主对"字符串路径"的处理在读写两侧不一致，这是实测结论。
 *
 * - 写（writeFile / deleteFile）：字符串路径**相对插件目录**，主进程会做越界检查。
 * - 读（readFileBytes / readTextFile / listFiles）：字符串路径按**主进程 cwd** 解析，
 *   而主进程 cwd 是应用安装目录，不是插件目录 —— 于是 "bin/ffmpeg.exe" 这类相对路径读不到。
 * - stat / mkdir / copyFile / openMedia：只接受 {kind,directoryId,relativePath} 授权引用，
 *   传字符串会直接抛 INVALID_ARGUMENT（"文件引用无效"）。
 *
 * 结论：插件目录内的**读**必须传绝对路径。绝对路径不依赖 cwd，也不会被越界检查拦下。
 */

/** 插件安装目录的绝对路径（来自宿主描述符） */
export function pluginDirOf(ctx) {
  const raw = String(ctx?.descriptor?.directory ?? "").trim();
  return raw.replace(/[\\/]+$/, "");
}

/** 把插件目录内的相对路径拼成绝对路径 */
export function absInPlugin(ctx, relPath) {
  const base = pluginDirOf(ctx);
  const rel = String(relPath || "").replace(/^[\\/]+/, "");
  if (!base) return rel;
  const sep = base.includes("\\") ? "\\" : "/";
  return rel ? `${base}${sep}${rel.replace(/\//g, sep)}` : base;
}

/**
 * 读取文件字节。target 可以是绝对路径字符串，也可以是授权引用。
 * 返回 { ok, size, data }；失败返回 { ok:false, reason }。
 */
export async function readBytes(ctx, target, options = {}) {
  try {
    const res = await ctx.fs.readFileBytes(target, options);
    if (!res || res.ok === false) {
      return { ok: false, reason: res?.error?.message || res?.error || "读取失败" };
    }
    return {
      ok: true,
      size: Number(res.size ?? 0),
      data: res.data,
      bytesRead: Number(res.bytesRead ?? 0),
      truncated: Boolean(res.truncated),
    };
  } catch (error) {
    return { ok: false, reason: error?.message || String(error) };
  }
}

/**
 * 只取文件大小，不整读。用「读 1 字节」拿 size，避免把几十 MB 的二进制读进内存。
 * target 为授权引用时走 stat（那条路是受支持的）。
 */
export async function fileSize(ctx, target) {
  if (target && typeof target === "object") {
    try {
      const stat = await ctx.fs.stat(target);
      return Number(stat?.size ?? 0);
    } catch {
      return 0;
    }
  }
  const res = await readBytes(ctx, target, { length: 1 });
  return res.ok ? res.size : 0;
}

/** 读文本文件（绝对路径） */
export async function readText(ctx, absPath, options = {}) {
  try {
    const res = await ctx.fs.readTextFile(absPath, { maxBytes: 64 * 1024, ...options });
    if (!res || res.ok === false) return "";
    return String(res.content ?? "");
  } catch {
    return "";
  }
}

/**
 * 探测插件目录内的可执行文件是否真实可用。
 * 只做「存在 + 体积 + 文件头魔数」三重检查，不启动进程
 * （启动会触发宿主的「允许插件启动本地程序」授权框，不该在探测阶段弹）。
 */
export async function probeExecutable(ctx, relPath) {
  const abs = absInPlugin(ctx, relPath);
  const res = await readBytes(ctx, abs, { length: 4 });
  if (!res.ok) return { ok: false, abs, reason: res.reason || "文件不存在或无法读取" };

  const size = res.size;
  if (!size) return { ok: false, abs, reason: "文件为空" };

  const head = toBytes(res.data);
  if (head && head.length >= 2) {
    const isPE = head[0] === 0x4d && head[1] === 0x5a; // "MZ" — Windows PE
    const isElf = head[0] === 0x7f && head[1] === 0x45 && head[2] === 0x4c && head[3] === 0x46;
    if (!isPE && !isElf) {
      return { ok: false, abs, size, reason: "文件头不是可执行格式，可能只是占位文件" };
    }
  }

  return { ok: true, abs, size };
}

export function toBytes(data) {
  if (!data) return null;
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (Array.isArray(data)) return Uint8Array.from(data);
  return null;
}
