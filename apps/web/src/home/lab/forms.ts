// The lab figure, part one: constants, small maths, the growth curves, the six forms, and how a branch's 3D path
// and its children's directions are made. A line-for-line port of the art director's scene module, rev 2
// (reviews/figure-spec/fractal/scene.js, lines 19-201): same constants, formulas, seeded randomness and order of
// operations, so the same form, seed and time give the same primitives. Pure: no DOM, no globals, no clock.

// ------------------------------------------------------------------ frame and timing constants
export const W = 560, H = 600;
export const AX = 280, AY = 30; // your agent, fixed on screen (top centre)
export const MARGIN_X = 16, MARGIN_B = 20, TOP = 52; // the structure lives in [16, 544] x [52, 580]
export const STEM_T0 = 0.55; // the first agent leaves your agent
export const TEST = 0.3; // each live tip tests before it splits
export const FINAL_G = 1.45; // the last reach
export const HOLD_BEAT = 0.45, FIND = 0.3, AGENT_PULSE = 0.5, DIM = 0.8, HOLD = 2.75, CLEAR = 1.0; // the ending
export const DEAD_CLOSE = 0.35; // orange dot cools to a grey cap (film text fade 0.29-0.35 s)
export const WAVE_FIRST = 1.9, WAVE_LAST = 1.3; // waves quicken
export const EVENTS_PER_100MS = 3; // no more than three dead ends close in any 100 ms
export const PHONE_W = 400; // below this view width: the phone simplification
export const MAX_DOTS = 26; // orange agent dots on screen at once, at most
export const DIST_K = 1.4; // camera distance / structure radius: near parts ~3x the size of far ones

// stroke and dot tiers (css px at 560 wide), film-craft.md sections 1-2
export const LIVE_W = 1.5; // live line at the reference depth
export const DEAD_W = 1.05; // dead lines are hairlines
export const MINI_W = 0.75; // miniature dead flourishes
export const W_MIN = 0.6, W_MAX = 2.8;
export const DOT_R = 2.6; // an agent (film small dot 3 u = 2.5 css)
export const CAP_R = 2.3, MINI_CAP_R = 1.6; // dead-end cap rings
export const DEAD_A_NEAR = 0.74, DEAD_A_FAR = 0.18; // dead grey by depth
export const PATH_W = 1.75; // the solved path (film accent 2 u)
export const YOU_R = 4.0, YOU_RING = 8.0; // your agent

// ------------------------------------------------------------------ small math
export type V3 = number[];
export type Rand = () => number;
export const TAU = Math.PI * 2;
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** The film's smoothstep, cubic-bezier(.33, 0, .67, 1). */
export const S = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const out3 = (x: number) => { x = clamp01(x); return 1 - (1 - x) ** 3; };
export const in3 = (x: number) => { x = clamp01(x); return x * x * x; };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const vlen = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const dist3 = (a: V3, b: V3) => vlen(sub(a, b));
export const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const rad = (d: number) => d * Math.PI / 180;
/** Rodrigues: v about unit axis k by a. */
export function rot(v: V3, k: V3, a: number): V3 {
  const c = Math.cos(a), s = Math.sin(a), kv = cross(k, v), kd = dot3(k, v);
  return [v[0] * c + kv[0] * s + k[0] * kd * (1 - c), v[1] * c + kv[1] * s + k[1] * kd * (1 - c), v[2] * c + kv[2] * s + k[2] * kd * (1 - c)];
}
export const perp = (v: V3) => norm(Math.abs(v[1]) < 0.9 ? cross(v, [0, 1, 0]) : cross(v, [1, 0, 0]));
export const orthoU = (u: V3, d: V3) => { const v = sub(u, mul(d, dot3(u, d))); return vlen(v) < 1e-4 ? perp(d) : norm(v); };
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const DOWN: V3 = [0, 1, 0]; // world y grows downward: deeper
export function mulberry32(a: number): Rand { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function hashSeed(fi: number, seed: number, sub: number) { let h = Math.imul(seed | 0, 2654435761) ^ Math.imul(fi + 1, 0x9E3779B1) ^ Math.imul(sub + 7, 0x85EBCA6B); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 13), 0x45d9f3b); return (h ^ (h >>> 16)) >>> 0; }

