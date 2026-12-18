import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

// Colours and font families are named in one place, apps/web/src/styles/tokens.css. Every other stylesheet and
// component reads them through var(--…), so the palette is changed in one file and nothing drifts from it.
const SRC = fileURLToPath(new URL("../../apps/web/src/", import.meta.url));
const TOKENS = "styles/tokens.css";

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
    return entry.isDirectory() ? files(path) : /\.(css|tsx)$/.test(entry.name) ? [path] : [];
  });
}

const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![\w-])/gi;
const NUMERIC_COLOUR = /\b(?:rgba?|hsla?)\(\s*[\d.]/gi;
const FAMILY = /font-family\s*:\s*([^;}]+)|fontFamily\s*:\s*([^,}\n]+)/g;
const SHORTHAND = /(?<![\w-])font\s*:\s*([^;}]+)/g;
const TOKEN_FAMILY = /^["'`]?var\(--font-[a-z]+\)["'`]?(?:\s*!important)?$/;

test("no file but tokens.css names a colour or a font family", () => {
  const all = files(SRC).filter((path) => relative(SRC, path) !== TOKENS);
  assert.ok(all.length > 5, "the web app's sources are found");
  for (const path of all) {
    const name = relative(SRC, path), text = readFileSync(path, "utf8");
    assert.deepEqual(text.match(HEX) ?? [], [], `${name} names a colour in hex`);
    assert.deepEqual(text.match(NUMERIC_COLOUR) ?? [], [], `${name} names a colour by its numbers`);
    for (const [, css, jsx] of text.matchAll(FAMILY)) {
      const value = (css ?? jsx).trim();
      assert.match(value, TOKEN_FAMILY, `${name}: font family ${value}`);
    }
    // The shorthand names a family too, unless it only takes the parent's font (`font: inherit`).
    for (const [, value] of text.matchAll(SHORTHAND)) assert.match(value.trim(), /var\(--font-[a-z]+\)|^(?:inherit|initial|unset|revert)$/, `${name}: font shorthand ${value.trim()}`);
  }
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
