// The launch step, as the interface it is. One window holds the proposed test with a budget and compute hours.
// The other holds the run that launch starts: each run on Rabbithole's own hardware, the step the lab took after it,
// then the result. At rest the run window shows the recorded study, finished. Launch plays it through from the first run.
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Icon } from "../brand/icons";
import { moveFocus } from "../shell/focus";
import { COPY } from "./copy";
import { type CapsProblem, readCaps } from "./caps";
import { Checks, Clock, fill, historyLine, Methods, ResultCard, RunItem } from "./parts";
import { Head, Section, useAwake, useInView, useMedia, usePrefersReducedMotion, Window } from "./primitives";
import { ENCRYPTED, hoursNeeded, studyUrl, totalHours, totalHoursShort } from "./study";
import "./experiment.css";

const C = COPY.experiment, P = COPY.parts;
const study = ENCRYPTED, NEED = hoursNeeded(study);
const TICK = 400;
// A run's bar fills over a few ticks, longer for a longer run. Then its step lands and holds before the next run starts.
const FILL = study.runs.map((run) => Math.max(3, Math.round(Math.sqrt(run.hours.to) * 2.4)));
const HOLD = 4;
const BEGIN = FILL.map((_, k) => FILL.slice(0, k).reduce((sum, n) => sum + n + HOLD, 0));
const LAST = study.runs.length - 1;
const STOP = BEGIN[LAST] + FILL[LAST] + 1, RESULT = STOP + 2, END = RESULT + 2;
/** How much of run `k` has been spent at a tick, from 0 to 1. */
const share = (tick: number, k: number) => Math.min(1, Math.max(0, (tick - BEGIN[k] + 1) / FILL[k]));
/** Hours on the clock at a tick: the runs that have finished, and the part of the one in progress. */
const clock = (tick: number) => Math.round(study.runs.reduce((sum, run, k) => sum + run.hours.from * share(tick, k), 0));

type View = "plan" | "run";
type Caps = { budget: string; hours: string };

