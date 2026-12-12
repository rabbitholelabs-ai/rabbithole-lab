import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const vars = (css: string) => new Map([...css.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6,8})\b/g)].map((m) => [m[1], m[2].toLowerCase()]));

// The site's :root is the source of truth. The brand kit, its generator and the share image repeat some values,
// and a colour changed in one place only would come back the next time the assets are regenerated.
test("brand colours agree across the site, the brand kit and the asset sources", () => {
  const site = vars(read("src/style.css").split("}")[0]);
  assert.ok(site.size > 20);
  const mismatches: string[] = [];
  const check = (where: string, name: string, hex: string) => { const live = site.get(name); if (live && live !== hex.toLowerCase()) mismatches.push(`${where}: --${name} is ${hex}, the site uses ${live}`); };

  for (const [name, hex] of vars(read("scripts/og.html"))) check("scripts/og.html", name, hex);
  const generator = read("scripts/brand-assets.mjs");
  for (const [name, hex] of vars(generator)) check("scripts/brand-assets.mjs", name, hex);
  for (const m of generator.matchAll(/name:\s*"([a-z0-9-]+)",\s*hex:\s*"(#[0-9a-f]{6})"/g)) check("scripts/brand-assets.mjs TOKENS", m[1], m[2]);
  for (const m of read("docs/brand.md").matchAll(/^\| `--([a-z0-9-]+)` \| `(#[0-9a-f]{6})` \|/gm)) check("docs/brand.md", m[1], m[2]);

  assert.deepEqual(mismatches, []);
});
