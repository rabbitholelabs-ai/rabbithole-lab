// /digs: "Your digs". The account's private runs from the research API (started here, or by an agent with one of its
// keys), then any earlier labs saved to this browser. Listing never creates an account: with no guest session there
// is nothing to list, and the page says so in one sentence with the way to start.
import { useEffect, useState } from "react";
import type { RunListItem } from "../../../../packages/contracts/src/index.ts";
import { api, ApiFailure } from "../api/client";
import { isActive, OUTCOME_TEXT, STATUS_LABEL } from "../api/runlogic";
import { loadMine, type Run, supabase } from "../api/supabase";
import { Working } from "../app/Working";
import { DIGS, labStatus } from "../content/copy.app";
import { A } from "../nav";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../app/app.css";
import "../styles/digs.css";

const REACH = "Could not reach Rabbithole. Check your connection and try again.";
const VIA: Record<string, string> = { web: "Web", api: "API", sdk: "SDK", mcp: "MCP" };
const label = (r: RunListItem) => isActive(r.status) ? STATUS_LABEL[r.status] : r.research_outcome && r.status === "completed" ? OUTCOME_TEXT[r.research_outcome] : STATUS_LABEL[r.status];

type Lists = { runs: RunListItem[]; labs: Run[]; trouble: string };

export function Digs() {
  const [lists, setLists] = useState<Lists | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let off = false;
    setLists(null);
    (async () => {
      let runs: RunListItem[] = [], trouble = "";
      // Only an existing guest session is used: listing runs never creates an account.
      const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
      if (data.session) {
        // A refused session reads as a connection problem here: this page only reads, and never starts a session.
        try { runs = (await api.listRuns()).runs; } catch (e) { trouble = e instanceof Error && !(e instanceof ApiFailure && e.code === "unauthorized") ? e.message : REACH; }
      }
      const labs = await loadMine();
      if (!off) setLists({ runs, labs, trouble });
    })();
    return () => { off = true; };
  }, [attempt]);

  const empty = lists && !lists.runs.length && !lists.labs.length && !lists.trouble;
  return (
    <>
      <TopBar />
      <main id="main" className="page">
        <div className="read stack-6">
          <h1 className="title">{DIGS.title}</h1>
          {!lists && <Working>{DIGS.opening}</Working>}
          {empty && <div className="stack-4">
            <p className="lead">{DIGS.empty}</p>
            <p><A className="btn" href="/#goal">{DIGS.start}</A></p>
          </div>}
          {lists?.trouble && <div className="stack-3">
            <p className="problem" role="alert">{lists.trouble}</p>
            <p><button type="button" className="btn-quiet" onClick={() => setAttempt((n) => n + 1)}>Try again</button></p>
          </div>}
          {lists && lists.runs.length > 0 && <section className="stack-3" aria-label={DIGS.title}>
            <ul className="digs" id="runs">{lists.runs.map((r) => (
              <li key={r.run_id}>
                <A href={`/run/${encodeURIComponent(r.run_id)}`}>{r.question}</A>
                <p className="muted small"><span data-passed={r.research_outcome === "candidate_passed_checks" || undefined}>{label(r)}</span> · {VIA[r.client] ?? r.client}</p>
              </li>
            ))}</ul>
            <p className="muted small">{DIGS.note}</p>
          </section>}
          {lists && lists.labs.length > 0 && <section className="stack-3" aria-labelledby="earlier">
            <h2 id="earlier" className="sub">{DIGS.earlier}</h2>
            <ul className="digs">{lists.labs.map((r) => (
              <li key={r.id}>
                <A href={`/lab/${encodeURIComponent(r.id)}`}>{r.question}</A>
                <p className="muted small">{labStatus(r)}</p>
              </li>
            ))}</ul>
            <p className="muted small">{DIGS.earlierNote}</p>
          </section>}
        </div>
      </main>
      <Footer />
    </>
  );
}
