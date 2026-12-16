#!/usr/bin/env node
// The design-system linter. Every stylesheet in src/ draws colour, type, space, radius, shadow, motion timing and
// breakpoints from the tokens in the first rule of src/style.css. Anything else is reported.
//
//   node scripts/lint-tokens.mjs            check every stylesheet under src/
//   node scripts/lint-tokens.mjs a.css      check the named files
//
// tests/web/design-tokens.test.ts runs the same check, so a raw value fails `npm test`.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
/** Widths a layout may change at. A phone, a tablet, a small laptop, the full frame. */
export const BREAKPOINTS = { max: [480, 760, 1080, 1280], min: [481, 761, 1081, 1281] };

const COLOUR_WORDS = /(?<![\w-])(white|black|red|green|blue|gray|grey|orange|yellow|purple|pink|brown|silver|gold|tan|beige|ivory|navy|teal|maroon)(?![\w-])/i;
const COLOUR_FN = /(?<![\w-])(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i;
const HEX = /#[0-9a-f]{3,8}(?![\w-])/i;
const RAW_LENGTH = /(?<![\w.-])-?\d*\.?\d+(px|r?em|ch|ex|v[wh]|vmin|vmax|pt)(?![\w-])/gi;
const RAW_TIME = /(?<![\w.-])\d*\.?\d+m?s(?![\w-])/gi;
const FAMILY = /var\(--(mono|display|text|hand|script)\)/;
const SIZE = /var\(--fs-[1-8]\)/;

const SPACING = /^(margin|padding|gap|row-gap|column-gap|scroll-margin|scroll-padding)(-|$)/;
const strip = (value, allowed) => value.replace(allowed, " ");

/** One declaration against the rules. Returns the reason it fails, or null. */
function judge(prop, value, inTokens) {
  if (prop.startsWith("--")) {
    // A custom property may hold a raw value only where the tokens are defined.
    if (inTokens) return null;
    return HEX.test(value) || COLOUR_FN.test(value) ? "a colour outside the tokens" : null;
  }
  const v = value.replace(/!important/g, "").trim();
  if (prop !== "content" && prop !== "font-family" && prop !== "font" && prop !== "grid-template-areas" && prop !== "grid-area" && prop !== "animation" && prop !== "animation-name" && prop !== "transition" && prop !== "transition-property" && prop !== "will-change") {
    if (HEX.test(v) || COLOUR_FN.test(v)) return "a colour outside the tokens";
    if (/^(color|background|background-color|border(-\w+)*-color|border(-\w+)*|outline(-color)?|fill|stroke|caret-color|accent-color|text-decoration(-color)?|box-shadow|text-shadow)$/.test(prop) && COLOUR_WORDS.test(strip(v, /var\([^)]*\)/g))) return "a named colour";
  } else if (prop !== "content" && (HEX.test(v) || COLOUR_FN.test(v))) return "a colour outside the tokens";

  if (prop === "font-size") return /^(var\(--fs-[1-8]\)|inherit)$/.test(v) ? null : "a type size outside --fs-1 to --fs-8";
  if (prop === "font-family") return /^(var\(--(mono|display|text|hand|script)\)|inherit)$/.test(v) ? null : "a font family outside the tokens";
  if (prop === "font") return v === "inherit" || (SIZE.test(v) && FAMILY.test(v)) ? null : "a font shorthand without --fs-* and a family token";
  if (/^border(-\w+-\w+)?-radius$/.test(prop)) return strip(v, /var\(--r-[\w-]+\)|inherit|(?<![\w.])0(?![\w.%])/g).trim() ? "a radius outside --r-*" : null;
  if (prop === "box-shadow" || prop === "text-shadow") return strip(v, /var\(--(shadow|lift)-[\w-]+\)|none|inherit|,/g).trim() ? "a shadow outside --shadow-* and --lift-*" : null;
  if (SPACING.test(prop)) {
    // Space comes from --sp-*, the gutter and the bar height. A 1px offset is a hairline, not spacing.
    const rest = strip(v, /var\(--(sp-[\w-]+|gutter|bar-h|tap|control)\)|env\([^)]*\)|(?<![\w.])-?1px(?![\w-])/g);
    return RAW_LENGTH.test(rest) ? (RAW_LENGTH.lastIndex = 0, "spacing outside --sp-*") : null;
  }
  if (/^(transition|animation)(-duration|-delay)?$/.test(prop)) {
    const rest = strip(v, /var\(--t-[\w-]+\)|(?<![\w.])0m?s(?![\w-])/g);
    return RAW_TIME.test(rest) ? (RAW_TIME.lastIndex = 0, "a duration outside --t-*") : null;
  }
  return null;
}

/** Every value in a stylesheet that bypasses the tokens: `{ line, prop, value, why }`. */
export function lint(css, { tokens = false } = {}) {
  // Comments become spaces of the same length, so positions still point at the right line.
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  const found = [], lineAt = (i) => text.slice(0, i).split("\n").length;
  const stack = []; // the selector or at-rule of each open block
  let start = 0, firstRule = true;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "{") {
      const head = text.slice(start, i).trim();
      stack.push(head);
      if (head.startsWith("@media") || head.startsWith("@container")) {
        for (const [, edge, px] of head.matchAll(/\((max|min)-width:\s*(\d+(?:\.\d+)?)px\)/g)) {
          if (!BREAKPOINTS[edge].includes(Number(px))) found.push({ line: lineAt(i), prop: "@media", value: `${edge}-width:${px}px`, why: `a breakpoint outside ${BREAKPOINTS[edge].join(", ")}` });
        }
      }
      start = i + 1;
    } else if (ch === "}" || ch === ";") {
      const decl = text.slice(start, i), colon = decl.indexOf(":");
      if (colon > 0 && stack.length) {
        const prop = decl.slice(0, colon).trim().toLowerCase(), value = decl.slice(colon + 1).trim();
        const inTokens = tokens && firstRule && stack.length === 1 && stack[0] === ":root";
        const why = /^[\w-]+$/.test(prop) && value ? judge(prop, value, inTokens) : null;
        if (why) found.push({ line: lineAt(start + decl.length - decl.trimStart().length), prop, value, why });
      }
      if (ch === "}") { stack.pop(); if (!stack.length) firstRule = false; }
      start = i + 1;
    }
  }
  return found;
}

export function stylesheets(dir = join(ROOT, "src")) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? stylesheets(path) : entry.name.endsWith(".css") ? [path] : [];
  }).sort();
}

/** Problems in the named files (every stylesheet under src/ by default), as `path:line  prop: value  (why)`. */
export function check(files = stylesheets()) {
  return files.flatMap((file) => {
    const name = relative(ROOT, file);
    return lint(readFileSync(file, "utf8"), { tokens: name === join("src", "style.css") }).map((p) => `${name}:${p.line}  ${p.prop}: ${p.value.replace(/\s+/g, " ").slice(0, 90)}  (${p.why})`);
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const named = process.argv.slice(2).filter((a) => !a.startsWith("--")), quiet = process.argv.includes("--count");
  const problems = check(named.length ? named.map((f) => join(process.cwd(), f)) : undefined);
  if (quiet) console.log(problems.length);
  else if (problems.length) { console.error(problems.join("\n")); console.error(`\n${problems.length} value${problems.length === 1 ? "" : "s"} outside the design tokens.`); }
  else console.log("Every value comes from the design tokens.");
  process.exitCode = problems.length && !quiet ? 1 : 0;
}
