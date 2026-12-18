// The back of the report: coverage, usage, why it stopped, limitations, the sources cited and how the strategy changed.
// Then the activity of the run, which shows before any report exists too. Ported from the old src/RunPage.tsx.
import type { Report, RunEvent, RunView, UsageSnapshot } from "../../../../../packages/contracts/src/index.ts";
import { elapsed, failedSearches, money, shownLimitations, SOURCE_LABEL, stopReasonText } from "../../api/runlogic";

const provider = (p: string) => (p === "datacite" ? "DataCite" : SOURCE_LABEL[p as keyof typeof SOURCE_LABEL] ?? p);

export function Facts({ report, run, usage, sample }: { report: Report; run: RunView; usage: UsageSnapshot; sample: boolean }) {
  const failed = failedSearches(report);
  // The sample has no usage: its lab was never metered.
  return (
    <section className="stack-6" aria-label={sample ? "Coverage, limitations and stop reason" : "Coverage, usage, limitations and stop reason"}>
      <div className="stack-3">
        <h2 className="title">Coverage</h2>
        <p>Evidence depth: <b>Abstracts</b>. {report.coverage.sources_inspected} sources inspected.</p>
        <div className="table-wrap">
          <table className="numbers">
            <thead><tr><th scope="col">Source</th><th scope="col">Searches</th><th scope="col">Failed</th><th scope="col">Results</th></tr></thead>
            <tbody>{report.coverage.providers.map((p) => <tr key={p.provider}><th scope="row">{provider(p.provider)}</th><td>{p.searches}</td><td data-bad={p.failed > 0 || undefined}>{p.failed}</td><td>{p.results}</td></tr>)}</tbody>
          </table>
        </div>
        {failed.length ? <>
          <h3 className="sub">Failed searches</h3>
          <ul className="plain">{failed.map((q) => <li key={q.at + q.query}>{q.provider}: “{q.query}”</li>)}</ul>
          <p className="muted">A failed search is different from a search that found nothing. Coverage is narrower than planned.</p>
        </> : <p className="muted">No searches failed.</p>}
        <details className="more"><summary>All {report.coverage.queries.length} queries</summary>
          <ul className="queries" tabIndex={0} aria-label="Search queries">{report.coverage.queries.map((q) => <li key={q.at + q.query + q.provider}><span className="muted">{q.provider}</span> <span>{q.query}</span> <span className="mono muted">{q.ok ? `${q.results} results` : "failed"}</span></li>)}</ul>
        </details>
      </div>
      {!sample && <div className="stack-3">
        <h2 className="title">Usage</h2>
        <p><span className="mono big">{money(usage.estimated_cost_usd)}</span> estimated, of a {money(run.limits.max_cost_usd)} cap</p>
        <p className="muted">An estimate from price table {usage.price_version}, {usage.reconciliation === "settled" ? "settled" : "still being reconciled"}. {Number(usage.reserved_cost_usd) > 0 && `${money(usage.reserved_cost_usd)} is reserved for calls whose final cost is not known yet.`}</p>
        <dl className="rows">
          <div><dt>Model calls</dt><dd className="mono">{usage.model_calls}</dd></div>
          <div><dt>Searches</dt><dd className="mono">{usage.searches}</dd></div>
          <div><dt>Tokens</dt><dd className="mono">{Math.round((usage.input_tokens + usage.output_tokens) / 1000)}k</dd></div>
        </dl>
      </div>}
      <div className="stack-3">
        <h2 className="title">Why it stopped</h2>
        <p>{stopReasonText(report.execution.stop_reason, report.execution.status)}</p>
        <p className="muted">{report.execution.completeness === "full" ? "Full report: the requested, bounded assessment finished. That does not mean the literature search was exhaustive." : report.execution.completeness === "partial" ? "Partial report: what the dig had established before it stopped." : "No report."} {report.execution.cycles_run} {report.execution.cycles_run === 1 ? "cycle" : "cycles"} ran.</p>
      </div>
      <div className="stack-3">
        <h2 className="title">Limitations</h2>
        <ul className="plain">{shownLimitations(report.limitations).map((l) => <li key={l}>{l}</li>)}</ul>
      </div>
    </section>
  );
}

export function Sources({ report }: { report: Report }) {
  return (
    <section className="stack-3" aria-labelledby="rp-src">
      <h2 id="rp-src" className="title">Sources cited</h2>
      <ol className="sources">{report.sources.map((s) => (
        <li key={s.id} id={`src-${s.id}`}>
          <span className="mono muted">{s.id}</span>
          <span className="stack-1">
            <span className="src-title"><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>{s.year && ` (${s.year})`}</span>
            <span className="muted small">{provider(s.provider)}, {s.kind}, {s.access === "full_text" ? "full text" : s.access} inspected</span>
          </span>
        </li>
      ))}</ol>
    </section>
  );
}

export function History({ report }: { report: Report }) {
  return (
    <details className="more">
      <summary>How the strategy changed ({report.strategy_history.length} {report.strategy_history.length === 1 ? "version" : "versions"})</summary>
      <div className="stack-4">
        <p>The lab revised its research strategy within fixed review criteria: it could change its team, queries and rules, never the checks above.</p>
        {report.strategy_history.map((v) => (
          <div key={v.version} className="stack-3">
            <h3 className="sub">Version {v.version}</h3>
            {v.reason && <p>{v.reason}</p>}
            <ul className="rows">{v.team.map((t) => <li key={t.title}><span>{t.title}</span><span className="stack-1"><span>{SOURCE_LABEL[t.source]}: “{t.query}”</span><span className="muted">{t.brief}</span></span></li>)}</ul>
            {v.lessons.length > 0 && <>
              <h4>What the lab learned</h4>
              <ul className="plain">{v.lessons.map((l) => <li key={l}>{l}</li>)}</ul>
              <p className="muted">Later candidates were proposed with these lessons in hand; that does not show the lessons caused their outcomes.</p>
            </>}
          </div>
        ))}
      </div>
    </details>
  );
}

export function Activity({ events, start, active }: { events: RunEvent[]; start: string; active: boolean }) {
  return (
    <details className="more" open={active}>
      <summary>Activity ({events.length} events)</summary>
      {events.length
        ? <ol className="feed" tabIndex={0} aria-label="Activity, newest first">{[...events].reverse().map((e) => (
          <li key={e.id}>
            <time className="mono muted" dateTime={e.at}>+{elapsed(start, e.at)}</time>
            <span>{e.message} <span className="muted">{e.phase === "finished" ? "finished" : `${e.phase}, cycle ${e.cycle}`}</span></span>
          </li>
        ))}</ol>
        : <p className="muted">No activity yet.</p>}
    </details>
  );
}
