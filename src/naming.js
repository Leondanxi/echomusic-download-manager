/** 保存路径计算：文件名模板 + 子目录模板，全部经过宿主路径规则预清洗 */

import { buildTemplateVars, renderTemplate, sanitizeRelativePath, sanitizeSegment } from "./util.js";

/** 文件名里不能出现路径分隔符 */
function renderName(template, vars) {
  return renderTemplate(template, vars)
    .replace(/[\\/]+/g, "、")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * 计算相对路径。
 * @param {object} song 歌曲对象
 * @param {object} options { nameTemplate, folderTemplate, ext, qualityId, qualityLabel }
 * @returns {string} 例如 "周杰伦/叶惠美/周杰伦 - 以父之名.flac"
 */
export function buildRelativePath(song, options) {
  const { nameTemplate, folderTemplate, ext, qualityId, qualityLabel } = options;
  const vars = buildTemplateVars(song, qualityId, qualityLabel);
  const base = renderName(nameTemplate, vars) || "未命名";
  const fileName = `${sanitizeSegment(base, "未命名", 110)}.${ext}`;
  const folderRaw = String(folderTemplate ?? "").trim();
  if (!folderRaw) return fileName;
  const folder = sanitizeRelativePath(renderTemplate(folderRaw, vars), "未分类");
  return `${folder}/${fileName}`;
}

/** 转码时的临时文件名（放在插件目录，避免污染目标目录） */
export function tempName(seed, ext) {
  const safe = sanitizeSegment(seed, "tmp", 40);
  return `transcode/${safe}_${Date.now().toString(36)}.${ext}`;
}
