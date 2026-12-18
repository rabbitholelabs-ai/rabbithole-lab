// The investigation drawn in the film's constellation style: the agent's question at the centre, the study's sources as
// dots on three faint rings, and its two ideas as larger dots: the one struck down dim, the survivor orange and joined
// to the centre. No words inside it; the figure's label says the same facts.
// Geometry from reviews/design-notes/constellation-gen.mjs: seeded, so the drawing is the same on every visit and in
// the page the build draws. Each source drifts within 2px on its own slow period; the drift rests off screen, in a
// hidden tab and under reduced motion (base.css), and nothing waits for it.
import type { CSSProperties } from "react";
import { useAwake, useInView } from "../lib/hooks";

const RINGS = [64, 112, 160]; // radii, 0.4 : 0.7 : 1 of the outer ring
const PHASE = [0.31, 1.07, 2.23]; // radians, so no two rings line up
const SIZES = [1.3, 1.9, 2.6, 3.2]; // source radii, picked 40 / 35 / 20 / 5 %
const SURVIVOR = { a: -0.37, r: 128 };
const STRUCK = { a: 0.89, r: 105 };
const KEEP_OUT = 7; // how near a source may come to the survivor's line and to either idea

/** Repeatable random numbers (mulberry32). */
function seeded(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const at = ({ a, r }: { a: number; r: number }) => ({ x: r * Math.cos(a), y: r * Math.sin(a) });
const round = (n: number) => Math.round(n * 100) / 100;

type Source = { x: number; y: number; r: number; light: boolean; period: number; delay: number };

/** `n` sources spread over the three rings in proportion to their length, evenly spaced with some jitter, clear of
    the survivor's line and of both ideas. */
function sources(n: number): Source[] {
  const rnd = seeded(7);
  const whole = RINGS.reduce((sum, r) => sum + r, 0);
  const counts = RINGS.map((r) => Math.round((n * r) / whole));
  counts[counts.length - 1] += n - counts.reduce((sum, c) => sum + c, 0);
  const out: Source[] = [];
  RINGS.forEach((ring, k) => {
    for (let j = 0; j < counts[k]; j++) {
      let a = PHASE[k] + ((j + (rnd() - 0.5) * 0.9) * 2 * Math.PI) / counts[k];
      const r = ring + (rnd() - 0.5) * 16;
      const u = rnd();
      const size = SIZES[u < 0.4 ? 0 : u < 0.75 ? 1 : u < 0.95 ? 2 : 3];
      const g = out.length;
      const light = (g * 5) % 22 < 5; // about one in four is drawn in the text colour, as in the film
      const period = 20 + Math.round(rnd() * 14);
      const delay = -Math.round(rnd() * period * 10) / 10;
      for (let tries = 0; tries < 40; tries++) {
        const { x, y } = at({ a, r });
        const ux = Math.cos(SURVIVOR.a), uy = Math.sin(SURVIVOR.a), along = x * ux + y * uy;
        const line = along > 0 && along < SURVIVOR.r ? Math.abs(-x * uy + y * ux) : Infinity;
        const idea = Math.min(...[SURVIVOR, STRUCK].map((p) => { const q = at(p); return Math.hypot(x - q.x, y - q.y); }));
        if (line >= KEEP_OUT && idea >= KEEP_OUT + 14) break;
        a += 0.04;
      }
      const { x, y } = at({ a, r });
      out.push({ x: round(x), y: round(y), r: size, light, period, delay });
    }
  });
  return out;
}

const survivor = at(SURVIVOR), struck = at(STRUCK);
/** The placements depend only on the count, so each is worked out once. */
const placed = new Map<number, Source[]>();
const placedFor = (n: number) => { let out = placed.get(n); if (!out) placed.set(n, (out = sources(n))); return out; };

/** `count` is the study's number of sources; `label` states the figure's facts in words. */
export function Constellation({ count, label }: { count: number; label: string }) {
  const [ref, seen] = useInView<SVGSVGElement>();
  const awake = useAwake();
  return (
    <svg ref={ref} className="constellation" viewBox="-176 -176 352 352" role="img" aria-label={label} data-live={seen && awake}>
      {RINGS.map((r, i) => <circle key={r} className={i === RINGS.length - 1 ? "c-ring c-ring-outer" : "c-ring"} r={r} />)}
      <g>
        {placedFor(count).map((s, i) => (
          <circle
            key={i}
            className={s.light ? "c-source c-source-light" : "c-source"}
            cx={s.x}
            cy={s.y}
            r={s.r}
            style={{ "--p": `${s.period}s`, "--d": `${s.delay}s` } as CSSProperties}
          />
        ))}
      </g>
      <circle className="c-struck" cx={round(struck.x)} cy={round(struck.y)} r={5} />
      <line className="c-path" x1={0} y1={0} x2={round(survivor.x)} y2={round(survivor.y)} />
      <circle className="c-survivor" cx={round(survivor.x)} cy={round(survivor.y)} r={6} />
      <circle className="c-centre-ring" r={7} />
      <circle className="c-centre" r={3.5} />
    </svg>
  );
}
