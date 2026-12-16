import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { BREAKPOINTS, check, lint, ROOT, stylesheets } from "../../scripts/lint-tokens.mjs";

// One design system. Colour, type, space, radius, shadow, timing and breakpoints are named once, in the first rule of
// src/style.css, and every stylesheet draws from those names. A raw value anywhere else fails here.
const tokens = (() => {
  const css = readFileSync(join(ROOT, "src", "style.css"), "utf8");
  const block = css.slice(css.indexOf(":root"), css.indexOf("}", css.indexOf(":root")));
  return new Map([...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
})();
const why = (css: string): string[] => lint(css).map((p: { why: string }) => p.why);

test("every stylesheet draws its values from the design tokens", () => {
  const files = stylesheets();
  assert.ok(files.length >= 10, "the stylesheets under src/ were not found");
  assert.ok(files.some((file: string) => relative(ROOT, file) === join("src", "style.css")));
  assert.deepEqual(check(files), [], "Run `node scripts/lint-tokens.mjs` for the list, then use a token.");
});

test("the type scale has eight sizes and the smallest text size is 14px", () => {
  const sizes = [...tokens.keys()].filter((name) => name.startsWith("--fs-"));
  assert.deepEqual(sizes, ["--fs-1", "--fs-2", "--fs-3", "--fs-4", "--fs-5", "--fs-6", "--fs-7", "--fs-8"]);
  // --fs-1 is for code and dense interface labels only. Text a visitor reads starts at --fs-2.
  assert.equal(tokens.get("--fs-1"), "12px");
  assert.equal(tokens.get("--fs-2"), "14px");
  const floor = (value: string) => Number(value.match(/(\d+(?:\.\d+)?)px/)?.[1]);
  for (let i = 1; i < sizes.length; i += 1) {
    assert.ok(floor(tokens.get(sizes[i])!) > floor(tokens.get(sizes[i - 1])!), `${sizes[i]} is not larger than ${sizes[i - 1]}`);
  }
});

test("layouts change at four widths only", () => {
  assert.deepEqual(BREAKPOINTS, { max: [480, 760, 1080, 1280], min: [481, 761, 1081, 1281] });
  assert.deepEqual(why("@media (max-width:900px) { .a { top:0; } }"), ["a breakpoint outside 480, 760, 1080, 1280"]);
  assert.deepEqual(why("@media (min-width:761px) and (max-width:1080px) { .a { top:0; } }"), []);
});

test("the linter reports a raw value of each kind", () => {
  const raw: Record<string, string> = {
    ".a { color:#fff; }": "a colour outside the tokens",
    ".a { background:rgb(0 0 0 / .5); }": "a colour outside the tokens",
    ".a { --tone:#123456; }": "a colour outside the tokens",
    ".a { border-color:white; }": "a named colour",
    ".a { font-size:13px; }": "a type size outside --fs-1 to --fs-8",
    ".a { font-family:Arial,sans-serif; }": "a font family outside the tokens",
    ".a { font:600 13px/1.2 var(--mono); }": "a font shorthand without --fs-* and a family token",
    ".a { border-radius:10px; }": "a radius outside --r-*",
    ".a { box-shadow:0 1px 2px var(--scrim); }": "a shadow outside --shadow-* and --lift-*",
    ".a { padding:10px var(--sp-2); }": "spacing outside --sp-*",
    ".a { gap:.5em; }": "spacing outside --sp-*",
    ".a { margin-top:calc(var(--sp-2) + 3px); }": "spacing outside --sp-*",
    ".a { transition:opacity .2s; }": "a duration outside --t-*",
    ".a { animation:spin 900ms linear infinite; }": "a duration outside --t-*",
  };
  for (const [css, reason] of Object.entries(raw)) assert.deepEqual(why(css), [reason], css);
});

test("the linter accepts tokens, hairlines and layout sizes", () => {
  const fine = `
    .a { color:var(--ink); background:var(--card); border:1px solid var(--hair); outline:2px solid var(--carrot); }
    .a { font:600 var(--fs-3)/1.4 var(--text); font-size:var(--fs-2); font-family:var(--mono); }
    .a { border-radius:var(--r-2) var(--r-2) 0 0; box-shadow:var(--lift-1),var(--shadow-inset-line); text-shadow:none; }
    .a { padding:var(--sp-2) var(--gutter); margin:-1px auto 0; gap:var(--sp-1) var(--sp-4); padding-bottom:env(safe-area-inset-bottom); }
    .a { margin-top:calc(var(--bar-h) + var(--sp-4)); scroll-margin-top:var(--bar-h); }
    .a { transition:opacity var(--t-fast),transform var(--t-med) var(--ease); animation:spin var(--t-loop) linear infinite; animation-delay:0s; }
    .a { width:320px; min-height:44px; top:12px; line-height:1.5; letter-spacing:.06em; grid-template-columns:200px minmax(0,1fr); }
    @media (max-width:760px) { .a { padding:0; } }`;
  assert.deepEqual(lint(fine), []);
});

test("raw values are allowed only where the tokens are defined", () => {
  const css = ":root { --paper:#f6f1e7; --fs-1:12px; }\n:root { --later:#000; }\n.a { --mine:#fff; }";
  assert.deepEqual(lint(css, { tokens: true }).map((p: { line: number }) => p.line), [2, 3]);
  assert.deepEqual(lint(css).map((p: { line: number }) => p.line), [1, 2, 3]);
});
