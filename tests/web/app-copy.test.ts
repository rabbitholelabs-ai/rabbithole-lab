import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

// The product screens never hedge about what they show (AGENTS.md): the same word-bounded check the home and docs
// tests make, over what a visitor reads on the run page, the request card, Connect, Your digs and an earlier lab.
// Only words a person sees are checked: string literals and JSX text, not identifiers or API fields (a `preview`
// state, the `/v1/runs/preview` route).
const SRC = fileURLToPath(new URL("../../apps/web/src/", import.meta.url));
const HEDGE = /\b(?:preview|illustration|illustrative|simulated|coming|not run)\b/i;

/** Files left out, each with its reason. */
const EXCLUDED: Record<string, string> = {
  // The code examples call the API's preview route by its name, which is the API's word, not a label on the site.
  "app/connect/Examples.tsx": "API code that names the preview route",
};

function files(dir: string): string[] {
  return readdirSync(join(SRC, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** The words a source file can show: its string literals (template text included) and its JSX text. Comments go. */
function shown(source: string): string[] {
  const out: string[] = [];
  let code = "";
  for (let i = 0; i < source.length; i++) {
    const c = source[i], next = source[i + 1];
    if (c === "/" && next === "/") { while (i < source.length && source[i] !== "\n") i++; code += "\n"; continue; }
    if (c === "/" && next === "*") { const end = source.indexOf("*/", i + 2); i = end < 0 ? source.length : end + 1; code += " "; continue; }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1, text = "";
      while (j < source.length && source[j] !== c) {
        if (source[j] === "\\") { text += source[j + 1] ?? ""; j += 2; continue; }
        if (c === "`" && source[j] === "$" && source[j + 1] === "{") {
          let depth = 1; j += 2;
          while (j < source.length && depth) { if (source[j] === "{") depth++; else if (source[j] === "}") depth--; j++; }
          text += " ";
          continue;
        }
        if (c !== "`" && source[j] === "\n") break;
        text += source[j++];
      }
      out.push(text);
      code += '""';
      i = j;
      continue;
    }
    code += c;
  }
  // JSX text: what stands between a tag's end and the next tag or expression. A stretch with code in it (a `;`, an
  // `=`, a keyword) lies between a type's angle brackets (`useState<Preview>(…);`), not between tags.
  for (const m of code.matchAll(/>([^<>{}]+)(?=[<{])/g)) {
    if (/[A-Za-z]/.test(m[1]) && !/[;=]|\b(?:const|let|return|import|export|function|type)\b/.test(m[1])) out.push(m[1]);
  }
  return out;
}

test("the reader of shown words finds literals and JSX text, and skips identifiers and comments", () => {
  const sample = `// a preview comment
const [preview] = useState<Preview>(); const s = preview.status === "pending";
<p>Coming soon</p>; <b>{preview.status}</b>; const t = \`Not run \${x}\`;
<button onClick={() => go(preview)}>How the lab works</button>`;
  const said = shown(sample).join(" | ");
  assert.match(said, /Coming soon/);
  assert.match(said, /Not run/);
  assert.match(said, /pending/);
  assert.match(said, /How the lab works/);
  assert.doesNotMatch(said, /preview/i);
});

test("no product screen hedges in the words it shows", () => {
  const paths = ["content/copy.app.ts", ...files("routes"), ...files("app")].filter((path) => !(path in EXCLUDED));
  assert.ok(paths.length > 20, "the screens were read");
  for (const path of paths) {
    for (const text of shown(readFileSync(join(SRC, path), "utf8"))) {
      assert.doesNotMatch(text, HEDGE, `${path} shows "${text.trim().slice(0, 80)}"`);
    }
  }
});
