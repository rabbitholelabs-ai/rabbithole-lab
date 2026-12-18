import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

// Colours and font families are named in one place, apps/web/src/styles/tokens.css. Every other stylesheet,
// component and script reads them through var(--…) (a canvas reads the variables at run time and may build
// `rgb(${r} ${g} ${b} / ${a})` from the numbers it parsed), so the palette is changed in one file and nothing drifts.
const SRC = fileURLToPath(new URL("../../apps/web/src/", import.meta.url));
const TOKENS = "styles/tokens.css";
// Pure data, generated from saved reports: its words are the record's, and are never drawn as colours or fonts.
const DATA = new Set(["content/specimens.ts"]);

const PALETTE = {
  "--bg": "#111111",
  "--lift": "#1c1b1a",
  "--text": "#f6f4ef",
  "--muted": "#86817d",
  "--line-1": "#313131",
  "--line-2": "#454241",
  "--line-3": "#55504c",
  "--line-4": "#6f6a65",
  "--accent": "#e5763b",
  "--dot": "#de8a5a",
  "--coral": "#ea856b",
};

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : /\.(css|tsx?)$/.test(entry.name) ? [path] : [];
  });
}

const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![\w-])/gi;
/** A colour function with a literal number first: `rgb(0 0 0)`, `oklch(.7 .1 40)`. `rgb(${r} …)` is not literal. */
const NUMERIC_COLOUR = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[-+]?[\d.]/gi;
const COLOR_FN = /\bcolor\(\s*(?:srgb|srgb-linear|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz|xyz-d50|xyz-d65)\b/gi;
// Palette token names (`coral`) are left out: a prop such as color="coral" may name the token, not the CSS colour.
const NAMED = "white|black|red|green|blue|orange|yellow|gray|grey|silver|purple|pink|brown|navy|teal|maroon|olive|lime|aqua|fuchsia|cyan|magenta|gold|salmon|tomato|ivory|beige|tan|khaki|crimson|indigo|violet|turquoise|chocolate|wheat|snow|linen";
/** A CSS declaration's value. Selectors (`a:hover {`) are not matched, since a value never holds a brace. */
const DECLARATION = /([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g;
const NAMED_WORD = new RegExp(`(?<![\\w-])(?:${NAMED})(?![\\w-])`, "i");
/** In scripts: a named colour given to a colour attribute, style key or canvas style. */
const NAMED_IN_CODE = new RegExp(`\\b(?:fill|stroke|color|background|backgroundColor|borderColor|outlineColor|stopColor|fillStyle|strokeStyle|shadowColor)\\s*[=:]\\s*\\{?\\s*["'\`]\\s*(?:${NAMED})\\s*["'\`]`, "gi");
const FAMILY = /font-family\s*:\s*([^;}]+)/g;
const SHORTHAND = /(?<![\w-])font\s*:\s*([^;}]+)/g;
const TOKEN_FAMILY = /^["'`]?var\(--font-[a-z]+\)["'`]?(?:\s*!important)?$/;
const FAMILIES = "Inter|Lora|IBM Plex Mono|Plex Mono|Georgia|Times New Roman|Times|Helvetica|Arial|Menlo|Monaco|Consolas|Courier(?: New)?|SF Mono|ui-monospace|ui-serif|ui-sans-serif|system-ui|monospace|sans-serif|serif";
const FAMILY_WORD = new RegExp(`(?<![\\w-])(?:${FAMILIES})(?![\\w-])`);
/** A string given to a font key in a script: `ctx.font = "…"`, `style.fontFamily = "…"`, `{ fontFamily: "…" }`.
    A type (`font: string`) has no quotes and is not a value. */
const FONT_VALUE = /(?<![\w-])(?:font|fontFamily)\s*[:=]\s*(["'`])((?:(?!\1)[^\n])*)\1/g;
/** A string that starts with a size, as a canvas font does: `"12px Inter"`, `"400 11px monospace"`. */
const SIZED = /(["'`])\s*(?:(?:[1-9]00|normal|italic|bold)\s+)*[\d.]+(?:px|em|rem|pt)\b(?:\/[\d.]+[a-z%]*)?\s+((?:(?!\1)[^\n])*)\1/g;

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
/** A value without what may legitimately hold colour words: variables and url() paths. */
const noVars = (value: string) => value.replace(/var\(--[\w-]+\)/g, "").replace(/url\([^)]*\)/g, "");
/** A script string without its interpolations and variables, so only literal words are judged. */
const literal = (value: string) => value.replace(/\$\{[^}]*\}/g, "").replace(/var\(--[\w-]+\)/g, "");

/** Fonts named outside tokens.css: `font-family` and `font` declarations in CSS; font values in scripts. */
function fontHits(text: string, css: boolean): string[] {
  if (css) {
    return [
      ...[...text.matchAll(FAMILY)].map(([, v]) => v.trim()).filter((v) => !TOKEN_FAMILY.test(v)),
      // The shorthand names a family too, unless it only takes the parent's font (`font: inherit`).
      ...[...text.matchAll(SHORTHAND)].map(([, v]) => v.trim()).filter((v) => !/var\(--font-[a-z]+\)|^(?:inherit|initial|unset|revert)$/.test(v)),
    ];
  }
  return [...text.matchAll(FONT_VALUE), ...text.matchAll(SIZED)].map((m) => m[2]).filter((v) => FAMILY_WORD.test(literal(v)));
}

/** Colours named by name: in CSS declaration values; in scripts, given to a colour key or attribute. */
function namedColourHits(text: string, css: boolean): string[] {
  if (!css) return text.match(NAMED_IN_CODE) ?? [];
  return [...strip(text).matchAll(DECLARATION)]
    .filter(([, property, value]) => !property.startsWith("--") && property !== "content" && NAMED_WORD.test(noVars(value)))
    .map(([, property, value]) => `${property}: ${value}`);
}

test("no file but tokens.css names a colour or a font family", () => {
  const all = files(SRC).filter((path) => relative(SRC, path) !== TOKENS && !DATA.has(relative(SRC, path)));
  assert.ok(all.length > 5, "the web app's sources are found");
  // Every finding in every file, so one run lists them all.
  const found: string[] = [];
  const each = (name: string, what: string, hits: Iterable<string>) => { for (const hit of hits) found.push(`${name}: ${what}: ${hit.trim().slice(0, 80)}`); };
  for (const path of all) {
    const name = relative(SRC, path), text = readFileSync(path, "utf8"), css = name.endsWith(".css");
    each(name, "a colour in hex", text.match(HEX) ?? []);
    each(name, "a colour by its numbers", text.match(NUMERIC_COLOUR) ?? []);
    each(name, "a colour in a colour space", text.match(COLOR_FN) ?? []);
    each(name, "a named colour", namedColourHits(text, css));
    each(name, "a font", fontHits(text, css));
  }
  assert.deepEqual(found, []);
});

test("the check catches what it is meant to catch, and nothing else", () => {
  for (const bad of ["#fff", "rgb(0 0 0)", "oklch(.7 .1 40)", "hsl(20, 50%, 50%)", "lab(50 20 30)"]) {
    assert.ok(new RegExp(HEX.source, "i").test(bad) || new RegExp(NUMERIC_COLOUR.source, "i").test(bad), bad);
  }
  assert.ok(new RegExp(COLOR_FN.source, "i").test("color(display-p3 1 0 0)"));
  assert.doesNotMatch("rgb(${r} ${g} ${b} / ${a})", NUMERIC_COLOUR);

  // [source, is it CSS, should it be flagged]
  const fonts: [string, boolean, boolean][] = [
    ['ctx.font = "12px monospace";', false, true],
    ['c.font = "400 11px Inter";', false, true],
    ['el.style.fontFamily = "Lora, Georgia, serif";', false, true],
    ['<p style={{ fontFamily: "monospace" }} />', false, true],
    ['const f = "12px Inter";', false, true],
    ['.x { font-family: Georgia, serif; }', true, true],
    ['.x { font: 400 1rem/1.5 "Inter"; }', true, true],
    ['<dt className="serif">', false, false],
    ['<p className="mono muted">', false, false],
    ['<h2 className="serif doc-next">', false, false],
    ['type Props = { font: string; fontFamily: string };', false, false],
    ['c.font = this.font;', false, false],
    ['const f = `400 11px ${family}`;', false, false],
    ['<p style={{ fontFamily: "var(--font-mono)" }} />', false, false],
    ['"Interface"', false, false],
    ['.x { font-family: var(--font-serif); font: inherit; }', true, false],
  ];
  for (const [source, css, flagged] of fonts) assert.equal(fontHits(source, css).length > 0, flagged, `font: ${source}`);

  const colours: [string, boolean, boolean][] = [
    ['.x { border: 1px solid white; }', true, true],
    ['.x { background: orange; }', true, true],
    ['<path fill="white" />', false, true],
    ['ctx.fillStyle = "orange";', false, true],
    ['.x { color: var(--coral); }', true, false],
    ['<Dot color="coral" />', false, false],
    ['.x { background: url(/img/white-noise.png); }', true, false],
    ['.x { border-color: transparent; color: currentColor; fill: inherit; }', true, false],
    ['.x::after { content: "white"; }', true, false],
    ['.white-space:hover { white-space: nowrap; }', true, false],
  ];
  for (const [source, css, flagged] of colours) assert.equal(namedColourHits(source, css).length > 0, flagged, `colour: ${source}`);
});

test("tokens.css holds the film's palette, exactly", () => {
  const text = readFileSync(join(SRC, TOKENS), "utf8");
  for (const [token, value] of Object.entries(PALETTE)) {
    const declared = [...text.matchAll(new RegExp(`${token}\\s*:\\s*([^;]+);`, "g"))].map((m) => m[1].trim());
    assert.deepEqual(declared, [value], `${token} is declared once, as ${value}`);
  }
  for (const family of ["--font-serif", "--font-sans", "--font-mono"]) assert.match(text, new RegExp(`${family}\\s*:`), family);
  assert.match(text, /--font-serif\s*:\s*"Lora"/);
  assert.match(text, /--font-sans\s*:\s*"Inter"/);
  assert.match(text, /--font-mono\s*:\s*"IBM Plex Mono"/);
});
