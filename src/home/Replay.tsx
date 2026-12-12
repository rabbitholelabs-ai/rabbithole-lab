// The featured run replayed as a cross-section of the ground, inside a window.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { countPapers } from "../data";
import { Rabbit } from "../Rabbit";
import { Instrument, toolId } from "./Instrument";
import { useLive } from "./motion/Drift";
import { LiveStrata } from "./motion/LiveStrata";
import { Window } from "./primitives";
import { SPECIMENS } from "./specimens";
import { last, losers, nodes, of, run, teacher, toolsOf, type ReplayNode as Node } from "./story";
import "./replay.css";

type Spot = { n: Node; x: number; y: number };
type Way = { id: string; d: string; kind: string };
type View = 0 | 1;
const bend = (a: { x: number; y: number }, b: { x: number; y: number }) => { const m = (a.y + b.y) / 2; return `M${a.x},${a.y}C${a.x},${m} ${b.x},${m} ${b.x},${b.y}`; };
const across = (a: { x: number; y: number }, b: { x: number; y: number }) => { const m = (a.x + b.x) / 2; return `M${a.x},${a.y}C${m},${a.y + 34} ${m},${b.y + 34} ${b.x},${b.y}`; };

// A wide window shows the whole U. Each narrow view shares the lesson at the bend.
function plan(w: number, view: View | null) {
  const wide = view === null, compact = w < 344;
  const at = (x: number, y: number) => ({ x: x * w, y });
  const rows = wide
    ? { e1: [.055, .36, 62], k1: at(.2075, 172), s1: [.085, .33, 270], l: at(.5, 270), e2: [.66, .93, 270], k2: at(.795, 174), s2: [.66, .93, 66] }
    : { e1: [.125, .875, 54], k1: at(.5, compact ? 246 : 190), s1: [.17, .83, compact ? 304 : 270], l: at(.17, view === 0 ? 456 : 70), e2: [.17, .83, 208], k2: at(.5, 336), s2: [.17, .83, 422] };
  const lay = (ns: Node[], [a, b, y]: number[]) => ns.map((n, i) => ({ n, x: (a + (b - a) * (ns.length > 1 ? i / (ns.length - 1) : .5)) * w, y }));
  const team = of("explorer", 1);
  const first = compact ? [...lay(team.slice(0, 2), [.25, .75, 36]), ...lay(team.slice(2), [.25, .75, 140])] : lay(team, rows.e1);
  const s = of("skeptic", last), win = s.find((n) => n.status === "done"), rest = s.filter((n) => n !== win);
  const spots: Spot[] = [], knots: Spot[] = [];
  if (view !== 1) {
    spots.push(...first, ...lay(losers, rows.s1));
    knots.push({ ...rows.k1, n: of("synthesizer", 1)[0] });
  }
  spots.push({ n: teacher, ...rows.l });
  if (view !== 0) {
    spots.push(...lay(of("explorer", last), rows.e2), ...lay(win ? [...rest, win] : s, rows.s2));
    knots.push({ ...rows.k2, n: of("synthesizer", last)[0] });
  }
  const pick = (r: string, k: number) => spots.filter((p) => p.n.role === r && p.n.round === k);
  const ways: Way[] = [];
  const add = (id: string, d: string, kind = "") => ways.push({ id, d, kind });
  pick("explorer", 1).forEach((p) => { add(p.n.id, bend({ x: wide ? p.x : w / 2, y: 8 }, p)); add(of("synthesizer", 1)[0].id, bend(p, rows.k1)); });
  pick("skeptic", 1).forEach((p) => { add(p.n.id, bend(rows.k1, p), "fail"); add(teacher.id, wide ? across(p, rows.l) : bend(p, rows.l), "learn"); });
  pick("explorer", last).forEach((p) => { add(p.n.id, wide ? across(rows.l, p) : bend(rows.l, p), "learn"); add(of("synthesizer", last)[0].id, bend(p, rows.k2)); });
  pick("skeptic", last).forEach((p) => add(p.n.id, bend(rows.k2, p), p.n === win ? "win" : "fail"));
  return { wide, spots, ways, knots, win: spots.find((p) => p.n === win) };
}

