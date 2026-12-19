// The lab figure, part two: the camera, planning one run, the path and run quality checks, and the scene at time t.
// A line-for-line port of the art director's scene module, rev 2 (reviews/figure-spec/fractal/scene.js, lines 203-757),
// same constants, formulas, seeded randomness and order of operations.
//
// From your agent a search grows: every growing branch is led by an orange dot (an agent testing that branch); most
// branches end (the dot cools to a grey cap and the line recedes to a grey hairline that stays); at the end one branch
// finds the answer, the result runs back up its path to your agent, and only then does that path turn orange.
//
//   planRun(form, seed, opts) -> run   deterministic; the whole run is planned before it plays (cache it: 5-40 ms)
//   sceneAt(run, t, view)     -> { prims, phase, live }   what to draw at time t (seconds), depth-sorted
//   CURATED[form]             -> seeds that pass every check and were looked at
// Coordinates are css px in a 560 x 600 box. Colours are token names only. Pure: no DOM, no globals, no clock.
import {
  AGENT_PULSE, AX, AY, CAP_R, CLEAR, DEAD_A_FAR, DEAD_A_NEAR, DEAD_CLOSE, DEAD_W, DIM, DIST_K, DOT_R, DOWN, EVENTS_PER_100MS,
  FINAL_G, FIND, FORMS, GROUND_N, GROW, H, HOLD, HOLD_BEAT, LIVE_W, MARGIN_B, MARGIN_X, MAX_DOTS, MINI_CAP_R, MINI_W, PATH_W, PHONE_W,
  SLOPE, STEM_T0, TAU, TEST, TOP, W, WAVE_FIRST, WAVE_LAST, W_MAX, W_MIN, YOU_R, YOU_RING,
  add, childDir, clamp01, cross, dist3, hashSeed, in3, invertGrow, lerp, lerp3, mul, mulberry32, norm, orthoU, out3, partial, pathOf,
  perp, pointAt, rad, S, sub, vlen, withCum, dot3, type AbsSpec, type Form, type Motif, type Rand, type Spec, type Tip, type V3, type WithCum,
} from "./forms.ts";

export { AX, AY, CLEAR, FORMS, H, W } from "./forms.ts";

// ------------------------------------------------------------------ types
export type Ink = "text" | "muted" | "accent" | "bg" | "line-1";
export type Prim =
  /** Polyline; knock > 0: first stroke it in `bg` at w + knock (the film's knock-out casing). */
  | { k: "line"; pts: number[][]; w: number; c: Ink; a: number; knock: number }
  /** Filled disc; knock: a bg disc of r + knock under it. */
  | { k: "dot"; x: number; y: number; r: number; c: Ink; a: number; knock: number }
  /** Stroked circle; fill "bg" knocks out its inside. */
  | { k: "ring"; x: number; y: number; r: number; w: number; c: Ink; a: number; fill?: "bg" }
  /** The one label. */
  | { k: "text"; x: number; y: number; s: number; c: Ink; a: number; align: "right"; str: string };

export type Edge = WithCum & {
  parent: number; gen: number; fate: "live" | "dead" | "probe" | "win"; kids: number[]; stop: number; mini?: number; final?: boolean; hit?: number;
  sib?: number; sibPh?: number; flourish?: boolean; t0: number; full: number; arr: number; cold: number; kidStart: number; onPath?: boolean;
};
type Quality = { tort: number; maxTurn: number; back: number; hook: boolean; len: number; endTurn: number };
export type Run = {
  form: number; name: string; seed: number; attempt: number; early: boolean; K: number; sched: number[]; edges: Edge[]; cam: Form["cam"];
  phone: boolean; character: string; target: V3; D: number; az0: number; s: number; zNear: number; zFar: number; zRef: number;
  win: number; winQ: Quality; tWin: number; waves: { g: number; W: number; D: number; G: number }[]; events: number[];
  wscr: { pts: number[][]; cum: number[]; len: number }; tFind: number; tRet: number; dRet: number; tArr: number; tDim: number; tHold: number;
  tClear: number; runLen: number; tStill: number; phases: number[]; firstDead: number; nMain: number; nEdges: number; grow: string;
  quality: { fails: string[]; fillW?: number; fillH?: number; knot?: number; branches?: number; maxDots?: number; pass?: boolean };
  /** The measures of interest (measureRun) and the bands they fall outside (empty on any run planRun returns). */
  m?: Measures; outOfBand?: string[];
};
export type Measures = Record<string, number>;
type Fail = { fail: string; why?: Record<string, number> };
type Proj = (p: V3) => number[];

// ------------------------------------------------------------------ camera
// The camera orbits a target at the structure's centre; your agent (the world origin) is pinned to (AX, AY) on screen by
// a 2D shift, so the figure always hangs from your agent while parallax happens below it.
function camAt(run: Run, k: number): Proj {
  const c = run.cam, el = rad(lerp(c.el[0], c.el[1], k)), az = rad(lerp(c.az[0], c.az[1], k) + (run.az0 || 0)), D = run.D * lerp(c.dist[0], c.dist[1], k);
  const T = run.target;
  const C = add(T, [D * Math.cos(el) * Math.sin(az), -D * Math.sin(el), D * Math.cos(el) * Math.cos(az)]);
  const f = norm(sub(T, C)), rgt = norm(cross(DOWN, f)), dn = cross(f, rgt);
  const proj = (p: V3) => { const q = sub(p, C), z = dot3(q, f); return [dot3(q, rgt) / z, dot3(q, dn) / z, z]; };
  const o = proj([0, 0, 0]);
  return (p) => { const q = proj(p); return [AX + run.s * (q[0] - o[0]), AY + run.s * (q[1] - o[1]), q[2]]; };
}
/** The camera travels until the last reach, then rests (film: nothing moves at the find). */
const camK = (run: Run, t: number) => S(t / run.tWin);

