/**
 * 检索：字面匹配 + 拼音（全拼与首字母）。
 *
 * 中文歌名只按字面搜是不够的——用户习惯敲 "dayu" 找《大鱼》。
 * 表格是分页的，所以带关键词时改为「取一页大的 + 本地过滤」，
 * 否则拼音命中会落在别的页里，用户以为没搜到。
 */

import { isSupported, parse } from "tiny-pinyin";

const cache = new Map();

export function pinyinOf(text) {
  const raw = String(text || "");
  if (!raw) return { full: "", abbr: "" };
  const hit = cache.get(raw);
  if (hit) return hit;
  let out = { full: "", abbr: "" };
  if (isSupported()) {
    try {
      const parts = parse(raw).filter((p) => p && p.target);
      out = {
        full: parts.map((p) => String(p.target).toLowerCase()).join(""),
        abbr: parts.map((p) => String(p.target)[0].toLowerCase()).join(""),
      };
    } catch {
      /* 保持空 */
    }
  }
  cache.set(raw, out);
  return out;
}

/** 一行记录的可检索文本（含拼音），结果缓存 */
export function searchTextOf(row) {
  const fields = [row.title, row.artist, row.album, row.relPath, row.name].filter(Boolean);
  const extra = [];
  for (const f of fields) {
    const py = pinyinOf(f);
    if (py.full) extra.push(py.full);
    if (py.abbr) extra.push(py.abbr);
  }
  return `${fields.join(" ")} ${extra.join(" ")}`.toLowerCase();
}

export function matchKeyword(row, keyword) {
  const kw = String(keyword || "").trim().toLowerCase();
  if (!kw) return true;
  const hay = searchTextOf(row);
  if (hay.includes(kw)) return true;
  const compact = kw.replace(/\s+/g, "");
  return Boolean(compact) && hay.replace(/\s+/g, "").includes(compact);
}
