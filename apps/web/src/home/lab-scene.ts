// The lab figure's drawing as a pure function of time: a shaft seen from above at an angle, one ring per level of a
// research run, each ring smaller, closer together and fainter than the one above it, all receding towards one dark
// point. Every level holds a small team of agents round its question (the centre dot) and a dotted ring of checks
// fixed round that question. The level being worked plays three beats, one per statement beside the figure:
//
//   0  propose: agents send ideas in towards the question; each stops at the checks, with a tick (struck down).
//   1  rebuild: the struck ideas clear, the checks stay, one agent leaves and a new one arrives where the thread lands.
//   2  run: the new agent's idea reaches the question (the thread, in orange); the result rises up the axis to your
//      agent; the thread spirals down the wall to the next ring, and the whole shaft sinks one level.
//
// Other tempos run under it: the shaft turns once every two and a half minutes, the deepest ring draws itself in as
// the top one fades, and (on a pointer) the hole leans a little towards the pointer.
// Nothing here touches the DOM, so the build can draw the figure into index.html; `scene(REST)` is that still.

/** Repeatable white noise in 0..1, the same as `hash` in motion/Drift.tsx (copied so Node can load this file in tests). */
function hash(x: number, y: number) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** One turn of the loop, in seconds. */
export const CYCLE = 14;
/** Where each beat starts within a turn (0..1). The run beat ends with the sink to the next level. */
const B_REBUILD = 0.36, B_RUN = 0.58, SINK = 0.8;
/** The still the build draws and reduced motion keeps: the fourth turn, with every idea of the level struck. */
export const REST = 3 * CYCLE + 0.335 * CYCLE;

/** The geometry, in viewBox units. */
const R = 222, E = 0.35, Y0 = 124, YV = 530, TAU = Math.PI * 2;
const ROT = TAU / 150; // the slow turn of the whole shaft, radians a second
const CHECKS = 0.3; // the checks' ring, as a share of a level's ring
export const AGENT = { x: 0, y: -2 };
export const VIEW = { x: -232, y: -22, w: 464, h: 480 };

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
/** 0 before `a`, 1 after `b`, the film's smoothstep between (either order). */
const step = (a: number, b: number, n: number) => { const t = clamp01((n - a) / (b - a)); return t * t * (3 - 2 * t); };
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Where a level's thread lands on its ring: each level a different turn on from the last, always the same way. */
const phi = (n: number) => 0.9 + 2.15 * n + 0.5 * Math.sin(n * 1.7);
/** A level's team: five agents spread round the ring, clear of where the thread lands. */
const team = (n: number) => [0, 1, 2, 3, 4].map((i) => phi(n) + 0.8 + (i * (TAU - 1.6)) / 4 + (hash(n, i) - 0.5) * 0.4);
/** Which of them leaves when every idea has fallen, and which one sits the round out. */
const leaver = (n: number) => Math.floor(hash(n, 20) * 5);
const idle = (n: number) => (leaver(n) + 2 + Math.floor(hash(n, 21) * 3)) % 5;

export type Pose = { lean: number; tilt: number };
export const STILL: Pose = { lean: 0, tilt: 0 };

type Pt = [number, number];
export type Ring = { key: number; cx: number; cy: number; rx: number; ry: number; o: number; draw: number; co: number; cr: number };
export type Dot = { key: string; x: number; y: number; r: number; o: number; hollow?: boolean };
export type Seg = { key: string; x1: number; y1: number; x2: number; y2: number; o: number };
export type Path = { key: string; d: string; o: number };
export type Scene = {
  phase: 0 | 1 | 2;
  axis: Seg;
  rings: Ring[];
  dots: Dot[];
  centres: Dot[];
  ideas: Seg[];
  ticks: Seg[];
  spokes: Seg[];
  thread: Path[];
  hot: { spoke?: Seg; rise?: Seg; centre?: Dot; head?: Dot };
  ripple: { r: number; o: number };
};