// ------------------------------------------------------------------ planning one run
type Cand = { tip: Tip; s: Spec; path: { pts: V3[]; endDir: V3 }; tip2: Omit<Tip, "edge">; hit: number; score: number };
function tryBuild(fi: number, seed: number, attempt: number, opts?: { phone?: boolean }): Run | Fail {
  const F = FORMS[fi], phone = !!(opts && opts.phone);
  const r: Rand = mulberry32(hashSeed(F.id, seed, attempt)); // seeded by the form's own number (see Form.id)
  const sched = F.sched.slice();
  const early = r() < 0.2; // about one run in five finds early
  if (early) { const pk = sched.indexOf(Math.max(...sched)); sched.splice(Math.max(1, pk), 1); sched[sched.length - 1] = 3; }
  const K = sched.length;
  const edges: Edge[] = [];
  const mk = (o: Partial<Edge> & { pts: V3[]; parent: number; gen: number; fate: Edge["fate"] }) => { const e = withCum(Object.assign({ kids: [] as number[], stop: 1 }, o)) as Edge; edges.push(e); const id = edges.length - 1; if (e.parent >= 0) edges[e.parent].kids.push(id); return id; };

  // the first descent: form-specific entry from your agent
  const a0 = r() * TAU;
  let stemDir = F.stemDir as V3;
  const stemShape = F.stemShape || F.shape;
  if (F.name === "Fountain") stemDir = norm([Math.cos(a0) * 0.9, 0.05, Math.sin(a0) * 0.9]); // pours out of your agent sideways and falls
  if (F.name === "Delta") stemDir = norm([0.08 * (r() - 0.5), Math.sin(SLOPE), Math.cos(SLOPE)]); // runs down the plain towards you
  const sp = pathOf([0, 0, 0], stemDir, F.stem, stemShape, r, false);
  const stemId = mk({ parent: -1, gen: 0, pts: sp.pts, fate: "live" });
  const u0: V3 = F.planar === "ground" ? norm(cross(GROUND_N, sp.endDir)) : F.planar ? [1, 0, 0] : F.axes ? [1, 0, 0] : [Math.cos(a0), 0, Math.sin(a0)];
  let tips: Tip[] = [{ p: sp.pts[sp.pts.length - 1], dir: sp.endDir, u: orthoU(u0, sp.endDir), len: F.L0, edge: stemId }];
  const occ: [V3, number][] = [];
  const pushOcc = (e: Edge, id: number) => { for (const f of [0.34, 0.67, 1]) if (f <= e.stop + 1e-6) occ.push([pointAt(e, f), id]); };
  pushOcc(edges[0], 0);
  const minK = F.minK ?? 0.3;
  const hitOf = (pts: V3[], parentId: number, minD: number) => {
    const tmp = withCum({ pts });
    for (const f of [0.45, 0.7, 1]) { const q = pointAt(tmp, f); for (const [o, id] of occ) if (id !== parentId && dist3(o, q) < minD) return f; }
    return 1;
  };
  const specOf = (tip: Omit<Tip, "edge">, s: Motif, mini: boolean) => {
    const ch = childDir(F, tip, s, r), len = tip.len * s.ratio;
    const path = pathOf(tip.p, ch.dir, len, F.shape, r, mini);
    return { path, tip2: { p: path.pts[path.pts.length - 1], dir: path.endDir, u: orthoU(ch.u, path.endDir), len } };
  };
  const firstSpecs = (): Spec[] => {
    if (F.first === "sphere") {
      // every direction in space, including straight at the viewer (a Fibonacci sphere, upper cap left out)
      const out: AbsSpec[] = [], N = 26, off = r() * TAU;
      for (let i = 0; i < N && out.length < 12; i++) { const y = 1 - 2 * (i + 0.5) / N, rr = Math.sqrt(1 - y * y), a = off + i * 2.39996; if (y > -0.45) out.push({ abs: [rr * Math.cos(a), y, rr * Math.sin(a)], pri: 0.5 }); }
      return out;
    }
    return F.first as Motif[];
  };
  const addMinis = (parentId: number, tip: Omit<Tip, "edge">, gen: number) => {
    for (const s of F.dead.miniMotif!) { const { path } = specOf(tip, s, true); mk({ parent: parentId, gen, pts: path.pts, fate: "dead", mini: 1 }); }
  };

  for (let g = 1; g <= K; g++) {
    const final = g === K, cands: Cand[] = [];
    for (const tip of tips) {
      let specs: Spec[] = g === 1 && F.first ? firstSpecs() : F.motif;
      if (final) { const mx = Math.max(...specs.map((s) => s.pri)); const top = specs.filter((s) => s.pri === mx); specs = [top[Math.floor(r() * top.length)]]; }
      for (const s of specs) {
        let res: { path: { pts: V3[]; endDir: V3 }; tip2: Omit<Tip, "edge"> };
        if ("abs" in s) { const path = pathOf(tip.p, s.abs, F.L0, "line", r, false); res = { path, tip2: { p: path.pts[path.pts.length - 1], dir: s.abs, u: perp(s.abs), len: F.L0 } }; }
        else res = specOf(tip, s, false);
        let hit = hitOf(res.path.pts, tip.edge, minK * res.tip2.len + 0.08);
        let yMin = 1e9; for (const p of res.path.pts) yMin = Math.min(yMin, p[1]);
        if (!F.noClimbCheck && yMin < 0.3 * F.stem) hit = Math.min(hit, 0.5); // nothing climbs back up past your agent's depth
        cands.push({ tip, s, ...res, hit, score: s.pri + r() });
      }
    }
    const chosen = new Set<Cand>();
    if (!final) {
      const ok = cands.filter((c) => c.hit === 1).sort((a, b) => b.score - a.score), ends: V3[] = [];
      for (const c of ok) { if (chosen.size >= sched[g]) break; const e = c.tip2.p; if (ends.some((q) => dist3(q, e) < minK * c.tip2.len * 1.3)) continue; chosen.add(c); ends.push(e); }
      if (chosen.size < Math.max(1, Math.ceil(sched[g] * 0.7))) return { fail: "frontier" };
    }
    const next: Tip[] = [];
    for (const c of cands) {
      const fate = final ? "probe" : chosen.has(c) ? "live" : "dead";
      const sm = c.s as Partial<Motif>;
      const id = mk({ parent: c.tip.edge, gen: g, pts: c.path.pts, final, hit: c.hit, fate, sib: sm.th ?? 0, sibPh: sm.ph ?? 0 });
      const e = edges[id];
      if (fate === "dead") {
        if (c.hit < 1) e.stop = Math.max(0.25, c.hit - 0.25);
        else if (r() < F.dead.flourish) { e.flourish = true; addMinis(id, c.tip2, g); }
        else e.stop = lerp(F.dead.stopLo, F.dead.stopHi, r());
      }
      pushOcc(e, id);
      if (fate === "live") next.push({ ...c.tip2, edge: id });
    }
    tips = next;
    if (!final && tips.length < 1) return { fail: "extinct" };
  }
  const probes = edges.filter((e) => e.final);
  const nMain = edges.filter((e) => !e.mini).length;
  if (probes.length < 3) return { fail: "ending" };
  const vis = (e: Edge) => (e.stop < 1 ? partial(e, e.stop) : e.pts);

  // normalise into a box ~10 units deep
  let ext = 0; for (const e of edges) for (const p of vis(e)) ext = Math.max(ext, vlen(p));
  const sc = 8 / ext;
  for (const e of edges) { e.pts = e.pts.map((p) => mul(p, sc)); withCum(e); }

  const run = { form: fi, name: F.name, seed, attempt, early, K, sched, edges, cam: F.cam, phone, character: F.character } as Run;
  // target: the centre of the structure's bounding box; distance: DIST_K x its radius
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const e of edges) for (const p of vis(e)) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
  run.target = mul(add(lo, hi), 0.5); run.D = DIST_K * Math.max(vlen(sub(hi, lo)) / 2, 1);
  // composition: the camera's azimuth offset (az0) is chosen from 12 candidates (+-25 deg for the planar forms) so the
  // figure hangs balanced under your agent and fills the slot; then one scale for the whole run so nothing leaves the
  // frame at any camera position (no breathing zoom)
  const fitFor = (az0: number) => {
    run.az0 = az0; run.s = 1;
    let need = 0, zN = 1e9, zF = -1e9, above = false;
    for (let j = 0; j <= 8; j++) {
      const pr = camAt(run, j / 8);
      for (const e of edges) for (const p of vis(e)) { const q = pr(p); const dx = Math.abs(q[0] - AX), dy = q[1] - AY;
        need = Math.max(need, dx / (AX - MARGIN_X), Math.max(0, dy) / (H - MARGIN_B - AY)); zN = Math.min(zN, q[2]); zF = Math.max(zF, q[2]); if (dy < -1e-6) above = true; }
    }
    const s1 = 1 / need, pr = camAt(run, 1); let x0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const e of edges) for (const p of vis(e)) { const q = pr(p); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    const fw = s1 * (x1 - x0) / (W - 2 * MARGIN_X), fh = s1 * (y1 - AY) / (H - MARGIN_B - AY);
    return { az0, s: s1, zN, zF, above, score: above ? -1 : Math.min(fw, fh) + 0.5 * Math.max(fw, fh) };
  };
  const span = F.planar ? 25 : 180;
  let bestFit: ReturnType<typeof fitFor> | null = null;
  for (let j = 0; j < 12; j++) { const c = fitFor(-span + 2 * span * (j + 0.5) / 12); if (!bestFit || c.score > bestFit.score) bestFit = c; }
  if (bestFit!.above) return { fail: "above-agent" };
  run.az0 = bestFit!.az0; run.s = bestFit!.s; run.zNear = bestFit!.zN; run.zFar = bestFit!.zF;
  run.zRef = (bestFit!.zN + bestFit!.zF) / 2;

  // the winner: deep, off the centre line, clear of other lines, one clean path with no hook or doubling back
  const prEnd = camAt(run, 1);
  const scr = (p: V3) => { const q = prEnd(p); return [q[0], q[1]]; };
  const others: number[][] = [];
  for (const e of edges) if (!e.final && !e.mini) { const v = vis(e); for (let i = 0; i < v.length; i++) others.push(scr(v[i])); }
  let win: Edge | null = null, best = -1e9, winQ: Quality | null = null; const why: Record<string, number> = {}; const no = (k: string) => { why[k] = (why[k] || 0) + 1; };
  for (const pe of probes) {
    if ((pe.hit as number) < 1) { no("hit"); continue; }
    const s = scr(pe.pts[pe.pts.length - 1]);
    if (s[1] < TOP + (H - TOP) * 0.4) { no("high"); continue; } if (s[1] > H - 36 || s[0] < 40 || s[0] > W - 40) { no("edge"); continue; } if (Math.abs(s[0] - AX) < 36) { no("centre"); continue; }
    let clear = 1e9; for (const o of others) clear = Math.min(clear, Math.hypot(o[0] - s[0], o[1] - s[1]));
    if (clear < 7) { no("crowded"); continue; }
    const chain: Edge[] = []; for (let i = edges.indexOf(pe); i >= 0; i = edges[i].parent) chain.unshift(edges[i]);
    const sp2 = [[AX, AY]]; for (const ce of chain) for (let i = 1; i < ce.pts.length; i++) sp2.push(scr(ce.pts[i]));
    const q = pathQuality(sp2);
    if (q.tort > 1.6) { no("tort"); continue; } if (q.maxTurn > (F.maxTurn || 105)) { no("turn"); continue; } if (q.back > (F.backMax || 0.12)) { no("back"); continue; } if (q.hook) { no("hook"); continue; }
    const score = s[1] / H + Math.min(1, Math.abs(s[0] - AX) / 150) * 0.3 + Math.min(clear, 24) / 70 - (q.tort - 1) * 0.6;
    if (score > best) { best = score; win = pe; winQ = q; }
  }
  if (!win) return { fail: "winner", why };
  for (const pe of probes) { pe.fate = pe === win ? "win" : "dead"; if (pe.fate === "dead") pe.stop = (pe.hit as number) < 1 ? Math.max(0.25, (pe.hit as number) - 0.25) : 0.97; }
  run.win = edges.indexOf(win);
  run.winQ = winQ as Quality;

  // ---------------------------------------------------------------- the clock, planned wave by wave
  const grow = GROW[F.grow];
  const tempo = F.tempo * (0.92 + 0.16 * r());
  const stem = edges[0]; stem.t0 = STEM_T0; stem.full = stem.arr = STEM_T0 + 0.9 * (F.stem / 2) / tempo + 0.25;
  const waves: Run["waves"] = [], events: { ids: number[]; end: number }[] = []; let Wt = stem.arr + TEST;
  const leavesOf = (id: number): number[] => { const e = edges[id]; return e.kids.length ? e.kids.flatMap(leavesOf) : [id]; };
  for (let g = 1; g <= K; g++) {
    const final = g === K;
    const D = final ? FINAL_G : lerp(WAVE_FIRST, WAVE_LAST, (g - 1) / Math.max(1, K - 2)) * tempo;
    const G = final ? FINAL_G : D - TEST;
    waves.push({ g, W: Wt, D, G });
    const gen = edges.map((e, i) => i).filter((i) => edges[i].gen === g && !edges[i].mini);
    // start offsets inside the wave: together (Umbel, Bloom, Lattice), a sweep across siblings (Fan),
    // or in launch order (Fountain, Delta)
    const startOf = (i: number) => {
      const e = edges[i];
      if (F.stagger === "sweep") { const sib = edges[e.parent].kids.filter((k) => !edges[k].mini); const order = sib.slice().sort((a, b) => (edges[a].sib as number) - (edges[b].sib as number)).indexOf(i); return order * F.staggerStep; }
      if (F.stagger === "order") { const sib = edges[e.parent].kids.filter((k) => !edges[k].mini); return sib.indexOf(i) * F.staggerStep + r() * 0.03; }
      return r() * 0.04;
    };
    if (!final) {
      const dead: number[] = [];
      for (const i of gen) { const e = edges[i]; e.t0 = Wt + startOf(i); e.full = e.arr = Math.min(Wt + G, e.t0 + Math.max(0.45, G * F.growShare)); if (e.fate === "dead") dead.push(i); }
      for (let i = dead.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [dead[i], dead[j]] = [dead[j], dead[i]]; }
      dead.forEach((i, n) => {
        const e = edges[i], slot = Math.max(e.t0 + 0.35, Wt + G * (0.38 + 0.5 * (n + 0.5) / dead.length) + (r() - 0.5) * 0.03);
        const ev = { ids: [i], end: 0 };
        if (e.flourish) {
          e.full = e.arr = Math.min(e.full, slot);
          edges[i].kids.forEach((k, j) => { const m = edges[k]; m.t0 = e.arr + 0.08 + 0.015 * j; m.full = m.arr = m.t0 + 0.3; ev.ids.push(k); });
          ev.end = Math.max(...leavesOf(i).map((k) => edges[k].arr));
        } else {
          const want = grow((slot - e.t0) / (e.full - e.t0));
          e.stop = Math.max(0.22, Math.min(e.stop, want)); e.arr = e.t0 + invertGrow(grow, e.stop) * (e.full - e.t0); ev.end = e.arr;
        }
        events.push(ev);
      });
    } else {
      const Tw = Wt + G;
      const deadP = gen.filter((i) => edges[i].fate === "dead");
      for (const i of gen) { const e = edges[i]; e.t0 = Wt + r() * 0.06; e.full = e.arr = Tw; }
      const offs = [0.75, 0.4]; // the two others close a beat apart, the third resolves last
      // exact closing times: the probe stops at 0.85 of its reach exactly when planned
      deadP.slice(0, 2).forEach((i, n) => { const e = edges[i]; e.stop = Math.min(e.stop, 0.85); e.arr = Tw - offs[n]; e.full = e.t0 + (e.arr - e.t0) / invertGrow(grow, e.stop); });
      deadP.slice(2).forEach((i) => { const e = edges[i]; e.stop = 0.3; e.arr = e.t0 + invertGrow(grow, 0.3) * (e.full - e.t0); });
      run.tWin = Tw;
    }
    Wt += D;
  }
  run.waves = waves;
  // global stagger: at most three dead-end events in any 100 ms
  events.sort((a, b) => a.end - b.end);
  for (let i = EVENTS_PER_100MS; i < events.length; i++) {
    const lim = events[i - EVENTS_PER_100MS].end + 0.101;
    if (events[i].end < lim) {
      const ev = events[i], d = lim - ev.end;
      for (const id of ev.ids) { const e = edges[id]; if (id === ev.ids[0] && !e.flourish) { e.arr += d; e.full = e.t0 + (e.arr - e.t0) / invertGrow(grow, e.stop); } else { if (id !== ev.ids[0]) e.t0 += d; e.arr += d; e.full += d; } }
      ev.end = lim;
      let j = i; while (j + 1 < events.length && events[j + 1].end < events[j].end) { [events[j], events[j + 1]] = [events[j + 1], events[j]]; j++; }
      i = Math.max(EVENTS_PER_100MS - 1, i - 1);
    }
  }
  if (events.length && events[events.length - 1].end + DEAD_CLOSE > run.tWin - 0.8) return { fail: "late-dead-end" };
  run.events = events.map((e) => e.end);
  // an edge stays live while any agent below it is alive
  const coldOf = (i: number): number => { const e = edges[i]; if (e.fate === "win") return Infinity; if (!e.kids.length) return e.arr; let m = -Infinity; for (const k of e.kids) m = Math.max(m, coldOf(k)); return m; };
  edges.forEach((e, i) => { e.cold = coldOf(i); e.kidStart = e.kids.length ? Math.min(...e.kids.map((k) => edges[k].t0)) : Infinity; });
  // the winning path on screen (camera at rest from the last reach on), from your agent to the finder
  const path: number[] = []; for (let i = run.win; i >= 0; i = edges[i].parent) path.unshift(i);
  path.forEach((i) => { edges[i].onPath = true; });
  const wp = [[AX, AY]]; for (const i of path) { const ps = edges[i].pts; for (let j = 1; j < ps.length; j++) wp.push(scr(ps[j])); }
  const cum = [0]; for (let i = 1; i < wp.length; i++) cum.push(cum[i - 1] + Math.hypot(wp[i][0] - wp[i - 1][0], wp[i][1] - wp[i - 1][1]));
  run.wscr = { pts: wp, cum, len: cum[cum.length - 1] };
  run.tFind = run.tWin + HOLD_BEAT;
  run.tRet = run.tFind + FIND;
  run.dRet = 0.7 + 0.2 * clamp01((run.wscr.len - 300) / 400);
  run.tArr = run.tRet + run.dRet;
  run.tDim = run.tArr + AGENT_PULSE;
  run.tHold = run.tDim + DIM;
  run.tClear = run.tHold + HOLD;
  run.runLen = run.tClear + CLEAR;
  run.tStill = run.tHold + 1.2;
  const pk = sched.indexOf(Math.max(...sched));
  run.phases = [0, waves[Math.min(waves.length - 1, pk + 1)].W, run.tFind]; // explore, narrow, return
  run.firstDead = Math.min(...edges.filter((e) => e.fate === "dead" && !e.mini).map((e) => e.arr)); // a flourish's closing counts
  run.nMain = nMain; run.nEdges = edges.length;
  run.grow = F.grow;
  run.quality = qualityOf(run, F);
  return run;
}