export function Experiment() {
  const [budget, setBudget] = useState("");
  const [hours, setHours] = useState(String(NEED));
  const [problem, setProblem] = useState<CapsProblem | null>(null);
  const [caps, setCaps] = useState<Caps | null>(null);
  const [tick, setTick] = useState<number | null>(null); // null is the finished run
  const [view, setView] = useState<View>("plan");
  const runPane = useRef<HTMLDivElement>(null), budgetField = useRef<HTMLInputElement>(null), hoursField = useRef<HTMLInputElement>(null);
  const note = useId();
  const reduced = usePrefersReducedMotion(), awake = useAwake(), seen = useInView(runPane);
  // On a phone the two windows share one place. Only then is the one out of sight taken away from the keyboard.
  const narrow = useMedia("(max-width:1080px)");
  const live = tick !== null;

  useEffect(() => {
    if (!live || !seen || !awake) return;
    const timer = setInterval(() => setTick((t) => (t === null ? t : t + 1)), TICK);
    return () => clearInterval(timer);
  }, [live, seen, awake]);
  useEffect(() => { if (tick !== null && (tick >= END || reduced)) setTick(null); }, [tick, reduced]);

  const on = (at: number) => tick === null || tick >= at;
  const launch = (event: FormEvent) => {
    event.preventDefault();
    const read = readCaps(budget, hours, NEED);
    if ("field" in read) { setProblem(read); (read.field === "budget" ? budgetField : hoursField).current?.focus(); return; }
    setProblem(null);
    setCaps({ budget: read.budget.toLocaleString("en-US"), hours: read.hours.toLocaleString("en-US") });
    setTick(reduced ? null : 0);
    setView("run");
    // A narrow screen swaps the plan for the run in one place: bring the run's top, with its status, in under the bar.
    if (narrow) requestAnimationFrame(() => {
      const pane = runPane.current;
      moveFocus(pane);
      pane?.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
    });
  };
  const hidden = (pane: View) => (narrow && view !== pane ? { "aria-hidden": true, inert: true } : {});
  const state = live ? C.live : caps ? C.done : C.idle;

  return (
    <Section id="experiment" depth={2} label={C.label} className="exp">
      <Head title={C.h2} lede={C.sub} align="split" />
      <div className="exp-grid" data-view={view}>
        <div className="exp-switch" role="group" aria-label={C.viewsLabel}>
          <button type="button" aria-pressed={view === "plan"} onClick={() => setView("plan")}>{C.planTab}</button>
          <button type="button" aria-pressed={view === "run"} onClick={() => setView("run")}>{C.runTab}</button>
        </div>

        <div className="exp-pane plan" {...hidden("plan")}>
          <Window title={C.planWindow} state={study.name}>
            <div className="exp-body">
              <p className="exp-plan">{study.plan}</p>
              <Methods study={study} />
              <Checks study={study} show="targets" />
              <form className="exp-form" onSubmit={launch} noValidate>
                <div className="exp-fields">
                  <label className="exp-field">
                    <span className="exp-label">{C.budgetLabel}<span className="sr"> {C.budgetUnit}</span></span>
                    <span className="exp-input">
                      <i aria-hidden="true">$</i>
                      <input ref={budgetField} name="budget" inputMode="decimal" autoComplete="off" value={budget} aria-invalid={problem?.field === "budget" || undefined} aria-describedby={note}
                        onChange={(e) => { setBudget(e.target.value.replace(/[^\d.,]/g, "")); setProblem(null); }} />
                    </span>
                  </label>
                  <label className="exp-field">
                    <span className="exp-label">{C.hoursLabel}</span>
                    <span className="exp-input">
                      <input ref={hoursField} name="hours" inputMode="numeric" autoComplete="off" value={hours} aria-invalid={problem?.field === "hours" || undefined} aria-describedby={note}
                        onChange={(e) => { setHours(e.target.value.replace(/[^\d.,]/g, "")); setProblem(null); }} />
                      <i aria-hidden="true">{C.hoursUnit}</i>
                    </span>
                  </label>
                </div>
                <p id={note} className="exp-note" aria-live="polite" data-wrong={problem ? true : undefined}>{problem ? problem.text : `${C.budgetHint} ${fill(C.hoursHint, { hours: totalHours(study) })}`}</p>
                <button type="submit" className="btn big"><Icon name="launch" />{caps ? C.relaunch : C.launch}</button>
              </form>
            </div>
          </Window>
        </div>

        <div className="exp-pane run" ref={runPane} tabIndex={-1} {...hidden("run")}>
          <Window title={C.runWindow} state={<span role="status" data-live={live ? (seen && awake ? "moving" : "held") : undefined}>{state}</span>}>
            <div className="exp-body">
              <p className="exp-top">
                <Clock>{fill(C.elapsed, { hours: tick === null ? totalHoursShort(study) : fill(C.hoursShort, { n: clock(tick) }) })}</Clock>
                <span className="exp-caps" data-on={caps !== null}>{caps && fill(C.caps, caps)}</span>
              </p>
              <ol className="runs">
                {study.runs.map((run, k) => <RunItem key={run.n} run={run} study={study} head={on(BEGIN[k])} share={tick === null ? 1 : share(tick, k)} slip={on(BEGIN[k] + FILL[k])} />)}
              </ol>
              <div className="exp-end">
                <p className="exp-stops" data-on={on(STOP)}><Icon name="check" />{P.stops}</p>
                <button type="button" className="exp-skip" data-on={live} onClick={() => { setTick(null); moveFocus(runPane.current); }}>{C.skip}</button>
              </div>
              <div className="exp-result" data-on={on(RESULT)}><ResultCard study={study} wide /></div>
            </div>
          </Window>
        </div>
      </div>
      <div className="exp-foot">
        <p data-on={on(RESULT)}>{historyLine(study)}</p>
        <a className="more" href={studyUrl(study)}>{P.report}<i aria-hidden="true">›</i></a>
      </div>
    </Section>
  );
}
