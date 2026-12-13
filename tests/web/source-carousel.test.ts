import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { COPY } from "../../src/home/copy.ts";
import { columnsFor, glide, GLIDE_MS, settle, timeFor, wholePixel, wrap } from "../../src/home/ticker.ts";
import { TOOLS } from "../../src/tools.ts";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const css = read("src/home/proof.css"), proof = read("src/home/Proof.tsx"), connect = read("src/Connect.tsx"), instruments = read("src/home/Instrument.tsx");
const ticker = proof.slice(proof.indexOf("function Ticker("), proof.indexOf("export function Proof"));

test("the source row shows each source the engine searches once, and each has its own instrument", () => {
  assert.equal(new Set(TOOLS.map(t => t.id)).size, TOOLS.length);
  for (const t of TOOLS) {
    assert.match(instruments, new RegExp(`^\\s+${t.id}: <>`, "m"), `${t.name} needs an instrument in Instrument.tsx`);
    assert.ok(t.name && t.does, `${t.id} needs a name and a line`);
  }
});

test("every app in the row opens a setup recipe that exists", () => {
  const tiles = [...proof.matchAll(/href: "#connect-([a-z]+)"/g)].map(m => m[1]);
  const recipes = [...connect.slice(connect.indexOf("const APPS"), connect.indexOf("] as const")).matchAll(/id: "([a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual([...tiles].sort(), [...recipes].sort());
  assert.equal(new Set(tiles).size, tiles.length);
  assert.ok(tiles.includes("copilot") && tiles.includes("gemini"));
});

test("a short list still rolls cleanly: panes widen until one list outruns the rail by a pane", () => {
  assert.match(css, /\.proof-rail \{ container-type:inline-size;/);
  assert.match(css, /\.proof-panes>li \{[^}]*min-width:max\(var\(--pane\),calc\(100cqw\/\(var\(--least,var\(--n\)\) - 1\)\)\)/);
  assert.match(proof, /"--least": Math\.min\(TOOLS\.length, APPS\.length\)/); // both rows share the shorter row's pane width
  // The rule above in numbers, for the widest rail (980px): a list of n panes is never shorter than the rail plus one pane.
  for (const n of [2, 5, 6, 8, 14]) {
    const pane = Math.max(204, 980 / (n - 1));
    assert.ok(n * pane >= 980 + pane - 1e-9, `${n} panes`);
  }
  assert.ok(TOOLS.length >= 2);
});

test("a roll glides to rest and back without overshooting", () => {
  assert.equal(settle(-1), 0);
  assert.equal(settle(0), 0);
  assert.equal(settle(1), 1);
  assert.equal(settle(4), 1);
  let last = 1;
  for (let ms = 0; ms <= GLIDE_MS + 100; ms += 16) {
    const speed = glide(1, 0, ms);
    assert.ok(speed <= last && speed >= 0, `speed ${speed} at ${ms}ms`);
    last = speed;
  }
  assert.equal(glide(1, 0, GLIDE_MS), 0);
  assert.equal(glide(0, 1, GLIDE_MS * 3), 1);
  assert.equal(glide(0.4, 1, 0), 0.4); // a glide interrupted half way carries on from where it was
});

test("stepping with the arrow keys stays on the loop in both directions", () => {
  const span = TOOLS.length * 5600, pane = span / TOOLS.length;
  assert.equal(wrap(0 - pane, span), span - pane); // back from the first source lands on the last
  assert.equal(wrap(span - pane + pane, span), 0); // forward from the last lands on the first
  assert.equal(wrap(3 * span + 1200, span), 1200); // the animation's clock keeps counting past one lap
  assert.equal(wrap(-5 * span - 1, span), span - 1);
  assert.equal(wrap(100, 0), 0);
});

test("a focused link is brought to the front edge, whichever way the row rolls", () => {
  const lap = 6 * 204, span = 6 * 5600;
  assert.equal(timeFor(0, lap, span), 0);
  assert.equal(timeFor(2 * 204, lap, span), 2 * 5600); // the third pane leads a third of the way round
  assert.equal(timeFor(lap + 204, lap, span), 5600); // the copy's panes map onto the same moments
  assert.equal(timeFor(2 * 204, lap, span, true), 4 * 5600); // rolling the other way, the same pane leads from the far side
  assert.equal(timeFor(0, lap, span, true), 0);
  assert.equal(timeFor(100, 0, span), 0);
});

test("a row at rest sits on a whole pixel", () => {
  const lap = 1632, span = 44800, pxOf = (t: number) => (wrap(t, span) / span) * lap;
  for (const t of [0, 1234.5, 20000.123, 44799.9, 3 * span + 77.7]) {
    const rested = wholePixel(t, span, lap), px = pxOf(rested);
    assert.ok(Math.abs(px - Math.round(px)) < 1e-6, `${t}ms rests at ${px}px`);
    assert.ok(Math.abs(pxOf(rested) - pxOf(t)) <= 0.5 + 1e-6 || Math.abs(pxOf(rested) - pxOf(t)) >= lap - 0.5 - 1e-6); // it never jumps more than half a pixel
    const back = wholePixel(t, span, lap, true), shown = (1 - wrap(back, span) / span) * lap;
    assert.ok(Math.abs(shown - Math.round(shown)) < 1e-6);
  }
  assert.equal(wholePixel(500, span, 0), 0);
});

test("the loop is seamless: one list for a screen reader, a copy for the eye, and a slide of exactly half the track", () => {
  assert.match(css, /@keyframes proof-roll \{ to \{ transform:translateX\(-50%\); \} \}/);
  assert.match(css, /\.proof-track \{[^}]*animation:proof-roll var\(--lap,calc\(var\(--n\)\*var\(--pace\)\)\) linear infinite/);
  assert.match(ticker, /<ul className="proof-panes" role="list">\{panes\(false\)\}<\/ul>\s*<ul className="proof-panes" aria-hidden="true">\{panes\(true\)\}<\/ul>/);
  assert.match(ticker, /"--n": count/);
  assert.match(proof, /tabIndex=\{copy \? -1 : undefined\}/); // the copy's links are not keyboard stops
  // Both rows roll the same way, at the owner's request.
  assert.doesNotMatch(proof.slice(proof.indexOf("export function Proof")), /<Ticker[^>]*\sreverse[\s>]/);
});

test("with nothing rolling, panes are laid out in as few rows as fit, filled evenly", () => {
  assert.equal(columnsFor(5, 978, 190), 5); // today's five sources keep their single row
  assert.equal(columnsFor(5, 808, 160), 5);
  assert.equal(columnsFor(6, 978, 190), 3); // six apps: three and three, not five and one
  assert.equal(columnsFor(8, 978, 190), 4);
  assert.equal(columnsFor(10, 978, 190), 5);
  assert.equal(columnsFor(10, 808, 160), 5);
  assert.equal(columnsFor(10, 700, 160), 4); // four, four and two
  assert.equal(columnsFor(3, 100, 190), 1); // too narrow for one cell: a single column, never zero
});

test("nothing rolls under reduced motion, and no button, mouse or finger stops a row", () => {
  const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion:reduce)"));
  assert.match(reduced, /\.proof-track \{[^}]*animation:none/);
  assert.match(reduced, /\.proof-panes\[aria-hidden\] \{ display:none; \}/);
  assert.match(reduced, /grid-template-columns:repeat\(var\(--cols,4\),minmax\(0,1fr\)\)/); // with room, every pane is laid out
  assert.match(reduced, /\(max-width:899px\) \{\s*\.cross \.proof-rail \{ overflow-x:auto/); // a phone scrolls sideways
  assert.doesNotMatch(ticker, /<button/);
  assert.doesNotMatch(ticker, /onPointer|onMouse|onTouch/);
  assert.doesNotMatch(css, /\.proof-(panes|rail|track|tile)[^{]*:hover/); // a source pane under the pointer looks like any other
  assert.deepEqual(Object.keys(COPY.proof).sort(), ["apps", "indexes", "sources"]);
});