/** Screen-space path quality: tortuosity, sharpest turn, share of length going back up, hooks at the end. */
export function pathQuality(pts: number[][]): Quality {
  let len = 0, back = 0, maxTurn = 0;
  const segs: number[][] = [];
  for (let i = 1; i < pts.length; i++) { const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dy); if (l < 0.5) continue; segs.push([dx / l, dy / l, l]); len += l; if (dy < 0) back += -dy; }
  for (let i = 1; i < segs.length; i++) { const c = segs[i - 1][0] * segs[i][0] + segs[i - 1][1] * segs[i][1]; maxTurn = Math.max(maxTurn, Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI); }
  const a = pts[0], b = pts[pts.length - 1], chord = Math.hypot(b[0] - a[0], b[1] - a[1]);
  // hook: the last fifth of the path heads away from the finder's approach (turns back on itself)
  let hook = false, acc = 0; const tail: number[][] = []; for (let i = segs.length - 1; i >= 0 && acc < len * 0.2; i--) { tail.push(segs[i]); acc += segs[i][2]; }
  if (tail.length > 1) { const last = tail[0]; for (const s of tail) if (s[0] * last[0] + s[1] * last[1] < -0.2) hook = true; }
  // the last approach: the final 45 px must not rise, nor turn more than 50 deg from the 45 px before it
  const at = (d: number) => { let acc2 = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc2 + l >= d) { const k = (d - acc2) / (l || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; } acc2 += l; } return pts[pts.length - 1]; };
  const total = (() => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; })();
  const p70 = at(Math.max(0, total - 90)), p85 = at(Math.max(0, total - 45)), p100 = pts[pts.length - 1]; // the last 45 px against the 45 px before
  const t1 = [p85[0] - p70[0], p85[1] - p70[1]], t2 = [p100[0] - p85[0], p100[1] - p85[1]];
  const l1 = Math.hypot(...t1) || 1, l2 = Math.hypot(...t2) || 1;
  const endTurn = Math.acos(Math.max(-1, Math.min(1, (t1[0] * t2[0] + t1[1] * t2[1]) / (l1 * l2)))) * 180 / Math.PI;
  if (endTurn > 50 || t2[1] / l2 < -0.15) hook = true;
  // nothing in the last quarter rises on screen by more than 3 px (a hook curls back up)
  { let acc3 = 0; for (let i = pts.length - 1; i > 0 && acc3 < total * 0.25; i--) { const dy = pts[i][1] - pts[i - 1][1]; acc3 += Math.hypot(pts[i][0] - pts[i - 1][0], dy); if (dy < -3) hook = true; } }
  return { tort: len / Math.max(1, chord), maxTurn, back: back / Math.max(1, len), hook, len, endTurn };
}

