import { lazy, StrictMode, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { checkName, countPapers, loadMine, loadNodes, loadRun, type Node, nudge, openLab, type Run, supabase } from "./data";
import { Home } from "./Home";
import { COPY } from "./home/copy";
import { YourRuns } from "./Runs";
import { type Card, cardFromPrepared, newCard } from "./runlogic";
import { screenCode } from "./screen-code";
import { ScreenGuard } from "./ScreenGuard";
import { moveFocus } from "./shell/focus";
import { type BarLink, inPage, TopBar, Working } from "./shell/TopBar";
import type { Draft } from "./Start";
import "./style.css";

// The homepage is all that most visitors open, so the screens past it are fetched when one is first on its way:
// the run report on its own, and the request card, the guided start and the lab view together (src/inside.ts).
// A screen whose code does not arrive is caught by its ScreenGuard, below.
const RunPage = lazy(() => screenCode(import("./RunPage")).then((m) => ({ default: m.RunPage })));
const inside = () => import("./inside");
const part = <K extends keyof Awaited<ReturnType<typeof inside>>>(name: K) => lazy(() => screenCode(inside()).then((m) => ({ default: m[name] })));
const RequestCard = part("RequestCard"), RequestDraft = part("RequestDraft"), RequestHelp = part("RequestHelp");
const Start = part("Start"), Spec = part("Spec"), Hole = part("Hole");
const Feed = part("Feed"), Stats = part("Stats"), Trace = part("Trace");

// index.html arrives with the homepage already drawn (src/static.tsx), and the live page takes its place in one step.
// What the visitor did to the drawing is read first, so it can be carried across: the goal they began typing, and the cursor.
const ROOT = document.getElementById("root")!;
const CARRIED = (() => {
  const box = ROOT.hasAttribute("data-static") ? ROOT.querySelector<HTMLTextAreaElement>("#topic") : null;
  return { text: box?.value ?? "", focused: box !== null && document.activeElement === box, start: box?.selectionStart ?? 0, end: box?.selectionEnd ?? 0 };
})();

const STATUS = { draft: "Spec ready", survived: "Idea passed lab review", exhausted: "No idea passed lab review", failed: "Stopped" };

// Mission control for one lab: telemetry, its spec, and what it has taught itself.
function LabPanel({ run, seen, version, note, onNew }: { run: Run; seen: Node[]; version: number; note: string; onNew: () => void }) {
  const [tab, setTab] = useState<"Activity" | "Spec" | "Playbook">("Activity");
  const lab = run.lab!;
  const lessons = seen.flatMap((n) => (n.role === "learner" && n.status === "done" && n.output?.lessons ? [{ n, list: n.output.lessons }] : []));
  return (
    <div className="lab">
      <h1>{lab.name}</h1>
      <p className="lede">{lab.mission}</p>
      <Stats run={run} seen={seen} version={version} />
      <div className="tabs" role="tablist">{(["Activity", "Spec", "Playbook"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}{t === "Playbook" && lessons.length > 0 && <span>{lessons.flatMap((l) => l.list).length}</span>}</button>)}</div>
      {tab === "Activity" && <Feed seen={seen} />}
      {tab === "Spec" && <><h2>Checks every idea must pass</h2><ul className="gates">{lab.checks.map((c) => <li key={c.name}><b>{checkName(c.name)}</b><span>{c.question}</span></li>)}</ul><h2>Team, version {version}</h2><ul className="gates">{lab.team.map((t) => <li key={t.title}><b>{t.title}</b><span>{t.brief}</span></li>)}</ul></>}
      {tab === "Playbook" && (lessons.length ? <><p className="team">Rules this lab wrote for itself after its ideas failed.</p><ul className="lessons">{lessons.flatMap(({ n, list }) => list.map((l) => <li key={l}><em>Version {n.round + 1}</em>{l}</li>))}</ul></> : <p className="team">{run.status === "running" ? "Empty so far. The lab writes a rule each time its ideas fail." : "Empty. An idea passed before the lab had to learn."}</p>)}
      <div className="ask-acts"><button className="sbtn" onClick={onNew}>Start another</button></div><p className="note" role="status">{note}</p>
    </div>
  );
}

const param = (k: string) => new URLSearchParams(location.search).get(k);
// Words the inner screens add around the existing ones.
const WORDS = {
  surface: "Back to the surface", dig: "Start a dig",
  request: "Your request", guided: "Guided start", lab: "Public lab", earlier: "Your earlier labs",
  openingRun: "Opening the run", openingRequest: "Opening your request", openingGuide: "Opening the guided start", openingLab: "Opening the lab",
  down: "Could not open the lab", downWhy: "The lab did not answer. Check your connection and try again.", again: "Try again",
};

const SITE = "Rabbithole";
// The tab says which screen is open. The report page names itself.
const TITLES = { request: `Your request | ${SITE}`, guided: `Guided start | ${SITE}`, lab: `Lab | ${SITE}` };

// The address says which screen is open, so Back and a reload land where the visitor was:
// ?dig=<id> a lab, ?run=<id> a run, ?ask=1 the request card (its draft rides in the history entry), ?start=<topic> the guided start.
type Entry = { card?: Card; labName?: string };
type Composing = { card: Card; labName?: string; key: number };
function route(): { dig: string | null; run: string | null; card: Composing | null; draft: Draft | null } {
  const dig = param("dig"), run = param("run"), inner = !dig && !run;
  const saved = (history.state ?? {}) as Entry;
  const card = inner && param("ask") !== null ? { card: saved.card ?? newCard(), labName: saved.labName, key: Date.now() } : null;
  const topic = (param("start") ?? "").trim().slice(0, 120);
  return { dig, run, card, draft: inner && !card && topic.length >= 3 ? { crumbs: [topic], writing: false } : null };
}
const LEGACY_MINE = "Saved to this browser. Anyone with a lab's link can view these labs.";

function App() {
  const [first] = useState(route);
  const [id, setId] = useState(first.dig);
  const [runId, setRunId] = useState(first.run); // a private research run
  const [card, setCard] = useState<Composing | null>(first.card); // the editable request
  const [run, setRun] = useState<Run | null>(null);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [mine, setMine] = useState<Run[]>([]);
  const [draft, setDraft] = useState<Draft | null>(first.draft);
  const [typed, setTyped] = useState({ text: CARRIED.text, note: "" }); // handed back to the homepage if the first question fails
  const [opening, setOpening] = useState(false);
  const [line, setLine] = useState<string | null>(null); // waiting for a free spot
  const [note, setNote] = useState("");
  const [missing, setMissing] = useState(false);
  const [fresh, setFresh] = useState(0);
  const [down, setDown] = useState(false); // the lab has not answered for a while
  const [retry, setRetry] = useState(0);

  // The drawing is gone as soon as the first live screen is in the document: say so, and give the cursor back.
  useLayoutEffect(() => {
    if (!ROOT.hasAttribute("data-static")) return;
    ROOT.removeAttribute("data-static");
    if (!CARRIED.focused) return;
    const box = ROOT.querySelector<HTMLTextAreaElement>("#topic");
    box?.focus({ preventScroll: true });
    box?.setSelectionRange(CARRIED.start, CARRIED.end);
  }, []);

  // The inner screens are asked for as soon as one is on its way: when the address names one, or at the visitor's first touch of the homepage.
  // This early fetch stays quiet if it fails: the screen deals with it when it opens, and nothing reloads under a visitor who is typing.
  const inner = Boolean(id || card || draft);
  useEffect(() => {
    const warm = () => { inside().catch(() => {}); };
    if (inner) { warm(); return; }
    addEventListener("pointerdown", warm, { once: true, passive: true });
    addEventListener("keydown", warm, { once: true });
    return () => { removeEventListener("pointerdown", warm); removeEventListener("keydown", warm); };
  }, [inner]);

  // Load a lab, then follow it live.
  useEffect(() => {
    let off = false;
    setNodes([]); setRun(null); setMissing(false); setDown(false);
    const pull = async (rid: string) => {
      const [r, n] = await Promise.all([loadRun(rid), loadNodes(rid)]);
      if (off) return;
      if (!r) return setMissing(true);
      setRun(r); setNodes(n);
      return r;
    };
    if (!id) return;
    let timer = 0, silentSince = 0;
    const tick = async () => {
      let again = true;
      const asked = Date.now();
      try { const r = await pull(id); again = r?.status === "running" || r?.status === "draft"; silentSince = 0; if (!off) setDown(false); }
      catch { silentSince ||= asked; if (!off && Date.now() - silentSince >= 6000) setDown(true); /* keep trying: a blip mends itself, six seconds of silence is said out loud */ }
      if (!off && again) timer = window.setTimeout(tick, 4000);
    };
    tick();
    const care = setInterval(() => { if (!document.hidden) nudge(); }, 45000);
    const ch = supabase.channel(`dig-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "nodes", filter: `run_id=eq.${id}` }, ({ new: n }) =>
        setNodes((all) => { const x = n as Node; return all.some((o) => o.id === x.id) ? all.map((o) => (o.id === x.id ? { ...o, ...x } : o)) : [...all, x]; }))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "runs", filter: `id=eq.${id}` }, ({ new: r }) => setRun((old) => { const x = r as Run; return { ...old, ...x, lab: x.lab ?? old?.lab ?? null, finding: x.finding ?? old?.finding ?? null }; })) // large unchanged columns can be missing from an update
      .subscribe();
    return () => { off = true; clearTimeout(timer); clearInterval(care); supabase.removeChannel(ch); };
  }, [id, retry]);

  useEffect(() => { loadMine().then(setMine); }, [id]);

  // Back and Forward land on the screen the address names.
  useEffect(() => {
    const back = () => { const r = route(); setId(r.dig); setRunId(r.run); setCard(r.card); setDraft(r.draft); if (r.draft) setFresh((f) => f + 1); };
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);

  const go = (next: string | null) => { history.pushState(null, "", next ? `?dig=${next}` : location.pathname); setId(next); setRunId(null); setCard(null); setNote(""); setDraft(null); setTyped({ text: "", note: "" }); setFresh((f) => f + 1); scrollTo(0, 0); };
  const goRun = (rid: string) => { history.pushState(null, "", `?run=${encodeURIComponent(rid)}`); setRunId(rid); setId(null); setCard(null); setDraft(null); scrollTo(0, 0); };
  // The guided start is one history entry and its draft takes its place; from anywhere else the request is a new entry.
  // A request the guided start drafted opens with the keyboard on its title, once the title is drawn. One written by
  // hand opens on its question, which the card focuses itself (src/Request.tsx).
  const toTitle = useRef(false);
  const compose = (c: Card, labName?: string) => {
    toTitle.current = c.origin === "guided" && Boolean(c.question);
    const entry: Entry = { card: c, labName };
    if (param("start") !== null || param("ask") !== null) history.replaceState(entry, "", "?ask=1"); else history.pushState(entry, "", "?ask=1");
    setId(null); setRunId(null); setDraft(null); setCard({ card: c, labName, key: Date.now() }); scrollTo(0, 0);
  };
  const direct = (seed = "") => compose(newCard({ question: seed }));
  const open = async () => {
    const rid = run!.id;
    setOpening(true); if (line !== rid) setNote("");
    try { await openLab(rid); setLine(null); const r = await loadRun(rid).catch(() => null); if (r) setRun((old) => (old?.id === rid ? r : old)); }
    catch (e) {
      const m = (e as Error).message, full = m.startsWith("Ten labs");
      setLine(full ? rid : null);
      setNote(full ? "Ten labs are digging right now. Keep this page open and yours will start when a spot frees up, or watch one below." : m);
    } finally { setOpening(false); }
  };
  const share = async () => {
    try { await navigator.clipboard.writeText(`${location.origin}/?dig=${run!.id}`); setNote("Link copied."); } catch { setNote(`${location.origin}/?dig=${run!.id}`); }
  };

  const seen = nodes, finished = run?.status !== "running";
  const agents = seen.filter((n) => n.role !== "tool").length;
  const version = Math.max(1, ...seen.filter((n) => n.role === "learner" && n.status === "done").map((n) => n.round + 1));
  const papers = countPapers(seen);
  const spec = id && run?.status === "draft";
  useEffect(() => {
    if (!spec || line !== id) return;
    const t = setInterval(open, 10000);
    return () => clearInterval(t);
  }, [spec, line, id]);

  // The visitor's own saved labs. The homepage shows three.
  const list = (title: string, runs: Run[], fine?: string) => runs.length > 0 && <div className="field">
    <h2>{title}</h2>
    <ul>{(id ? runs : runs.slice(0, 3)).map((r) => (
      <li key={r.id}>
        <button className={r.id === id ? "on" : ""} onClick={() => go(r.id)}>
          <span>{r.question}</span>
          <em className={r.status}>{r.status === "running" ? `Cycle ${r.version} running` : STATUS[r.status]}</em>
        </button>
      </li>
    ))}</ul>
    {fine && <p className="fine">{fine}</p>}
  </div>;

  const screen = runId ? null : card ? TITLES.request : !id && !draft ? COPY.meta.title : !id ? TITLES.guided : run?.lab?.name ? `${run.lab.name} | ${SITE}` : TITLES.lab;
  useEffect(() => { if (screen) document.title = screen; }, [screen]);

  const begin = (topic: string) => { history.pushState(null, "", `?start=${encodeURIComponent(topic)}`); setDraft({ crumbs: [topic], writing: false }); setFresh((f) => f + 1); scrollTo(0, 0); };
  const home = () => go(null);
  const surface: BarLink = { label: WORDS.surface, href: "/", onClick: inPage(home) };
  const startDig: BarLink = { label: WORDS.dig, href: "/", onClick: inPage(() => { home(); setTimeout(() => document.getElementById("topic")?.focus(), 80); }) };
  // The visitor's runs are listed in the homepage's Your digs section, which is always there; the homepage lands on it.
  const yourRuns: BarLink = { label: "Your runs", href: "/#digs", onClick: inPage(() => { home(); history.replaceState(null, "", "/#digs"); }) };
  // While the report's code arrives the page already looks like the report opening: the same bar, the same line.
  // Each screen past the homepage is guarded: if its code does not arrive, it says so rather than leaving the page blank.
  const at = location.search;
  if (runId) return (
    <ScreenGuard at={at}><Suspense fallback={<div className="shell">
      <TopBar onHome={home} links={[yourRuns, { label: "Connect your agent", href: "/#agents" }]} action={{ label: WORDS.dig, href: "/" }} />
      <main className="runpage"><section className="rp-head"><div className="shell-in rp-in rp-state"><Working>{WORDS.openingRun}</Working></div></section></main>
    </div>}>
      <RunPage key={runId} id={runId} onHome={home} onNewRequest={direct} />
    </Suspense></ScreenGuard>
  );
  if (card) return (
    <ScreenGuard at={at}><div className="shell">
      <TopBar onHome={home} links={[surface]} />
      <main className="compose">
        <div className="shell-in compose-in"><Suspense fallback={<section className="compose-intro"><Working>{WORDS.openingRequest}</Working></section>}>
          <section className="ask compose-intro">
            <p className="shell-depth"><b>[ 00 M ]</b><i>·</i>{WORDS.request}</p>
            <h1 ref={(title) => { if (title && toTitle.current) { toTitle.current = false; moveFocus(title); } }} tabIndex={-1}>{card.labName ? "Check your request" : "Ask it precisely"}</h1>
            <p className="lede">{card.labName ? "Edit the question, scope, sources and limits before you start the run." : "Write your question, choose what to include or leave out, then set your spending cap."}</p>
            <RequestHelp onBack={home} />
          </section>
          <section className="compose-card"><RequestCard key={card.key} initial={card.card} labName={card.labName} onStarted={goRun} /></section>
        </Suspense></div>
      </main>
    </div></ScreenGuard>
  );
  if (!id && !draft) return (
    <Home key={fresh} typed={typed} onStart={begin} onDirect={direct}
      labs={<><YourRuns onOpen={goRun} />{list(WORDS.earlier, mine, LEGACY_MINE)}</>} />
  );
  if (!id) return (
    <ScreenGuard at={at}><div className="shell">
      <TopBar onHome={home} links={[surface]} />
      <main className="compose">
        <div className="shell-in compose-in"><Suspense fallback={<section className="compose-intro"><Working>{WORDS.openingGuide}</Working></section>}>
          <section className="compose-intro">
            <p className="shell-depth"><b>[ 00 M ]</b><i>·</i>{WORDS.guided}</p>
            <Start key={fresh} topic={draft!.crumbs[0]} onDraft={setDraft} onPrepared={(p) => compose(cardFromPrepared(p), p.lab_name || draft!.crumbs[0])} onDirect={direct} onBack={(text = "", note = "") => { if (location.search) history.pushState(null, "", location.pathname); setTyped({ text, note }); setDraft(null); setFresh((f) => f + 1); }} />
          </section>
          <section className="compose-card"><RequestDraft {...draft!} /></section>
        </Suspense></div>
      </main>
    </div></ScreenGuard>
  );
  return (
    <ScreenGuard at={at}><div className="shell lab-shell">
      <TopBar onHome={home} links={[surface]} action={startDig} />
      <main className="inside">
        <section className="surface">
          <p className="shell-label bracket">{WORDS.lab}</p>
          <Suspense fallback={<div className="ask"><Working as="h1">{WORDS.openingLab}</Working></div>}>{spec ? <div className="ask"><h1>Your spec is ready</h1><p className="lede">This is the whole lab: what it looks for, who is on the team and what counts as a pass. Open it and the agents start digging.</p><div className="ask-acts"><button className="sbtn" disabled={opening} onClick={open}>{opening ? "Opening" : "Open the lab"}</button><button className="shell-link back soft" onClick={home}>Start over</button></div><p className="note" role="status">{note}</p></div>
            : run?.lab ? <LabPanel run={run} seen={seen} version={version} note={note} onNew={home} />
            : missing ? <div className="ask"><h1>This lab does not exist</h1><div className="ask-acts"><button className="sbtn" onClick={home}>Start another</button></div></div>
            : run ? <div className="ask">{run.status === "failed" ? <h1>No lab for this one</h1> : <Working as="h1">Opening the lab</Working>}{run.error && <p className="lede">{run.error}</p>}<div className="ask-acts"><button className="sbtn" onClick={home}>Start another</button></div></div>
            : down ? <div className="ask"><h1>{WORDS.down}</h1><p className="shell-error" role="alert">{WORDS.downWhy}</p><div className="ask-acts"><button className="sbtn" onClick={() => setRetry((n) => n + 1)}>{WORDS.again}</button><button className="shell-link back soft" onClick={home}>{WORDS.surface}</button></div></div>
            : <div className="ask"><Working as="h1">{WORDS.openingLab}</Working></div>}</Suspense>
          {(!spec || line === id) && list(WORDS.earlier, mine, LEGACY_MINE)}
        </section>
        <section className="under">
          <Suspense fallback={<div className="empty" />}>{spec ? <Spec lab={run.lab} crumbs={[]} cycles={run.max_cycles} />
            : run ? <>
              <div className="topsoil">
                <div><p><b>{run.lab?.name ?? "Designing a lab"}</b><span className="v">version {version}</span></p><p className="count">{run.question}</p></div>
                <p className="count">{agents} agents, {papers} papers</p>
              </div>
              <Hole key={run.id} run={run} nodes={seen} showFinding={finished} onFinding={share} />
              <Trace seen={seen} all={nodes} live={run.status === "running"} />
            </> : <div className="empty" />}</Suspense>
        </section>
      </main>
    </div></ScreenGuard>
  );
}

createRoot(ROOT).render(<StrictMode><App /></StrictMode>);
