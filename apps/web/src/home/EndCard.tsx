// The film's end card, drawn live from its own geometry (reviews/design-notes/end-card.svg, checked against the film's
// last frame): the wordmark and the line under it, between two ribbons that leave a line running to both edges of
// the page. Units are the film's 1280 by 720 reference space about the frame's centre.
// Phones get a closer frame (-340 -285 680 570), so the wordmark and the line under it stay large enough to read.
// Everything is in its final state on first paint. The one motion is the film's last: each ribbon's free end creeps
// its final 11 degrees, once, when the card is first seen (motion.md). Under reduced motion nothing moves.
// The soil (motion/Ground.tsx) lies faintly behind.
// The wordmark is set as live SVG text rather than the shared `Wordmark`, so it keeps the film's size, tracking and
// place relative to the ribbons at every width.
import { useId } from "react";
import { HOME } from "../content/copy.home";
import { useInView } from "../lib/hooks";
import { Ground } from "../motion/Ground";

const WORDS = `Rabbithole. ${HOME.end.line}`;

/** The two ribbons: in from an edge, under (or over) the wordmark and round the circle; `tip` is the last 11 degrees. */
const RIBBONS = [
  { body: "M-4000 0H-402C-250 0 -253 260 -6 260Q131 260 218 144", tip: "M218 144A261.27 261.27 0 0 0 241.47 99.76" },
  { body: "M4000 0H402C250 0 253 -260 6 -260Q-131 -260 -218 -144", tip: "M-218 -144A261.27 261.27 0 0 0 -241.47 -99.76" },
];

/** One drawing of the card. `viewBox` frames it: the film's 16:9 frame, or a closer one for phones. */
function Card({ viewBox, className, grow }: { viewBox: string; className: string; grow: boolean }) {
  const rib = `ec-rib-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg className={`ec ${className}`} viewBox={viewBox} role="img" aria-label={WORDS} data-grow={grow || undefined}>
      <defs>
        {/* Colour follows height only: warm at the top, the accent through the line, rose at the bottom. */}
        <linearGradient id={rib} gradientUnits="userSpaceOnUse" x1="0" y1="-250" x2="0" y2="260">
          <stop className="ec-stop-top" offset="0" />
          <stop className="ec-stop-mid" offset="0.53" />
          <stop className="ec-stop-end" offset="1" />
        </linearGradient>
      </defs>
      <g className="ec-ribbons" stroke={`url(#${rib})`}>
        {RIBBONS.map(({ body, tip }) => [
          <path key={body} d={body} />,
          <path key={tip} className="ec-tip" d={tip} pathLength={1} />,
        ])}
      </g>
      <text className="ec-mark" x="0" y="3" textAnchor="middle" fontSize="78" letterSpacing="-2">Rabbithole</text>
      <text className="ec-line" x="0" y="56" textAnchor="middle" fontSize="30">{HOME.end.line}</text>
    </svg>
  );
}

export function EndCard() {
  const [ref, seen] = useInView<HTMLElement>({ once: true });
  return (
    <section ref={ref} className="endcard">
      <Ground rows={40} from={0.25} to={0.75} at="bottom" size={11} text={false} className="endcard-ground" />
      <Card viewBox="-640 -360 1280 720" className="ec-wide" grow={seen} />
      <Card viewBox="-340 -285 680 570" className="ec-narrow" grow={seen} />
    </section>
  );
}