/** The run's own checks (screen-space at rest); the tests re-check these and more across time. */
function qualityOf(run: Run, F: Form): Run["quality"] {
  const pr = camAt(run, 1), q: Run["quality"] = { fails: [] };
  const vis = (e: Edge) => (e.stop < 1 ? partial(e, e.stop) : e.pts);
  let x0 = 1e9, x1 = -1e9, y1 = -1e9;
  const GRID = 20, cells = new Map<string, number>(); const bursts = run.edges.filter((e) => e.kids.length >= 5).map((e) => pr(e.pts[e.pts.length - 1]));
  for (const e of run.edges) {
    const v = vis(e).map((p) => pr(p));
    for (let i = 0; i < v.length; i++) { x0 = Math.min(x0, v[i][0]); x1 = Math.max(x1, v[i][0]); y1 = Math.max(y1, v[i][1]);
      if (i) { const l = Math.hypot(v[i][0] - v[i - 1][0], v[i][1] - v[i - 1][1]); const cx = Math.floor((v[i][0] + v[i - 1][0]) / 2 / GRID), cy = Math.floor((v[i][1] + v[i - 1][1]) / 2 / GRID); const key = cx + "," + cy; if (!bursts.some((b) => Math.hypot(b[0] - (cx + 0.5) * GRID, b[1] - (cy + 0.5) * GRID) < 30)) cells.set(key, (cells.get(key) || 0) + l); } }
  }
  q.fillW = (x1 - x0) / (W - 2 * MARGIN_X); q.fillH = (y1 - AY) / (H - MARGIN_B - AY);
  q.knot = Math.max(...cells.values()) / GRID; // ink length per cell side (a knot is lots of line in one cell)
  q.branches = run.nEdges;
  if (Math.max(q.fillW, q.fillH) < 0.85 || Math.min(q.fillW, q.fillH) < 0.62) q.fails.push("fill");
  if (q.knot > (F.knotMax || 4.5)) q.fails.push("knot");
  if (q.branches < F.branches[0] || q.branches > F.branches[1]) q.fails.push("branches");
  if (run.winQ.len < 230) q.fails.push("short-path");
  if (run.firstDead > 5.0) q.fails.push("first-dead");
  if (run.runLen < 16 || run.runLen > 22.5) q.fails.push("run-length");
  // orange agent dots on screen at once (every growing tip is led by one): a restraint budget
  const marks: number[][] = [];
  for (const e of run.edges) { if (e.mini) continue; const end = e.kids.length && !e.flourish ? e.kidStart : e.fate === "win" ? run.tWin : e.arr + 0.2; marks.push([e.t0, 1], [end, -1]); }
  marks.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let cur = 0; q.maxDots = 0; for (const m of marks) { cur += m[1]; q.maxDots = Math.max(q.maxDots, cur); }
  if (q.maxDots > MAX_DOTS) q.fails.push("dots");
  q.pass = q.fails.length === 0;
  return q;
}

