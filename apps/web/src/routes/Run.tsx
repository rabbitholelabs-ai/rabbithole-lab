// /run/<id>: the run page, read like a page of a lab notebook. The question is the title; the facts are rows; each
// candidate idea is a plain section with its verdict in words. Execution status, research outcome, report completeness
// and stop reason are four separate facts, and the page keeps them apart.
// `RunView` takes the props the old RunPage took, so the earworm sample can be drawn from fixtures elsewhere (`sample`).
import { type ReactNode, useEffect, useState } from "react";
import { renderReportMarkdown, type RunView as RunState } from "../../../../packages/contracts/src/index.ts";
import { focusCandidate, isActive, money, newCard, OUTCOME_TEXT, runTitle, soFar, STATUS_LABEL, statusDetail, stopReasonText, uncertainty, elapsed } from "../api/runlogic";
import { Candidates } from "../app/run/Candidates";
import { LaunchCard } from "../app/run/LaunchCard";
import { Download, IdeaActions, PriorWork, TestBody, when } from "../app/run/parts";
import { Activity, Facts, History, Sources } from "../app/run/Record";
import { Cancel, Steps } from "../app/run/Status";
import { useRun } from "../app/run/useRun";
import { useNow } from "../lib/hooks";
import { Working } from "../app/Working";
import { A, go } from "../nav";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../app/app.css";
import "../styles/run.css";

/** Where the sample report lives. Its "Copy link" hands out this address. */
const EARWORM_EXAMPLE_URL = "/library/earworms";
const CLIENT: Record<string, string> = { web: "on the web", api: "through the API", sdk: "through the SDK", mcp: "by an agent over MCP" };

export function Run({ id }: { id: string }) {
  return <RunView key={id} id={id} onNewRequest={(seed) => go("/start/request", { state: { card: newCard({ question: seed }) } })} />;
}