// ------------------------------------------------------------------ growth curves (how a tip advances inside its window)
// Each form advances its tips in its own way; this is most of what tells the forms apart in motion.
export const GROW = {
  burst: (u: number) => out3(u), // Umbel, Bloom: opens at once and settles
  steady: (u: number) => { u = clamp01(u); return lerp(u, S(u), 0.25); }, // Lattice: even, mechanical pace
  smooth: (u: number) => S(u), // Fan: each rib unfolds smoothly
  ballistic: (u: number) => { u = clamp01(u); return u + 0.11 * Math.sin(TAU * u); }, // Fountain: fast launch, hangs, falls fast
  flow: (u: number) => { u = clamp01(u); return u - 0.045 * Math.sin(2 * TAU * u); }, // Delta: speed surges and slackens like water
};
export type GrowName = keyof typeof GROW;
export function invertGrow(g: (u: number) => number, f: number) { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (g(m) < f) lo = m; else hi = m; } return (lo + hi) / 2; }

// ------------------------------------------------------------------ the six forms (the prototype has a seventh, not used here)
/** A motif child: angle off the parent (deg), roll about the parent (deg), length ratio, preference to live. */
export type Motif = { th: number; ph: number; ratio: number; pri: number };
/** A first-wave child in an absolute direction (Bloom's sphere). */
export type AbsSpec = { abs: V3; pri: number };
export type Spec = Motif | AbsSpec;
const M = (th: number, ph: number, ratio: number, pri = 0.5): Motif => ({ th, ph, ratio, pri });
const ringM = (n: number, th: number, ratio: number, off = 0, pri = 0.5) => range(n).map((i) => M(th, off + 360 * i / n, ratio, pri));

export type Shape = "line" | "arch" | "bend" | "meander";
export type Form = {
  /** The form's number in the prototype's list of seven; it seeds the form's randomness, so every curated run is
      unchanged now that the list holds six. */
  id: number; name: string; character: string; K: number; sched: number[]; stemDir: V3 | null; stemShape?: Shape; stem: number; L0: number;
  roll: number; shape: Shape; maxTurn?: number; axes?: boolean; planar?: V3 | "ground"; minK?: number;
  motif: Motif[]; first?: Motif[] | "sphere"; grow: GrowName; growShare: number; stagger: "together" | "sweep" | "order"; staggerStep: number;
  dead: { flourish: number; miniMotif?: Motif[]; stopLo: number; stopHi: number; peter?: boolean }; tempo: number;
  cam: { el: number[]; az: number[]; dist: number[] }; branches: number[]; knotMax?: number; backMax?: number; noClimbCheck?: boolean;
  /** Acceptance bands that differ from the defaults (scene.ts BANDS), [floor, ceiling]. */
  bands?: Record<string, [number, number]>;
};