// ------------------------------------------------------------------ measures of interest (rev 2)
// Computed for every planned run from the plan and from a few sampled frames; the acceptance bands in BANDS (per form)
// are applied to them inside planRun. Every measure is in css px of the 560 x 600 box or a plain ratio.
const M_SAMPLES = 10; // frames sampled for the primitive count
type Seg = { a: number[]; b: number[]; id: number; z: number; path: boolean };
export function measureRun(run: Run): Measures {
  const m: Measures = {};
  const vis = (e: Edge) => (e.stop < 1 ? partial(e, e.stop) : e.pts);
  const pr1 = camAt(run, 1), pr0 = camAt(run, 0);
  // projected visible structure at rest: polylines with their mean depth
  const segs: Seg[] = []; let inkLen = 0, cx = 0, cy = 0;
  const lens: number[] = [];
  for (let i = 0; i < run.edges.length; i++) {
    const e = run.edges[i], v = vis(e).map(pr1); let l = 0;
    for (let j = 1; j < v.length; j++) { const d = Math.hypot(v[j][0] - v[j - 1][0], v[j][1] - v[j - 1][1]); l += d;
      segs.push({ a: v[j - 1], b: v[j], id: i, z: (v[j][2] + v[j - 1][2]) / 2, path: !!e.onPath });
      cx += d * (v[j][0] + v[j - 1][0]) / 2; cy += d * (v[j][1] + v[j - 1][1]) / 2; }
    inkLen += l; if (!e.mini && l > 4) lens.push(l);
  }
  // composition: fill (from qualityOf), centre of ink left/right and top/bottom
  m.fill = Math.max(run.quality.fillW!, run.quality.fillH!); m.fillMin = Math.min(run.quality.fillW!, run.quality.fillH!);
  m.balX = Math.abs(cx / inkLen - AX) / (AX - MARGIN_X); // 0 = centred under your agent
  m.balY = (cy / inkLen - AY) / (H - MARGIN_B - AY); // 0.5 = ink centred top to bottom
  // structure: branches, levels, visible scales (length octaves holding at least 3 main branches), spread of lengths
  m.branches = run.nEdges;
  m.levels = run.K + (run.edges.some((e) => e.mini) ? 1 : 0) + (run.edges.some((e) => e.mini === 2) ? 1 : 0);
  const oct = new Map<number, number>(); for (const l of lens) { const k = Math.floor(Math.log2(l)); oct.set(k, (oct.get(k) || 0) + 1); }
  m.scales = [...oct.values()].filter((n) => n >= 3).length;
  lens.sort((a, b) => a - b); m.lenSpread = Math.log2(lens[Math.floor(lens.length * 0.9)] / Math.max(1, lens[Math.floor(lens.length * 0.1)]));
  // depth: z range relative to mid depth; the thinnest of the near / middle / far ink tiers; silhouette change under the camera move
  let zmin = 1e9, zmax = -1e9; for (const g of segs) { zmin = Math.min(zmin, g.z); zmax = Math.max(zmax, g.z); }
  m.zRange = (zmax - zmin) / ((zmax + zmin) / 2); // depth spanned by the hold, relative to its mid depth
  const tiers = [0, 0, 0]; for (const g of segs) { const k = clamp01((g.z - zmin) / (zmax - zmin)); tiers[Math.min(2, Math.floor(k * 3))] += Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]); }
  m.tierMin = Math.min(...tiers) / inkLen;
  const occ = (pr: Proj) => { const set = new Set<string>(); for (const e of run.edges) { const v = vis(e).map(pr); for (let j = 1; j < v.length; j++) for (let k = 0; k <= 4; k++) { const x = lerp(v[j - 1][0], v[j][0], k / 4), y = lerp(v[j - 1][1], v[j][1], k / 4); set.add(Math.floor(x / 16) + "," + Math.floor(y / 16)); } } return set; };
  const o0 = occ(pr0), o1 = occ(pr1); let inter = 0; for (const c of o0) if (o1.has(c)) inter++;
  m.parallax = 1 - inter / (o0.size + o1.size - inter);
  // life: peak live agents, the busiest second of dead ends, and the longest stretch with no branch growing or closing
  m.peakLive = run.quality.maxDots!;
  const ev = run.events.slice().sort((a, b) => a - b); let mx = 0; for (let i = 0, j = 0; i < ev.length; i++) { while (ev[i] - ev[j] > 1) j++; mx = Math.max(mx, i - j + 1); }
  m.eventsPerSec = mx;
  // dead air: the longest stretch before the last reach in which no branch is growing and no tip is closing
  // (test rings and the camera still move then; this measures lulls in the search itself)
  const act = run.edges.filter((e) => !e.mini).map((e) => [e.t0, e.arr + (e.fate === "dead" && !e.kids.length ? DEAD_CLOSE : 0)]).sort((p, q) => p[0] - q[0]);
  let cover = STEM_T0, air = 0; for (const [a0, b0] of act) { if (a0 >= run.tWin - FINAL_G) break; if (a0 > cover) air = Math.max(air, a0 - cover); cover = Math.max(cover, b0); }
  m.deadAir = air;
  // clarity: the winning path's length, how far it keeps from the centre line, its clearance from other ink, and crossings
  const wp = run.wscr.pts, end = wp[wp.length - 1];
  m.pathLen = run.wscr.len; m.endOff = Math.abs(end[0] - AX);
  let off = 0; for (const q of wp) off += Math.abs(q[0] - AX); m.pathOff = off / wp.length;
  const others = segs.filter((g) => !g.path);
  const dist2seg = (p: number[], g: Seg) => { const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1], L2 = dx * dx + dy * dy || 1; const t = clamp01(((p[0] - g.a[0]) * dx + (p[1] - g.a[1]) * dy) / L2); return Math.hypot(p[0] - g.a[0] - t * dx, p[1] - g.a[1] - t * dy); };
  const clr: number[] = []; for (let i = Math.floor(wp.length * 0.3); i < wp.length; i++) { let d = 1e9; for (const g of others) d = Math.min(d, dist2seg(wp[i], g)); clr.push(d); }
  clr.sort((a, b) => a - b); m.pathClear = clr.length ? clr[Math.floor(clr.length / 2)] : 99;
  const cross = (p1: number[], p2: number[], p3: number[], p4: number[]) => { const d = (a: number[], b: number[], c: number[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return d(p1, p2, p3) * d(p1, p2, p4) < 0 && d(p3, p4, p1) * d(p3, p4, p2) < 0; };
  let nc = 0; for (let i = 1; i < wp.length; i++) for (const g of others) if (cross(wp[i - 1], wp[i], g.a, g.b)) nc++;
  m.crossings = nc;
  // clutter: the knot measure, and the share of 8 px cells where three or more branches overlap away from any junction
  m.knot = run.quality.knot!;
  const nodes = new Set<string>(); for (const e of run.edges) { const v = pr1(vis(e)[0]); nodes.add(Math.floor(v[0] / 8) + "," + Math.floor(v[1] / 8)); }
  const cell = new Map<string, Set<number>>(); for (const g of segs) for (let k = 0; k <= 3; k++) { const key = Math.floor(lerp(g.a[0], g.b[0], k / 3) / 8) + "," + Math.floor(lerp(g.a[1], g.b[1], k / 3) / 8); if (!cell.has(key)) cell.set(key, new Set()); cell.get(key)!.add(g.id); }
  let dense = 0; for (const [key, v] of cell) if (v.size >= 3 && !nodes.has(key)) dense++; m.overlap = dense / Math.max(1, cell.size);
  // the ending: how far the result travels (share of the slot's height) and its duration
  m.returnRise = (end[1] - AY) / (H - MARGIN_B - AY); m.returnDur = run.dRet;
  // budgets from sampled frames: primitives, ink and orange at the hold
  let pmax = 0; for (let j = 1; j <= M_SAMPLES; j++) pmax = Math.max(pmax, sceneAt(run, run.tWin * j / M_SAMPLES, { w: W }).prims.length);
  m.primsMax = pmax;
  const hold = sceneAt(run, run.tStill, { w: W }).prims; let ink = 0, org = 0;
  for (const p of hold) { let a = 0; if (p.k === "line") { let l = 0; for (let i = 1; i < p.pts.length; i++) l += Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1]); a = l * p.w; } else if (p.k === "dot") a = Math.PI * p.r * p.r; else if (p.k === "ring") a = TAU * p.r * p.w; else continue; if (p.c === "accent") org += a * p.a; else ink += a * p.a; }
  m.ink = ink / (W * H); m.orange = org / (W * H);
  // rev 2b: capSide. Dead-end caps are where the fine detail is (a long bare rib carries one, a worked branch many).
  // The hold's caps are counted left and right of the first fork on screen; capSide is the lighter side over the
  // heavier. Long bare ribs on one side with all the fine growth on the other score low, though the ink centroid
  // (balX) may still sit centred. Banded for Fan only.
  { const forkX = pr1(run.edges[0].pts[run.edges[0].pts.length - 1])[0]; let lft = 0, rgt = 0;
    for (const p of hold) if (p.k === "ring" && p.fill === "bg" && p.r < 4) { if (p.x < forkX) lft++; else rgt++; }
    m.capSide = Math.min(lft, rgt) / Math.max(1, Math.max(lft, rgt)); }
  return m;
}

