import { useEffect, useRef, useState } from "react";
import { moveFocus } from "./shell/focus";
import { Working } from "./shell/TopBar";
import { narrow, prepare, type Turn } from "./data";
import type { Prepared } from "./runlogic";

const ROUNDS = 2;
const GUIDE_TIMEOUT_MS = 30_000;
// A request that never reached the guide is reported in plain words, not the browser's own.
const NO_ANSWER = "The lab did not answer. Check your connection and try again.";

export type Draft = { crumbs: [topic: string, ...answers: Turn[]]; writing: boolean; interrupted?: boolean };

// The homepage hands over a topic. Up to two narrowing questions, both optional, then the
// answers are compiled into a request the visitor can edit before starting the dig.
export function Start({ topic, onDraft, onPrepared, onDirect, onBack }: {
  topic: string; onDraft: (d: Draft) => void; onPrepared: (p: Prepared) => void; onDirect: (seed: string) => void; onBack: (text?: string, note?: string) => void;
}) {
  const [area, setArea] = useState(topic);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [ask, setAsk] = useState<{ question: string; options: string[] } | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"" | "thinking" | "writing">("thinking");
  const [note, setNote] = useState("");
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
    setBusy(done ? "writing" : "thinking"); onDraft({ crumbs, writing: done });

    const failed = (message: string) => {
      if (pending.current !== attempt) return;
      leaveStep();
      setBusy(""); setNote(message);
      onDraft({ crumbs, writing: false, interrupted: true });
    };
    deadline.current = window.setTimeout(() => failed("The guide took too long to reply."), GUIDE_TIMEOUT_MS);
    try {
      if (done) {
        const prepared = await prepare(a, ts, attempt.signal);
        if (!prepared?.request?.question?.trim()) return failed("The guide returned an incomplete draft.");
        if (pending.current === attempt) onPrepared(prepared);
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
  const restart = () => { leaveStep(); onBack(); };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (t.length < 3) { setNote("Pick one, or type your own answer."); input.current?.focus(); return; }
    if (ask) step(area, [...turns, { q: ask.question, a: t }]);
  };
  const withInput = ask && text.trim() ? [...turns, { q: ask.question, a: text.trim() }] : turns;
  const interrupted = !ask && !busy;
  const writeManually = () => {
    leaveStep();
    onDirect([area, ...withInput.map((t) => t.a)].join(": "));
  };

  return (
    <div className="ask narrowing">
      {!interrupted && <ol className="funnel" aria-label="Your goal so far">{[area, ...turns.map((t) => t.a)].map((c, i) => <li key={i}><span>{c}</span></li>)}</ol>}
      <div aria-live="polite">
        {busy === "thinking" && <Working as="h1">Finding the interesting edges</Working>}
        {busy === "writing" && <><Working as="h1">Drafting your request</Working><p className="lede">You can edit the question, scope and spending cap before you start the dig.</p></>}
        {interrupted && <h1 ref={heading} tabIndex={-1}>Continue with your goal</h1>}
        {ask && <><p className="optional shell-label bracket">Optional question {turns.length + 1} of {ROUNDS}</p><h1 ref={heading} tabIndex={-1}>{ask.question}</h1></>}
      </div>
      {ask && <>
        <div className="options">{ask.options.map((o, i) => <button key={i} style={{ animationDelay: `${i * 70}ms` }} onClick={() => step(area, [...turns, { q: ask.question, a: o }])}>{o}</button>)}</div>
        <form onSubmit={submit} className="small">
          <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={120} autoComplete="off" enterKeyHint="go" aria-label="Your own answer" placeholder="Or say it your way" /><button className="sbtn plain">Go</button>
        </form>
      </>}
      <p className="note" role="status">{note}</p>
      <div className="retry">
        {interrupted && <button className="sbtn" onClick={() => step(area, turns, drafting.current)}>Try again</button>}
        {ask && <button className="shell-link flow" onClick={() => step(area, withInput, true)}>Skip the questions and draft the request</button>}
        <button className="shell-link" onClick={writeManually}>Write the request myself</button>
        <button className="shell-link back soft" onClick={restart}>Start over</button>
      </div>
    </div>
  );
}
