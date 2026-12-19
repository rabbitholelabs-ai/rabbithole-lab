import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { AX, AY, CURATED, FORMS, H, STILL_RUN, W, planRun, sceneAt, type Prim, type Run } from "../../apps/web/src/home/lab/scene.ts";

// The lab figure (apps/web/src/home/lab/) is a port of the art director's discovery figure,
// reviews/figure-spec/fractal/scene.js, whose QA (qa.mjs) these tests carry over: over 30 seeds per form and every
// curated seed, the run is deterministic, stays in frame, keeps its timing and its three-agent ending, staggers its
// dead ends, and shows orange only as agents until the answer returns, then as one path. The site keeps six of the
// prototype's seven forms; each keeps its number in the prototype's list (Form.id), which seeds its randomness.

test("six forms, each with twelve curated seeds, seeded by its number in the prototype's list", () => {
  assert.deepEqual(FORMS.map((f) => f.name), ["Umbel", "Lattice", "Fan", "Fountain", "Bloom", "Delta"]);
  assert.deepEqual(FORMS.map((f) => f.id), [0, 1, 2, 3, 5, 6]);
  assert.equal(CURATED.length, FORMS.length);
  for (const seeds of CURATED) assert.equal(new Set(seeds).size, 12);
  // Each curated seed plans as itself (a deterministic re-roll of the same seed may be needed), never by falling back.
  for (let fi = 0; fi < FORMS.length; fi++) for (const seed of CURATED[fi]) assert.equal(planned.get(`${fi}:${seed}`)!.seed, seed, `${FORMS[fi].name} ${seed}`);
});

const SEEDS = 30;
const round = (_k: string, v: unknown) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v);
const hash = (prims: Prim[]) => createHash("sha1").update(JSON.stringify(prims, round)).digest("hex");
const runs: Run[] = [];
const planned = new Map<string, Run>();
for (let fi = 0; fi < FORMS.length; fi++) {
  const seeds = new Set([...Array.from({ length: SEEDS }, (_, i) => i + 1), ...CURATED[fi]]);
  for (const seed of seeds) {
    const run = planRun(fi, seed);
    assert.ok(run, `${FORMS[fi].name} ${seed} plans`);
    runs.push(run);
    planned.set(`${fi}:${seed}`, run);
  }
}
const times = (run: Run, n = 16) => Array.from({ length: n + 1 }, (_, j) => (run.runLen * j) / n).concat([run.tStill, run.tWin, run.tArr + 0.01]);

test("every form plans every seed; the same form, seed and time draw the same picture", () => {
  assert.equal(runs.length, FORMS.reduce((n, _, fi) => n + new Set([...Array.from({ length: SEEDS }, (_, i) => i + 1), ...CURATED[fi]]).size, 0));
  for (const run of runs.filter((_, i) => i % 3 === 0)) {
    const again = planRun(run.form, run.seed)!;
    for (const t of [run.tWin * 0.6, run.tStill]) assert.equal(hash(sceneAt(again, t, { w: 560 }).prims), hash(sceneAt(run, t, { w: 560 }).prims), `${run.name} ${run.seed} at ${t}`);
  }
});

test("everything drawn stays inside the frame, and your agent never moves", () => {
  for (const run of runs) for (const t of times(run)) {
    const { prims } = sceneAt(run, t, { w: 560 });
    for (const p of prims) {
      if (p.k === "line") for (const q of p.pts) assert.ok(q[0] >= 2 && q[0] <= W - 2 && q[1] >= 2 && q[1] <= H - 2, `${run.name} ${run.seed} line at ${t}`);
      else if (p.k === "dot" || p.k === "ring") assert.ok(p.x - p.r >= 0 && p.x + p.r <= W && p.y - p.r >= 0 && p.y + p.r <= H, `${run.name} ${run.seed} ${p.k} at ${t}`);
    }
    assert.ok(prims.some((p) => p.k === "dot" && p.x === AX && p.y === AY && p.c === "text"), "your agent's dot");
    assert.ok(prims.length <= 600, `${prims.length} primitives`);
  }
});

test("each run lasts 16 to 22.5 s, its three phases come in order, and it ends with three agents", () => {
  for (const run of runs) {
    assert.ok(run.runLen >= 16 && run.runLen <= 22.5, `${run.name} ${run.seed} runs ${run.runLen}`);
    const [p0, p1, p2] = run.phases;
    assert.ok(p0 === 0 && p1 > p0 + 2 && p2 > p1 + 2 && p2 < run.runLen, `${run.name} ${run.seed} phases ${run.phases}`);
    assert.equal(sceneAt(run, p1 - 0.01).phase, 0); assert.equal(sceneAt(run, p1).phase, 1);
    assert.equal(sceneAt(run, p2 - 0.01).phase, 1); assert.equal(sceneAt(run, p2).phase, 2);
    // The last wave: three probes; two close 0.75 s and 0.4 s before the last arrival, the third finds the answer.
    const probes = run.edges.filter((e) => e.final);
    const closes = probes.filter((e) => e.fate === "dead").map((e) => run.tWin - e.arr).sort((a, b) => b - a);
    assert.ok(probes.length >= 3 && closes.length >= 2, `${run.name} ${run.seed} ending`);
    assert.ok(Math.abs(closes[0] - 0.75) <= 0.02 && Math.abs(closes[1] - 0.4) <= 0.02, `${run.name} ${run.seed} closes ${closes}`);
    assert.equal(probes.filter((e) => e.fate === "win").length, 1);
  }
});