/** Acceptance bands: [floor, ceiling] per measure, with form overrides (Form.bands). A run outside any band is never
    returned by planRun: no sparse, lopsided, flat or quiet run, and no thicket, knot or storm. */
export const BANDS: Record<string, [number, number]> = {
  // composition: fills the slot, hangs balanced under your agent, ink not piled at the top or the bottom
  fill: [0.86, 1.01], fillMin: [0.6, 1.01], balX: [0, 0.3], balY: [0.3, 0.68],
  // structure: enough branches and at least four visible scales of the motif (floor), not a thicket (ceiling)
  branches: [80, 150], scales: [4, 8],
  // depth: the hold spans real depth and uses near, middle and far; the camera move changes the silhouette
  zRange: [0.45, 1.3], tierMin: [0.04, 1], parallax: [0.3, 0.97],
  // life: enough agents to read as a team, no long lull, not a storm of closings
  peakLive: [8, 26], eventsPerSec: [4, 16], deadAir: [0, 0.9],
  // clarity: a long winning path, off the centre line, clear of other ink, crossing little
  pathLen: [300, 1e9], endOff: [40, 1e9], pathOff: [25, 1e9], pathClear: [4, 1e9], crossings: [0, 4],
  // clutter and budgets
  knot: [0, 4.5], overlap: [0, 0.06], returnRise: [0.45, 1.01], primsMax: [0, 520], ink: [0, 0.0085], orange: [0, 0.0045],
};
export function bandsFor(F: Form): Record<string, [number, number]> { return Object.assign({}, BANDS, F.bands || {}); }
export function outOfBand(m: Measures, F: Form): string[] { const b = bandsFor(F), out: string[] = []; for (const k in b) if (m[k] !== undefined && (m[k] < b[k][0] || m[k] > b[k][1])) out.push(k); return out; }

/** Deterministic. Tries the seed's own attempt first, then deterministic re-rolls of the same seed; run.attempt tells
    which passed (0 = first time). Falls back to a curated seed of the same form; null only if that fails too. */
export const MAX_ATTEMPTS = 40;
export function planRun(fi: number, seed: number, opts?: { phone?: boolean }, from = 0): Run | null {
  for (let a = from; a < MAX_ATTEMPTS; a++) {
    const r = tryBuild(fi, seed, a, opts);
    if ("fail" in r || !r.quality.pass) continue;
    r.m = measureRun(r); r.outOfBand = outOfBand(r.m, FORMS[fi]);
    if (!r.outOfBand.length) return r;
  }
  // never leave the slot empty: fall back to a curated seed of the same form
  const c = CURATED[fi]; if (c && c.indexOf(seed) < 0) return planRun(fi, c[Math.abs(seed | 0) % c.length], opts);
  return null;
}
/** The raw attempt, for statistics. */
export function planRaw(fi: number, seed: number, attempt?: number, opts?: { phone?: boolean }) { return tryBuild(fi, seed, attempt || 0, opts); }