export function RunView({ id, onNewRequest, sample = false }: { id: string; onNewRequest?: (seed: string) => void; sample?: boolean }) {
  const { run: polled, report, usage, events, missing, noReport, trouble, source, kick } = useRun(id, sample);
  const [override, setOverride] = useState<RunState | null>(null);
  const [copied, setCopied] = useState("");
  useEffect(() => setOverride(null), [polled]);
  const run = override ?? polled;
  const fixture = !!source?.fixture;
  // "Running for" moves once a second while the dig runs and the tab is in front, not only when the page polls.
  const now = useNow(!!run && isActive(run.status));
  // The tab names the run by its question. The sample report is named by the page that shows it.
  const question = run?.question;
  useEffect(() => { if (!sample) document.title = runTitle({ question, missing }); }, [sample, question, missing]);

  const shell = (body: ReactNode) => (
    <>
      <TopBar />
      <main id="main" className="page run">{body}</main>
      <Footer />
    </>
  );

  if (missing) return shell(
    <div className="read stack-5">
      <div className="stack-3">
        <h1 className="title">This dig is private to the account that started it.</h1>
        <p className="lead">If you started it, open it in the browser you used, or through the API key of that account. Digs are never public.</p>
      </div>
      <p><A className="btn-quiet" href="/">Back to the homepage</A></p>
    </div>,
  );
  if (!run) return shell(
    <div className="read stack-4">
      {trouble ? <>
        <h1 className="title">Waiting to reconnect</h1>
        <p className="problem" role="alert">{trouble}</p>
        <p><button type="button" className="btn-quiet" onClick={kick}>Try again</button></p>
      </> : <Working as="h1" announce>Opening the dig</Working>}
    </div>,
  );

  const active = isActive(run.status);
  const link = sample ? new URL(EARWORM_EXAMPLE_URL, location.origin).href : run.links.web?.startsWith("http") ? run.links.web : `${location.origin}/run/${encodeURIComponent(run.run_id)}`;
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(sample ? "Sample report link copied." : "Link copied. Only this account can open it."); } catch { setCopied(link); } };
  const so = soFar(events);
  const focus = report ? focusCandidate(report) : null;
  const shownUsage = usage ?? report?.execution.usage_at_publication ?? run.usage;
  const unc = report ? uncertainty(report) : [];
  const start = run.started_at ?? run.created_at;
  const outcome = report?.assessment.outcome;

  return shell(
    <div className="stack-6">
      {/* 1. The question, its status and its phase */}
      <section className="read stack-4" aria-labelledby="rp-q">
        {sample && <p className="muted">Sample report adapted from the public earworm lab.</p>}
        {fixture && !sample && <p className="muted">Fixture data: a report derived from a legacy public demo lab, rendered without any network calls. Development only.</p>}
        <p className="muted small">{sample ? "Sample report" : <>Private dig<span className="sr">, </span> started {CLIENT[run.client] ?? `from ${run.client}`} on {when(run.created_at)}</>}</p>
        <h1 id="rp-q" className="title">{run.question}</h1>
        <p className="status" role="status" aria-live="polite"><b data-status={run.status}>{STATUS_LABEL[run.status]}</b> {statusDetail(run)}</p>
        <Steps run={run} events={events} />
        {/* The sample comes from a lab whose usage was never metered, so it shows no cost: only what was recorded. */}
        <dl className="rows">
          {!sample && <div><dt>Estimated cost</dt><dd><span className="mono">{money(shownUsage.estimated_cost_usd)}</span> of <span className="mono">{money(run.limits.max_cost_usd)}</span> cap</dd></div>}
          <div><dt>Searches</dt><dd className="mono">{shownUsage.searches}</dd></div>
          <div><dt>{active ? "Running for" : "Took"}</dt><dd className="mono">{elapsed(start, run.finished_at ?? new Date(now).toISOString())}</dd></div>
        </dl>
        <div className="actions">
          {active && source && <Cancel run={run} source={source} onDone={(r) => { setOverride(r); kick(); }} />}
          {report && <Download name={`rabbithole-${run.run_id}.json`} type="application/json" body={() => JSON.stringify(report, null, 2)}>Download JSON</Download>}
          {report && <Download name={`rabbithole-${run.run_id}.md`} type="text/markdown" body={() => renderReportMarkdown(report)}>Download Markdown</Download>}
          <button type="button" className="btn-quiet" onClick={copy}>Copy link</button>
          <span className="muted" role="status">{copied}</span>
        </div>
        {trouble && <p className="problem" role="status">{trouble}</p>}
      </section>

      {/* 2. The assessment, or the best partial result */}
      <section className="read stack-4 assess" aria-labelledby="rp-assess">
        <h2 id="rp-assess" className="sr">Assessment</h2>
        {report ? <>
          <p className="outcome" data-outcome={outcome}>{OUTCOME_TEXT[report.assessment.outcome]}{report.execution.completeness === "partial" && " (partial report)"}</p>
          {focus && <p className="serif claim">{focus.hypothesis}</p>}
          <p>{report.assessment.summary}</p>
          {focus && <PriorWork candidate={focus} report={report} />}
          <p><b>Next action.</b> {report.assessment.next_action}</p>
          {focus && <IdeaActions key={focus.id} candidate={focus} report={report} />}
          {report.question.interpreted !== report.question.original && <p className="muted">Interpreted as: “{report.question.interpreted}”</p>}
          {(report.question.in_scope.length > 0 || report.question.out_of_scope.length > 0) && <p className="muted">{report.question.in_scope.length > 0 && <>In scope: {report.question.in_scope.join("; ")}. </>}{report.question.out_of_scope.length > 0 && <>Out of scope: {report.question.out_of_scope.join("; ")}.</>}</p>}
        </> : active ? <>
          <p className="outcome">No assessment yet</p>
          <p>{run.summary ?? "The lab is working. The report appears here when the dig finishes."}</p>
          <section aria-label="So far"><dl className="rows">
            <div><dt>Searches</dt><dd><span className="mono">{so.searches}</span>{so.failed > 0 && <>, <span className="mono">{so.failed}</span> failed</>}</dd></div>
            <div><dt>Candidates proposed</dt><dd className="mono">{so.proposed}</dd></div>
            <div><dt>Reviewed</dt><dd><span className="mono">{so.reviewed}</span>, <span className="mono">{so.passed}</span> passed</dd></div>
            <div><dt>Strategy revisions</dt><dd className="mono">{so.revisions}</dd></div>
          </dl></section>
          <p className="muted">It runs in the background. You can close this tab; the dig stays under Your digs.</p>
        </> : <>
          <p className="outcome">{run.report_completeness === "none" || noReport ? "No report" : trouble ? "Waiting to reconnect" : "Loading the report"}</p>
          <p>{run.summary ?? stopReasonText(run.stop_reason, run.status)}</p>
          {run.stop_reason === "needs_clarification" && run.clarification && onNewRequest && <div className="stack-3">
            <h3 className="minor">The lab needs to know</h3>
            <ul className="plain">{run.clarification.questions.map((q) => <li key={q}>{q}</li>)}</ul>
            <p><button type="button" className="btn" onClick={() => onNewRequest(run.question)}>Write a clearer request</button></p>
          </div>}
        </>}
      </section>

      {report && <>
        {/* 3. Candidates */}
        <div className="read"><Candidates report={report} focus={focus} /></div>

        {/* 4. Proposed test, its launch, and unresolved uncertainty */}
        <section className="read stack-4" aria-labelledby="rp-test">
          <h2 id="rp-test" className="sub">Proposed test</h2>
          {focus?.proposed_test ? <>
            <p className="muted">For {focus.name} ({focus.id}).</p>
            <TestBody t={focus.proposed_test} report={report} />
            <LaunchCard runId={run.run_id} />
          </> : <p>No candidate passed review, so there is no recommended test. Each candidate's own proposal is in its full review above.</p>}
          {unc.length > 0 && <div className="stack-2"><h3 className="minor">Unresolved uncertainty</h3><ul className="plain">{unc.map((u) => <li key={u}>{u}</li>)}</ul></div>}
        </section>

        {/* 5. Coverage, usage, limitations, stop reason; the sources; how the strategy changed */}
        <div className="read"><Facts report={report} run={run} usage={shownUsage} sample={sample} /></div>
        <div className="read"><Sources report={report} /></div>
        <div className="read"><History report={report} /></div>
      </>}

      {/* 6. Activity */}
      <div className="read"><Activity events={events} start={start} active={active} /></div>

      {/* The sample was adapted from an earlier lab: it has a revision and a date, and no engine or contract of its own to name. */}
      <footer className="read stack-3 run-foot">
        {report && <p className="muted small">{sample ? <>Report revision {report.revision}, {when(report.generated_at)}.</> : <>Run {report.run_id}, report revision {report.revision}, {when(report.generated_at)}. {report.provenance.engine}, prompts {report.provenance.prompt_version}, review contract {report.provenance.contract_hash.slice(0, 12)}.</>}</p>}
        <p>{sample ? <A className="link" href="/">Back to the homepage</A> : <A className="link" href="/digs">Your digs</A>}</p>
      </footer>
    </div>,
  );
}
