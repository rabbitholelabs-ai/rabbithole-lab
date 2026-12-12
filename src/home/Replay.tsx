// The featured run replayed as a cross-section of the ground, inside a window.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { countPapers, type Node } from "../data";
import { Rabbit } from "../Rabbit";
import { Instrument, toolId } from "./Instrument";
import { LiveStrata } from "./motion/LiveStrata";
import { useInView, usePrefersReducedMotion, Window } from "./primitives";
import { last, losers, nodes, of, run, teacher, toolsOf } from "./story";
import "./replay.css";

type Spot = { n: Node; x: number; y: number };
type Way = { id: string; d: string; kind: string };
const bend = (a: { x: number; y: number }, b: { x: number; y: number }) => { const m = (a.y + b.y) / 2; return `M${a.x},${a.y}C${a.x},${m} ${b.x},${m} ${b.x},${b.y}`; };
const across = (a: { x: number; y: number }, b: { x: number; y: number }) => { const m = (a.x + b.x) / 2; return `M${a.x},${a.y}C${m},${a.y + 34} ${m},${b.y + 34} ${b.x},${b.y}`; };

// The run as a U: down to failure, a lesson at the bottom, then back up and out of the ground.
function plan(w: number) {
  const wide = w >= 1080, at = (x: number, y: number) => ({ x: x * w, y });
  const rows = wide
    ? { e1: [.055, .36, 62], k1: at(.2075, 172), s1: [.085, .33, 270], l: at(.5, 270), e2: [.66, .93, 270], k2: at(.795, 174), s2: [.66, .93, 66] }
    : { e1: [.13, .87, 60], k1: at(.5, 196), s1: [.17, .83, 280], l: at(.17, 428), e2: [.17, .83, 566], k2: at(.5, 694), s2: [.17, .83, 776] };
  const lay = (ns: Node[], [a, b, y]: number[]) => ns.map((n, i) => ({ n, x: (a + (b - a) * (ns.length > 1 ? i / (ns.length - 1) : .5)) * w, y }));
  const s = of("skeptic", last), win = s.find((n) => n.status === "done"), rest = s.filter((n) => n !== win);
  const spots: Spot[] = [...lay(of("explorer", 1), rows.e1), ...lay(losers, rows.s1), { n: teacher, ...rows.l }, ...lay(of("explorer", last), rows.e2), ...lay(win ? [...rest, win] : s, rows.s2)];
  const pick = (r: string, k: number) => spots.filter((p) => p.n.role === r && p.n.round === k);
  const ways: Way[] = [];
  const add = (id: string, d: string, kind = "") => ways.push({ id, d, kind });
  pick("explorer", 1).forEach((p) => { add(p.n.id, bend({ x: wide ? p.x : w / 2, y: 8 }, p)); add(`${of("synthesizer", 1)[0].id}`, bend(p, rows.k1)); });
  pick("skeptic", 1).forEach((p) => { add(p.n.id, bend(rows.k1, p), "fail"); add(teacher.id, wide ? across(p, rows.l) : bend(p, rows.l), "learn"); });
  pick("explorer", last).forEach((p) => { add(p.n.id, wide ? across(rows.l, p) : bend(rows.l, p), "learn"); add(`${of("synthesizer", last)[0].id}`, bend(p, rows.k2)); });
  pick("skeptic", last).forEach((p) => add(p.n.id, bend(rows.k2, p), p.n === win ? "win" : "fail"));
  return { wide, spots, ways, knots: [{ ...rows.k1, n: of("synthesizer", 1)[0] }, { ...rows.k2, n: of("synthesizer", last)[0] }], win: spots.find((p) => p.n === win) };
}

// Play the saved run back at speed from its real timestamps. It starts when `start` turns true and again whenever `take` changes.
const ms = (iso: string) => new Date(iso).getTime();
const ORDER = [...new Set(nodes.flatMap((n) => [ms(n.created_at), n.finished_at ? ms(n.finished_at) : 0]))].filter(Boolean).sort((a, b) => a - b);
function usePlayback(start: boolean, take: number) {
  const reduced = usePrefersReducedMotion();
  const [t, setT] = useState(0);
  useEffect(() => {
    if (reduced) { setT(1); return; }
    if (!start) return;
    setT(0);
    const began = performance.now(), PLAY = 9000;
    const id = setInterval(() => setT(Math.min(1, (performance.now() - began) / PLAY)), 120);
    return () => clearInterval(id);
  }, [start, take, reduced]);
  const now = ORDER[Math.min(ORDER.length - 1, Math.floor(t * ORDER.length))] ?? 0;
  const seen = useMemo(() => t >= 1 ? nodes : nodes.filter((n) => ms(n.created_at) <= now).map((n) =>
    n.finished_at && ms(n.finished_at) <= now ? n
    : { ...n, output: null, status: nodes.some((k) => k.parent_id === n.id && k.role !== "tool" && ms(k.created_at) <= now) ? "waiting" as const : "running" as const }), [now, t]);
  return { seen, finished: t >= 1 };
}

