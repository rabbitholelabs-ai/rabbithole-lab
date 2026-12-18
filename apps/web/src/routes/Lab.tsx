// /lab/<id>: an earlier lab as a plain read-only record, so the `/?dig=<id>` links the old lab view handed out keep
// opening something. Its question, its status in words, its finding and what each agent found, as rows. Loaded once.
// Legacy labs speak their own vocabulary (survived, exhausted): it is not mapped onto a v1 run's four facts.
import { useEffect, useState } from "react";
import { checkName, failName, type Finding, loadNodes, loadRun, type Node, type Run } from "../api/supabase";
import { Working } from "../app/Working";
import { useAwake } from "../lib/hooks";
import { LAB, labStatus } from "../content/copy.app";
import { A, go } from "../nav";
import { Footer } from "../ui/Footer";
import { NotFound } from "../ui/NotFound";
import { TopBar } from "../ui/TopBar";
import "../app/app.css";
import "../styles/digs.css";

type State = { run: Run; nodes: Node[] } | "missing" | "down" | null;

// What each finished agent found, in the old activity's words (src/Telemetry.tsx).
const said = (n: Node): string | null =>
  n.role === "explorer" && n.output?.gap ? n.output.gap
  : n.role === "synthesizer" && n.output?.candidates ? `Proposed ${n.output.candidates.map((c) => c.name).join(", ")}.`
  : n.role === "skeptic" && n.output?.checks ? (n.status === "killed" ? `Failed: ${n.output.checks.filter((c) => !c.pass).map((c) => failName(c.name)).join(", ") || "could not be checked"}.` : "Passed every check.")
  : n.role === "learner" && n.output?.lessons ? `New rule: ${n.output.lessons[0]}`
  : n.output?.error ?? null;
