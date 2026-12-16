import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const home = fileURLToPath(new URL("../../src/home/", import.meta.url));
const sheets = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? sheets(join(dir, e.name)) : e.name.endsWith(".css") ? [join(dir, e.name)] : []);

type Rule = { media: string; selectors: string[]; decls: Map<string, string> };

/** Every style rule with the at-rule it sits in ("" at the top level). Comments are dropped first. */
function rules(css: string): Rule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Rule[] = [], stack: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "{") { stack.push(text.slice(start, i).trim()); start = i + 1; }
    else if (text[i] === "}") {
      const head = stack.pop() ?? "";
      if (!head.startsWith("@")) {
        const decls = new Map<string, string>();
        for (const d of text.slice(start, i).split(";")) {
          const colon = d.indexOf(":");
          if (colon > 0) decls.set(d.slice(0, colon).trim(), d.slice(colon + 1).trim());
        }
        out.push({ media: stack.filter((h) => h.startsWith("@media")).join(" "), selectors: head.split(/,(?![^(]*\))/).map((s) => s.trim()), decls });
      }
      start = i + 1;
    }
  }
  return out;
}

const all = sheets(home).flatMap((file) => rules(readFileSync(file, "utf8")).map((r) => ({ ...r, file: file.slice(home.length) })));
const TAP = /^(min-height|height)$/;

// A tablet or a phone on its side is as much a touch screen as a phone held upright, so no thumb-sized target may be
// keyed to phone width alone.
test("every target a phone makes thumb-sized is thumb-sized on any touch screen", () => {
  const touch = all.filter((r) => r.media.includes("(pointer:coarse)"));
  assert.ok(touch.length > 0, "no (pointer:coarse) rules found");
  const missing: string[] = [];
  for (const r of all.filter((r) => r.media.includes("(max-width:760px)"))) {
    for (const [prop, value] of r.decls) {
      if (!TAP.test(prop) || value !== "var(--tap)") continue;
      for (const sel of r.selectors) {
        const covered = touch.some((t) => t.selectors.includes(sel) && t.decls.get(prop) === "var(--tap)");
        if (!covered) missing.push(`${r.file}: ${sel} { ${prop}:var(--tap) }`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test("the replay's bar keeps one height on upright tablets and stays small on short screens", () => {
  const stage = all.filter((r) => r.file === "stage.css");
  const upright = stage.find((r) => r.media.includes("(orientation:portrait)") && r.selectors.includes(".cross .stage-caption"));
  assert.equal(upright?.decls.get("grid-column"), "1 / -1", "an upright tablet gives the caption its own line");
  // Safari's visible area on an upright phone is 548 to 664 px high, so the short-screen rule has to reach past it.
  const height = (r: (typeof stage)[number]) => Number(/\(max-height:(\d+)px\)/.exec(r.media)![1]);
  // The bar holds the replay's only controls and the page follows the beats, so it stays at the screen's foot at every height.
  assert.ok(!stage.some((r) => r.selectors.includes(".cross .stage-bar") && r.decls.get("position") === "relative"), "the bar must stay sticky");
  const short = stage.filter((r) => /\(max-height:(\d+)px\)/.test(r.media));
  assert.ok(short.length > 0, "no short-screen rule for the bar");
  for (const r of short) assert.ok(height(r) >= 664, `${r.media} misses an upright phone in Safari`);
  // The caption is the only place a step's sentence is shown, so it stays in view on every short screen, down to 320 px tall
  // and under, as at 400% zoom. Only rules that need a taller screen may take it out of view.
  const hides = (r: (typeof stage)[number]) => r.decls.get("display") === "none" || r.decls.get("visibility") === "hidden" || r.decls.has("clip-path") || r.decls.get("height") === "1px";
  assert.ok(!stage.some((r) => r.selectors.includes(".cross .stage-caption") && !/min-height/.test(r.media) && hides(r)), "the caption stays in view on the shortest screens");
  // The step's name leaves the screen but not the caption that screen readers hear.
  const tag = short.find((r) => r.selectors.some((s) => s.endsWith(".tag")));
  assert.ok(tag, "the short bar handles the step's name");
  assert.notEqual(tag!.decls.get("display"), "none");
  assert.equal(tag!.decls.get("position"), "absolute");
});

test("the footer's link to Your digs lands on its heading even before there are digs", () => {
  const hide = all.find((r) => r.file === "closing.css" && r.selectors.some((s) => s.includes(".closing-runs-head")) && r.decls.get("display") === "none");
  assert.ok(hide, "the empty list's heading rule moved");
  assert.ok(hide!.selectors.every((s) => s.includes(":not(:target)")), "the heading must show when the section is the link's target");
});
