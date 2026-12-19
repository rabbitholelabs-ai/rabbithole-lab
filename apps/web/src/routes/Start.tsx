// /start?goal=<text>: the guided start. The homepage hands over a goal. Up to two narrowing questions, both optional,
// then the answers are compiled into a request the visitor can edit before starting the dig (/start/request, the draft
// riding in the history entry). A goal under 3 characters starts nothing: the goal box is shown again.
import { type FormEvent, useEffect, useRef, useState } from "react";
import { type Draft, GuideNotes } from "../app/request/GuideNotes";
import { moveFocus } from "../lib/focus";
import { A, go } from "../nav";
import { narrow, prepare, type Turn } from "../api/supabase";
import { cardFromPrepared, type Card, newCard } from "../api/runlogic";
import { Working } from "../app/Working";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../app/app.css";
import "../styles/start.css";

const ROUNDS = 2;
const GUIDE_TIMEOUT_MS = 30_000;
// A request that never reached the guide is reported in plain words, not the browser's own.
const NO_ANSWER = "The lab did not answer. Check your connection and try again.";

/** What the request card reads from its history entry. */
export type Composing = { card: Card; labName?: string };
/** Opens the request card in place of the guided start, so Back skips the guide and a reload keeps the draft. */
const compose = (entry: Composing) => go("/start/request", { replace: true, state: entry });

export function Start({ goal }: { goal: string }) {
  const topic = goal.trim().slice(0, 120);
  return (
    <>
      <TopBar />
      <main id="main" className="page">
        {topic.length >= 3 ? <Guide key={topic} topic={topic} /> : <GoalForm />}
      </main>
      <Footer />
    </>
  );
}

/** The homepage's goal box, again: it submits to this address, so it works the same with or without script. */
function GoalForm() {
  const [text, setText] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (t.length >= 3) go(`/start?goal=${encodeURIComponent(t)}`);
  };
  return (
    <form className="read stack-4 goal-form" action="/start" method="get" onSubmit={submit}>
      <h1 className="title"><label htmlFor="start-goal">What is your goal?</label></h1>
      <div className="goal-row">
        <input id="start-goal" className="field" name="goal" value={text} onChange={(e) => setText(e.target.value)} required minLength={3} maxLength={120}
          autoComplete="off" enterKeyHint="go" placeholder="Find a way to make encrypted calculations more accurate." />
        <button className="btn">Dig in</button>
      </div>
      <p><A className="link" href="/start/request">I already have a precise question</A></p>
    </form>
  );
}

