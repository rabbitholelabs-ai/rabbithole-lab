// Prefixes every selector in the given CSS files with `.cross`, the homepage root, so homepage rules cannot
// restyle other pages (all CSS ships in one bundle). Safe to run again: scoped selectors are left alone.
// Usage: node scripts/scope-home-css.mjs src/home/primitives.css [more.css ...]
import { readFileSync, writeFileSync } from "node:fs";

export const ROOT = ".cross";
function splitTop(list) {
  const out = []; let depth = 0, cur = "";
  for (const ch of list) { if (ch === "(" || ch === "[") depth++; if (ch === ")" || ch === "]") depth--; if (ch === "," && !depth) { out.push(cur); cur = ""; } else cur += ch; }
  return [...out, cur];
}
const scopeOne = (sel) => { const s = sel.trim(); return !s || s === ROOT || s.startsWith(ROOT + " ") || s.startsWith(ROOT + ".") || s.startsWith(ROOT + ":") || s.startsWith(ROOT + ">") ? s : `${ROOT} ${s}`; };

/** Walks the stylesheet, calling `visit(selectorList)` for every style rule outside @keyframes. */
export function mapSelectors(css, visit) {
  let out = "", i = 0, prelude = "";
  const stack = []; // "rule" | "group" (@media, @supports) | "frames" (@keyframes)
  while (i < css.length) {
    if (css.startsWith("/*", i)) { const end = css.indexOf("*/", i) + 2; (prelude.trim() ? (prelude += css.slice(i, end)) : (out += prelude + css.slice(i, end), prelude = "")); i = end; continue; }
    const ch = css[i++];
    if (ch === "{") {
      const head = prelude.trim(), top = stack.at(-1);
      const kind = head.startsWith("@keyframes") ? "frames" : head.startsWith("@") ? "group" : top === "frames" ? "frame" : "rule";
      const lead = prelude.slice(0, prelude.length - prelude.trimStart().length), tail = prelude.slice(prelude.trimEnd().length);
      out += kind === "rule" ? lead + visit(head) + tail + "{" : prelude + "{";
      stack.push(kind); prelude = "";
    } else if (ch === "}") { out += prelude + "}"; stack.pop(); prelude = ""; }
    else if (ch === ";" && stack.at(-1) !== undefined && stack.at(-1) !== "group") { out += prelude + ";"; prelude = ""; }
    else prelude += ch;
  }
  return out + prelude;
}
export const scope = (css) => mapSelectors(css, (list) => splitTop(list).map(scopeOne).join(","));

if (process.argv[1]?.endsWith("scope-home-css.mjs")) for (const file of process.argv.slice(2)) { const before = readFileSync(file, "utf8"), after = scope(before); writeFileSync(file, after); console.log(file, before === after ? "already scoped" : "scoped"); }
