import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Every control a finger can reach is at least 44px tall: buttons and fields everywhere, and on touch widths the text
// links, the copy buttons and a report's contents links too. Read from the stylesheets, rule by rule.
const css = (path: string) => readFileSync(new URL(`../../apps/web/src/${path}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The declarations of every rule whose selector list holds `selector`, outside any @media block. */
function plain(text: string, selector: string): string[] {
  const top = text.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  return [...top.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) => m[1].split(",").map((s) => s.trim()).includes(selector))
    .map((m) => m[2]);
}

/** The declarations of every rule for `selector` inside a `@media (max-width: <width>)` block. */
function under(text: string, width: number, selector: string): string[] {
  const blocks = [...text.matchAll(/@media\s*\(max-width:\s*(\d+)px\)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)]
    .filter((m) => Number(m[1]) >= width - 1);
  return blocks.flatMap((m) => [...m[2].matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((r) => r[1].split(",").map((s) => s.trim()).includes(selector))
    .map((r) => r[2]));
}

const tall = (declarations: string[]) => declarations.some((d) => /min-height:\s*44px/.test(d));

test("buttons and fields are 44px tall at every width", () => {
  const base = css("styles/base.css");
  for (const selector of [".btn", ".btn-quiet", ".field"]) assert.ok(tall(plain(base, selector)), `${selector} has min-height: 44px`);
});

// A post's contents list is shown only from 1024px, so it has no touch-width rule; the links a post does show on a phone
// (back to the library, and the ways to what a reader can check) are full-height targets there.
test("under 640px, text links and a post's own small links are 44px tall", () => {
  assert.ok(tall(under(css("styles/base.css"), 640, ".link")), ".link under 640px");
  for (const selector of [".post-up", ".post-take-link"]) assert.ok(tall(under(css("styles/docs.css"), 640, selector)), `${selector} under 640px`);
  assert.match(css("styles/docs.css"), /\.post-rail\s*\{\s*display:\s*none;/, "the contents list is not drawn below 1024px");
});

test("the copy button is 44px tall on every touch width, tablets included (under 1024px)", () => {
  assert.ok(tall(under(css("app/app.css"), 1024, ".copy")), ".copy under 1024px");
});