function Guide({ topic }: { topic: string }) {
  const [area, setArea] = useState(topic);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [ask, setAsk] = useState<{ question: string; options: string[] } | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"" | "thinking" | "writing">("thinking");
  const [note, setNote] = useState("");
  const [draft, setDraft] = useState<Draft>({ crumbs: [topic], writing: false });
  const pending = useRef<AbortController | null>(null);
  const deadline = useRef<number | undefined>(undefined);
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const drafting = useRef(false); // whether the last attempt was the final "prepare" call

  const leaveStep = () => {
    pending.current?.abort();
    pending.current = null;
    window.clearTimeout(deadline.current);
  };

  const step = async (a: string, ts: Turn[], done = ts.length >= ROUNDS) => {
    leaveStep();
    drafting.current = done;
    const attempt = new AbortController();
    pending.current = attempt;
    const crumbs: Draft["crumbs"] = [a, ...ts];
    setArea(a); setTurns(ts); setText(""); setNote(""); setAsk(null);
    setBusy(done ? "writing" : "thinking"); setDraft({ crumbs, writing: done });

    const failed = (message: string) => {
      if (pending.current !== attempt) return;
      leaveStep();
      setBusy(""); setNote(message);
      setDraft({ crumbs, writing: false, interrupted: true });
    };
    deadline.current = window.setTimeout(() => failed("The guide took too long to reply."), GUIDE_TIMEOUT_MS);
    try {
      if (done) {
        const prepared = await prepare(a, ts, attempt.signal);
        if (!prepared?.request?.question?.trim()) return failed("The guide returned an incomplete draft.");
        if (pending.current === attempt) compose({ card: cardFromPrepared(prepared), labName: prepared.lab_name || topic });
      } else {
        const next = await narrow(a, ts, attempt.signal);
        if (!next?.question?.trim() || !Array.isArray(next.options) || !next.options.every((o) => typeof o === "string")) {
          return failed("The guide returned an incomplete question.");
        }
        if (pending.current === attempt) { setAsk(next); setBusy(""); }
      }
    } catch (e) {
      failed(e instanceof TypeError ? NO_ANSWER : e instanceof Error ? e.message : "The guide could not reply.");
    } finally {
      if (pending.current === attempt) {
        window.clearTimeout(deadline.current);
        pending.current = null;
      }
    }
  };
  useEffect(() => {
    // Defer the first network request past Strict Mode's setup/cleanup check.
    const first = window.setTimeout(() => { void step(topic, []); }, 0);
    return () => { window.clearTimeout(first); leaveStep(); };
  }, [topic]);
  // A submitted choice disappears. Resume there unless the visitor moved to another control.
  useEffect(() => {
    if (!busy && document.activeElement === document.body) moveFocus(heading.current, { scroll: true });
  }, [busy]);
  const restart = () => { leaveStep(); go("/"); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (t.length < 3) { setNote("Pick one, or type your own answer."); input.current?.focus(); return; }
    if (ask) step(area, [...turns, { q: ask.question, a: t }]);
  };
  const withInput = ask && text.trim() ? [...turns, { q: ask.question, a: text.trim() }] : turns;
  const interrupted = !ask && !busy;
  const writeManually = () => {
    leaveStep();
    compose({ card: newCard({ question: [area, ...withInput.map((t) => t.a)].join(": ") }) });
  };

  return (
    <div className="guide">
      <section className="guide-ask stack-5">
        {!interrupted && <ol className="crumbs" aria-label="Your goal so far">{[area, ...turns.map((t) => t.a)].map((c, i) => <li key={i}>{c}</li>)}</ol>}
        <div className="stack-3" aria-live="polite">
          {busy === "thinking" && <Working as="h1">Finding the interesting edges</Working>}
          {busy === "writing" && <><Working as="h1">Drafting your request</Working><p className="lead">You can edit the question, scope and spending cap before you start the dig.</p></>}
          {interrupted && <h1 className="title" ref={heading} tabIndex={-1}>Continue with your goal</h1>}
          {ask && <><p className="muted">Optional question {turns.length + 1} of {ROUNDS}</p><h1 className="title" ref={heading} tabIndex={-1}>{ask.question}</h1></>}
        </div>
        {ask && <div className="stack-4">
          <ul className="options">{ask.options.map((o, i) => <li key={i}><button type="button" onClick={() => step(area, [...turns, { q: ask.question, a: o }])}>{o}</button></li>)}</ul>
          <form className="own" onSubmit={submit}>
            <input ref={input} className="field" value={text} onChange={(e) => setText(e.target.value)} maxLength={120} autoComplete="off" enterKeyHint="go" aria-label="Your own answer" placeholder="Or say it your way" />
            <button className="btn-quiet">Go</button>
          </form>
        </div>}
        <p className="note" role="status">{note}</p>
        <div className="ways">
          {interrupted && <button type="button" className="btn" onClick={() => step(area, turns, drafting.current)}>Try again</button>}
          {ask && <button type="button" className="textbtn" onClick={() => step(area, withInput, true)}>Skip the questions and draft the request</button>}
          <button type="button" className="textbtn" onClick={writeManually}>Write the request myself</button>
          <button type="button" className="textbtn muted" onClick={restart}>Start over</button>
        </div>
      </section>
      <GuideNotes {...draft} />
    </div>
  );
}
