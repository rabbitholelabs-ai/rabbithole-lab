// The lab drawn in the film's construction lines: three rings and two lines through their centre, a scatter of small
// points, three stations on the middle ring, and the agent outside, joined to the lab by one line. One orange point
// with a short tail goes round the middle ring once every 18 seconds: the run, each result shaping the next.
// The turn is a CSS animation (styles/home.css). It rests while the figure is off screen or the tab is hidden, and
// under reduced motion it is not there at all; the drawing is whole without it.
import { useAwake, useInView } from "../lib/hooks";

const OUTER = 204, MIDDLE = 150, INNER = 92;
/** Small points in the dot colour and in the text colour: [x, y, r]. Placed by hand, as in the approved mockup. */
const DOTS = [
  [-58, -70, 2], [34, -118, 1.6], [96, -40, 2.2], [-110, 20, 1.6], [62, 52, 2], [-20, 104, 1.8],
  [-150, -96, 1.8], [168, 92, 2], [20, -28, 1.6], [-74, 62, 2.2], [118, -134, 1.6], [-176, 78, 1.6],
];
const LIGHT = [[-30, 18, 2], [78, -84, 1.6], [-96, -128, 1.6], [140, 20, 1.8]];
/** Three stations a third of a turn apart on the middle ring, the first at the top. */
const STATIONS = [-90, 30, 150].map((deg) => [MIDDLE * Math.cos((deg * Math.PI) / 180), MIDDLE * Math.sin((deg * Math.PI) / 180)].map((n) => Math.round(n * 10) / 10));
const AGENT = { x: -232, y: 176 };
/** The line from the agent stops at the lower-left station's edge. */
const JOIN = { x: -133.5, y: 78.6 };

export function LabFigure({ label }: { label: string }) {
  const [ref, seen] = useInView<SVGSVGElement>();
  const awake = useAwake();
  return (
    <svg ref={ref} className="lab-svg" viewBox="-270 -230 540 460" role="img" aria-label={label} data-live={seen && awake}>
      <circle className="lab-hair-faint" r={OUTER} />
      <circle className="lab-hair" r={MIDDLE} />
      <circle className="lab-hair-faint" r={INNER} />
      <line className="lab-hair-faint" x1={-OUTER} y1={0} x2={OUTER} y2={0} />
      <line className="lab-hair-faint" x1={0} y1={-OUTER} x2={0} y2={OUTER} />
      <g className="lab-dots">{DOTS.map(([x, y, r]) => <circle key={`${x},${y}`} cx={x} cy={y} r={r} />)}</g>
      <g className="lab-dots-light">{LIGHT.map(([x, y, r]) => <circle key={`${x},${y}`} cx={x} cy={y} r={r} />)}</g>
      <g className="lab-stations">{STATIONS.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r={4.5} />)}</g>
      <line className="lab-join" x1={AGENT.x} y1={AGENT.y} x2={JOIN.x} y2={JOIN.y} />
      <circle className="lab-agent" cx={AGENT.x} cy={AGENT.y} r={5} />
      <circle className="lab-hair" cx={AGENT.x} cy={AGENT.y} r={10} />
      <text className="lab-agent-label" x={AGENT.x + 16} y={AGENT.y + 20} fontSize={12}>agent</text>
      <g className="lab-orbit">
        <path className="lab-tail" d={`M-95.6,-115.6 A${MIDDLE},${MIDDLE} 0 0,1 0,${-MIDDLE}`} />
        <circle className="lab-run" cx={0} cy={-MIDDLE} r={6.5} />
      </g>
    </svg>
  );
}
