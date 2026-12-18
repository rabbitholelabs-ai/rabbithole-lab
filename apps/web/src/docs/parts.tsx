// The pieces the investigation and the reports share: the worked example, the checks, the two methods, the runs with
// what the lab saw, changed and why, the result and the run history. Drawn as plain rows and lines, so one study reads
// the same wherever it appears. Every fact comes from the study (content/study.ts).
import { SAYS } from "../content/copy.docs";
import { fill, PARTS } from "../content/study-markdown";
import { type Run, runHours, type Study, totalHours, type Verdict } from "../content/study";
import { word } from "./words";

/** How a verdict is drawn: a result that is unclear reads like an unknown, as the old chips had it. */
const tone = (verdict: Verdict) => (verdict === "unclear" ? "unknown" : verdict);

/** A small label over a group: at most one per group. */
export const Label = ({ children }: { children: string }) => <p className="doc-label">{children}</p>;

/** The worked example, small enough to check by hand. */
export function Example({ study }: { study: Study }) {
  if (!study.example.length) return null;
  return (
    <div className="doc-group">
      <Label>{PARTS.exampleLabel}</Label>
      <dl className="rows">
        {study.example.map((row) => <div key={row.label}><dt>{row.label}</dt><dd className="mono">{row.sum}</dd></div>)}
      </dl>
    </div>
  );
}

/** The checks fixed before launch: by name, with the target each must meet, or with how each came out. */
export function Checks({ study, show = "names" }: { study: Study; show?: "names" | "targets" | "verdicts" }) {
  if (!study.checks.length) return null;
  if (show === "names") {
    return (
      <div className="doc-group">
        <Label>{PARTS.checksLabel}</Label>
        <ul className="doc-list">{study.checks.map((c) => <li key={c.name}>{c.name}</li>)}</ul>
      </div>
    );
  }
  return (
    <div className="doc-group">
      {show === "targets" && <Label>{PARTS.checksLabel}</Label>}
      <dl className="rows">
        {study.checks.map((c) => (
          <div key={c.name}>
            <dt>{c.name}</dt>
            {show === "targets" ? <dd>{c.target}</dd> : <dd className="doc-verdict" data-verdict={tone(c.verdict)}>{c.said}</dd>}
          </div>
        ))}
      </dl>
    </div>
  );
}

/** One encrypted input feeding two methods, and what both keep the same. `input` names the input first. */
export function Methods({ study, input = false }: { study: Study; input?: boolean }) {
  if (!study.methods.length) return null;
  return (
    <div className="doc-group">
      {input && <p>{SAYS.input}</p>}
      <dl className="rows">
        {study.methods.map((m) => <div key={m.id}><dt>{m.id}. {m.name}</dt><dd>{m.says}</dd></div>)}
      </dl>
      {study.constant.length > 0 && <p className="doc-small"><span className="muted">{PARTS.constantLabel}: </span>{study.constant.join("; ")}.</p>}
    </div>
  );
}

/** What the lab wrote after one run. The shape never changes: saw, changed, because, each only if recorded. */
function Slip({ run }: { run: Run }) {
  const { saw, changed, because } = run.step;
  return (
    <dl className="rows">
      {saw && <div><dt>{PARTS.saw}</dt><dd>{saw}</dd></div>}
      <div><dt>{PARTS.changed}</dt><dd>{changed}</dd></div>
      {because && <div><dt>{PARTS.because}</dt><dd>{because}</dd></div>}
    </dl>
  );
}

/** Every run, its compute time and the slip the lab wrote after it, then the lab stopping. */
export function Runs({ study, level = 3 }: { study: Study; level?: 3 | 4 }) {
  if (!study.runs.length) return null;
  const H = level === 3 ? "h3" : "h4";
  return (
    <div className="doc-group">
      <ol className="doc-runs">
        {study.runs.map((run) => (
          <li key={run.n} className="doc-run">
            <H className="doc-run-head"><span>{fill(PARTS.run, { n: run.n })}</span><span className="mono muted">{runHours(run)}</span></H>
            <Slip run={run} />
          </li>
        ))}
      </ol>
      <p>{SAYS.stops}</p>
    </div>
  );
}

/** "One launch, three runs, 19 to 20 hours of compute. No new prompts, no manual restarts." */
export const historyLine = (study: Study) => fill(PARTS.historyLine, { runs: word(study.runs.length), hours: totalHours(study) });

/** Every run and how long it took, and, with `line`, the whole history in one sentence. */
export function History({ study, line = true, label = true }: { study: Study; line?: boolean; label?: boolean }) {
  if (!study.runs.length) return null;
  return (
    <div className="doc-group">
      {label && <Label>{PARTS.history}</Label>}
      <dl className="rows">
        {study.runs.map((run) => <div key={run.n}><dt>{fill(PARTS.run, { n: run.n })}</dt><dd className="mono">{runHours(run)}</dd></div>)}
      </dl>
      {line && <p>{historyLine(study)}</p>}
    </div>
  );
}

/** The result: the number first, then what it measures, the target and the verdict in a word. A result that fell
    short is drawn the same way. With `checks`, each check and how it came out follows. */
export function Result({ study, checks = false }: { study: Study; checks?: boolean }) {
  const r = study.result;
  return (
    <div className="doc-result">
      <p className="doc-label">{SAYS.resultLabel}</p>
      <p className="doc-result-number">{r.number}</p>
      <p className="doc-result-measure">{r.measure}</p>
      <p className="doc-small muted">{r.target}</p>
      <p className="doc-verdict" data-verdict={tone(r.verdict)}>{r.word}</p>
      {checks && <Checks study={study} show="verdicts" />}
    </div>
  );
}