// ------------------------------------------------------------------ the scene at time t
export type View = { w?: number; guides?: boolean };
export function sceneAt(run: Run, t: number, view?: View): { prims: Prim[]; phase: 0 | 1 | 2; live: number } {
  const vw = (view && view.w) || W, phone = vw < PHONE_W, guides = !!(view && view.guides);
  // on a phone every css px is drawn 0.57x as large: thicken strokes and dots so they hold (min 1 device px)
  const ws = phone ? 1 / Math.pow(vw / W, 0.6) : 1;
  const prims: Prim[] = [];
  const pr = camAt(run, camK(run, t));
  const kz = (z: number) => clamp01((z - run.zNear) / (run.zFar - run.zNear));
  const depthW = (z: number) => Math.pow(run.zRef / z, 1.25); // nearer = heavier
  const dimK = S((t - run.tDim) / DIM);
  const clearAt = (gen: number) => run.tClear + 0.45 * (1 - gen / run.K); // deepest first
  const F = FORMS[run.form];
  const grow = GROW[F.grow];
  const items: { z: number; p: Prim }[] = [];
  let live = 0, winTip: number[] | null = null, winR = 0;

  if (guides) guideLines(run, t, pr, items);
  for (let i = 0; i < run.edges.length; i++) {
    const e = run.edges[i];
    if (t < e.t0) continue;
    if (phone && e.mini) continue; // phone: one level fewer (no miniature flourishes)
    const fade = 1 - S((t - clearAt(e.gen) - (e.mini ? 0 : 0.05)) / 0.55);
    if (fade <= 0) continue;
    const u = (t - e.t0) / Math.max(0.01, e.full - e.t0);
    const g = e.mini ? out3(u) : grow(u);
    const prog = e.stop < 1 ? Math.min(e.stop, g) : clamp01(g);
    if (prog <= 0.001) continue;
    const dk = e.cold === Infinity ? 0 : S((t - e.cold) / DEAD_CLOSE); // 0 live .. 1 dead
    const pts = partial(e, prog).map(pr);
    const genK = Math.pow(0.9, e.gen);
    // split each branch into short chunks so depth ordering is honest where lines cross
    const step = e.mini ? pts.length : 3;
    for (let a = 0; a < pts.length - 1; a += step) {
      const ch = pts.slice(a, Math.min(pts.length, a + step + 1));
      if (ch.length < 2) break;
      let z = 0; for (const q of ch) z += q[2]; z /= ch.length;
      const k = kz(z), dw = depthW(z);
      // Delta channels thin as they run out (peter out)
      const taper = F.dead.peter && e.fate !== "live" && e.cold !== Infinity ? lerp(1, 0.55, (a + step) / pts.length) : 1;
      const wLive = Math.min(W_MAX, Math.max(W_MIN, LIVE_W * genK * dw)) * ws;
      const wDead = Math.min(W_MAX, Math.max(W_MIN, (e.mini ? MINI_W : DEAD_W) * dw * taper)) * ws;
      const aLive = lerp(1, 0.55, k) * fade; // far live lines dim (film opacity cue)
      const aDead = lerp(DEAD_A_NEAR, DEAD_A_FAR, k) * (1 - 0.3 * dimK) * fade; // dead: grey from near to far, dimmer after the find
      const xy = ch.map((q) => [q[0], q[1]]);
      if (dk < 1) items.push({ z, p: { k: "line", pts: xy, w: lerp(wLive, wDead, dk), c: "text", a: aLive * (1 - dk), knock: 1.6 * ws } });
      // The one change from scene.js (which has z + 1e-6): the cooling copy is drawn just in front of the live copy,
      // not behind it, so the live copy's casing no longer erases it while it fades in (in scene.js a cooling branch
      // all but vanishes for about 0.2 s at every dead end). Primitives are otherwise identical, only this pair's order.
      if (dk > 0) items.push({ z: z - 1e-6, p: { k: "line", pts: xy, w: lerp(wLive, wDead, dk), c: "text", a: aDead * dk, knock: dk >= 1 ? 1.2 * ws : 0 } });
    }
    // the tip: an agent (orange dot), a test ring, or a closing / closed cap
    const tip = pts[pts.length - 1], k = kz(tip[2]), dr = Math.pow(run.zRef / tip[2], 0.8);
    const r0 = (e.mini ? 1.7 : DOT_R) * dr * Math.sqrt(ws);
    if (e.kids.length && !e.flourish) {
      if (t < e.kidStart + 0.02) {
        items.push({ z: tip[2] - 0.01, p: { k: "dot", x: tip[0], y: tip[1], r: r0, c: "accent", a: fade, knock: 1.3 * ws } }); live++;
        if (e.fate === "live" && t > e.arr) { const q = clamp01((t - e.arr) / Math.max(0.15, e.kidStart - e.arr)); items.push({ z: tip[2] - 0.011, p: { k: "ring", x: tip[0], y: tip[1], r: r0 + 5 * out3(q), w: 0.8 * ws, c: "accent", a: 0.45 * (1 - q) } }); }
      }
    } else if (e.flourish) {
      if (t < e.arr + 0.08) { items.push({ z: tip[2] - 0.01, p: { k: "dot", x: tip[0], y: tip[1], r: r0, c: "accent", a: fade, knock: 1.3 * ws } }); live++; }
    } else if (e.fate === "dead") {
      if (t < e.arr) { items.push({ z: tip[2] - 0.01, p: { k: "dot", x: tip[0], y: tip[1], r: r0, c: "accent", a: fade, knock: 1.3 * ws } }); if (!e.mini) live++; }
      else {
        const q = clamp01((t - e.arr) / DEAD_CLOSE), capR = (e.mini ? MINI_CAP_R : CAP_R) * Math.pow(run.zRef / tip[2], 0.6) * Math.sqrt(ws);
        const rr = lerp(r0, capR, out3(q));
        // orange cools out while the grey cap rings in (two primitives, so colours stay tokens)
        if (q < 1) items.push({ z: tip[2] - 0.01, p: { k: "dot", x: tip[0], y: tip[1], r: rr, c: "accent", a: (1 - S(q / 0.7)) * fade, knock: 1.1 * ws } });
        items.push({ z: tip[2] - 0.009, p: { k: "ring", x: tip[0], y: tip[1], r: rr, w: Math.max(0.6, 0.9 * ws), c: "text", a: S(q / 0.6) * lerp(DEAD_A_NEAR + 0.08, DEAD_A_FAR + 0.06, k) * (1 - 0.3 * dimK) * fade, fill: "bg" } });
      }
    } else if (e.fate === "win" || (e.final && (e.fate as string) !== "dead")) {
      winTip = tip; winR = r0;
      if (t < run.tClear) live++;
    }
  }
  items.sort((a, b) => b.z - a.z); // far first: nearer lines pass in front
  for (const it of items) prims.push(it.p);

  // the solved path in orange: only after the return pulse has travelled it; it pulls back into your agent at the clear
  if (t > run.tRet) {
    const Wp = run.wscr, L = Wp.len, q = in3((t - run.tRet) / run.dRet); // accelerates upward (ease-in)
    let s0 = L * (1 - q), s1 = L;
    if (t > run.tClear) { s0 = 0; s1 = L * (1 - S((t - run.tClear - 0.05) / (CLEAR - 0.15))); }
    if (s1 > s0 + 0.5) {
      const pts = subPath(Wp, s0, s1);
      prims.push({ k: "line", pts, w: PATH_W * ws, c: "accent", a: 1, knock: 2.8 * ws });
      if (q < 1 && t < run.tClear) prims.push({ k: "dot", x: pts[0][0], y: pts[0][1], r: DOT_R * Math.sqrt(ws), c: "accent", a: 1, knock: 1.3 * ws });
    }
  }
  // the finder
  if (winTip && t >= run.edges[run.win].t0) {
    const tp = winTip, r0 = winR, fa = 1 - S((t - run.tClear) / 0.35), g = S((t - run.tFind) / FIND);
    if (fa > 0) {
      prims.push({ k: "dot", x: tp[0], y: tp[1], r: r0 * (1 + 0.35 * g), c: "accent", a: fa, knock: 1.3 * ws });
      if (t > run.tFind) {
        const k = clamp01((t - run.tFind) / 0.9);
        if (k < 1) prims.push({ k: "ring", x: tp[0], y: tp[1], r: r0 + 14 * out3(k), w: 0.9 * ws, c: "accent", a: 0.75 * (1 - k) });
        prims.push({ k: "ring", x: tp[0], y: tp[1], r: r0 + 4, w: 0.9 * ws, c: "accent", a: 0.7 * g * fa });
      }
    }
  }
  // your agent: off-white dot with a ring; the ring turns orange when the answer arrives, and pulses once
  const arrived = S((t - run.tArr) / 0.25) * (1 - S((t - run.tClear - 0.6) / 0.4));
  prims.push({ k: "ring", x: AX, y: AY, r: YOU_RING, w: 0.9 * ws, c: "text", a: 0.6 * (1 - arrived), fill: "bg" });
  if (arrived > 0) prims.push({ k: "ring", x: AX, y: AY, r: YOU_RING, w: 1.1 * ws, c: "accent", a: arrived });
  prims.push({ k: "dot", x: AX, y: AY, r: YOU_R, c: "text", a: 1, knock: 0 });
  if (t > run.tArr && t < run.tArr + AGENT_PULSE) { const k = clamp01((t - run.tArr) / AGENT_PULSE); prims.push({ k: "ring", x: AX, y: AY, r: YOU_RING + 12 * out3(k), w: 0.9 * ws, c: "accent", a: 0.8 * (1 - k) }); }
  if (!phone) prims.push({ k: "text", x: AX - 18, y: AY + 4.5, s: 13, c: "muted", a: 1, align: "right", str: "agent" });
  const phase = t < run.phases[1] ? 0 : t < run.phases[2] ? 1 : 2;
  return { prims, phase, live };
}

