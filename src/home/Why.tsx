// Why now: pick one of four real runs and watch its ideas get proposed, struck down, and one survive.
// Everything shown comes from specimens.ts. Only the pacing of the replay is ours.
import { Fragment, type KeyboardEvent, type ReactNode, type RefObject, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "../brand/icons";
import { Rabbit, type RabbitPose } from "../Rabbit";
import { COPY } from "./copy";
import { Chip, Head, Section, useInView, usePrefersReducedMotion } from "./primitives";
import { SPECIMENS, type Idea, type Specimen, type Verdict } from "./specimens";
import "./why.css";

const C = COPY.why;
// Words this section needs that copy.ts does not have yet. Listed for the director in the hand-off.
const LOCAL_COPY = {
  status: { proposing: "Proposing", reviewing: "Reviewing", revising: "Revising", done: "Done" },
  summary: "{proposed} proposed, {struck} struck down, {survived} survived.",
  revised: "The lab revised its strategy",
  ran: "Ran {date}", searches: "{n} searches", cycle: "{n} cycle", cycles: "{n} cycles",
  ideas: "Ideas, in the order the lab proposed them",
  checksHeading: "An idea must pass every check", priorWork: "Prior work",
  checks: { pass: "passed", fail: "failed", unknown: "unknown", pending: "not reviewed yet" },
  more: "More", less: "Less", about: "about {name}",
  notebook: "See its notebook entry", notebookAny: "See a notebook entry",
  dig: "Dig this question yourself",
  replay: "Replay", skip: "Show all",
  newTab: "opens in a new tab",
} as const;
const L = LOCAL_COPY;

// Four real runs. The cryptography run opens the section; the earworm run, told elsewhere on the page, comes last.
const RUNS = ["ckks", "perovskite", "cats", "earworms"].flatMap((slug) => SPECIMENS.filter((s) => s.slug === slug));
// The runs the notebook section can show. For any other run the link says "a" entry, not "its".
const IN_NOTEBOOK = new Set(["earworms", "ckks", "perovskite"]);
const clock = (s: number) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`);

// The replay as a list of timed beats. A cycle's ideas are proposed together, then reviewed one at a time.
type Beat = { at: number; kind: "propose" | "review" | "check" | "settle" | "revise" | "done"; idea?: number; cycle?: number };
function script(run: Specimen): Beat[] {
  const n = run.ideas.length, cycles = [...new Set(run.ideas.map((i) => i.cycle))];
  const total = 6000 + 3000 * Math.min(1, Math.max(0, (n - 2) / 4)); // 6 s for two ideas, 9 s for six
  const each = (total - 500 - (cycles.length - 1) * 800 - 300) / n; // one idea's share of the time
  const beats: Beat[] = [];
  let t = 500;
  cycles.forEach((cycle, c) => {
    if (c) { beats.push({ at: t, kind: "revise", cycle }); t += 800; }
    const ids = run.ideas.flatMap((x, i) => (x.cycle === cycle ? [i] : []));
    for (const idea of ids) { beats.push({ at: t, kind: "propose", idea }); t += each * .16; }
    for (const idea of ids) {
      beats.push({ at: t, kind: "review", idea }); t += each * .09;
      run.ideas[idea].checks.forEach(() => { beats.push({ at: t, kind: "check", idea }); t += each * .15; });
      beats.push({ at: t, kind: "settle", idea }); t += each * .15;
    }
  });
  return [...beats, { at: t + 300, kind: "done" }];
}

type Stage = "undug" | "proposed" | "reviewing" | "settled";
type Status = keyof typeof L.status;
// What the panel shows after the first `shown` beats.
function frameAt(run: Specimen, beats: Beat[], shown: number) {
  const ideas = run.ideas.map(() => ({ stage: "undug" as Stage, checks: 0 }));
  const revised = new Set<number>();
  let status: Status = "proposing";
  for (const b of beats.slice(0, shown)) {
    const it = b.idea === undefined ? undefined : ideas[b.idea];
    if (b.kind === "propose") { it!.stage = "proposed"; status = "proposing"; }
    else if (b.kind === "review") { it!.stage = "reviewing"; status = "reviewing"; }
    else if (b.kind === "check") it!.checks++;
    else if (b.kind === "settle") it!.stage = "settled";
    else if (b.kind === "revise") { revised.add(b.cycle!); status = "revising"; }
    else status = "done";
  }
  const settled = run.ideas.filter((_, i) => ideas[i].stage === "settled");
  return {
    ideas, revised, status, done: status === "done",
    proposed: ideas.filter((i) => i.stage !== "undug").length,
    struck: settled.filter((i) => i.status === "struck").length,
    survived: settled.filter((i) => i.status === "survived").length,
  };
}

function useAwake() {
  const [awake, setAwake] = useState(() => typeof document === "undefined" || !document.hidden);
  useEffect(() => {
    const on = () => setAwake(!document.hidden);
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  return awake;
}

// Below this width the list is a sideways row of chips.
function useNarrow() {
  const [narrow, setNarrow] = useState(() => typeof matchMedia === "function" && matchMedia("(max-width: 899px)").matches);
  useEffect(() => {
    const q = matchMedia("(max-width: 899px)"), on = () => setNarrow(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return narrow;
}

// Where the selected tab sits inside its list, so one highlight can slide to it.
function useSlide(list: RefObject<HTMLElement | null>, on: number) {
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const fit = () => {
      const t = el.querySelector<HTMLElement>("[aria-selected=true]");
      if (t) setBox((b) => (b && b.x === t.offsetLeft && b.y === t.offsetTop && b.w === t.offsetWidth && b.h === t.offsetHeight ? b : { x: t.offsetLeft, y: t.offsetTop, w: t.offsetWidth, h: t.offsetHeight }));
    };
    fit();
    if (typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    el.querySelectorAll("[role=tab]").forEach((t) => ro.observe(t));
    return () => ro.disconnect();
  }, [list, on]);
  return box;
}

const GLYPHS = "#*?=+-:";
/** A value that arrives: scrambled glyphs that settle left to right. Screen readers get the real text only. */
function Decode({ text, on }: { text: string; on: boolean }) {
  const reduced = usePrefersReducedMotion();
  const [n, setN] = useState(0); // characters settled so far
  useEffect(() => {
    if (!on || reduced) return;
    setN(0);
    const timer = window.setInterval(() => setN((k) => { if (k + 1 >= text.length) clearInterval(timer); return k + 1; }), 80);
    return () => clearInterval(timer);
  }, [on, text, reduced]);
  if (!on) return <span className="why-wait" aria-hidden="true">–</span>;
  const settled = reduced ? text.length : n;
  return (
    <>
      <span aria-hidden="true">{text.slice(0, settled)}<span className="why-scramble">{[...text.slice(settled)].map((ch, i) => (ch === " " ? " " : GLYPHS[(i * 7 + n * 3 + text.length) % GLYPHS.length])).join("")}</span></span>
      <span className="sr">{text}</span>
    </>
  );
}

const MARKS: Record<Verdict | "pending", ReactNode> = {
  pass: <path d="M2.6 6.4 5 8.8l4.4-5.4" />,
  fail: <path d="M3.2 3.2l5.6 5.6M8.8 3.2 3.2 8.8" />,
  unknown: <path d="M4.2 4.4a1.8 1.8 0 1 1 2.9 1.5c-.7.5-1.1.8-1.1 1.6M6 9.6v.1" />,
  pending: <circle cx="6" cy="6" r="1.3" />,
};
function Check({ id, name, result }: { id: string; name: string; result: Verdict | "pending" }) {
  return (
    <span className="why-k" title={`${name} · ${L.checks[result]}`} data-result={result}>
      <Chip kind={result === "pending" ? "plain" : result}>
        <span aria-hidden="true">{id}</span>
        <svg key={result} viewBox="0 0 12 12" className="why-mark" aria-hidden="true">{MARKS[result]}</svg>
        <span className="sr">{id}, {name}: {L.checks[result]}.</span>
      </Chip>
    </span>
  );
}

// One part of a row that opens and closes by height, so rows grow and shrink smoothly inside the fixed panel.
// The bare inner box is what collapses: padding and margins on the content would otherwise hold the row open.
const Fold = ({ open, children }: { open: boolean; children: ReactNode }) => <div className="why-fold" data-open={open}><div>{children}</div></div>;

function IdeaRow({ idea, run, stage, checks, dense, n }: { idea: Idea; run: Specimen; stage: Stage; checks: number; dense: boolean; n: number }) {
  const [open, setOpen] = useState(false), uid = useId();
  const dug = stage !== "undug", settled = stage === "settled", won = idea.status === "survived";
  const pose: RabbitPose = stage === "reviewing" ? "digging" : !settled || idea.status === "unreviewed" ? "idle" : won ? "leaping" : "asleep";
  // The saved note covers the first non-pass. A different check can also have failed.
  const misses = idea.checks.filter((c) => c.result !== "pass");
  const known = misses.some((c) => c.id === "K1" && c.result === "fail");
  const unreviewed = idea.status === "unreviewed"; // the run stopped before this idea was reviewed
  const verdict = won ? C.verdicts.survived : unreviewed ? C.verdicts.unknown : known ? C.verdicts.known : C.verdicts.struck;
  const proof = won && idea.id === run.survivor.id ? run.survivor.proveWrong : null;
  // A long list folds a settled row: a struck idea keeps the name of the check that stopped it, the survivor keeps its claim.
  const folded = dense && settled && !open, toggles = dense && settled && Boolean(idea.why || proof);
  return (
    <li className="why-idea" data-stage={stage} data-end={settled ? idea.status : undefined} data-open={open} aria-hidden={!dug}>
      {won && <i className="why-lift" aria-hidden="true" />}
      <span className="why-den" aria-hidden="true">{dug && <Rabbit key={pose} pose={pose} />}</span>
      <p className="why-name"><small>{idea.id}</small><b><span>{idea.name}</span></b></p>
      <span className="why-checks">{idea.checks.map((c, k) => <Check key={c.id} id={c.id} name={c.name} result={k < checks ? c.result : "pending"} />)}</span>
      <span className="why-verdict">{settled && <Chip kind={won ? "pass" : unreviewed ? "unknown" : "fail"}>{verdict}</Chip>}</span>
      <div className="why-text" id={`${uid}-text`}>
        <Fold open={!dug}><i className="why-ghost" aria-hidden="true" style={{ width: `${46 + ((n * 19) % 34)}%` }} /></Fold>
        <Fold open={dug && !(folded && idea.why)}><p className="why-hyp">{idea.hypothesis}</p></Fold>
        {idea.why && <Fold open={settled}>
          {misses.map((c) => (
            <p key={c.id} className="why-after why-fell" data-result={c.result}>
              <b>{c.id} · {c.id === "K1" ? (known ? C.verdicts.known : L.priorWork) : c.name}
                {c.result === "unknown" ? ` · ${C.verdicts.unknown}` : c.id !== "K1" && ` · ${L.checks.fail}`}</b>
              {!folded && c.name === idea.why?.check && <> {idea.why.note}</>}
            </p>
          ))}
        </Fold>}
        {proof && <Fold open={settled && !folded}><p className="why-after why-proof"><b>{COPY.notebook.fields.falsify}</b> {proof}</p></Fold>}
      </div>
      {toggles && <button type="button" className="why-more" aria-expanded={open} aria-controls={`${uid}-text`} onClick={() => setOpen(!open)}>{open ? L.less : L.more}<span className="sr"> {L.about.replace("{name}", idea.name)}</span><i aria-hidden="true">›</i></button>}
    </li>
  );
}

const COUNTERS: { id: keyof typeof C.counters; icon: IconName }[] = [
  { id: "proposed", icon: "idea" }, { id: "struck", icon: "strike" }, { id: "survived", icon: "survive" }, { id: "cost", icon: "coin" }, { id: "time", icon: "clock" },
];

export function Why({ onDirect }: { onDirect: (question: string) => void }) {
  const uid = useId(), reduced = usePrefersReducedMotion(), awake = useAwake(), narrow = useNarrow();
  const [on, setOn] = useState(0), [step, setStep] = useState(0), [round, setRound] = useState(0), [picked, setPicked] = useState(false);
  const run = RUNS[on], beats = useMemo(() => script(run), [run]);
  const list = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), rows = useRef<HTMLOListElement>(null), follow = useRef(true);
  const [scrolls, setScrolls] = useState(false);
  const arrived = useInView(panel, { once: true, margin: "0px 0px -25% 0px" }), near = useInView(panel);
  const bar = useSlide(list, on);

  // The first run plays when the panel scrolls into view, a picked run plays at once, and nothing advances off screen.
  const playing = !reduced && (arrived || picked) && near && awake;
  useEffect(() => {
    if (!playing || step >= beats.length) return;
    const timer = window.setTimeout(() => setStep(step + 1), beats[step].at - (step ? beats[step - 1].at : 0));
    return () => clearTimeout(timer);
  }, [playing, step, beats]);
  const f = useMemo(() => frameAt(run, beats, reduced ? beats.length : step), [run, beats, reduced, step]);

  // The list scrolls inside the panel, never the page. It keeps the row in play in view until the visitor scrolls it.
  useEffect(() => { follow.current = true; rows.current?.scrollTo({ top: 0 }); }, [on, round]);
  useEffect(() => {
    const box = rows.current;
    if (!box || typeof ResizeObserver !== "function") return;
    const fit = () => setScrolls(box.scrollHeight > box.clientHeight + 1);
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    [...box.children].forEach((c) => ro.observe(c));
    return () => ro.disconnect();
  }, [on, round]);
  useEffect(() => {
    const box = rows.current;
    if (!box || !follow.current || box.scrollHeight <= box.clientHeight + 1) return;
    const row = box.querySelector<HTMLElement>(f.done ? "[data-end=survived]" : "[data-stage=reviewing]") ?? [...box.querySelectorAll<HTMLElement>(".why-idea:not([data-stage=undug])")].pop();
    if (!row) return;
    const top = row.offsetTop - 12, bottom = row.offsetTop + row.offsetHeight + 28, behavior = reduced ? "auto" : "smooth";
    if (bottom > box.scrollTop + box.clientHeight) box.scrollTo({ top: bottom - box.clientHeight, behavior });
    else if (top < box.scrollTop) box.scrollTo({ top, behavior });
  }, [step, f.done, reduced, on, round]);

  const play = (i: number) => { setOn(i); setStep(0); setRound((r) => r + 1); setPicked(true); };
  const move = (e: KeyboardEvent) => {
    const by = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    const next = e.key === "Home" ? 0 : e.key === "End" ? RUNS.length - 1 : by ? (on + by + RUNS.length) % RUNS.length : -1;
    if (next < 0) return;
    e.preventDefault();
    play(next);
    const tab = list.current?.querySelectorAll<HTMLElement>("[role=tab]")[next];
    tab?.focus({ preventScroll: true });
    tab?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  const closest = run.survivor.closest, dense = run.ideas.length > 3;
  // The earworm report uses an illustrative cost. Only display recorded estimates.
  const showCost = run.slug !== "earworms";
  const values: Record<keyof typeof C.counters, ReactNode> = {
    proposed: <span key={f.proposed} className="why-tick">{f.proposed}</span>,
    struck: <span key={f.struck} className="why-tick">{f.struck}</span>,
    survived: <span key={f.survived} className="why-tick">{f.survived}</span>,
    cost: showCost ? <Decode text={`$${run.costUsd}`} on={f.done} /> : null,
    time: <Decode text={clock(run.seconds)} on={f.done} />,
  };
  return (
    <Section id="why" depth={1} label={C.label}>
      <Head align="left" title={C.h2} lede={C.sub} />
      <div className="why-demo bleed">
        <div className="why-grid">
          <div className="why-pick">
            <p className="mono-label why-pick-head" id={`${uid}-pick`}>{C.listHeading}</p>
            <div className="why-tabs" role="tablist" aria-labelledby={`${uid}-pick`} aria-orientation={narrow ? "horizontal" : "vertical"} onKeyDown={move} ref={list}>
              {bar && <i className="why-bar" aria-hidden="true" style={{ transform: `translate(${bar.x}px,${bar.y}px)`, width: bar.w, height: bar.h }} />}
              {RUNS.map((r, i) => (
                <button key={r.slug} type="button" role="tab" className="why-tab" id={`${uid}-tab-${i}`} aria-selected={i === on} aria-controls={`${uid}-panel`} tabIndex={i === on ? 0 : -1}
                  onClick={(e) => { play(i); e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }); }}>
                  <span className="why-tab-field">{r.field}</span>
                  <span className="why-tab-title">{r.curiosity}</span>
                  <span className="why-tab-q">{r.question}</span>
                </button>
              ))}
            </div>
            <div className="why-key">
              <p className="mono-label">{L.checksHeading}</p>
              <dl>
                {run.criteria.map((k) => {
                  const misses = run.ideas.flatMap((idea, i) => {
                    if (f.ideas[i].stage !== "settled") return [];
                    const check = idea.checks.find((c) => c.id === k.id);
                    return check && check.result !== "pass" ? [{ name: idea.name, result: check.result }] : [];
                  });
                  return (
                    <div key={k.id} title={k.question}>
                      <dt>{k.id}</dt>
                      <dd>{k.name}{misses.length > 0 && (
                        <span className="why-tally">
                          {misses.map(({ name, result }) => (
                            <span key={name} data-result={result} title={`${name} · ${L.checks[result]}`}>
                              <span className="sr"> {name}, {L.checks[result]}.</span>
                              <svg viewBox="0 0 12 12" className="why-mark" aria-hidden="true">{MARKS[result]}</svg>
                            </span>
                          ))}
                        </span>
                      )}</dd>
                    </div>
                  );
                })}
              </dl>
            </div>
            <p className="why-real">{C.realRuns}</p>
          </div>

          <div className="why-panel" role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${on}`} data-playing={playing && !f.done} ref={panel}>
            <div className="why-panel-in">
            <div className="why-head">
              <span className="why-den" data-live={!f.done} aria-hidden="true"><Rabbit key={String(f.done)} pose={f.done ? "idle" : "digging"} /></span>
              <div className="why-head-text">
                <h3 className="why-q">{run.question}</h3>
                <p className="mono-label why-meta">
                  <span>{L.ran.replace("{date}", run.ranOn)}</span><span>{L.searches.replace("{n}", String(run.searches))}</span><span>{(run.cycles === 1 ? L.cycle : L.cycles).replace("{n}", String(run.cycles))}</span>
                </p>
              </div>
              <div className="why-head-end">
                <p className="why-status" role="status" data-state={f.status}>
                  <i aria-hidden="true" />{L.status[f.status]}{!f.done && <span className="why-dots" aria-hidden="true"><b>.</b><b>.</b><b>.</b></span>}
                  {f.done && <span className="sr"> {L.summary.replace("{proposed}", String(f.proposed)).replace("{struck}", String(f.struck)).replace("{survived}", String(f.survived))}</span>}
                </p>
                {!reduced && (
                  <button type="button" className="btn quiet why-replay" onClick={() => f.done ? play(on) : setStep(beats.length)}>
                    <Icon name={f.done ? "repeat" : "check"} />{f.done ? L.replay : L.skip}
                  </button>
                )}
              </div>
            </div>
            <dl className="why-count" data-cost={showCost}>
              {COUNTERS.filter(({ id }) => values[id] !== null).map(({ id, icon }) => (
                <div key={id} data-id={id}>
                  <dt className="mono-label"><Icon name={icon} />{C.counters[id]}</dt>
                  <dd>{values[id]}</dd>
                </div>
              ))}
            </dl>

            <ol className="why-ideas" aria-label={L.ideas} data-dense={dense} ref={rows} tabIndex={scrolls ? 0 : undefined}
              onWheel={() => { follow.current = false; }} onPointerDown={() => { follow.current = false; }} onFocus={() => { follow.current = false; }}>
              {run.ideas.map((idea, i) => (
                <Fragment key={`${run.slug}-${round}-${idea.id}`}>
                  {i > 0 && run.ideas[i - 1].cycle !== idea.cycle && (
                    <li className="why-fold" data-open={f.revised.has(idea.cycle)}>
                      <div><p className="why-revised"><b>{L.revised}</b>{run.lessons[0] && <span>{run.lessons[0]}</span>}</p></div>
                    </li>
                  )}
                  <IdeaRow idea={idea} run={run} stage={f.ideas[i].stage} checks={f.ideas[i].checks} dense={dense} n={i} />
                </Fragment>
              ))}
            </ol>

            <div className="why-out" data-on={f.done}>
              {closest && (
                <p className="why-closest">
                  <span className="mono-label">{COPY.notebook.fields.closest}</span>
                  {closest.url ? <a href={closest.url} target="_blank" rel="noreferrer">{closest.title}<Icon name="external" /><span className="sr"> ({L.newTab})</span></a> : <span>{closest.title}</span>}
                  {closest.year && <span className="why-year">{closest.year}</span>}
                </p>
              )}
              <dl className="why-late">
                {showCost && <div><dt className="mono-label">{C.counters.cost}</dt><dd>${run.costUsd}</dd></div>}
                <div><dt className="mono-label">{C.counters.time}</dt><dd>{clock(run.seconds)}</dd></div>
              </dl>
              <p className="why-links">
                <a className="more" href="#notebook" onClick={() => dispatchEvent(new CustomEvent("rabbithole:entry", { detail: { slug: run.slug } }))}>{IN_NOTEBOOK.has(run.slug) ? L.notebook : L.notebookAny}<i aria-hidden="true">›</i></a>
                <button type="button" className="more" onClick={() => onDirect(run.question)}>{L.dig}<i aria-hidden="true">›</i></button>
              </p>
            </div>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
