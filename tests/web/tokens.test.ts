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
const NAMED = "white|black|red|green|blue|orange|yellow|gray|grey|silver|purple|pink|brown|navy|teal|maroon|olive|lime|aqua|fuchsia|cyan|magenta|gold|coral|salmon|tomato|ivory|beige|tan|khaki|crimson|indigo|violet|turquoise|chocolate|wheat|snow|linen";
/** A CSS declaration's value. Selectors (`a:hover {`) are not matched, since a value never holds a brace. */
const DECLARATION = /([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g;
const NAMED_WORD = new RegExp(`(?<![\\w-])(?:${NAMED})(?![\\w-])`, "i");
/** In scripts: a named colour given to a colour attribute, style key or canvas style. */
const NAMED_IN_CODE = new RegExp(`\\b(?:fill|stroke|color|background|backgroundColor|borderColor|outlineColor|stopColor|fillStyle|strokeStyle|shadowColor)\\s*[=:]\\s*\\{?\\s*["'\`]\\s*(?:${NAMED})\\s*["'\`]`, "gi");
const FAMILY = /font-family\s*:\s*([^;}]+)|fontFamily\s*:\s*([^,}\n]+)/g;
const SHORTHAND = /(?<![\w-])font\s*:\s*([^;}]+)/g;
const TOKEN_FAMILY = /^["'`]?var\(--font-[a-z]+\)["'`]?(?:\s*!important)?$/;
/** A font named inside a string in a script: a family alone or a list (`"Inter"`, `"monospace"`, `"Lora, serif"`), or a
    canvas font with its size first (`"12px Inter"`). A class list such as `"serif doc-next"` is not a font. */
const FAMILIES = "Inter|Lora|IBM Plex Mono|Plex Mono|Georgia|Times New Roman|Times|Helvetica|Arial|Menlo|Monaco|Consolas|Courier(?: New)?|SF Mono|ui-monospace|ui-serif|ui-sans-serif|system-ui|monospace|sans-serif|serif";
const FONT_IN_CODE = new RegExp(`["'\`](?:[^"'\`\n]*\\d(?:px|em|rem|pt)\\b[^"'\`\n]*?)?(?<![\\w-])(?:${FAMILIES})(?![\\w-])\\s*(?:,[^"'\`\n]*)?["'\`]`, "g");

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const noVars = (value: string) => value.replace(/var\(--[\w-]+\)/g, "");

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
    each(name, "a font family", [...text.matchAll(FAMILY)].map(([, a, b]) => (a ?? b).trim()).filter((v) => !TOKEN_FAMILY.test(v)));
    if (css) {
      // The shorthand names a family too, unless it only takes the parent's font (`font: inherit`). Scripts are
      // checked for font strings instead, since `font: string` there is a type.
      each(name, "a font shorthand", [...text.matchAll(SHORTHAND)].map(([, v]) => v.trim()).filter((v) => !/var\(--font-[a-z]+\)|^(?:inherit|initial|unset|revert)$/.test(v)));
      each(name, "a named colour", [...strip(text).matchAll(DECLARATION)]
        .filter(([, property, value]) => !property.startsWith("--") && property !== "content" && NAMED_WORD.test(noVars(value)))
        .map(([, property, value]) => `${property}: ${value}`));
    } else {
      each(name, "a named colour", text.match(NAMED_IN_CODE) ?? []);
      each(name, "a font", text.match(FONT_IN_CODE) ?? []);
    }
  }
  assert.deepEqual(found, []);
});

test("the check catches what it is meant to catch", () => {
  for (const bad of ["#fff", "rgb(0 0 0)", "oklch(.7 .1 40)", "hsl(20, 50%, 50%)", "lab(50 20 30)"]) {
    assert.ok(HEX.test(bad) || NUMERIC_COLOUR.test(bad), bad);
    HEX.lastIndex = 0;
    NUMERIC_COLOUR.lastIndex = 0;
  }
  assert.ok(COLOR_FN.test("color(display-p3 1 0 0)"));
  assert.doesNotMatch("rgb(${r} ${g} ${b} / ${a})", NUMERIC_COLOUR);
  assert.match("white", NAMED_WORD);
  assert.doesNotMatch(noVars("var(--coral)"), NAMED_WORD);
  assert.doesNotMatch(noVars("1px solid transparent"), NAMED_WORD);
  assert.doesNotMatch("currentColor", NAMED_WORD);
  assert.ok(new RegExp(NAMED_IN_CODE.source, "i").test('fill="white"'));
  assert.ok(new RegExp(NAMED_IN_CODE.source, "i").test('ctx.fillStyle = "orange"'));
  assert.ok(new RegExp(FONT_IN_CODE.source).test('ctx.font = "12px monospace"'));
  assert.ok(new RegExp(FONT_IN_CODE.source).test('"Inter"'));
  assert.ok(new RegExp(FONT_IN_CODE.source).test('"Lora, Georgia, serif"'));
  assert.doesNotMatch('"Interface"', new RegExp(FONT_IN_CODE.source));
  assert.doesNotMatch('className="serif doc-next"', new RegExp(FONT_IN_CODE.source));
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