test("no more than three dead ends close in any 100 ms, and the first closes before 5 s", () => {
  for (const run of runs) {
    const ev = run.events.slice().sort((a, b) => a - b);
    for (let i = 3; i < ev.length; i++) assert.ok(ev[i] - ev[i - 3] >= 0.1 - 1e-6, `${run.name} ${run.seed} closings at ${ev[i]}`);
    assert.ok(run.firstDead <= 5, `${run.name} ${run.seed} first dead end at ${run.firstDead}`);
  }
});

test("orange is only agents (dots and rings) until the answer returns, then one path from your agent to the finder", () => {
  for (const run of runs) {
    for (const t of times(run, 24)) {
      const lines = sceneAt(run, t, { w: 560 }).prims.filter((p) => p.k === "line" && p.c === "accent") as Extract<Prim, { k: "line" }>[];
      if (t <= run.tRet) assert.equal(lines.length, 0, `${run.name} ${run.seed} orange line at ${t}`);
      else if (t >= run.tArr && t <= run.tClear) {
        assert.equal(lines.length, 1, `${run.name} ${run.seed} one path at ${t}`);
        const [x, y] = lines[0].pts[0];
        assert.ok(Math.hypot(x - AX, y - AY) < 0.01, "the path starts at your agent");
        const end = lines[0].pts[lines[0].pts.length - 1], finder = run.wscr.pts[run.wscr.pts.length - 1];
        assert.ok(Math.hypot(end[0] - finder[0], end[1] - finder[1]) < 0.01, "and ends at the finder");
      }
    }
  }
});

test("the still is the hold of one fixed run, and the page draws exactly that", () => {
  assert.deepEqual(STILL_RUN, { form: 3, seed: 4 });
  const run = planned.get("3:4")!;
  assert.equal(run.name, "Fountain");
  assert.ok(CURATED[3].includes(4), "a curated seed");
  assert.ok(run.tStill > run.tArr && run.tStill < run.tClear, "the still is in the hold");
  const still = sceneAt(run, run.tStill, { w: 560 });
  assert.equal(still.prims.filter((p) => p.k === "line" && p.c === "accent").length, 1, "the orange path is complete");
  const figure = readFileSync(new URL("../../apps/web/src/home/LabFigure.tsx", import.meta.url), "utf8");
  assert.match(figure, /planRun\(STILL_RUN\.form, STILL_RUN\.seed\)/);
  assert.match(figure, /sceneAt\(still, still\.tStill, \{ w: W \}\)\.prims\.map\(svgPrim\)/, "the inline SVG is that scene");
  assert.match(figure, /t: run\.tStill/, "the live clock starts from the still");
});

test("under 400 px wide: no label, no miniature flourishes, thicker strokes", () => {
  for (const run of runs.filter((_, i) => i % 5 === 0)) {
    const wide = sceneAt(run, run.tStill, { w: 560 }).prims, phone = sceneAt(run, run.tStill, { w: 320 }).prims;
    assert.equal(wide.filter((p) => p.k === "text").length, 1);
    assert.equal(phone.filter((p) => p.k === "text").length, 0);
    assert.ok(phone.length <= wide.length);
    const path = (ps: Prim[]) => ps.find((p) => p.k === "line" && p.c === "accent") as Extract<Prim, { k: "line" }>;
    assert.ok(path(phone).w > path(wide).w * 1.3);
  }
});

// Parity with the art director's prototype, which is git-ignored: it is only there on a machine that has it.
const SOURCE = new URL("../../reviews/figure-spec/fractal/scene.js", import.meta.url);
const hasSource = existsSync(SOURCE);
test(hasSource ? "parity: for the six kept forms the port draws what reviews/figure-spec/fractal/scene.js draws (with the one documented fix)"
  : "SKIPPED PARITY: reviews/figure-spec/fractal/scene.js is not in this checkout, so the port is not compared with the prototype", { skip: !hasSource }, () => {
  // The one change from scene.js: a cooling branch's grey copy is drawn in front of its live copy (z - 1e-6, not + 1e-6).
  const src = readFileSync(SOURCE, "utf8");
  assert.equal(src.split("z: z + 1e-6").length, 2, "scene.js still has the line the port changes");
  const sandbox = { module: { exports: {} as Record<string, unknown> } };
  runInNewContext(src.replace("z: z + 1e-6", "z: z - 1e-6"), sandbox);
  const J = sandbox.module.exports as { FORMS: { name: string }[]; CURATED: number[][]; planRun: (f: number, s: number) => Run; sceneAt: (r: Run, t: number, v: { w: number }) => unknown };
  // The six kept forms only (the prototype also has Coral), each by its number in the prototype's list.
  for (let fi = 0; fi < FORMS.length; fi++) {
    assert.equal(J.FORMS[FORMS[fi].id].name, FORMS[fi].name);
    assert.equal(JSON.stringify(J.CURATED[FORMS[fi].id]), JSON.stringify(CURATED[fi]), `${FORMS[fi].name}'s curated seeds`); // arrays from another realm: compare by value
  }
  for (let fi = 0; fi < FORMS.length; fi++) for (const seed of CURATED[fi].slice(0, 3)) {
    const a = J.planRun(FORMS[fi].id, seed), b = planned.get(`${fi}:${seed}`)!;
    assert.equal(a.runLen, b.runLen, `${FORMS[fi].name} ${seed} plans the same run`);
    for (const t of [a.phases[1] * 0.5, a.tWin - 0.6, a.tStill]) for (const w of [560, 320]) {
      assert.equal(JSON.stringify(J.sceneAt(a, t, { w })), JSON.stringify(sceneAt(b, t, { w })), `${FORMS[fi].name} ${seed} at ${t}, ${w} px`);
    }
  }
});
