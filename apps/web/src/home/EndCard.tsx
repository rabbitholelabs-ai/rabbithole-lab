// The film's end card, drawn live from its own geometry (reviews/design-notes/end-card.svg, checked against the film's
// last frame): the wordmark and the line under it, between two ribbons that leave a line running to both edges of
// the page. Units are the film's 1280 by 720 reference space about the frame's centre.
// Phones get a closer frame (-340 -285 680 570), so the wordmark and the line under it stay large enough to read.
// Everything is in its final state on first paint. The one motion is the film's last: each ribbon's free end creeps
// its final 11 degrees, once, when the card is first seen (motion.md). Under reduced motion nothing moves.
// Each ribbon's free end tapers to a fine point over its last stretch, as a drawn line lifting off the page: from the
// bottom of its bend the ribbon is one filled outline whose width eases from the full stroke to a hairline (the film
// cuts it square; on the page, at this size, the cut read as unfinished). The taper rides the end as it creeps.
// The soil (motion/Ground.tsx) lies faintly behind.
// The wordmark is set as live SVG text rather than the shared `Wordmark`, so it keeps the film's size, tracking and
// place relative to the ribbons at every width.
import { useEffect, useId, useRef } from "react";
import { HOME } from "../content/copy.home";
import { useInView } from "../lib/hooks";
import { Ground } from "../motion/Ground";

const WORDS = `Rabbithole. ${HOME.end.line}`;

/** The ribbons' stroked part: in from an edge, along the line and down the S-bend to the bottom of the circle. The
    second ribbon is the first turned half a turn about the centre (written out: the colour follows height). */
const BODY = ["M-4000 0H-402C-250 0 -253 260 -6 260", "M4000 0H402C250 0 253 -260 6 -260"];
const STROKE = 6;       // the film's stroke, in its units
const HAIRLINE = 0.45;  // the width the end tapers to
const TAPER = 88;       // how long the taper is, along the ribbon
const CREEP = 2000;     // ms: the last 11 degrees, once, linear (motion.md)
const R = Math.hypot(218, 144), FROM = Math.atan2(144, 218), TO = Math.atan2(99.76, 241.47);

/** The rest of a ribbon, from the bottom of the circle round to its free end, as one filled outline: full width, then
    easing to a hairline over its last TAPER units. `crept` (0..1) is how far the end has crept along its last 11 degrees. */
export function tail(crept = 1, turn = 1): string {
  const line: number[][] = [[-7, 260]]; // one unit back along the stroked part, so the two overlap and no seam shows
  for (let i = 0; i <= 120; i++) { const t = i / 120, u = 1 - t; line.push([u * u * -6 + 2 * u * t * 131 + t * t * 218, u * u * 260 + 2 * u * t * 260 + t * t * 144]); }
  const end = FROM + (TO - FROM) * crept, steps = Math.max(1, Math.round(Math.abs(end - FROM) * R / 2));
  for (let i = 1; i <= steps; i++) { const a = FROM + (end - FROM) * i / steps; line.push([R * Math.cos(a), R * Math.sin(a)]); }
  // The film's bend meets its circle with a slight kink (about 3 degrees), hidden under a full stroke but plain along a
  // taper: a few passes of smoothing round it off without moving the line anywhere else by more than a fraction of a unit.
  for (let pass = 0; pass < 8; pass++) for (let i = 2; i < line.length - 1; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i + 1];
    line[i] = [(ax + 2 * line[i][0] + bx) / 4, (ay + 2 * line[i][1] + by) / 4];
  }
  const along = [0];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = along[along.length - 1], left: string[] = [], right: string[] = [];
  line.forEach(([x, y], i) => {
    const [ax, ay] = line[Math.max(0, i - 1)], [bx, by] = line[Math.min(line.length - 1, i + 1)], d = Math.hypot(bx - ax, by - ay) || 1;
    const u = Math.max(0, (along[i] - (total - TAPER)) / TAPER), half = (HAIRLINE + (STROKE - HAIRLINE) * (1 - u * u * (3 - 2 * u))) / 2;
    const nx = (-(by - ay) / d) * half, ny = ((bx - ax) / d) * half;
    left.push(`${(turn * (x + nx)).toFixed(2)} ${(turn * (y + ny)).toFixed(2)}`);
    right.push(`${(turn * (x - nx)).toFixed(2)} ${(turn * (y - ny)).toFixed(2)}`);
  });
  return `M${left.join("L")}L${right.reverse().join("L")}Z`;
}

/** One drawing of the card. `viewBox` frames it: the film's 16:9 frame, or a closer one for phones. */
function Card({ viewBox, className }: { viewBox: string; className: string }) {
  const rib = `ec-rib-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg className={`ec ${className}`} viewBox={viewBox} role="img" aria-label={WORDS}>
      <defs>
        {/* Colour follows height only: warm at the top, the accent through the line, rose at the bottom. */}
        <linearGradient id={rib} gradientUnits="userSpaceOnUse" x1="0" y1="-250" x2="0" y2="260">
          <stop className="ec-stop-top" offset="0" />
          <stop className="ec-stop-mid" offset="0.53" />
          <stop className="ec-stop-end" offset="1" />
        </linearGradient>
      </defs>
      <g className="ec-ribbons" stroke={`url(#${rib})`}>
        {BODY.map((d) => <path key={d} d={d} />)}
      </g>
      <g className="ec-tails" fill={`url(#${rib})`}>
        <path className="ec-tail" data-turn="1" d={tail(1, 1)} />
        <path className="ec-tail" data-turn="-1" d={tail(1, -1)} />
      </g>
      <text className="ec-mark" x="0" y="3" textAnchor="middle" fontSize="78" letterSpacing="-2">Rabbithole</text>
      <text className="ec-line" x="0" y="56" textAnchor="middle" fontSize="30">{HOME.end.line}</text>
    </svg>
  );
}

export function EndCard() {
  const [ref, seen] = useInView<HTMLElement>({ once: true });
  const crept = useRef(false);
  // The creep, once, when the card is first seen and motion is allowed: the end and its taper move together.
  useEffect(() => {
    if (!seen || crept.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    crept.current = true;
    const tails = [...(ref.current?.querySelectorAll<SVGPathElement>(".ec-tail") ?? [])];
    const start = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const p = Math.min(1, (now - start) / CREEP);
      for (const el of tails) el.setAttribute("d", tail(p, Number(el.dataset.turn)));
      if (p < 1) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); for (const el of tails) el.setAttribute("d", tail(1, Number(el.dataset.turn))); };
  }, [seen, ref]);
  return (
    <section ref={ref} className="endcard">
      <Ground rows={40} from={0.25} to={0.75} at="bottom" size={11} text={false} className="endcard-ground" />
      <Card viewBox="-640 -360 1280 720" className="ec-wide" />
      <Card viewBox="-340 -285 680 570" className="ec-narrow" />
    </section>
  );
}
