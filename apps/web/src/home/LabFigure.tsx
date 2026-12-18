// The lab figure: a team of agents round one question, level under level down a shaft (lab-scene.ts draws it).
// The build draws the still `scene(REST)` into index.html, and reduced motion keeps that still. Otherwise a clock
// runs at 30 frames a second while the figure is on screen and the tab is in front, and stops otherwise; on a pointer
// the hole leans a little towards it. `onBeat` tells the section which of its three statements the figure is acting
// out (null while it rests), so the section can light that one.
import { useEffect, useRef, useState } from "react";
import { every } from "../motion/Drift";
import { useAwake, useInView, usePrefersReducedMotion } from "../lib/hooks";
import { AGENT, REST, STILL, VIEW, scene, type Pose } from "./lab-scene";

export function LabFigure({ label, onBeat }: { label: string; onBeat?: (beat: 0 | 1 | 2 | null) => void }) {
  const [ref, seen] = useInView<SVGSVGElement>();
  const awake = useAwake();
  const reduced = usePrefersReducedMotion();
  const [t, setT] = useState(REST);
  const clock = useRef(REST);
  const pose = useRef<Pose>({ ...STILL });
  const aim = useRef<Pose>({ ...STILL });
  const live = seen && awake && !reduced;

  // The pointer, over the section: the hole leans towards it. Touch and pens leave it upright.
  useEffect(() => {
    const host = ref.current?.closest("section");
    if (!host || !live) return;
    const move = (ev: PointerEvent) => {
      if (ev.pointerType !== "mouse") return;
      const b = ref.current!.getBoundingClientRect();
      aim.current = {
        lean: Math.max(-1, Math.min(1, (ev.clientX - (b.left + b.width / 2)) / (b.width * 0.9))),
        tilt: Math.max(-1, Math.min(1, (ev.clientY - (b.top + b.height / 2)) / (b.height * 0.9))),
      };
    };
    const leave = () => { aim.current = { ...STILL }; };
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    return () => { host.removeEventListener("pointermove", move); host.removeEventListener("pointerleave", leave); };
  }, [live, ref]);

  useEffect(() => {
    if (!live) return;
    return every(30, (dt) => {
      clock.current += dt / 1000;
      const k = Math.min(1, dt / 900); // the lean follows the pointer over about a second
      pose.current = { lean: pose.current.lean + (aim.current.lean - pose.current.lean) * k, tilt: pose.current.tilt + (aim.current.tilt - pose.current.tilt) * k };
      setT(clock.current);
    });
  }, [live]);

  const s = scene(t, live ? pose.current : STILL);
  const beat = reduced ? null : s.phase;
  useEffect(() => { onBeat?.(beat); }, [beat, onBeat]);

  return (
    <svg ref={ref} className="lab-svg" viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} role="img" aria-label={label} data-live={live}>
      <line className="lab-axis" x1={s.axis.x1} y1={s.axis.y1} x2={s.axis.x2} y2={s.axis.y2} />
      <circle className="lab-end" cx={s.axis.x2} cy={s.axis.y2} r={1.6} />
      {s.rings.map((r) => (
        <g key={r.key}>
          <ellipse className="lab-ring" cx={r.cx} cy={r.cy} rx={r.rx} ry={r.ry} opacity={r.o} pathLength={1} strokeDasharray={r.draw < 1 ? `${r.draw} 1` : undefined} />
          {r.co > 0.01 && <ellipse className="lab-checks" cx={r.cx} cy={r.cy} rx={Math.round(r.rx * r.cr * 10) / 10} ry={Math.round(r.ry * r.cr * 10) / 10} opacity={r.co} />}
        </g>
      ))}
      {s.spokes.map((l) => <line key={l.key} className="lab-spoke" x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} opacity={l.o} />)}
      {s.ideas.map((l) => <line key={l.key} className="lab-idea" x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} opacity={l.o} />)}
      {s.ticks.map((l) => <line key={l.key} className="lab-tick" x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} opacity={l.o} />)}
      {s.thread.map((q) => <path key={q.key} className="lab-thread" d={q.d} opacity={q.o} />)}
      {s.hot.spoke && <line className="lab-thread" x1={s.hot.spoke.x1} y1={s.hot.spoke.y1} x2={s.hot.spoke.x2} y2={s.hot.spoke.y2} opacity={s.hot.spoke.o} />}
      {s.centres.map((c) => <circle key={c.key} className="lab-q" cx={c.x} cy={c.y} r={c.r} opacity={c.o} />)}
      {s.dots.map((c) => <circle key={c.key} className={c.hollow ? "lab-agent-gone" : "lab-agent"} cx={c.x} cy={c.y} r={c.r} opacity={c.o} />)}
      {s.hot.rise && <line className="lab-thread" x1={s.hot.rise.x1} y1={s.hot.rise.y1} x2={s.hot.rise.x2} y2={s.hot.rise.y2} opacity={s.hot.rise.o} />}
      {[s.hot.centre, s.hot.head].map((c) => c && <circle key={c.key} className="lab-hot" cx={c.x} cy={c.y} r={c.r} opacity={c.o} />)}
      <circle className="lab-you" cx={AGENT.x} cy={AGENT.y} r={4.5} />
      <circle className="lab-you-ring" cx={AGENT.x} cy={AGENT.y} r={9} />
      {s.ripple.o > 0 && <circle className="lab-you-ring" cx={AGENT.x} cy={AGENT.y} r={s.ripple.r} opacity={s.ripple.o} />}
      <text className="lab-you-label" x={AGENT.x - 18} y={AGENT.y + 4.5} textAnchor="end">agent</text>
    </svg>
  );
}
