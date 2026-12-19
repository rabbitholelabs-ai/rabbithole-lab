// The lab figure's drawing as a pure function of time: a port of the art director's generator
// (reviews/figure-spec/gen/figure.py, the binding spec), same constants, formulas and seeded choices.
//
// The vertical axis from your agent down to the vanishing point is time. Each ring along it is one cycle of the lab
// (one recursive adaptation); deeper is later. Each dot on a ring is an agent: agents that share a specialisation sit
// together, joined by a brighter arc, and leads are larger, so the team grows more specialised cycle by cycle. The one
// orange line is the run's thread, a spiral through each cycle's chosen question. The view travels down the time axis
// one cycle every 12 s:
//
//   0.0-4.6 s   seven candidate questions leave their agents, are weighed, six dim, and the thread grows to the one
//               chosen (statement 1);
//   4.6-8.4 s   the team sleeps, its next configuration ripples down the future rings, it wakes (statement 2);
//   8.4-12 s    the camera falls one cycle down the axis, 2.5 s, then holds (statement 3).
//
// `scene(t, scale)` returns the primitives to draw, in order. Nothing here touches the DOM: the build draws
// `scene(STILL)` as inline SVG, and the live figure draws the same primitives on a canvas.

// ---------------------------------------------------------------- projection (world unit = ring radius R = 1)
const ALPHA = (24 * Math.PI) / 180; // angle between the time axis and the camera's view direction
const A0 = 0.3; // camera's foot on the axis is A0 before ring u = 0
const DC = 1.8; // camera's distance from the axis (> 1: outside the shaft)
const DELTA = 0.3; // axial spacing of consecutive cycles
const F = 230.08; // focal length in css px (ring u = 0 has rx 250.0)
export const VIEW_W = 560, VIEW_H = 600;
const OX = 280, OY = 559 - F * Math.tan(ALPHA);
export const VP = { x: 280, y: 559 };
const V = [0, Math.sin(ALPHA), Math.cos(ALPHA)];
const WV = [0, -Math.cos(ALPHA), Math.sin(ALPHA)];
const E1 = [1, 0, 0];
const E2 = [0, Math.cos(ALPHA), -Math.sin(ALPHA)];
const P0 = [0, 1, 2].map((i) => A0 * V[i] + DC * WV[i]);

type P3 = [number, number, number];
function world(u: number, phi = 0, rho = 0): P3 {
  const t = u * DELTA, c = Math.cos(phi), s = Math.sin(phi);
  return [P0[0] + t * V[0] + rho * (c * E1[0] + s * E2[0]), P0[1] + t * V[1] + rho * (c * E1[1] + s * E2[1]), P0[2] + t * V[2] + rho * (c * E1[2] + s * E2[2])];
}
function proj(p: P3): P3 {
  return [OX + (F * p[0]) / p[2], OY + (F * p[1]) / p[2], p[2]];
}
/** Horizontal radius of ring u, as figure.py's `ring_ellipse_rx` (F / Z of the ring's centre): spacing and cut-off. */
const rxOf = (u: number) => F / world(u)[2];
/** The projected ring's bounding ellipse (figure.py samples 720 points; this is the same ellipse in closed form). */
export function ringEllipse(u: number) {
  const c = world(u), sa = Math.sin(ALPHA), ca = Math.cos(ALPHA);
  const yTop = OY + (F * (c[1] - ca)) / (c[2] + sa), yBot = OY + (F * (c[1] + ca)) / (c[2] - sa);
  return { cx: OX, cy: (yTop + yBot) / 2, rx: F / Math.sqrt(c[2] * c[2] - sa * sa), ry: (yBot - yTop) / 2 };
}

const U_ACTIVE = 2;
const Z_REF = world(U_ACTIVE)[2];
const sizeK = (z: number) => Math.max(0.1, Math.min(1.35, (Z_REF / z) ** 0.6));
const alphaK = (z: number) => Math.max(0.28, Math.min(1, 1.25 - (0.25 * z) / Z_REF));