// The old recording has only pass booleans. The saved report distinguishes failures from unknowns.
const ideas = SPECIMENS.find((s) => s.slug === "earworms" && s.question === run.question)?.ideas;
const marks = { pass: "✓", fail: "✕", unknown: "?" };
function Checks({ node }: { node: Node }) {
  if (!node.output) return <small>Under review</small>;
  const idea = ideas?.find((i) => i.cycle === node.round && i.name === node.title);
  if (!idea) return null;
  return (
    <span className="ticks">
      <span className="sr">{idea.status === "survived" ? "Survived review." : "Struck down."}</span>
      {idea.checks.map(({ id, name, result }) => (
        <i key={id} className={result} data-result={result} title={`${id} · ${name} · ${result}`}>
          <span aria-hidden="true">{marks[result]}</span><span className="sr">{id}, {name}, {result}.</span>
        </i>
      ))}
    </span>
  );
}

// Skip the invisible director-only opening. Wake only at timestamps in the recording.
const ms = Date.parse;
const ORDER = [...new Set(nodes.filter((n) => n.role !== "director").flatMap((n) => [ms(n.created_at), n.finished_at ? ms(n.finished_at) : 0]))].filter(Boolean).sort((a, b) => a - b);
const STEP = 9000 / ORDER.length;
function usePlayback(live: boolean, reduced: boolean) {
  const elapsed = useRef(0);
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [pick, setPick] = useState<View | null>(null);
  const finished = reduced || step >= ORDER.length;
  useEffect(() => { if (reduced) setStep(ORDER.length); }, [reduced]);
  useEffect(() => {
    if (!live || paused || finished) return;
    const start = performance.now() - elapsed.current;
    let timer: number;
    const tick = () => {
      const time = performance.now() - start;
      const next = Math.floor(time / STEP);
      setStep(next);
      if (next < ORDER.length) timer = window.setTimeout(tick, (next + 1) * STEP - time);
    };
    tick();
    return () => { clearTimeout(timer); elapsed.current = performance.now() - start; };
  }, [live, paused, finished]);

  const now = ORDER[step];
  const seen = useMemo(() => finished ? nodes : nodes.filter((n) => ms(n.created_at) <= now).map((n) =>
    n.finished_at && ms(n.finished_at) <= now ? n
    : { ...n, output: null, status: nodes.some((k) => k.parent_id === n.id && k.role !== "tool" && ms(k.created_at) <= now) ? "waiting" as const : "running" as const }), [now, finished]);
  const view: View = pick ?? (seen.some((n) => n.role === "explorer" && n.round === last) ? 1 : 0);

  // A manual choice opens the complete version immediately, even before its turn in autoplay.
  function select(v: View) { setPick(v); setStep(ORDER.length); setPaused(false); }
  function toggle() {
    if (!finished) { setPaused(!paused); return; }
    elapsed.current = 0;
    setPick(null);
    setStep(0);
    setPaused(false);
  }
  return { seen, finished, paused, view, select, toggle };
}

