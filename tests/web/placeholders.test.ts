import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { CONTACT_EMAIL } from "../../apps/web/src/content/placeholders.ts";
import { APP_PATHS } from "../../apps/web/src/route.ts";

// What is designed but not built or connected is written down in docs/placeholders.md, and a placeholder value lives
// in one constant.
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const DOC = read("docs/placeholders.md");

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return ["node_modules", "dist", ".git"].includes(entry.name) ? [] : files(path);
    return /\.(tsx?|css|html|json|txt|xml|md|mjs|py)$/.test(entry.name) ? [path] : [];
  });
}

test("the contact address is written only in CONTACT_EMAIL", () => {
  assert.equal(CONTACT_EMAIL, "hello@rabbitholelabs.dev");
  const allowed = new Set(["apps/web/src/content/placeholders.ts", "docs/placeholders.md", "tests/web/placeholders.test.ts"]);
  const found = [...files(join(ROOT, "apps/web")), ...files(join(ROOT, "scripts")), ...files(join(ROOT, "tests"))]
    .map((path) => relative(ROOT, path))
    .filter((path) => !allowed.has(path) && read(path).includes(CONTACT_EMAIL));
  assert.deepEqual(found, [], "the address is written out instead of read from CONTACT_EMAIL");
  assert.match(read("apps/web/src/routes/Talk.tsx"), /href=\{`mailto:\$\{CONTACT_EMAIL\}`\}/);
});

test("docs/placeholders.md lists every placeholder screen the app holds", () => {
  for (const path of ["/sign-in", "/about", "/talk"]) {
    assert.ok(APP_PATHS.includes(path), `${path} is an app path`);
    assert.ok(DOC.includes(`\`${path}\``), `docs/placeholders.md lists ${path}`);
  }
  assert.ok(DOC.includes("CONTACT_EMAIL") && DOC.includes("ChatGPT"));
  // Each placeholder in the code points to the list.
  for (const path of ["apps/web/src/routes/SignIn.tsx", "apps/web/src/routes/About.tsx", "apps/web/src/routes/Talk.tsx", "apps/web/src/content/placeholders.ts", "apps/web/src/content/copy.home.ts"]) {
    assert.match(read(path), /docs\/placeholders\.md/, `${path} points to docs/placeholders.md`);
  }
});
