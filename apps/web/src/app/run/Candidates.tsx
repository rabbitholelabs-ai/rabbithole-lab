// The candidates: each idea as a plain section under a hairline, its verdict as a word, the survivors' names in orange.
// A candidate that passed review is open; the rest show the check they fell on and keep their full review folded.
import type { Candidate, Report } from "../../../../../packages/contracts/src/index.ts";
import { CANDIDATE_STATUS, candidateGroups, tally } from "../../api/runlogic";
import { Cite, IdeaActions, PriorWork, TestBody, Verdict } from "./parts";

function CandidateSection({ c, report, open, focused }: { c: Candidate; report: Report; open: boolean; focused: boolean }) {
  const crit = new Map(report.review_contract.criteria.map((k) => [k.id, k]));
  const t = tally(c), rec = c.id === report.assessment.recommended_candidate_id;
  const firstBad = c.review.find((x) => x.result === "fail") ?? c.review.find((x) => x.result === "unknown");
  const body = (
    <div className="stack-4">
      <p>{c.rationale}</p>
      {c.mechanism && <p><b>Proposed mechanism.</b> {c.mechanism}</p>}
      {c.review.length > 0 ? (
        <ul className="review" aria-label={`Review of ${c.name}`}>
          {c.review.map((x) => (
            <li key={x.criterion_id}>
              <Verdict result={x.result} />
              <div className="stack-1">
                <p><b>{crit.get(x.criterion_id)?.name ?? x.criterion_id}</b> <span className="mono muted">{x.criterion_id}</span></p>
                <p>{x.note} {x.evidence.map((l) => <Cite key={l.source_id + l.stance} id={l.source_id} report={report} />)}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="muted">Not reviewed: the dig stopped before this candidate was reviewed.</p>}
      {!focused && <PriorWork candidate={c} report={report} />}
      {c.counterevidence.length > 0 && <div className="stack-2"><h4>Counterevidence and open questions</h4><ul className="plain">{c.counterevidence.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      {c.supporting.length > 0 && <details className="more"><summary>Evidence linked to this candidate ({c.supporting.length})</summary><ul className="plain">{c.supporting.map((l) => <li key={l.source_id + l.reason}><Cite id={l.source_id} report={report} /> <em>{l.stance}</em> {l.reason}</li>)}</ul></details>}
      {c.proposed_test && !rec && <details className="more"><summary>Its proposed test</summary><TestBody t={c.proposed_test} report={report} /></details>}
      {!focused && <IdeaActions candidate={c} report={report} />}
    </div>
  );
  return (
    <article className="cand stack-3" id={`cand-${c.id}`} data-status={c.status}>
      <header className="stack-2">
        <p className="cand-meta"><span className="mono muted">{c.id}</span><span className="cand-word">{CANDIDATE_STATUS[c.status]}</span>{rec && <span className="cand-word">Recommended to test</span>}</p>
        <h3 className="serif cand-name">{c.name}</h3>
        <p className="hyp">{c.hypothesis}</p>
        {c.review.length > 0 && <p className="mono muted">{t.pass} pass{t.fail > 0 && `, ${t.fail} fail`}{t.unknown > 0 && `, ${t.unknown} unknown`}</p>}
      </header>
      {open ? body : <>
        {firstBad && <p className="fell"><Verdict result={firstBad.result} /> <span><b>{crit.get(firstBad.criterion_id)?.name}:</b> {firstBad.note}</span></p>}
        <details className="more"><summary>Full review of {c.name}</summary>{body}</details>
      </>}
    </article>
  );
}

export function Candidates({ report, focus }: { report: Report; focus: Candidate | null }) {
  return (
    <section className="stack-5" aria-labelledby="rp-cands">
      <div className="stack-3">
        <h2 id="rp-cands" className="title">Candidates</h2>
        <p>{report.candidates.length} competing hypotheses across {report.execution.cycles_run} {report.execution.cycles_run === 1 ? "cycle" : "cycles"}, each checked against criteria fixed before any idea was reviewed. Passing means it cleared these AI review checks against the abstracts inspected in this run. It is not proof, and not a claim that nobody has had the idea.</p>
      </div>
      <ol className="rows criteria">{report.review_contract.criteria.map((k) => <li key={k.id}><span className="mono">{k.id}</span><span><b>{k.name}</b> {k.question}</span></li>)}</ol>
      <p className="muted small"><Verdict result="pass" /> passed the check. <Verdict result="fail" /> failed it. <Verdict result="unknown" /> could not be assessed, never counted as a pass.</p>
      {candidateGroups(report).map((g) => (
        <div key={g.key} className="stack-4">
          <h3 className="muted group-title">{g.title}</h3>
          {g.items.map((c) => <CandidateSection key={c.id} c={c} report={report} open={c.status === "passed_checks"} focused={focus?.id === c.id} />)}
        </div>
      ))}
    </section>
  );
}