function Dig({ seen, finished, width, view }: { seen: Node[]; finished: boolean; width: number; view: View | null }) {
  const { wide, spots, ways, knots, win } = useMemo(() => plan(width, view), [width, view]);
  const live = new Map(seen.map((n) => [n.id, n]));
  return (
    <div className="dig" data-view={view} role="group" aria-label={wide ? "Both versions of the lab" : `Lab version ${view === 0 ? 1 : last}`}>
      <svg className="ways" aria-hidden="true">
        {wide && win && finished && <path className="way out" pathLength={1} d={`M${win.x},${win.y}V8`} />}
        {ways.map((l, i) => live.has(l.id) && <path key={l.id + i} className={`way ${l.kind} ${live.get(l.id)!.status}`} pathLength={1} d={l.d} />)}
      </svg>
      {knots.map(({ n, y }) => seen.some((s) => s.round === n.round && s.role === "explorer") && <p key={n.id} className={`mark v${n.round === 1 ? 1 : 2}`} style={{ top: y }}><b>Version {n.round}</b></p>)}
      {knots.filter((k) => live.has(k.n.id)).map((k) => { const n = live.get(k.n.id)!; return <span key={k.n.id} className={`knot ${n.status}`} style={{ left: k.x, top: k.y }}>{n.output?.candidateCount != null ? `${n.output.candidateCount} rival ideas` : "Connecting clues"}</span>; })}
      {spots.filter((p) => !live.has(p.n.id)).map((p) => <i key={p.n.id} className="undug" style={{ left: p.x, top: p.y }} />)}
      {spots.filter((p) => live.has(p.n.id)).map((p) => {
        const n = live.get(p.n.id)!, tools = toolsOf(n.id, seen), used = tools[0], won = n.role === "skeptic" && n.status === "done";
        const pose = n.status === "killed" ? "asleep" : won ? "leaping" : n.status === "running" ? "digging" : "idle";
        return (
          <div key={n.id} className={`digger ${n.role} ${n.status} ${won && wide && finished ? "gone" : ""}`} style={{ left: p.x, top: p.y }}>
            <span className="den"><Rabbit pose={pose} />{n.role === "explorer" && used && <i className="held"><Instrument id={toolId(used.title)} /></i>}</span>
            <b>{n.role === "learner" ? "Revises strategy" : n.title}</b>
            {n.role === "explorer" && used && <small>{n.status === "done" ? `${countPapers(tools)} papers, ${used.title}` : `Searching ${used.title}`}</small>}
            {n.role === "skeptic" && <Checks node={n} />}
            {n.role === "learner" && n.output?.lessons && <span className="slip"><strong>New rule</strong>{n.output.lessons[0]}</span>}
          </div>
        );
      })}
      {wide && win && finished && <span className="leaper" style={{ left: win.x }}><Rabbit pose="leaping" /></span>}
    </div>
  );
}

export function Replay({ title, states }: { title: string; states: { digging: string; surfaced: string } }) {
  const ground = useRef<HTMLDivElement>(null);
  const { live, reduced } = useLive(ground, "0px 0px -144px 0px");
  const { seen, finished, paused, view, select, toggle } = usePlayback(live, reduced);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ground.current!;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Use the same measured width for the diagram, its frame and its controls.
  const wide = width >= 1080;
  const state = finished ? (!wide && view === 0 ? "REVISED" : states.surfaced) : paused ? "PAUSED" : states.digging;
  return (
    <Window className="replay" title={<>{title} <span className="replay-question">{run.question}</span></>} state={state}>
      <div ref={ground} className="ground" data-wide={wide} data-compact={width < 344} data-paused={!live || paused}>
        <p className="surface-bar">
          <span className="mono-label">[ 00 M ] · Surface</span>
          {!wide && <span className="replay-views" role="group" aria-label="Lab version">
            {([0, 1] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => select(v)}>Version {v === 0 ? 1 : last}</button>)}
          </span>}
          {!reduced && <button type="button" className={finished ? "replay-toggle replay-again" : "replay-toggle"} onClick={toggle}>
            {finished ? <><i aria-hidden="true">↻</i>Replay</> : paused ? "Resume" : "Pause"}
          </button>}
        </p>
        <svg className="grass" viewBox="0 0 1440 34" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10C120 2 200 16 340 10S560 3 700 9S900 16 1040 10S1280 3 1440 9V34H0z" /></svg>
        <LiveStrata rows={42} from={.05} to={.5} paused={!live || paused || finished} />
        <Dig seen={seen} finished={finished} width={width} view={wide ? null : view} />
      </div>
    </Window>
  );
}