// `view` matters on narrow screens only, where the dig is taller than a phone: 0 looks at version 1, 1 at the last version.
function Dig({ seen, finished, view }: { seen: Node[]; finished: boolean; view: 0 | 1 }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(() => Math.min(innerWidth, 1440));
  useLayoutEffect(() => { const ro = new ResizeObserver(([e]) => setW(e.contentRect.width)); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  const { wide, spots, ways, knots, win } = useMemo(() => plan(w), [w]);
  const live = new Map(seen.map((n) => [n.id, n]));
  return (
    <div className="dig" data-view={view} ref={box} role="img" aria-label={`Replay of a real lab run. ${losers.length} ideas failed review, the lab revised its research strategy, then one idea passed every check.`}>
      <svg className="ways" aria-hidden="true">
        {wide && win && finished && <path className="way out" pathLength={1} d={`M${win.x},${win.y}V8`} />}
        {ways.filter((l) => live.has(l.id)).map((l, i) => <path key={l.id + i} className={`way ${l.kind} ${live.get(l.id)!.status}`} pathLength={1} d={l.d} />)}
      </svg>
      {[1, last].map((v) => seen.some((n) => n.round === v && n.role === "explorer") && <p key={v} className={`mark v${v === 1 ? 1 : 2}`}><b>Version {v}</b></p>)}
      {knots.filter((k) => live.get(k.n.id)).map((k) => { const n = live.get(k.n.id)!; return <span key={k.n.id} className={`knot ${n.status}`} style={{ left: k.x, top: k.y }}>{n.output?.candidates ? `${n.output.candidates.length} rival ideas` : "Connecting clues"}</span>; })}
      {spots.filter((p) => !live.has(p.n.id)).map((p) => <i key={p.n.id} className="undug" style={{ left: p.x, top: p.y }} />)}
      {spots.filter((p) => live.has(p.n.id)).map((p) => {
        const n = live.get(p.n.id)!, used = toolsOf(n.id, seen)[0], won = n.role === "skeptic" && n.status === "done", checks = n.output?.checks;
        return (
          <div key={n.id} className={`digger ${n.role} ${n.status} ${won && wide ? "gone" : ""}`} style={{ left: p.x, top: p.y }}>
            <span className="den"><Rabbit />{n.role === "explorer" && used && <i className="held"><Instrument id={toolId(used.title)} /></i>}</span>
            <b>{n.role === "learner" ? "Revises strategy" : n.title}</b>
            {n.role === "explorer" && used && <small>{n.status === "done" ? `${countPapers(toolsOf(n.id, seen))} papers, ${used.title}` : `Searching ${used.title}`}</small>}
            {n.role === "skeptic" && (checks ? <span className="ticks">{checks.map((c) => <i key={c.name} className={c.pass ? "yes" : "no"}>{c.pass ? "✓" : "✕"}</i>)}</span> : <small>Under review</small>)}
            {n.role === "learner" && n.output?.lessons && <span className="slip"><strong>New rule</strong>{n.output.lessons[0]}</span>}
          </div>
        );
      })}
      {wide && win && finished && <span className="leaper" style={{ left: win.x }}><Rabbit /></span>}
    </div>
  );
}

export function Replay({ title, states }: { title: string; states: { digging: string; surfaced: string } }) {
  const frame = useRef<HTMLDivElement>(null), inView = useInView(frame, { once: true, margin: "0px 0px -25% 0px" });
  const [take, setTake] = useState(0);
  const { seen, finished } = usePlayback(inView, take);
  // On phones the camera follows the dig down to the last version; once it has surfaced the visitor can look at either.
  const reachedLast = seen.some((n) => n.role === "explorer" && n.round === last);
  const [pick, setPick] = useState<0 | 1 | null>(null);
  useEffect(() => { setPick(null); }, [take]);
  const view = pick ?? (reachedLast ? 1 : 0);
  return (
    <div ref={frame}>
      <Window className="replay" title={<>{title} {run.question}</>} state={finished ? states.surfaced : states.digging}>
        <div className="ground">
          <p className="surface-bar">
            <span className="mono-label">[ 00 M ] · Surface</span>
            <span className="replay-views" role="group" aria-label="Which version to look at">
              {[0, 1].map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setPick(v as 0 | 1)}>Version {v === 0 ? 1 : last}</button>)}
            </span>
            {finished && <button type="button" className="replay-again" onClick={() => setTake((n) => n + 1)}><i aria-hidden="true">↻</i>Replay</button>}
          </p>
          <svg className="grass" viewBox="0 0 1440 34" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10C120 2 200 16 340 10S560 3 700 9S900 16 1040 10S1280 3 1440 9V34H0z" /></svg>
          <LiveStrata rows={34} from={.05} to={.5} />
          <div className="dig-cam"><Dig seen={seen} finished={finished} view={view} /></div>
        </div>
      </Window>
    </div>
  );
}
