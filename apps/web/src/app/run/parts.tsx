// The small parts of the run page: a citation, a verdict word, a download, saving one idea, the closest earlier work
// and a proposed test. Ported from the old src/RunPage.tsx with their words unchanged.
import { useState } from "react";
import type { Candidate, ProposedTest, Report } from "../../../../../packages/contracts/src/index.ts";
import { candidateNote, MARK, priorComparison } from "../../api/runlogic";
import { save } from "../../lib/save";

export const when = (s: string) => new Date(s).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export function Cite({ id, report }: { id: string | null | undefined; report: Report }) {
  const s = report.sources.find((x) => x.id === id);
  if (!s) return <span className="muted">none located</span>;
  return <a className="cite mono" href={`#src-${s.id}`} title={s.title}>{s.id}</a>;
}

/** A review result as a word: pass, fail or unknown. */
export function Verdict({ result }: { result: "pass" | "fail" | "unknown" }) {
  return <span className="verdict" data-result={result}>{MARK[result].word}</span>;
}

export function Download({ name, type, body, children }: { name: string; type: string; body: () => string; children: string }) {
  return <button type="button" className="btn-quiet" onClick={() => save(name, type, body())}>{children}</button>;
}

export function IdeaActions({ candidate, report }: { candidate: Candidate; report: Report }) {
  const [message, setMessage] = useState("");
  const note = () => candidateNote(candidate, report);
  async function copy() {
    const fallback = "Use Download idea to save this note.";
    if (!navigator.clipboard?.writeText) {
      setMessage(fallback);
      return;
    }
    try {
      await navigator.clipboard.writeText(note());
      setMessage("Idea copied.");
    } catch {
      setMessage(fallback);
    }
  }
  return (
    <div className="actions" role="group" aria-label={`Save ${candidate.name}`}>
      <button type="button" className="btn-quiet" onClick={copy}>Copy idea</button>
      <Download name={`rabbithole-${report.run_id}-${candidate.id}.txt`} type="text/plain;charset=utf-8" body={note}>Download idea</Download>
      <span className="muted" role="status">{message}</span>
    </div>
  );
}

export function PriorWork({ candidate, report }: { candidate: Candidate; report: Report }) {
  const { source, access, finding, difference } = priorComparison(candidate, report);
  if (!source) return <p className="muted">{candidate.status === "unassessed"
    ? "This idea did not reach prior-work review."
    : "The review did not link a closest source for this idea."}</p>;

  return (
    <dl className="rows">
      <div>
        <dt>Closest earlier work</dt>
        <dd className="stack-1">
          <p><a href={source.url} target="_blank" rel="noreferrer">{source.title}{source.year && ` (${source.year})`}</a></p>
          <p className="muted small">{access}</p>
          {finding && <p>{finding}</p>}
        </dd>
      </div>
      <div>
        <dt>What this adds</dt>
        <dd>{difference || (source.access === "metadata"
          ? "The lab only inspected the citation details. The difference still needs checking."
          : "The review did not record a specific difference.")}</dd>
      </div>
    </dl>
  );
}

export function TestBody({ t, report }: { t: ProposedTest; report: Report }) {
  const items = (xs: string[], none: string) => xs.length ? <ul className="plain">{xs.map((x) => <li key={x}>{x}</li>)}</ul> : <span className="muted">{none}</span>;
  return (
    <div className="stack-3">
      <p>{t.summary}</p>
      <dl className="rows">
        <div><dt>Compared against</dt><dd>{t.baseline ?? <span className="muted">Not specified</span>}</dd></div>
        <div><dt>What to measure</dt><dd>{items(t.measurements, "Not specified")}</dd></div>
        <div><dt>Confounds to rule out</dt><dd>{items(t.confounds, "None listed")}</dd></div>
        <div><dt>How to prove it wrong</dt><dd>{t.falsification ?? <span className="muted">Not specified</span>}</dd></div>
        {t.missing.length > 0 && <div><dt>Could not be specified</dt><dd>{items(t.missing, "")}</dd></div>}
        {t.datasets.length > 0 && <div><dt>Possible open data</dt><dd className="cites">{t.datasets.map((d) => <Cite key={d} id={d} report={report} />)}</dd></div>}
      </dl>
      <details className="more"><summary>Full setup</summary><p>{t.setup}</p></details>
    </div>
  );
}