// ---------------------------------------------------------------- easing and helpers
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** The film's smoothstep, cubic-bezier(0.33, 0, 0.67, 1). */
const S = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const win = (t: number, a: number, dur: number) => S((t - a) / dur);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Python's floor modulo, for angle wrapping exactly as figure.py does it. */
const pmod = (a: number, m: number) => a - m * Math.floor(a / m);
const wrap = (a: number) => pmod(a + Math.PI, 2 * Math.PI) - Math.PI;

// ---------------------------------------------------------------- depth styling of rings
const U_MAX = 400;
const RX_MIN = 2.5;
const BACK = 0.5;
function tz(n: number) {
  if (n === 0) return 8;
  let k = 0;
  while (n % 2 === 0 && k < 8) { n /= 2; k++; }
  return k;
}

// ---------------------------------------------------------------- deterministic per-layer data
function h(n: number, i: number) {
  const x = Math.sin(n * 127.1 + i * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
const THETA0 = (-21.2 * Math.PI) / 180; // the film's spoke B
const M = 9; // agents per team
const sigma = (n: number) => (n <= 1 ? 0 : 1 - 0.5 ** (n - 1));
const th: number[] = [THETA0];
function theta(n: number) {
  while (th.length <= Math.max(0, n)) th.push(th[th.length - 1] + ((75 + 40 * h(th.length - 1, 90)) * Math.PI) / 180);
  return n >= 0 ? th[n] : THETA0;
}
const rhoQ = (n: number) => 0.48 + 0.24 * h(n, 91);

const groupsMemo = new Map<number, number[]>();
function groups(n: number): number[] {
  let out = groupsMemo.get(n);
  if (out) return out;
  const g = Math.min(4, 1 + Math.round(3 * sigma(n) + 0.01));
  if (g === 1) out = [M];
  else {
    out = new Array(g).fill(1);
    let rest = M - g, j = 0;
    while (rest) {
      if (h(n, 40 + j) < 0.62 || j >= 2 * g) { out[j % g] += 1; rest -= 1; }
      j++;
    }
  }
  groupsMemo.set(n, out);
  return out;
}

type Agent = { a: number; rad: number; g: number; lead: boolean };
const teamMemo = new Map<number, Agent[]>();
/** Layer n's team, in slot order: angle, radius (css px at the active depth), group, lead. */
function team(n: number): Agent[] {
  let out = teamMemo.get(n);
  if (out) return out;
  const sg = sigma(n), phi = h(n, 1) * 2 * Math.PI, sizes = groups(n);
  out = [];
  let i = 0;
  sizes.forEach((s, j) => {
    const psi = phi + (2 * Math.PI * (j + 0.28 * (h(n, 10 + j) - 0.5))) / sizes.length;
    for (let r = 0; r < s; r++) {
      const gen = phi + (2 * Math.PI * i) / M;
      const spec = psi + (r - (s - 1) / 2) * 0.17;
      const d = pmod(spec - gen + Math.PI, 2 * Math.PI) - Math.PI;
      const lead = r === Math.floor((s - 1) / 2) && sizes.length > 1;
      const rad = sg === 0 ? 2.2 : lead ? lerp(2.2, 3.2, sg) : lerp(2.2, 1.8, sg);
      out!.push({ a: gen + d * sg, rad, g: j, lead });
      i++;
    }
  });
  if (teamMemo.size > 64) teamMemo.clear();
  teamMemo.set(n, out);
  return out;
}
const retiring = (n: number) => Math.floor(h(n, 7) * M);

/** Seven candidate questions on layer n: [phi, rho, score, proposer slot]. Index 0 is the chosen one. */
function candidates(n: number): [number, number, number, number][] {
  const t0 = theta(n), who = Math.floor(h(n, 30) * M);
  const out: [number, number, number, number][] = [[t0, rhoQ(n), 1, who]];
  for (let j = 0; j < 6; j++) {
    out.push([t0 + (2 * Math.PI * (j + 1)) / 7 + (h(n, 50 + j) - 0.5) * 0.5, 0.3 + 0.5 * h(n, 60 + j), 0.25 + 0.55 * h(n, 70 + j), (who + 1 + j) % M]);
  }
  return out;
}

// ---------------------------------------------------------------- timeline of one cycle (seconds)
export const CYCLE = 12;
const TL = {
  propose: [0.4, 0.8, 0.125],
  weigh: [2.0, 0.45, 0.083],
  dim: [3.1, 0.29],
  pursue: [3.2, 1.2],
  clear: [4.6, 0.29],
  sleep: [4.8, 0.29],
  ripple: [5.2, 0.9, 0.083],
  wake: [7.9, 0.29],
  descend: [8.9, 2.5],
} as const;
/** Statement 1, 2, 3 light from these cycle times. */
export const PHASE_AT = [0, 4.6, 8.4] as const;
export const phaseOf = (t: number): 0 | 1 | 2 => { const tc = pmod(t, CYCLE) + 1e-9; return tc < PHASE_AT[1] ? 0 : tc < PHASE_AT[2] ? 1 : 2; };
/** The reduced-motion still and the build's first frame: cycle 2 at 4.50 s. The live clock starts here too. */
export const STILL = 2 * CYCLE + 4.5;
/** The three statement keyframes of the spec (keyframes.png). */
export const KEYS = [2 * CYCLE + 4.05, 2 * CYCLE + 6.85, 2 * CYCLE + 10.15] as const;

// ---------------------------------------------------------------- what is drawn
/** Ink: the page colour (casings), the text colour, or the accent (the thread alone). */
export type Ink = "bg" | "text" | "accent";
/** Stroke widths are css px at the figure's rendered size (non-scaling); positions and radii are figure units. */
export type Prim =
  | { k: "ring"; cx: number; cy: number; rx: number; ry: number; front: boolean; o: number; w: number }
  | { k: "line"; x1: number; y1: number; x2: number; y2: number; o: number; w: number }
  | { k: "poly"; pts: number[]; ink: Ink; o: number; w: number; round: boolean }
  /** A dot: optional fill (ink, opacity) and optional stroke; `under` paints the stroke beneath the fill (a casing). */
  | { k: "dot"; cx: number; cy: number; r: number; fill?: Ink; fo?: number; stroke?: Ink; so?: number; w?: number; under?: boolean }
  | { k: "label"; x: number; y: number; text: string };

export type Frame = { prims: Prim[]; phase: 0 | 1 | 2; depth: number };

/** The rendered width of the figure over its 560 units: 1 on a wide screen; under 0.65 it draws the phone version. */
export function scene(t: number, scale = 1): Frame {
  const phone = scale < 0.65;
  const rxMin = RX_MIN / scale, cut = 0.6 / scale, casing = phone ? 0.75 : 1;
  const k = Math.floor(t / CYCLE), tc = t - k * CYCLE;
  const desc = win(tc, TL.descend[0], TL.descend[1]);
  const d = k + desc;
  const A = k + U_ACTIVE;

  const spacing = (u: number) => rxOf(u) - rxOf(u + 1);
  const thin = (n: number, u: number) => S((spacing(u) * scale * 2 ** tz(n) - 1.6) / 1.2);
  const ringOpacity = (u: number, n?: number) => {
    let o = u >= U_ACTIVE ? Math.max(0.075, 0.3 * 0.885 ** (u - U_ACTIVE)) : 0.3 * (0.45 + 0.275 * Math.max(0, u));
    if (u < 0) o *= S((u + 0.6) / 0.6);
    if (n !== undefined && u > 0) o *= thin(n, u);
    return o;
  };
  const ringWidth = (u: number) => Math.max(0.5, Math.min(1.2, (Z_REF / world(u)[2]) ** 0.6));

  const back: Prim[] = [], axis: Prim[] = [], thread: Prim[] = [], front: Prim[] = [], dots: Prim[] = [], top: Prim[] = [];

  // Rings. The film's one emphasised ring is the active layer's; it hands over to the next through the descent.
  for (let n = Math.floor(d - 0.6); n <= Math.floor(d + U_MAX); n++) {
    const u = n - d;
    if (u < -0.6 || rxOf(u) < rxMin) continue;
    let o = ringOpacity(u, n);
    if (o < 0.01 + 1e-9) continue; // a tie at the cut-off is not drawn, as figure.py's arithmetic lands
    const { cx, cy, rx, ry } = ringEllipse(u);
    let w = ringWidth(u);
    const e = n === A ? 1 - desc : n === A + 1 ? desc : 0;
    o = lerp(o, 0.42, e); w = lerp(w, 1.25, e);
    back.push({ k: "ring", cx, cy, rx, ry, front: false, o: o * BACK, w });
    front.push({ k: "ring", cx, cy, rx, ry, front: true, o, w });
  }

  // The time axis: your agent, each ring's centre, the vanishing point; fainter with depth.
  const frac = pmod(d, 1);
  const ys: [number, number][] = [];
  for (let x = 0; x < 26; x++) { const u = x - frac; ys.push([proj(world(u))[1], u]); }
  axis.push({ k: "line", x1: 280, y1: 38, x2: 280, y2: ys[0][0], o: 0.2, w: 1 });
  for (let i = 0; i + 1 < ys.length; i++) {
    axis.push({ k: "line", x1: 280, y1: ys[i][0], x2: 280, y2: ys[i + 1][0], o: Math.max(0.1, 0.2 * 0.94 ** ys[i][1]), w: Math.max(0.6, ringWidth(ys[i][1])) });
  }
  axis.push({ k: "line", x1: 280, y1: ys[ys.length - 1][0], x2: 280, y2: VP.y, o: 0.1, w: 0.6 });
  // The vanishing point: the film's tunnel crosshair at 1/40, and nothing else.
  for (const [ang, L] of [[0, 9], [90, 9], [38, 6.5], [-38, 6.5]]) {
    const a = (ang * Math.PI) / 180, dx = L * Math.cos(a), dy = L * Math.sin(a);
    axis.push({ k: "line", x1: VP.x - dx, y1: VP.y - dy, x2: VP.x + dx, y2: VP.y + dy, o: 0.32, w: 0.6 });
    for (const sgn of [-1, 1]) axis.push({ k: "dot", cx: VP.x + sgn * dx, cy: VP.y + sgn * dy, r: 0.7, fill: "text", fo: 0.45 });
  }

  const agentDot = (u: number, a: number, rad: number, op: number, rho = 1) => {
    const [x, y, z] = proj(world(u, a, rho));
    const r = rad * sizeK(z), o = op * alphaK(z);
    if (r < cut || o < 0.03) return;
    dots.push({ k: "dot", cx: x, cy: y, r, fill: "text", fo: o, stroke: "bg", w: Math.min(1.5, r) * casing, under: true });
  };

  const groupArcs = (n: number, u: number, op: number, prog = 1, ringN?: number) => {
    const tm = team(n), gs = groups(n);
    for (let j = 0; j < gs.length; j++) {
      const ang = tm.filter((m) => m.g === j).map((m) => m.a);
      if (ang.length < 2 || sigma(n) === 0) continue;
      const base = ang[0];
      const rel = ang.map((x) => pmod(x - base + Math.PI, 2 * Math.PI) - Math.PI).sort((p, q) => p - q);
      const a0 = base + rel[0] - 0.07, a1 = base + rel[rel.length - 1] + 0.07;
      const pr = prog < 1 ? clamp01((prog - 0.08 * j) / 0.6) : 1;
      if (pr <= 0) continue;
      const o = Math.min(0.62, 2 * ringOpacity(u, ringN)) * op * sigma(n);
      if (o < 0.012 || u > 9) continue;
      const end = lerp(a0, a1, S(pr)), pts: number[] = [];
      for (let i = 0; i <= 24; i++) { const p = proj(world(u, lerp(a0, end, i / 24), 1)); pts.push(p[0], p[1]); }
      front.push({ k: "poly", pts, ink: "text", o, w: 1.3 * ringWidth(u), round: true });
    }
  };

  // Past layers: imprints of their teams.
  for (let n = Math.max(1, Math.floor(d - 0.6)); n < A; n++) {
    const u = n - d;
    if (u < -0.6) continue;
    const fade = S((u + 0.6) / 0.6);
    groupArcs(n, u, 0.5 * fade);
    for (const m of team(n)) agentDot(u, m.a, m.rad * 0.8, 0.3 * fade);
  }

  // The active layer: its own team; asleep, the dots are hollow outlines.
  const uA = A - d, tmA = team(A), tmB = team(A + 1), gone = retiring(A);
  const asleep = win(tc, TL.sleep[0], TL.sleep[1]) * (1 - win(tc, TL.wake[0], TL.wake[1]));
  groupArcs(A, uA, lerp(1, 0.5, desc));
  for (const m of tmA) {
    const rad = m.rad * lerp(1, 0.8, desc);
    const [x, y, z] = proj(world(uA, m.a, 1)), r = rad * sizeK(z), o = alphaK(z);
    if (asleep > 0.01) dots.push({ k: "dot", cx: x, cy: y, r, fill: "text", fo: o * (1 - asleep), stroke: "text", so: o, w: 0.9 });
    else agentDot(uA, m.a, rad, lerp(1, 0.3, desc));
  }

  // Future layers: the team the lab carries forward; in the sleep its next configuration ripples down them.
  for (let n = A + 1; n <= Math.floor(d + U_MAX); n++) {
    const u = n - d;
    if (rxOf(u) < rxMin || ringOpacity(u, n) < 0.01) continue;
    const q = win(tc, TL.ripple[0] + TL.ripple[2] * Math.min(n - A - 1, 24), TL.ripple[1]);
    let op = Math.min(1, 2.6 * ringOpacity(u, n)) / Math.max(0.3, alphaK(world(u)[2]));
    let sz = 0.85, ao = 0.8;
    if (n === A + 1) { op = lerp(op, 1, desc); sz = lerp(0.85, 1, desc); ao = lerp(0.8, 1, desc); }
    for (let i = 0; i < M; i++) {
      const o = tmA[i], nw = tmB[i];
      if (i === gone) {
        if (q < 1) agentDot(u, o.a, o.rad * sz * (1 - q), op);
        if (q > 0) agentDot(u, nw.a, nw.rad * sz * q, op);
        continue;
      }
      agentDot(u, o.a + wrap(nw.a - o.a) * q, lerp(o.rad, nw.rad, q) * sz, op);
    }
    if (q >= 1) groupArcs(A + 1, u, ao, 1, n);
    else if (q > 0) groupArcs(A + 1, u, ao, q, n);
    else groupArcs(A, u, ao, 1, n);
  }

  // Candidate questions on the active layer (five on a phone).
  const cand = candidates(A).slice(0, phone ? 5 : 7);
  cand.forEach(([ph, rho, sc, who], j) => {
    const sp = win(tc, TL.propose[0] + j * TL.propose[2], TL.propose[1]);
    if (sp <= 0) return;
    const pa = world(uA, tmA[who].a, 1), pb = world(uA, ph, rho);
    const [x, y, z] = proj([lerp(pa[0], pb[0], sp), lerp(pa[1], pb[1], sp), lerp(pa[2], pb[2], sp)]);
    const lose = j ? win(tc, TL.dim[0], TL.dim[1]) : 0, out = j ? win(tc, TL.clear[0], TL.clear[1]) : 0;
    const o = (1 - 0.72 * lose) * (1 - out) * alphaK(z);
    const landed = j === 0 && tc >= TL.pursue[0] + TL.pursue[1] * 0.97; // the head takes the mark's place
    if (o <= 0.01) return;
    if (!landed) dots.push({ k: "dot", cx: x, cy: y, r: 2.3 * sizeK(z), fill: "bg", fo: 1, stroke: "text", so: o, w: 0.9 });
    const wr = win(tc, TL.weigh[0] + j * TL.weigh[2], TL.weigh[1]);
    const ro = 0.42 * o * (j === 0 ? 1 - win(tc, TL.clear[0], TL.clear[1]) : 1);
    if (wr > 0 && ro > 0.01) dots.push({ k: "dot", cx: x, cy: y, r: (2.3 + 1.6 + 5 * sc * wr) * sizeK(z), stroke: "text", so: ro, w: 0.6 });
  });

  // The thread: one spiral segment per layer through each chosen question, past segments dimmer.
  const threadPoint = (n: number, s: number): P3 => {
    const u = n - 1 - d + s;
    const a = hermite(theta(n - 2), theta(n - 1), theta(n), theta(n + 1), s);
    const rho = hermite(rhoQ(n - 2), rhoQ(n - 1), rhoQ(n), rhoQ(n + 1), s);
    return proj(world(u, a, rho));
  };
  const segPts = (n: number, s: number, s0 = 0) => {
    const pts: number[] = [];
    for (let q = 0; q <= 32; q++) { const p = threadPoint(n, s0 + ((s - s0) * q) / 32); pts.push(p[0], p[1]); }
    return pts;
  };
  const segs: [number[], number][] = [];
  for (const [n, op] of [[A - 3, lerp(0.25, 0, desc)], [A - 2, lerp(0.45, 0.25, desc)], [A - 1, lerp(0.7, 0.45, desc)]]) {
    const u = n - d, s0 = clamp01(-0.3 - (n - 1 - d));
    if (s0 >= 0.98) continue;
    segs.push([segPts(n, 1, s0), op * S((u + 0.3) / 0.8)]);
  }
  const pu = win(tc, TL.pursue[0], TL.pursue[1]);
  let head = threadPoint(A - 1, 1);
  if (pu > 0) { segs.push([segPts(A, pu), lerp(1, 0.7, desc)]); head = threadPoint(A, pu); }
  const tw = phone ? 1.25 : 1.5;
  for (const [pts] of segs) thread.push({ k: "poly", pts, ink: "bg", o: 1, w: 4.5 * casing, round: true });
  for (const [pts, op] of segs) thread.push({ k: "poly", pts, ink: "accent", o: op, w: tw, round: true });
  top.push({ k: "dot", cx: head[0], cy: head[1], r: 3 * sizeK(head[2]), fill: "accent", fo: 1, stroke: "bg", w: 1.5 * casing, under: true });

  // Your agent: the film's dot with its halo, and the figure's one label (not on a phone).
  top.push({ k: "dot", cx: 280, cy: 26, r: 3.5, fill: "text", fo: 1 });
  top.push({ k: "dot", cx: 280, cy: 26, r: 7, stroke: "text", so: 0.55, w: 0.8 });
  if (!phone) top.push({ k: "label", x: 262, y: 30.5, text: "agent" });

  return { prims: [...back, ...axis, ...thread, ...front, ...dots, ...top], phase: phaseOf(t), depth: d };
}

/** Catmull-Rom between p1 and p2, so the thread has no kink where one layer's segment meets the next. */
function hermite(p0: number, p1: number, p2: number, p3: number, s: number) {
  const m1 = (p2 - p0) / 2, m2 = (p3 - p1) / 2, s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * p1 + (s3 - 2 * s2 + s) * m1 + (-2 * s3 + 3 * s2) * p2 + (s3 - s2) * m2;
}