const clock = (t: number) => { const s = Math.max(0, Math.round(t / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`; };
// Different searches find the same paper, so count each one once.
const papers = (nodes: Node[]) => new Set(nodes.flatMap((n) => (n.role === "tool" && n.title !== "DataCite" ? n.output?.papers ?? [] : []).map((p) => p.url))).size;

export function Lab({ id }: { id: string }) {
  const [state, setState] = useState<State>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let off = false;
    setState(null);
    Promise.all([loadRun(id), loadNodes(id)])
      .then(([run, nodes]) => { if (!off) setState(run ? { run, nodes } : "missing"); })
      .catch(() => { if (!off) setState("down"); });
    return () => { off = true; };
  }, [id, attempt]);
  const name = state && typeof state === "object" ? state.run.lab?.name : undefined;
  useEffect(() => { if (name) document.title = `${name} | Rabbithole`; }, [name]);

  if (state === "missing") return <NotFound what="lab" />;
  return (
    <>
      <TopBar />
      <main className="page">
        <div className="read stack-6">
          {state === null && <Working as="h1" announce>{LAB.opening}</Working>}
          {state === "down" && <div className="stack-4">
            <h1 className="title">{LAB.down}</h1>
            <p className="problem" role="alert">{LAB.downWhy}</p>
            <p className="ways"><button type="button" className="btn-quiet" onClick={() => setAttempt((n) => n + 1)}>{LAB.again}</button><button type="button" className="textbtn muted" onClick={() => go("/")}>{LAB.surface}</button></p>
          </div>}
          {state && typeof state === "object" && <Record run={state.run} nodes={state.nodes} />}
        </div>
      </main>
      <Footer />
    </>
  );
}

/** The time now, once a second while `live` and the tab is in front, so a running lab's clock moves. */
function useNow(live: boolean) {
  const awake = useAwake();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live || !awake) return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [live, awake]);
  return now;
}

function Record({ run, nodes }: { run: Run; nodes: Node[] }) {
  // The old lab's stats, in its order: the clock, then cycle, agents, searches, papers and tokens (src/Telemetry.tsx).
  const live = run.status === "running";
  const now = useNow(live);
  const lab = run.lab;
  const version = Math.max(1, ...nodes.filter((n) => n.role === "learner" && n.status === "done").map((n) => n.round + 1));
  const agents = nodes.filter((n) => n.role !== "tool").length;
  const found = nodes.filter((n) => n.finished_at && said(n)).sort((a, b) => Date.parse(b.finished_at!) - Date.parse(a.finished_at!)).slice(0, 30);
  return (
    <>
      <header className="stack-3">
        <p className="muted small">{lab?.name ?? "Designing a lab"}, version {version}</p>
        <h1 className="title">{run.question}</h1>
        <p className="lab-status" data-status={run.status}>{labStatus(run)}</p>
        {lab?.mission && <p className="lead">{lab.mission}</p>}
      </header>
      <dl className="rows">
        <div><dt>{live ? "Running for" : "Finished in"}</dt><dd className="mono">{clock((run.finished_at ? Date.parse(run.finished_at) : now) - Date.parse(run.started_at ?? run.created_at))}</dd></div>
        <div><dt>Cycle</dt><dd className="mono">{version} of {run.max_cycles}</dd></div>
        <div><dt>Agents</dt><dd className="mono">{agents}</dd></div>
        <div><dt>Searches</dt><dd className="mono">{nodes.filter((n) => n.role === "tool").length}</dd></div>
        <div><dt>Papers found</dt><dd className="mono">{papers(nodes)}</dd></div>
        <div><dt>Tokens</dt><dd className="mono">{run.tokens > 999 ? `${Math.round(run.tokens / 1000)}k` : run.tokens}</dd></div>
      </dl>
      {run.status === "draft" && lab && <section className="stack-3">
        <h2 className="sub">Your spec is ready</h2>
        <p>This is the whole lab: what it looks for, who is on the team and what counts as a pass.</p>
      </section>}
      {run.status === "failed" && !run.finding && (lab
        ? <p>{run.error ?? "The lab stopped early."}</p>
        : <section className="stack-3"><h2 className="sub">No lab for this one</h2>{run.error && <p>{run.error}</p>}<p><A className="link" href="/#goal">Start another</A></p></section>)}
      {run.finding && run.status !== "running" && <FindingRecord run={run} f={run.finding} />}
      {lab && <section className="stack-3">
        <h2 className="sub">Checks every idea must pass</h2>
        <ul className="rows">{lab.checks.map((c) => <li key={c.name}><span>{checkName(c.name)}</span><span>{c.question}</span></li>)}</ul>
      </section>}
      {found.length > 0 && <section className="stack-3">
        <h2 className="sub">What the agents found</h2>
        <ul className="rows">{found.map((n) => <li key={n.id}><span>{n.title}</span><span>{said(n)}</span></li>)}</ul>
      </section>}
      <p><A className="link" href="/digs">Your digs</A></p>
    </>
  );
}

function FindingRecord({ run, f }: { run: Run; f: Finding }) {
  const won = run.status === "survived";
  const checks = f.checks ?? [];
  return (
    <section className="stack-4" aria-label="Finding">
      <p className="lab-stamp" data-won={won || undefined}>{won ? `${f.tried && f.tried > 1 ? `${f.tried} ideas tried. ` : ""}This one passed all ${checks.length} AI review checks.` : "Nothing passed every check. This came closest."}</p>
      <div className="stack-2">
        <p className="muted small">Hypothesis</p>
        <h2 className="serif lab-claim">{f.claim.replace(/^we hypothesi[sz]e that /i, "").replace(/^./, (c) => c.toUpperCase())}</h2>
      </div>
      <p>{f.why}</p>
      <dl className="rows">
        {checks.map((c) => <div key={c.name}><dt>{checkName(c.name)}</dt><dd><span className="verdict" data-result={c.pass ? "pass" : "fail"}>{c.pass ? "pass" : "fail"}</span> {c.note}</dd></div>)}
        {f.evidence.length > 0 && <div><dt>Related papers</dt><dd><ul className="plain">{f.evidence.map((p) => <li key={p.url}><a href={p.url} target="_blank" rel="noreferrer">{p.title}{p.year && ` (${p.year})`}</a> {p.adds}</li>)}</ul></dd></div>}
        <div><dt>How to prove it wrong</dt><dd>{f.test}</dd></div>
        {!!f.datasets?.length && <div><dt>Open data to start from</dt><dd><ul className="plain">{f.datasets.map((p) => <li key={p.url}><a href={p.url} target="_blank" rel="noreferrer">{p.title}{p.year && ` (${p.year})`}</a></li>)}</ul></dd></div>}
        {f.closest && <div><dt>Closest existing work</dt><dd><a href={f.closest.url} target="_blank" rel="noreferrer">{f.closest.title}{f.closest.year && ` (${f.closest.year})`}</a> {f.closest.difference}</dd></div>}
        {!!f.rivals?.length && <div><dt>Other ideas it tried</dt><dd><ul className="plain">{f.rivals.map((r) => <li key={r.claim}>{r.name} {r.verdict === "survives" ? "passed too, but was less interesting to test." : r.failed?.length ? `failed: ${r.failed.map(failName).join(", ")}.` : "failed review."}</li>)}</ul></dd></div>}
      </dl>
      <p className="muted">{won ? `A hypothesis worth testing, not a proven result. The reviewer compared it with ${f.checked} paper abstracts, so search further before you build on it.` : "Research often ends here. Dig into the area again and the lab will try a different route."}</p>
    </section>
  );
}