const FAN_TILT = rad(12); // the fan's plane leans towards the viewer
const FAN_DOWN: V3 = [0, Math.cos(FAN_TILT), Math.sin(FAN_TILT)], FAN_N: V3 = [0, -Math.sin(FAN_TILT), Math.cos(FAN_TILT)];
// cam: elevation (deg above horizontal, from -> to), azimuth sweep (deg, from -> to), distance factor (from -> to)
export const FORMS: Form[] = [
  { id: 0, name: "Umbel", character: "reach, then every spoke opens at once like an umbrella; burst, hold, burst",
    K: 6, sched: [1, 3, 4, 5, 4, 3], stemDir: DOWN, stemShape: "bend", stem: 1.3, L0: 2.0, roll: 36, shape: "line",
    motif: ringM(5, 40, 0.6), grow: "burst", growShare: 0.68, stagger: "together", staggerStep: 0,
    dead: { flourish: 0.15, miniMotif: ringM(4, 46, 0.3), stopLo: 0.5, stopHi: 0.85 }, tempo: 1.05,
    cam: { el: [40, 52], az: [-28, 24], dist: [1.0, 1.0] }, branches: [60, 200], knotMax: 6.5,
    bands: { branches: [90, 170], knot: [0, 6.5], eventsPerSec: [4, 21] } },
  { id: 1, name: "Lattice", character: "tunnels in straight runs and turns square corners, at an even mechanical pace",
    K: 7, sched: [1, 2, 4, 6, 6, 4, 3], stemDir: DOWN, stem: 1.2, L0: 1.7, roll: 90, shape: "line", maxTurn: 125, axes: true,
    motif: [M(0, 0, 0.76, 0.6), M(90, 0, 0.76), M(90, 180, 0.76)], grow: "steady", growShare: 1.0, stagger: "together", staggerStep: 0,
    dead: { flourish: 0.45, miniMotif: [M(90, 0, 0.26), M(90, 180, 0.26)], stopLo: 0.35, stopHi: 0.8 }, tempo: 0.95,
    cam: { el: [32, 40], az: [30, 95], dist: [1.0, 0.92] }, branches: [40, 160],
    bands: { branches: [80, 140] } },
  { id: 2, name: "Fan", character: "ribs unfold one after another in a sweep, like a hand fan opening, on a plane turning into view",
    K: 7, sched: [1, 2, 4, 6, 6, 4, 3], stemDir: FAN_DOWN, stem: 0.9, L0: 1.7, roll: 0, shape: "line", planar: FAN_N,
    motif: [M(-26, 0, 0.66), M(0, 0, 0.7, 0.6), M(26, 0, 0.66)], first: [M(-66, 0, 1), M(-44, 0, 1), M(-22, 0, 1), M(0, 0, 1, 0.6), M(22, 0, 1), M(44, 0, 1), M(66, 0, 1)],
    grow: "smooth", growShare: 0.8, stagger: "sweep", staggerStep: 0.16,
    dead: { flourish: 0.35, miniMotif: [M(-30, 0, 0.36), M(0, 0, 0.36), M(30, 0, 0.36)], stopLo: 0.4, stopHi: 0.8 }, tempo: 1.0,
    cam: { el: [20, 28], az: [58, 26], dist: [1.0, 0.94] }, branches: [50, 200], knotMax: 5.5,
    bands: { knot: [0, 5.5], capSide: [0.3, 1.01] } },
  { id: 3, name: "Fountain", character: "launches out and falls in arches, hanging at the top; each landing launches the next",
    K: 6, sched: [1, 3, 4, 5, 4, 3], stemDir: null, stem: 1.6, L0: 1.9, roll: 60, shape: "arch",
    motif: [M(0, 0, 0.7, 0.6), M(0, -66, 0.66), M(0, 66, 0.66)], grow: "ballistic", growShare: 0.95, stagger: "order", staggerStep: 0.07,
    dead: { flourish: 0.5, miniMotif: [M(0, -40, 0.4), M(0, 40, 0.4)], stopLo: 0.45, stopHi: 0.75 }, tempo: 1.08,
    cam: { el: [12, 26], az: [-30, 22], dist: [1.05, 0.92] }, branches: [25, 110], backMax: 0.32, maxTurn: 120, noClimbCheck: true,
    bands: { branches: [55, 100], knot: [0, 5.5] } },
  { id: 5, name: "Bloom", character: "one long stem, then a burst in every direction at once, then bursts of bursts",
    K: 5, sched: [1, 7, 7, 5, 3], stemDir: DOWN, stemShape: "bend", stem: 2.4, L0: 1.9, roll: 60, shape: "line",
    first: "sphere", motif: ringM(3, 36, 0.52), grow: "burst", growShare: 0.72, stagger: "together", staggerStep: 0,
    dead: { flourish: 0.35, miniMotif: ringM(3, 40, 0.34), stopLo: 0.55, stopHi: 0.9 }, tempo: 1.18,
    cam: { el: [14, 34], az: [-30, 10], dist: [1.0, 1.0] }, branches: [50, 200], knotMax: 6.5,
    bands: { knot: [0, 6.5], eventsPerSec: [4, 17] } },
  { id: 6, name: "Delta", character: "flows like water down a tilted plain: one channel that keeps splitting and spreading, its speed surging",
    K: 7, sched: [1, 3, 5, 6, 6, 4, 3], stemDir: null, stem: 1.9, L0: 1.6, roll: 0, shape: "meander", planar: "ground", minK: 0.18,
    first: [M(-26, 0, 1), M(2, 0, 1, 0.6), M(27, 0, 1)], motif: [M(-21, 0, 0.8), M(20, 0, 0.8)],
    grow: "flow", growShare: 1.0, stagger: "order", staggerStep: 0.05,
    dead: { flourish: 0.55, miniMotif: [M(-34, 0, 0.32), M(30, 0, 0.3)], stopLo: 0.35, stopHi: 0.75, peter: true }, tempo: 1.0,
    cam: { el: [32, 42], az: [-16, 12], dist: [1.08, 0.92] }, branches: [30, 140], noClimbCheck: true,
    bands: { branches: [55, 95], scales: [3, 8], balY: [0.28, 0.68] } },
];
export const SLOPE = rad(10); // Delta's plain tilts down towards the viewer
export const GROUND_N = norm([0, Math.cos(SLOPE), -Math.sin(SLOPE)]); // normal of the tilted plain (channels lie in it)

