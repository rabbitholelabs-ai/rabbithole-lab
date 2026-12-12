import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { mapSelectors, ROOT, scope } from "../../scripts/scope-home-css.mjs";

const home = fileURLToPath(new URL("../../src/home/", import.meta.url));
const sheets = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? sheets(join(dir, e.name)) : e.name.endsWith(".css") ? [join(dir, e.name)] : []);

// All CSS ships in one bundle, so a bare `.more` or `.pill` on the homepage restyles the report and the request card.
test("every homepage style rule is scoped under the homepage root", () => {
  const files = sheets(home);
  assert.ok(files.length > 0);
  for (const file of files) {
    const loose: string[] = [];
    mapSelectors(readFileSync(file, "utf8"), (list: string) => {
      for (const sel of list.split(/,(?![^(]*\))/)) if (!sel.trim().startsWith(ROOT)) loose.push(sel.trim());
      return list;
    });
    assert.deepEqual(loose, [], `${file.slice(home.length)} has selectors outside ${ROOT}. Run: node scripts/scope-home-css.mjs ${file}`);
  }
});

test("the scoping tool prefixes rules, leaves keyframes and scoped rules alone, and is stable", () => {
  const css = `/* note */\n.a,.b:is(.x,.y) { color:red; } ${ROOT} .c { top:0; } ${ROOT} { --g:1px; }\n@media (max-width:9px) { .d>.e { left:0; } }\n@keyframes spin { from { opacity:0; } 50% { opacity:1; } }`;
  const once = scope(css);
  assert.equal(once, `/* note */\n${ROOT} .a,${ROOT} .b:is(.x,.y) { color:red; } ${ROOT} .c { top:0; } ${ROOT} { --g:1px; }\n@media (max-width:9px) { ${ROOT} .d>.e { left:0; } }\n@keyframes spin { from { opacity:0; } 50% { opacity:1; } }`);
  assert.equal(scope(once), once);
});
