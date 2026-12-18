// The request card: everything the run will be held to, editable before the dig starts.
// Ported from the old src/Request.tsx: the same checks, words and failure paths, as plain fields on the page.
import { useEffect, useRef, useState } from "react";
import { LIMITS, type NormalizedRequest, SOURCES } from "../../../../../packages/contracts/src/index.ts";
import { api, ApiFailure } from "../../api/client";
import { addPhrase, CAPS, type Card, checkCard, CYCLES, money, SOURCE_LABEL, willWont } from "../../api/runlogic";

// A request that never reached the lab is reported in plain words, not the browser's own.
const NO_ANSWER = "The lab did not answer. Check your connection and try again.";
const said = (e: unknown, fallback: string) => e instanceof TypeError ? NO_ANSWER : e instanceof Error ? e.message : fallback;

// A list of scope phrases: each removable, new ones added with Enter or the Add button.
function Phrases({ id, label, hint, items, other, onChange }: { id: string; label: string; hint: string; items: string[]; other: string[]; onChange: (xs: string[]) => void }) {
  const [text, setText] = useState(""), [err, setErr] = useState("");
  const add = () => { const r = addPhrase(items, text, other); setErr(r.error ?? ""); if (!r.error) { onChange(r.list); setText(""); } };
  return (
    <fieldset className="phrases stack-2">
      <legend>{label}</legend>
      <p className="hint" id={`${id}-hint`}>{hint}</p>
      {items.length > 0 && <ul className="phrase-list">{items.map((x) => <li key={x}><span>{x}</span><button type="button" aria-label={`Remove "${x}"`} onClick={() => onChange(items.filter((y) => y !== x))}>×</button></li>)}</ul>}
      <div className="adder">
        <input id={id} className="field" aria-label={label} value={text} maxLength={160} aria-describedby={`${id}-hint`} placeholder="Add a phrase" onChange={(e) => { setText(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <button type="button" className="btn-quiet" onClick={add} disabled={!text.trim()}>Add</button>
      </div>
      {err && <p className="problem" role="alert">{err}</p>}
    </fieldset>
  );
}

type Preview =
  | { status: "idle" | "pending" }
  | { status: "ready"; request: NormalizedRequest }
  | { status: "error"; messages: string[] };

function ConfirmedScope({ request }: { request: NormalizedRequest }) {
  const { constraints, budget } = request;
  const duration = budget.max_duration_seconds % 60 === 0
    ? `${budget.max_duration_seconds / 60} min` : `${budget.max_duration_seconds} s`;
  return (
    <dl className="rows">
      <div><dt>Question</dt><dd>{request.question}</dd></div>
      <div><dt>In scope</dt><dd>{constraints.in_scope.join(" · ") || "As described in the question"}</dd></div>
      <div><dt>Out of scope</dt><dd>{constraints.out_of_scope.join(" · ") || "No exclusions specified"}</dd></div>
      <div><dt>Sources</dt><dd>{constraints.allowed_sources.map((s) => SOURCE_LABEL[s]).join(", ")}{constraints.include_datasets && " · DataCite dataset search enabled"}</dd></div>
      <div><dt>Limits</dt><dd>{money(budget.max_cost_usd)} maximum · Up to {budget.max_cycles} {budget.max_cycles === 1 ? "cycle" : "cycles"}, {budget.max_searches} searches and {duration}</dd></div>
    </dl>
  );
}

export function RequestCard({ initial, labName, onStarted }: { initial: Card; labName?: string; onStarted: (runId: string) => void }) {
  const [card, setCard] = useState(initial);
  const [key, setKey] = useState(() => crypto.randomUUID()); // one per card, reused on retry so a retry cannot start a second run
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [preview, setPreview] = useState<Preview>({ status: "idle" });
  const previewAttempt = useRef<AbortController | null>(null);
  const question = useRef<HTMLTextAreaElement>(null);
  const clearPreview = () => {
    previewAttempt.current?.abort();
    previewAttempt.current = null;
    setPreview({ status: "idle" });
  };
  const set = <K extends keyof Card>(k: K, v: Card[K]) => {
    clearPreview();
    setCard((c) => ({ ...c, [k]: v }));
    setProblems([]);
  };
  // A request written by hand opens on its question. One the guided start drafted opens on the screen's title.
  useEffect(() => {
    if (initial.origin === "direct" || !initial.question) question.current?.focus({ preventScroll: true });
    return () => previewAttempt.current?.abort();
  }, []);

  const checkPreview = async () => {
    const checked = checkCard(card);
    if (!checked.ok) { setPreview({ status: "error", messages: checked.problems }); return; }
    previewAttempt.current?.abort();
    const attempt = new AbortController();
    previewAttempt.current = attempt;
    setPreview({ status: "pending" });
    try {
      const { request } = await api.previewRequest(checked.request, attempt.signal);
      if (!attempt.signal.aborted) setPreview({ status: "ready", request });
    } catch (error) {
      if (attempt.signal.aborted) return;
      const details = error instanceof ApiFailure ? error.details.problems : undefined;
      const messages = Array.isArray(details) ? details.filter((item): item is string => typeof item === "string") : [];
      setPreview({ status: "error", messages: messages.length ? messages : [said(error, "Could not check this request. Try again.")] });
    }
  };

  const start = async () => {
    clearPreview();
    const v = checkCard(card);
    if (!v.ok) { setProblems(v.problems); return; }
    setBusy(true); setFailure(null); setProblems([]);
    try { const a = await api.createRun(v.request, key); onStarted(a.run_id); }
    catch (e) {
      const f = e instanceof ApiFailure ? e : new ApiFailure({ code: "internal_error", message: said(e, NO_ANSWER) });
      if (f.code === "invalid_request" || f.code === "unsupported_constraint") setProblems(((f.details.problems as string[]) ?? [f.message]));
      else setFailure(f);
    } finally { setBusy(false); }
  };
  const { will, wont } = willWont(card);
  // The longest the first sentence can get: the card keeps room for it, so ticking a source never moves the buttons under it.
  const room = willWont({ ...card, sources: [...SOURCES], max_cycles: CYCLES[CYCLES.length - 1], include_datasets: true }).will;
  const len = card.question.trim().length;

  return (
    <article className="request stack-5" aria-labelledby="request-title">
      <div className="stack-2">
        <p className="muted small">{labName ? "Research request, drafted from your answers" : "Research request"}</p>
        <h2 id="request-title" className="serif request-name">{labName ?? "Your question"}</h2>
      </div>

      <div className="stack-2">
        <label htmlFor="rq-question">Question</label>
        <textarea id="rq-question" ref={question} className="field q-input" rows={3} maxLength={400} value={card.question} placeholder="For example: Why do some songs get stuck in your head, and what makes them stop?" onChange={(e) => set("question", e.target.value)} aria-describedby="rq-count" />
        <p className="hint mono" id="rq-count">{len < 10 ? `At least 10 characters. ` : ""}{len} of 400</p>
      </div>

      <div className="stack-2">
        <label htmlFor="rq-context">What you already know or cannot change <span className="muted">optional</span></label>
        <textarea id="rq-context" className="field" rows={2} maxLength={4000} value={card.context} placeholder="Context that should shape the investigation" onChange={(e) => set("context", e.target.value)} />
      </div>

      <div className="two">
        <Phrases id="rq-in" label="In scope" hint="Topics the lab should stay within." items={card.in_scope} other={card.out_of_scope} onChange={(xs) => set("in_scope", xs)} />
        <Phrases id="rq-out" label="Out of scope" hint="Topics the lab should leave alone." items={card.out_of_scope} other={card.in_scope} onChange={(xs) => set("out_of_scope", xs)} />
      </div>

      <fieldset className="choices stack-2">
        <legend>Paper indexes</legend>
        <div className="checks">{SOURCES.map((s) => <label key={s} className="check"><input type="checkbox" checked={card.sources.includes(s)} onChange={(e) => set("sources", e.target.checked ? [...card.sources, s] : card.sources.filter((x) => x !== s))} /><span>{SOURCE_LABEL[s]}</span></label>)}</div>
        <p className="hint">Agents choose among the checked indexes. PubMed covers medicine and the life sciences.</p>
      </fieldset>

      <div className="datasets stack-1">
        <label className="check"><input type="checkbox" checked={card.include_datasets} onChange={(e) => set("include_datasets", e.target.checked)} /><span>Find datasets for proposed tests on DataCite</span></label>
        <p><button type="button" className="textbtn" onClick={() => {
          clearPreview();
          setProblems([]);
          setCard((current) => ({ ...current, sources: ["pubmed"], include_datasets: true }));
        }}>Use PubMed only for papers + DataCite for datasets</button></p>
      </div>

      <div className="limits">
        <div className="choices stack-2">
          <p className="legend-like" id="rq-depth">Evidence depth</p>
          <p aria-describedby="rq-depth">Abstracts</p>
          <p className="hint">The lab reads titles and abstracts, not full texts.</p>
        </div>
        <fieldset className="choices stack-2" aria-describedby="rq-cap-hint">
          <legend>Spending cap</legend>
          <div className="checks">{CAPS.map((c) => <label key={c} className="check"><input type="radio" name="rq-cap" checked={card.max_cost_usd === c} onChange={() => set("max_cost_usd", c)} /><span className="mono">{money(c)}</span></label>)}</div>
          <p className="hint" id="rq-cap-hint">The dig stops before its estimated cost exceeds your cap. Web presets go up to {money(CAPS[CAPS.length - 1])}. The alpha API accepts caps up to {money(LIMITS.max_cost_usd.max)}.</p>
        </fieldset>
        <fieldset className="choices stack-2">
          <legend>Cycles</legend>
          <div className="checks">{CYCLES.map((n) => <label key={n} className="check"><input type="radio" name="rq-cycles" checked={card.max_cycles === n} onChange={() => set("max_cycles", n)} /><span className="mono">{n}</span></label>)}</div>
          <p className="hint">A new cycle, with a revised strategy, runs only if no candidate passed.</p>
        </fieldset>
      </div>

      <div className="willwont stack-3">
        <p className="room"><span><b>What it will do.</b> {will}</span><span aria-hidden="true"><b>What it will do.</b> {room}</span></p>
        <p><b>What it won't.</b> {wont}</p>
      </div>

      <section className="request-check stack-3" aria-label="Request check">
        <button type="button" className="btn-quiet" onClick={checkPreview} disabled={busy || preview.status === "pending"}>
          {preview.status === "error" ? "Check again" : "Check request"}
        </button>
        <p className="hint" role="status">
          {preview.status === "pending" ? "Checking your request…" : preview.status === "ready" ? "Rabbithole confirmed these settings. Your remaining allowance and available capacity are checked when you start." : "Check the scope and limits for free before you start the dig."}
        </p>
        {preview.status === "ready" && <ConfirmedScope request={preview.request} />}
        {preview.status === "error" && <ul className="problems" role="alert">{preview.messages.map((message) => <li key={message}>{message}</li>)}</ul>}
      </section>

      {problems.length > 0 && <ul className="problems" role="alert">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
      {failure && <div className="problems stack-2" role="alert">
        <p>{failure.message}</p>
        {failure.code === "idempotency_conflict" && <p>This card already started a dig with different settings. <button type="button" className="textbtn" onClick={() => { setKey(crypto.randomUUID()); setFailure(null); }}>Start it as a new dig</button></p>}
        {failure.code === "quota_exceeded" && <p>The alpha allowance for today is used up. Try again tomorrow.</p>}
      </div>}

      <div className="go stack-3">
        <button type="button" className="btn" onClick={start} disabled={busy}>{busy ? "Starting" : failure?.retryable ? "Try again" : "Start the dig"}</button>
        <p className="hint">Private to this browser's guest account. It runs in the background, so you can close the tab once it starts.</p>
      </div>
    </article>
  );
}
