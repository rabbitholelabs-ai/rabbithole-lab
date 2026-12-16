import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { CodeMissing, countReload, mayReload, reloadOnce, screenCode } from "../../src/screen-code.ts";

// A screen whose code does not arrive reloads the page by itself at most once per address in a tab, and never from the
// homepage's early fetch. Anything that cannot keep that count does not reload at all.
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const memory = () => {
  const saved = new Map<string, string>();
  return { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => { saved.set(key, value); } };
};

test("a screen reloads by itself once per address, then reports the missing code", () => {
  const tab = memory();
  assert.equal(reloadOnce(tab, "/?ask=1"), true);
  assert.equal(reloadOnce(tab, "/?ask=1"), false, "the same address does not reload again");
  assert.equal(mayReload(tab, "/?ask=1"), false);
  assert.equal(reloadOnce(tab, "/?run=abc"), true, "another address has its own reload");
  assert.equal(reloadOnce(tab, "/?start=why%20do%20cats%20purr"), true);
  assert.equal(reloadOnce(memory(), "/?ask=1"), true, "a new tab starts afresh");
});

test("a tab that cannot keep the count never reloads by itself", () => {
  assert.equal(reloadOnce(null, "/?ask=1"), false);
  const refuses = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
  assert.equal(mayReload(refuses, "/?ask=1"), false);
  assert.equal(reloadOnce(refuses, "/?ask=1"), false);
  const full = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
  assert.equal(mayReload(full, "/?ask=1"), true);
  assert.equal(countReload(full, "/?ask=1"), false);
  assert.equal(reloadOnce(full, "/?ask=1"), false, "a reload that cannot be counted could loop");
});

test("missing code is told apart from any other failure", async () => {
  const lost = new TypeError("Failed to fetch dynamically imported module");
  await assert.rejects(screenCode(Promise.reject(lost)), (error: unknown) => error instanceof CodeMissing && error.cause === lost);
  assert.equal(await screenCode(Promise.resolve(7)), 7);
});

test("every screen past the homepage is guarded, and the early fetches never reload", () => {
  const main = read("src/main.tsx");
  const lazies = main.match(/= (?:<[^=]*>\([^)]*\) => )?lazy\([^\n]*/g) ?? [];
  assert.ok(lazies.length >= 2, "the run page and the inside screens load lazily");
  for (const line of lazies) assert.match(line, /lazy\(\(\) => screenCode\(/, line);
  // The homepage's early fetch swallows its failure; only the screens decide to reload.
  assert.match(main, /const warm = \(\) => \{ inside\(\)\.catch\(\(\) => \{\}\); \};/);
  assert.doesNotMatch(main, /location\.reload|reloadOnce/);
  // Every branch other than the homepage sits inside a guard that starts afresh at each address.
  assert.equal((main.match(/<ScreenGuard at=\{at\}>/g) ?? []).length, 4);
  // No global handler reloads on every failed preload.
  for (const file of ["src/main.tsx", "src/entry.ts", "src/PublicExample.tsx", "src/screen-code.ts", "src/ScreenGuard.tsx"]) assert.doesNotMatch(read(file), /vite:preloadError/, file);
  // The entry's own early fetches stay quiet; only a failure of the app itself may reach the screen.
  const entry = read("src/entry.ts");
  assert.match(entry, /import\("\.\/RunPage"\)\.catch\(quiet\)/);
  assert.match(entry, /import\("\.\/inside"\)\.catch\(quiet\)/);
  assert.match(entry, /import\("\.\/main"\)\.catch\(screenFailed\)/);
});

test("the entry's share of this stays in the entry's own script", () => {
  // src/entry.ts runs before the app's shared code (React, the bar) arrives, so what it imports must not pull that code in.
  // vite.config.ts puts src/shell/ and src/brand/ in that shared script, together with whatever they import.
  assert.doesNotMatch(read("src/screen-code.ts"), /^import /m);
  for (const dir of ["src/shell", "src/brand"]) {
    for (const name of readdirSync(new URL(`../../${dir}/`, import.meta.url))) {
      if (/\.tsx?$/.test(name)) assert.doesNotMatch(read(`${dir}/${name}`), /screen-code|ScreenGuard/, `${dir}/${name}`);
    }
  }
});
