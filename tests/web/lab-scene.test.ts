import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CYCLE, KEYS, PHASE_AT, STILL, VP, phaseOf, ringEllipse, scene, type Prim } from "../../apps/web/src/home/lab-scene.ts";

// The lab figure (home/lab-scene.ts) is a port of the art director's generator, reviews/figure-spec/gen/figure.py,
// whose numbers are the spec (figure-spec.md). These tests hold the port to them.

const near = (a: number, b: number, tol: number, what: string) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not within ${tol} of ${b}`);
const rings = (prims: Prim[]) => prims.filter((p): p is Extract<Prim, { k: "ring" }> => p.k === "ring" && p.front);

test("the projection matches the spec's ring table to within half a pixel", () => {
  // figure-spec.md section 2, rings at rest: [u, centre y, rx, ry].
  const table = [[0, 141.4, 250.0, 81.5], [1, 234.7, 189.5, 93.7], [2, 291.4, 153.4, 92.0], [3, 330.4, 129.1, 86.9], [10, 443.9, 61.8, 54.7], [16, 478.0, 42.8, 40.6]];
  for (const [u, cy, rx, ry] of table) {
    const e = ringEllipse(u);
    near(e.cx, 280, 0.5, `ring ${u} centre x`);
    near(e.cy, cy, 0.5, `ring ${u} centre y`); near(e.rx, rx, 0.5, `ring ${u} rx`); near(e.ry, ry, 0.5, `ring ${u} ry`);
  }
  // True perspective: the step from ring to ring rises (0.758, 0.809, 0.842) and the rings round out (to about 1.08).
  const ratios = [0, 1, 2].map((u) => ringEllipse(u + 1).rx / ringEllipse(u).rx);
  [0.758, 0.809, 0.842].forEach((r, i) => near(ratios[i], r, 0.005, `rx ratio ${i}`));
  assert.deepEqual([VP.x, VP.y], [280, 559]);
});

test("the still: 32 rings down to the vanishing point, one emphasised, the thread reached", () => {
  const f = scene(STILL);
  const rs = rings(f.prims);
  assert.equal(rs.length, 32);
  assert.ok(Math.min(...rs.map((r) => r.rx)) <= 4, "the smallest ring is at most 4 css px");
  for (const r of rs.filter((r) => r.rx < 40)) assert.ok(r.ry / r.rx >= 0.95 && r.ry / r.rx <= 1.1, `ring rx ${r.rx} rounds out`);
  const emphasised = rs.filter((r) => Math.abs(r.w - 1.25) < 1e-9 && Math.abs(r.o - 0.42) < 1e-9);
  assert.equal(emphasised.length, 1, "exactly one emphasised ring");
  for (const r of rs) if (r !== emphasised[0]) assert.ok(r.o <= 0.27, "every other ring at most 0.27");
  assert.equal(f.prims.filter((p) => p.k === "label").length, 1, "one label");
  assert.ok(f.prims.length <= 400, `${f.prims.length} primitives`);
});

test("the build's still and reduced motion are the scene at the spec's still time", () => {
  assert.equal(STILL, 2 * CYCLE + 4.5);
  assert.deepEqual(scene(STILL), scene(STILL));
  const figure = readFileSync(new URL("../../apps/web/src/home/LabFigure.tsx", import.meta.url), "utf8");
  assert.match(figure, /scene\(STILL\)\.prims\.map\(svgPrim\)/, "the inline SVG is scene(STILL)");
  assert.match(figure, /useRef\(STILL\)/, "the clock starts at the still");
});

test("the statements switch at 4.6 s and 8.4 s of each 12 s cycle", () => {
  assert.deepEqual(PHASE_AT, [0, 4.6, 8.4]);
  const cases: [number, number][] = [[0, 0], [4.59, 0], [4.6, 1], [8.39, 1], [8.4, 2], [11.99, 2], [12, 0]];
  for (const [tc, beat] of cases) assert.equal(phaseOf(5 * CYCLE + tc), beat, `cycle time ${tc}`);
  assert.deepEqual(KEYS.map((t) => scene(t).phase), [0, 1, 2]);
});

test("orange is the thread alone, one connected line and its head, at every moment of a cycle", () => {
  for (let i = 0; i <= 288; i++) {
    const t = 2 * CYCLE + i / 24, f = scene(t);
    const accent = f.prims.filter((p) => (p.k === "poly" && p.ink === "accent") || (p.k === "dot" && (p.fill === "accent" || p.stroke === "accent")));
    const heads = accent.filter((p) => p.k === "dot");
    assert.equal(heads.length, 1, `one head at ${t}`);
    const lines = accent.filter((p): p is Extract<Prim, { k: "poly" }> => p.k === "poly");
    // Consecutive segments meet end to start: one spiral.
    for (let j = 1; j < lines.length; j++) {
      const a = lines[j - 1].pts, b = lines[j].pts;
      near(Math.hypot(a[a.length - 2] - b[0], a[a.length - 1] - b[1]), 0, 0.01, `thread joins at ${t}`);
    }
    // The head sits at the thread's end.
    const last = lines.at(-1)?.pts, head = heads[0] as Extract<Prim, { k: "dot" }>;
    if (last) near(Math.hypot(last[last.length - 2] - head.cx, last[last.length - 1] - head.cy), 0, 0.01, `head at the end at ${t}`);
    assert.ok(f.prims.length <= 400, `${f.prims.length} primitives at ${t}`);
    assert.ok(rings(f.prims).length <= 40, `rings at ${t}`);
  }
});

test("the end of a cycle holds still and hands over to the next without a jump", () => {
  assert.deepEqual(scene(2 * CYCLE + 11.4), scene(2 * CYCLE + 11.99));
  const a = scene(3 * CYCLE - 1e-9), b = scene(3 * CYCLE);
  assert.equal(a.prims.length, b.prims.length);
});

test("on a phone: no label, five candidates, fewer rings", () => {
  const wide = scene(2 * CYCLE + 3), phone = scene(2 * CYCLE + 3, 320 / 560);
  assert.equal(phone.prims.filter((p) => p.k === "label").length, 0);
  const marks = (f: ReturnType<typeof scene>) => f.prims.filter((p) => p.k === "dot" && p.fill === "bg").length;
  assert.equal(marks(wide), 7); // at 3 s all seven candidates are out, none yet replaced by the thread's head
  assert.equal(marks(phone), 5);
  assert.ok(rings(phone.prims).length < rings(wide.prims).length);
});