// ------------------------------------------------------------------ paths: 3D polylines per shape
export function pathOf(p0: V3, dir: V3, len: number, shape: Shape, r: Rand, mini: boolean) {
  const pts: V3[] = []; let endDir = dir;
  if (shape === "arch") {
    // launch dir has an upward component; gravity bends it down. Horizontal advance is monotone, so no hooks.
    const n = mini ? 6 : 14, g = 1.15;
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push([p0[0] + dir[0] * len * u, p0[1] + dir[1] * len * u + g * len * u * u, p0[2] + dir[2] * len * u]); }
    endDir = norm([dir[0], dir[1] + 2 * g, dir[2]]);
  } else if (shape === "bend" || shape === "meander") {
    // bend: one gentle bow sideways (Umbel and Bloom stems); meander: an S in the plane (Delta channels)
    const n = mini ? 3 : 10, side = shape === "meander" ? norm(cross(GROUND_N, dir)) : perp(dir);
    const amp = (shape === "meander" ? 0.07 : 0.09) * len * (r() < 0.5 ? -1 : 1), per = shape === "meander" ? 1 : 0.5;
    for (let i = 0; i <= n; i++) { const u = i / n, off = amp * Math.sin(TAU * per * u); pts.push(add(add(p0, mul(dir, len * u)), mul(side, off))); }
    const a = pts[n - 1], b = pts[n]; endDir = norm(sub(b, a));
  } else {
    const n = mini ? 1 : 4, e = add(p0, mul(dir, len));
    for (let i = 0; i <= n; i++) pts.push(lerp3(p0, e, i / n));
  }
  return { pts, endDir };
}
export type WithCum = { pts: V3[]; cum: number[]; len: number };
export function withCum<T extends { pts: V3[] }>(e: T): T & WithCum { const c = [0]; for (let i = 1; i < e.pts.length; i++) c.push(c[i - 1] + dist3(e.pts[i], e.pts[i - 1])); const x = e as T & WithCum; x.cum = c; x.len = c[c.length - 1]; return x; }
export function pointAt(e: WithCum, f: number): V3 { const target = f * e.len, c = e.cum; for (let i = 1; i < c.length; i++) if (c[i] >= target) { const k = (target - c[i - 1]) / ((c[i] - c[i - 1]) || 1); return lerp3(e.pts[i - 1], e.pts[i], k); } return e.pts[e.pts.length - 1]; }
export function partial(e: WithCum, f: number): V3[] {
  if (f >= 0.9999) return e.pts;
  const target = f * e.len, c = e.cum, out = [e.pts[0]];
  for (let i = 1; i < c.length; i++) { if (c[i] >= target) { const k = (target - c[i - 1]) / ((c[i] - c[i - 1]) || 1); out.push(lerp3(e.pts[i - 1], e.pts[i], k)); return out; } out.push(e.pts[i]); }
  return out;
}

// ------------------------------------------------------------------ child frames
export type Tip = { p: V3; dir: V3; u: V3; len: number; edge: number };
export function childDir(F: Form, tip: Omit<Tip, "edge"> | Tip, s: Motif, r: Rand): { dir: V3; u: V3 } {
  if (F.planar) {
    // in-plane children: rotate about the plane normal (Fan: a vertical plane; Delta: the tilted plain)
    const n = F.planar === "ground" ? GROUND_N : F.planar;
    let d = norm(rot(tip.dir, n, rad(s.th + (r() - 0.5) * 6)));
    if (F.planar === "ground") d = norm(sub(d, mul(GROUND_N, dot3(d, GROUND_N))));
    return { dir: d, u: tip.u };
  }
  if (F.shape === "arch") {
    // Fountain: launch outward round the landing direction's horizontal, 26-38 deg above horizontal
    const hz = norm([tip.dir[0], 0, tip.dir[2]].map((v, i) => v + (i === 1 ? 0 : 1e-6)));
    const base = vlen([tip.dir[0], 0, tip.dir[2]]) < 0.2 ? tip.u : hz;
    const az = rad(s.ph + (r() - 0.5) * 30);
    const h = rot(base, DOWN, az), up = rad(26 + 12 * r()); // low launches: each arch carries on from the last, no hooks
    return { dir: norm([h[0] * Math.cos(up), -Math.sin(up), h[2] * Math.cos(up)]), u: tip.u };
  }
  if (F.axes) {
    // Lattice: every tunnel runs along one of the world axes (never up), so its corners converge on three vanishing points
    const AXES: V3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]];
    if (s.th === 0) return { dir: tip.dir, u: tip.u };
    const opts = AXES.filter((a) => Math.abs(dot3(a, tip.dir)) < 0.5);
    // a horizontal run turns down half the time, so the lattice descends as well as spreads
    const down = opts.find((a) => a[1] === 1);
    if (down && s.ph === 0 && r() < 0.5) return { dir: down, u: tip.dir };
    const pick = opts[Math.floor(((s.ph / 180) + r() * 0.999) * opts.length / 2) % opts.length];
    return { dir: pick, u: tip.dir };
  }
  const w = rot(tip.u, tip.dir, rad(s.ph)), th = rad(s.th);
  let dir = tip.dir, u = w;
  if (th) { const ax = norm(cross(tip.dir, w)); dir = norm(rot(tip.dir, ax, th)); u = norm(rot(w, ax, th)); }
  u = norm(rot(u, dir, rad(F.roll)));
  return { dir, u };
}
