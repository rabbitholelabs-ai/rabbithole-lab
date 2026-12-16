// The parts the whole page shares: the chat, the call to the lab, the question card, the two methods, the runs with
// their saw / changed / because slips, the result card and the run history. The replay, the launch step, the agent's
// side and the study reports all draw from these, so one study looks the same wherever it appears.
import type { ReactNode } from "react";
import { Icon } from "../brand/icons";
import { Rabbit } from "../Rabbit";
import { COPY } from "./copy";
import { Chip } from "./primitives";
import { type Run, type Step, type Study, type Verdict, runHours, totalHours } from "./study";
import { count, fill } from "./words";
import "./parts.css";

const P = COPY.parts;

export { count, fill };
export const chipKind = (verdict: Verdict) => (verdict === "unclear" ? "unknown" : verdict);

type Speaker = "you" | "agent" | "lab";
const Person = () => <svg viewBox="0 0 48 48" className="icon" aria-hidden="true"><circle cx="24" cy="17" r="8" /><path d="M9 41c2-9 8-13 15-13s13 4 15 13" /></svg>;
/** The circle that stands for the person, their agent or the lab. */
export const Face = ({ who }: { who: Speaker }) => <span className={`face by-${who}`} aria-hidden="true">{who === "you" ? <Person /> : who === "agent" ? <Icon name="agent" /> : <Rabbit />}</span>;

/** One line of the chat: who speaks, then what they say. A report names the speaker itself, with `name`. */
export function Say({ who, name, note, children, className = "" }: { who: Speaker; name?: string; note?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`say by-${who} ${className}`}>
      <Face who={who} />
      <div className="said"><p className="tag">{name ?? P[who]}{note && <span> · {note}</span>}</p>{children}</div>
    </div>
  );
}

/** The agent and the lab as two circles joined by an arrow, labelled with what travels. `back` points the arrow at the agent. */
export function Call({ carries, back, agent = P.agent }: { carries: string; back?: boolean; agent?: string }) {
  const [before, after = ""] = (back ? P.getsFrom : P.sendsTo).split("{what}");
  return (
    <p className={`call ${back ? "back" : ""}`}>
      <span className="call-end"><Face who="agent" /><b>{agent}</b></span>
      <span className="call-wire"><span className="sr"> {before.trim()} </span><i>{carries}</i><span className="sr"> {after.trim()} </span><b aria-hidden="true" /></span>
      <span className="call-end"><Face who="lab" /><b>{P.lab}</b></span>
    </p>
  );
}

/** The worked example, small enough to check by hand. */
export function Example({ study }: { study: Study }) {
  if (!study.example.length) return null;
  return (
    <div className="eg">
      <p className="tag">{P.exampleLabel}</p>
      <dl>{study.example.map((row) => <div key={row.label}><dt>{row.label}</dt><dd>{row.sum}</dd></div>)}</dl>
    </div>
  );
}

/** The checks, fixed before launch. With `targets` each shows its target; with `verdicts`, how it came out. */
export function Checks({ study, show = "names" }: { study: Study; show?: "names" | "targets" | "verdicts" }) {
  return (
    <div className={`prechecks ${show}`}>
      <p className="tag">{P.checksLabel}</p>
      <ul>{study.checks.map((c) => (
        <li key={c.name}><b>{c.name}</b>{show === "targets" && <span>{c.target}</span>}{show === "verdicts" && <Chip kind={chipKind(c.verdict)}>{c.said}</Chip>}</li>
      ))}</ul>
    </div>
  );
}

/** The question the lab derived, with its worked example. */
export function QuestionCard({ study, children }: { study: Study; children?: ReactNode }) {
  return (
    <div className="qcard">
      <p className="tag">{P.questionLabel}</p>
      <p className="qcard-q">{study.question}</p>
      {children}
    </div>
  );
}

export const Constant = ({ study }: { study: Study }) => (
  <p className="constant"><span className="tag">{P.constantLabel}</span>{study.constant.map((c) => <span key={c} className="constant-item"><Icon name="check" />{c}</span>)}</p>
);

/** One input feeding two methods, and what both keep the same. */
export function Methods({ study, on = () => true }: { study: Study; on?: (step: number) => boolean }) {
  if (!study.methods.length) return null;
  return (
    <div className="methods">
      <p className="methods-in" data-on={on(0)}><Icon name="privacy" /><span>{P.input}</span></p>
      <ul className="methods-pair" data-on={on(1)}>
        {study.methods.map((m) => <li key={m.id}><b className="methods-id">{m.id}</b><div><strong>{m.name}</strong><p>{m.says}</p></div></li>)}
      </ul>
      <div data-on={on(2)}><Constant study={study} /></div>
    </div>
  );
}

/** What the lab wrote between one run and the next. The shape never changes: saw, changed, because. */
export function Slip({ step }: { step: Step }) {
  return (
    <dl className="slip">
      {step.saw && <div><dt>{P.saw}</dt><dd>{step.saw}</dd></div>}
      <div><dt>{P.changed}</dt><dd>{step.changed}</dd></div>
      {step.because && <div><dt>{P.because}</dt><dd>{step.because}</dd></div>}
    </dl>
  );
}

export const Clock = ({ children }: { children: ReactNode }) => <span className="clock"><Icon name="clock" />{children}</span>;

/** One run: its number, its compute time drawn to scale, and the slip the lab wrote after it. */
export function RunItem({ run, study, head = true, slip = true, share = 1 }: { run: Run; study: Study; head?: boolean; slip?: boolean; share?: number }) {
  const longest = Math.max(...study.runs.map((r) => r.hours.to));
  return (
    <li className="run" data-last={run.last || undefined}>
      <p className="run-head" data-on={head}>
        <b>{fill(P.run, { n: run.n })}</b><Clock>{runHours(run)}</Clock>
        <span className="run-bar" aria-hidden="true"><i style={{ width: `${(run.hours.to / longest) * 100 * share}%` }} /></span>
      </p>
      <div className="run-slip" data-on={slip}><Slip step={run.step} /></div>
    </li>
  );
}

/** The result card. It leads with the number, then the target, then the verdict in one word. A result that fell short is drawn the same.
 *  `wide` puts the checks beside the number instead of under it. */
export function ResultCard({ study, checks = true, wide }: { study: Study; checks?: boolean; wide?: boolean }) {
  const r = study.result;
  return (
    <div className={`result ${wide ? "wide" : ""}`} data-verdict={r.verdict}>
      <p className="tag">{P.resultLabel}</p>
      <p className="result-number">{r.number}</p>
      <p className="result-measure">{r.measure}</p>
      <p className="result-target">{r.target}</p>
      <p className="result-word"><Chip kind={chipKind(r.verdict)}>{r.word}</Chip></p>
      {checks && <ul className="result-checks">{study.checks.map((c) => <li key={c.name}><span>{c.name}</span><Chip kind={chipKind(c.verdict)}>{c.said}</Chip></li>)}</ul>}
    </div>
  );
}

/** Every run and how long it took, with the one-line summary of the whole history. */
export const historyLine = (study: Study) => fill(P.historyLine, { runs: count(study.runs.length), hours: totalHours(study) });
export function History({ study, line = true }: { study: Study; line?: boolean }) {
  if (!study.runs.length) return null;
  return (
    <div className="history">
      <p className="tag">{P.history}</p>
      <ol>{study.runs.map((run) => <li key={run.n}><b>{fill(P.run, { n: run.n })}</b><span>{runHours(run)}</span></li>)}</ol>
      {line && <p className="history-line">{historyLine(study)}</p>}
    </div>
  );
}