function subPath(Wp: Run["wscr"], s0: number, s1: number) {
  const at = (d: number) => { const c = Wp.cum; for (let i = 1; i < c.length; i++) if (c[i] >= d) { const k = (d - c[i - 1]) / ((c[i] - c[i - 1]) || 1); return [lerp(Wp.pts[i - 1][0], Wp.pts[i][0], k), lerp(Wp.pts[i - 1][1], Wp.pts[i][1], k)]; } return Wp.pts[Wp.pts.length - 1]; };
  const pts = [at(s0)]; for (let i = 0; i < Wp.pts.length; i++) if (Wp.cum[i] > s0 && Wp.cum[i] < s1) pts.push(Wp.pts[i]); pts.push(at(s1));
  return pts;
}

/** Optional construction guides (depth rings and the axis), for the art director's with/without comparison only.
    Not part of the figure. */
function guideLines(run: Run, t: number, pr: Proj, items: { z: number; p: Prim }[]) {
  const a = S((t - STEM_T0) / 0.9) * (1 - S((t - run.tClear - 0.3) / 0.6));
  if (a <= 0) return;
  let ymax = 0; for (const e of run.edges) for (const p of e.pts) ymax = Math.max(ymax, p[1]);
  const ax = [pr([run.target[0], 0, run.target[2]]), pr([run.target[0], ymax, run.target[2]])];
  items.push({ z: 1e9, p: { k: "line", pts: ax.map((q) => [q[0], q[1]]), w: 1, c: "line-1", a, knock: 0 } });
  for (let j = 1; j <= 4; j++) {
    const y = ymax * j / 5, rr = 3.2, pts: number[][] = [];
    for (let i = 0; i <= 64; i++) { const ph = TAU * i / 64; pts.push(pr([run.target[0] + rr * Math.cos(ph), y, run.target[2] + rr * Math.sin(ph)])); }
    items.push({ z: 1e9 - j, p: { k: "line", pts: pts.map((q) => [q[0], q[1]]), w: 1, c: "line-1", a, knock: 0 } });
  }
}

// ------------------------------------------------------------------ curated seeds (pass every check; each looked at)
export const CURATED: number[][] = [ // rev 2: re-curated under the bands; pairwise silhouette IoU < 0.42 at the hold
  [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 15, 18], // Umbel
  [3, 4, 5, 6, 9, 10, 11, 13, 14, 15, 19, 20], // Lattice
  [1, 3, 9, 10, 12, 13, 16, 20, 21, 23, 27, 29], // Fan (rev 2b: runs bare on one side replaced)
  [1, 2, 3, 4, 5, 7, 8, 10, 13, 15, 18, 19], // Fountain
  [1, 2, 3, 4, 5, 6, 8, 9, 11, 12, 13, 14], // Bloom
  [1, 2, 3, 4, 5, 7, 8, 10, 11, 13, 14, 16], // Delta
];

/** The still the build draws into the page and reduced motion keeps: the art director's pick (STILL_PICK in scene.js,
    form 6 there), Delta, curated seed 4, at its hold. Delta is form 5 in this list of six. */
/** For each curated seed, the attempt planRun's full search accepts it at (tests/web/lab-scene.test.ts proves every
    entry). Every attempt before it fails, so starting there returns the identical run after planning once: the full
    search costs up to about 120 ms for some seeds, which a visitor should not pay for. */
export const CURATED_ATTEMPT: number[][] = [
  [17, 1, 11, 0, 13, 0, 4, 4, 0, 15, 16, 10], // Umbel
  [2, 19, 8, 19, 20, 1, 6, 13, 13, 0, 9, 0], // Lattice
  [8, 2, 0, 0, 2, 7, 39, 0, 11, 7, 1, 1], // Fan
  [13, 0, 13, 4, 11, 1, 29, 10, 5, 10, 31, 0], // Fountain
  [5, 0, 3, 0, 10, 0, 1, 0, 3, 11, 0, 1], // Bloom
  [1, 4, 0, 4, 7, 2, 1, 5, 3, 3, 0, 0], // Delta
];
/** What the site plans: a curated seed starts at its known attempt; any other seed searches from the first. */
export function planCurated(fi: number, seed: number): Run | null {
  const i = CURATED[fi].indexOf(seed);
  return planRun(fi, seed, undefined, i >= 0 ? CURATED_ATTEMPT[fi][i] : 0);
}

export const STILL_RUN = { form: 5, seed: 4 } as const;
