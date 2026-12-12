/**
 * 导出：把核验结果存成文件。
 *
 * 走 <a download> + Blob，不经过宿主 API——插件运行在渲染进程里，这是最省事也最通用的方式。
 */

function triggerDownload(filename, href, revoke) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (revoke) setTimeout(() => URL.revokeObjectURL(href), 1000);
}

/** 保存 data URL（图片） */
export function saveDataUrl(filename, dataUrl) {
  if (!dataUrl) throw new Error("没有可导出的图片");
  triggerDownload(filename, dataUrl, false);
}

/** 生成 CSV 文本（纯函数，便于测试）：自动转义逗号/引号/换行 */
export function toCsv(header, rows) {
  const esc = (v) => {
    const text = String(v ?? "");
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [header.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
}

/** 保存 CSV（带 BOM，Excel 打开中文不乱码） */
export function saveCsv(filename, header, rows) {
  const blob = new Blob([`\ufeff${toCsv(header, rows)}`], { type: "text/csv;charset=utf-8" });
  triggerDownload(filename, URL.createObjectURL(blob), true);
}

/** 文件名安全化：去掉盘符与非法字符 */
export function safeName(text, fallback = "export") {
  const base = String(text || "").replace(/[\\:*?"<>|]/g, "_").trim();
  return base || fallback;
}