export function scene(t: number, pose: Pose = STILL): Scene {
  const k = Math.floor(t / CYCLE), p = t / CYCLE - k;
  const d = k + step(SINK, 1, p); // how far down the shaft we are, in levels
  const active = k + 1; // the level being worked; it sits one level below the mouth
  const spin = t * ROT;
  const lean = pose.lean * 22, e = E + pose.tilt * 0.05;

  const s = (z: number) => 1 / (1 + 0.5 * z);
  const centre = (z: number): Pt => [lean * (1 - s(z)), YV + (Y0 - YV) * s(z)];
  /** A point on the level at depth z, at angle a, `rad` of the way out from the question to the ring. */
  const at = (z: number, a: number, rad = 1): Pt => {
    const [cx, cy] = centre(z), rx = R * s(z);
    return [cx + rx * rad * Math.cos(a + spin), cy + rx * e * rad * Math.sin(a + spin)];
  };
  /** How much of a level shows: it fades out above the mouth, and in, deep down, a little after its ring is drawn. */
  const fade = (z: number) => step(-0.35, 0, z) * (1 - 0.15 * Math.max(0, z - 1)) * step(5.1, 4.5, z);
  const ringDrawn = (z: number) => step(5.5, 4.6, z);

  const out: Scene = {
    phase: p < B_REBUILD ? 0 : p < B_RUN ? 1 : 2,
    axis: { key: "axis", x1: AGENT.x, y1: AGENT.y + 14, x2: r1(centre(6)[0]), y2: r1(centre(6)[1]), o: 1 },
    rings: [], dots: [], centres: [], ideas: [], ticks: [], spokes: [], thread: [], hot: {},
    ripple: { r: 0, o: 0 },
  };

  for (let n = Math.ceil(d - 0.35); n <= Math.floor(d + 5.5); n++) {
    const z = n - d, o = fade(z), drawn = ringDrawn(z);
    if (drawn <= 0) continue;
    const [cx, cy] = centre(z), rx = R * s(z);
    out.rings.push({ key: n, cx: r1(cx), cy: r1(cy), rx: r1(rx), ry: r1(rx * e), o: r2(step(-0.35, 0, z) * (1 - 0.13 * Math.max(0, z - 1))), draw: r2(drawn), co: r2(o * step(3.4, 2.3, z)), cr: CHECKS });
    if (o <= 0.01) continue;
    const dr = Math.max(1.1, 4.4 * s(z));
    out.centres.push({ key: `c${n}`, x: r1(cx), y: r1(cy), r: r1(Math.max(1, 3 * s(z))), o: r2(o) });

    // The team. Past levels keep the team that ended them; deeper ones wait with the team they start with.
    const angles = team(n), gone = leaver(n);
    const beat = n === active ? p : n < active ? 1 : 0;
    angles.forEach((a, i) => {
      // The one that leaves empties first, an outline for a moment, then closes up and is gone.
      const empty = i === gone ? step(B_REBUILD + 0.03, B_REBUILD + 0.07, beat) : 0;
      const leave = i === gone ? step(B_REBUILD + 0.09, B_REBUILD + 0.14, beat) : 0;
      if (leave >= 1) return;
      const [x, y] = at(z, a);
      if (empty < 1) out.dots.push({ key: `a${n}-${i}`, x: r1(x), y: r1(y), r: r1(dr), o: r2(o * (1 - empty)) });
      if (empty > 0) out.dots.push({ key: `a${n}-${i}-o`, x: r1(x), y: r1(y), r: r1(dr * (1 - leave) + 0.6), o: r2(o * empty * (1 - leave)), hollow: true });
    });
    // The newcomer arrives where the last level's thread landed.
    const come = n === active ? step(B_REBUILD + 0.1, B_RUN - 0.03, p) : n < active ? 1 : 0;
    if (come > 0) {
      const a = phi(n) - 0.35 * (1 - come);
      const [x, y] = at(z, a);
      out.dots.push({ key: `a${n}-new`, x: r1(x), y: r1(y), r: r1(dr * come), o: r2(o * come) });
    }

    // Ideas, while the level is worked: each grows in from its agent and stops at the checks, then a tick strikes it.
    if (n === active && p < B_RUN) {
      const order = angles.map((_, i) => i).filter((i) => i !== idle(n)).sort((i, j) => hash(n, 30 + i) - hash(n, 30 + j));
      const clear = 1 - step(B_REBUILD, B_REBUILD + 0.06, p);
      order.forEach((i, j) => {
        const t0 = 0.02 + j * 0.075, grow = step(t0, t0 + 0.065, p);
        if (grow <= 0 || clear <= 0) return;
        const a = angles[i], reach = 1 - (1 - CHECKS - 0.03) * grow;
        const [x1, y1] = at(z, a), [x2, y2] = at(z, a, reach);
        out.ideas.push({ key: `i${n}-${i}`, x1: r1(x1), y1: r1(y1), x2: r1(x2), y2: r1(y2), o: r2(o * clear) });
        const struck = step(t0 + 0.06, t0 + 0.085, p) * clear;
        if (struck > 0) {
          // A short bar across the idea's end, the same length on screen whatever the level's tilt.
          const len = Math.hypot(x2 - x1, y2 - y1) || 1, w = 7 * s(z) * struck;
          const nx = -(y2 - y1) / len * w, ny = (x2 - x1) / len * w;
          out.ticks.push({ key: `t${n}-${i}`, x1: r1(x2 - nx), y1: r1(y2 - ny), x2: r1(x2 + nx), y2: r1(y2 + ny), o: r2(o * struck) });
        }
      });
    }

    // The idea that held: orange while its level runs and through the start of the next turn, then a quiet line.
    const held = n === active ? step(B_RUN, B_RUN + 0.07, p) : n < active ? 1 : 0;
    if (held > 0) {
      const [x1, y1] = at(z, phi(n)), [x2, y2] = at(z, phi(n), 1 - held);
      const warm = n === active ? 1 : n === active - 1 ? 1 - step(0, 0.14, p) : 0;
      const seg = { key: `s${n}`, x1: r1(x1), y1: r1(y1), x2: r1(x2), y2: r1(y2), o: r2(o) };
      if (warm < 1) out.spokes.push({ ...seg, o: r2(o * (1 - warm)) });
      if (warm > 0) out.hot.spoke = { ...seg, o: r2(o * warm) };
      const lit = n === active ? step(B_RUN + 0.06, B_RUN + 0.1, p) : warm;
      if (lit > 0) out.hot.centre = { key: `h${n}`, x: r1(cx), y: r1(cy), r: r1(4 * s(z) + 1.2 * lit), o: r2(o * lit) };
    }
  }

  // The thread: down the wall from level to level through where each level's idea held, to its head.
  const grown = step(0.74, 0.98, p);
  const head = active + grown;
  const top = Math.max(d - 0.12, Math.floor(d)); // from the mouth's own level, so it never starts with a hook
  const angleAt = (u: number) => { const n = Math.floor(u), f = u - n, g = 0.6 * f + 0.4 * (1 - (1 - f) * (1 - f)); return phi(n) + (phi(n + 1) - phi(n)) * g; };
  const pieces: { d: string; o: number }[] = [];
  let cur: { d: string; o: number } | null = null;
  const STEPS = 36;
  for (let u = top, first = true; ; u = Math.min(head, u + 1 / STEPS), first = false) {
    const z = u - d, a = angleAt(u), [x, y] = at(z, a);
    // Fainter where it runs round the far side of the shaft, brighter on the near side.
    const near = 0.42 + 0.58 * step(-0.3, 0.3, Math.sin(a + spin));
    const o = Math.round(step(-0.12, 0.2, z) * near * 6) / 6;
    if (!cur || cur.o !== o) {
      if (cur) { cur.d += ` L${r1(x)},${r1(y)}`; pieces.push(cur); }
      cur = { d: `M${r1(x)},${r1(y)}`, o };
    } else if (!first) cur.d += ` L${r1(x)},${r1(y)}`;
    if (u >= head) break;
  }
  if (cur) pieces.push(cur);
  out.thread = pieces.filter((q) => q.o > 0 && q.d.includes("L")).map((q, i) => ({ key: `th${i}`, d: q.d, o: q.o }));
  // Its head waits on the ring until the newcomer arrives there.
  const headZ = head - d, waiting = 1 - step(B_REBUILD + 0.1, B_RUN - 0.03, p);
  if (grown > 0 && grown < 1) {
    const [x, y] = at(headZ, angleAt(head));
    out.hot.head = { key: "head", x: r1(x), y: r1(y), r: 2.6, o: 1 };
  } else if (grown === 0 && waiting > 0) {
    const [x, y] = at(headZ, phi(active));
    out.hot.head = { key: "head", x: r1(x), y: r1(y), r: r1(3 * s(headZ)), o: r2(waiting * fade(headZ)) };
  }

  // The result comes back: the thread climbs the axis from the question it reached to your agent's ring, holds, and
  // lets go as the shaft sinks. It is the same orange line, not a separate mark.
  const rise = step(0.66, 0.8, p), letGo = 1 - step(0.86, 0.96, p);
  if (rise > 0 && letGo > 0) {
    const [cx, cy] = centre(active - d), top = AGENT.y + 9;
    out.hot.rise = { key: "rise", x1: r1(cx), y1: r1(cy), x2: r1(cx + (AGENT.x - cx) * rise), y2: r1(cy + (top - cy) * rise), o: r2(letGo) };
  }
  const ring = clamp01((p - 0.8) / 0.12);
  if (ring > 0 && ring < 1) out.ripple = { r: r1(9 + 14 * ring), o: r2(1 - ring) };
  return out;
}
