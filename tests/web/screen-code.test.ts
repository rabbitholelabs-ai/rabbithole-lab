import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CodeMissing, countReload, mayReload, reloadOnce, screenCode } from "../../apps/web/src/lib/screen-code.ts";

// A screen whose code does not arrive reloads the page by itself at most once per address in a tab, and never from the
// homepage's early fetch. Anything that cannot keep that count does not reload at all.
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const memory = () => {
  const saved = new Map<string, string>();
  return { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => { saved.set(key, value); } };
};

test("a screen reloads by itself once per address, then reports the missing code", () => {
  const tab = memory();
  assert.equal(reloadOnce(tab, "/start/request"), true);
  assert.equal(reloadOnce(tab, "/start/request"), false, "the same address does not reload again");
  assert.equal(mayReload(tab, "/start/request"), false);
  assert.equal(reloadOnce(tab, "/run/abc"), true, "another address has its own reload");
  assert.equal(reloadOnce(tab, "/start?goal=why%20do%20cats%20purr"), true);
  assert.equal(reloadOnce(memory(), "/start/request"), true, "a new tab starts afresh");
});

test("a tab that cannot keep the count never reloads by itself", () => {
  assert.equal(reloadOnce(null, "/start/request"), false);
  const refuses = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
  assert.equal(mayReload(refuses, "/start/request"), false);
  assert.equal(reloadOnce(refuses, "/start/request"), false);
  const full = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
  assert.equal(mayReload(full, "/start/request"), true);
  assert.equal(countReload(full, "/start/request"), false);
  assert.equal(reloadOnce(full, "/start/request"), false, "a reload that cannot be counted could loop");
});

test("missing code is told apart from any other failure", async () => {
  const lost = new TypeError("Failed to fetch dynamically imported module");
  await assert.rejects(screenCode(Promise.reject(lost)), (error: unknown) => error instanceof CodeMissing && error.cause === lost);
  assert.equal(await screenCode(Promise.resolve(7)), 7);
});

test("every screen is guarded, and its code arrives through screenCode", () => {
  const main = read("apps/web/src/main.tsx");
  const imports = main.match(/import\("\.\/routes\/[^"]+"\)/g) ?? [];
  assert.equal(imports.length, 13, "each of the thirteen screens is fetched when it is first opened");
  for (const line of main.split("\n").filter((l) => l.includes('import("./routes/'))) assert.match(line, /: screen\(\(\) => import\("\.\/routes\//, line);
  assert.match(main, /screenCode\(load\(\)\)/, "screen() fetches through screenCode");
  assert.match(main, /<ScreenGuard at=\{at\}>/);
  // Only the guard decides to reload; no global handler reloads on every failed preload.
  assert.doesNotMatch(main, /location\.reload|reloadOnce/);
  for (const file of ["apps/web/src/main.tsx", "apps/web/src/lib/screen-code.ts", "apps/web/src/lib/ScreenGuard.tsx"]) assert.doesNotMatch(read(file), /vite:preloadError/, file);
});

test("the page's own script, if it does not arrive, is reported by words written into the head", () => {
  // The build writes entryFailed into the head as text, so screen-code.ts must import nothing it could need.
  assert.doesNotMatch(read("apps/web/src/lib/screen-code.ts"), /^import /m);
  const config = read("apps/web/vite.config.ts");
  assert.match(config, /\$\{entryFailed\.toString\(\)\}/);
  assert.match(config, /JSON\.stringify\(NOT_LOADED\)/);
});

test("both screens that say the page did not load draw the same quiet controls", () => {
  const head = read("apps/web/src/lib/screen-code.ts"), app = read("apps/web/src/lib/ScreenGuard.tsx");
  assert.match(head, /el\("button", "btn-quiet", words\.reload\)/);
  assert.match(head, /el\("a", "link", words\.home\)/);
  assert.match(head, /el\("p", "notfound-ways", ""\)/);
  assert.match(app, /className="notfound-ways"[\s\S]*className="btn-quiet"[\s\S]*className="link"/);
  for (const text of [head, app]) assert.doesNotMatch(text, /"btn"|className="btn"/);
});
