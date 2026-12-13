import { useEffect, useRef, useState } from "react";
import { DATASET_SOURCES, DEFAULT_DATASET_SOURCES, LIMITS, type NormalizedRequest, SOURCES } from "../packages/contracts/src/index.ts";
import { api, ApiFailure } from "./api";
import { Icon } from "./brand/icons";
import { addPhrase, CAPS, type Card, checkCard, CYCLES, money, selectedDatasets, SOURCE_LABEL, willWont } from "./runlogic";
import type { Draft } from "./Start";
import "./shell/shell.css";
import "./run.css";

// A request that never reached the lab is reported in plain words, not the browser's own.
const NO_ANSWER = "The lab did not answer. Check your connection and try again.";
const said = (e: unknown, fallback: string) => e instanceof TypeError ? NO_ANSWER : e instanceof Error ? e.message : fallback;

// On phones, keep the question in reach and let the visitor open the explanation.
export function RequestHelp({ onBack }: { onBack: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="request-help">
      <button className="shell-link how-toggle" aria-controls="request-how" aria-expanded={open} data-open={open} onClick={() => setOpen(!open)}>How the lab works</button>
      <ul className="how" id="request-how">
        <li>The lab proposes competing hypotheses and tries to knock each one down against fixed review criteria.</li>
        <li>If none survive, it can revise its strategy and run another cycle within your cap.</li>
        <li>Your private report shows the review results, sources and any proposed tests.</li>
      </ul>
      <button className="shell-link back soft" onClick={onBack}>Start over</button>
    </div>
  );
}

// A list of scope phrases: each removable, new ones added with Enter or the Add button.
function Phrases({ id, label, hint, items, other, onChange }: { id: string; label: string; hint: string; items: string[]; other: string[]; onChange: (xs: string[]) => void }) {
  const [text, setText] = useState(""), [err, setErr] = useState("");
  const add = () => { const r = addPhrase(items, text, other); setErr(r.error ?? ""); if (!r.error) { onChange(r.list); setText(""); } };
  return (
    <fieldset className="phrases">
      <legend>{label}</legend>
      <p className="hint" id={`${id}-hint`}>{hint}</p>
      {items.length > 0 && <ul className="chips">{items.map((x) => <li key={x}><span>{x}</span><button type="button" aria-label={`Remove "${x}"`} onClick={() => onChange(items.filter((y) => y !== x))}>×</button></li>)}</ul>}
      <div className="adder">
        <input id={id} aria-label={label} value={text} maxLength={160} aria-describedby={`${id}-hint`} placeholder="Add a phrase" onChange={(e) => { setText(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <button type="button" className="sbtn plain" onClick={add} disabled={!text.trim()}>Add</button>
      </div>
      {err && <p className="field-error" role="alert">{err}</p>}
    </fieldset>
  );
}

type Preview =
  | { status: "idle" | "pending" }
  | { status: "ready"; request: NormalizedRequest }
  | { status: "error"; messages: string[] };

function ConfirmedScope({ request }: { request: NormalizedRequest }) {
  const { constraints, budget } = request;
  const datasets = constraints.allowed_dataset_sources ?? DEFAULT_DATASET_SOURCES;
  const duration = budget.max_duration_seconds % 60 === 0
    ? `${budget.max_duration_seconds / 60} min` : `${budget.max_duration_seconds} s`;
  return (
    <dl className="confirmed-scope">
      <div><dt>Question</dt><dd>{request.question}</dd></div>
      <div><dt>In scope</dt><dd>{constraints.in_scope.join(" · ") || "As described in the question"}</dd></div>
      <div><dt>Out of scope</dt><dd>{constraints.out_of_scope.join(" · ") || "No exclusions specified"}</dd></div>
      <div><dt>Sources</dt><dd>{constraints.allowed_sources.map((s) => SOURCE_LABEL[s]).join(", ")}{constraints.include_datasets && ` · ${datasets.map(s => SOURCE_LABEL[s]).join(", ")} dataset search enabled`}</dd></div>
      <div><dt>Limits</dt><dd>{money(budget.max_cost_usd)} maximum · Up to {budget.max_cycles} {budget.max_cycles === 1 ? "cycle" : "cycles"}, {budget.max_searches} searches and {duration}</dd></div>
    </dl>
  );
}

// The request card: everything the run will be held to, editable before launch.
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
  const datasets = selectedDatasets(card);
  const len = card.question.trim().length;

  return (
    <article className="spec request" aria-labelledby="request-title">
      <p className="spec-tag shell-label bracket">{labName ? `Research request, drafted from your answers` : "Research request"}</p>
      <h2 id="request-title">{labName ?? "Your question"}</h2>

      <label className="block" htmlFor="rq-question">Question</label>
      <textarea id="rq-question" ref={question} className="q-input" rows={3} maxLength={400} value={card.question} placeholder="For example: Why do some songs get stuck in your head, and what makes them stop?" onChange={(e) => set("question", e.target.value)} aria-describedby="rq-count" />
      <p className="hint count-line" id="rq-count">{len < 10 ? `At least 10 characters. ` : ""}{len} of 400</p>

      <label className="block" htmlFor="rq-context">What you already know or cannot change <span className="opt">optional</span></label>
      <textarea id="rq-context" rows={2} maxLength={4000} value={card.context} placeholder="Context that should shape the investigation" onChange={(e) => set("context", e.target.value)} />

      <div className="two">
        <Phrases id="rq-in" label="In scope" hint="Topics the lab should stay within." items={card.in_scope} other={card.out_of_scope} onChange={(xs) => set("in_scope", xs)} />
        <Phrases id="rq-out" label="Out of scope" hint="Topics the lab should leave alone." items={card.out_of_scope} other={card.in_scope} onChange={(xs) => set("out_of_scope", xs)} />
      </div>

      <fieldset className="toggles">
        <legend>Paper indexes</legend>
        <div className="pills">{SOURCES.map((s) => <label key={s} className="pill"><input type="checkbox" checked={card.sources.includes(s)} onChange={(e) => set("sources", e.target.checked ? [...card.sources, s] : card.sources.filter((x) => x !== s))} /><span>{SOURCE_LABEL[s]}</span></label>)}</div>
        <p className="hint">Agents choose among the checked indexes. PubMed and Europe PMC cover medicine and the life sciences.</p>
      </fieldset>

      <label className="switch"><input type="checkbox" checked={card.include_datasets} onChange={(e) => set("include_datasets", e.target.checked)} /><span>Find datasets for proposed tests</span></label>
      {card.include_datasets && <fieldset className="toggles" aria-describedby="rq-datasets-hint">
        <legend>Dataset sources</legend>
        <div className="pills">{DATASET_SOURCES.map(s => <label key={s} className="pill">
          <input type="checkbox" checked={datasets.includes(s)} onChange={e => set("dataset_sources", e.target.checked ? [...datasets, s] : datasets.filter(id => id !== s))} />
          <span>{SOURCE_LABEL[s]}</span>
        </label>)}</div>
        <p className="hint" id="rq-datasets-hint">Each source counts as one search per dataset query.</p>
      </fieldset>}
      <button type="button" className="source-preset" onClick={() => {
        clearPreview();
        setProblems([]);
        setCard(current => ({ ...current, sources: ["pubmed"], include_datasets: true, dataset_sources: [...DEFAULT_DATASET_SOURCES] }));
      }}>Use PubMed only for papers + DataCite for datasets</button>

      <div className="limits">
        <div className="fixed">
          <p className="legend-label" id="rq-depth">Evidence depth</p>
          <p className="pill on static" aria-describedby="rq-depth">Abstracts</p>
          <p className="hint">Titles and abstracts only. Full text is not available yet.</p>
        </div>
        <fieldset className="toggles" aria-describedby="rq-cap-hint">
          <legend>Spending cap</legend>
          <div className="pills">{CAPS.map((c) => <label key={c} className="pill"><input type="radio" name="rq-cap" checked={card.max_cost_usd === c} onChange={() => set("max_cost_usd", c)} /><span>{money(c)}</span></label>)}</div>
          <p className="hint" id="rq-cap-hint">The run stops before its estimated cost exceeds your cap. Web presets go up to {money(CAPS[CAPS.length - 1])}. The alpha API accepts caps up to {money(LIMITS.max_cost_usd.max)}.</p>
        </fieldset>
        <fieldset className="toggles">
          <legend>Cycles</legend>
          <div className="pills">{CYCLES.map((n) => <label key={n} className="pill"><input type="radio" name="rq-cycles" checked={card.max_cycles === n} onChange={() => set("max_cycles", n)} /><span>{n}</span></label>)}</div>
          <p className="hint">A new cycle, with a revised strategy, runs only if no candidate passed.</p>
        </fieldset>
      </div>


      <div className="willwont"><p><b>What it will do.</b> {will}</p><p><b>What it won't.</b> {wont}</p></div>

      <section className="request-preview" aria-label="Request preview">
        <button type="button" className="sbtn plain" onClick={checkPreview} disabled={busy || preview.status === "pending"}>
          {preview.status === "error" ? "Retry preview" : "Preview request"}
        </button>
        <p className="hint" role="status">
          {preview.status === "pending" ? "Checking your request…" : preview.status === "ready" ? "Rabbithole confirmed these settings. Your remaining allowance and available capacity are checked when you start." : "Check the scope and limits for free before starting your run."}
        </p>
        {preview.status === "ready" && <ConfirmedScope request={preview.request} />}
        {preview.status === "error" && <ul className="problems" role="alert">{preview.messages.map((message) => <li key={message}>{message}</li>)}</ul>}
      </section>

      {problems.length > 0 && <ul className="problems" role="alert">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
      {failure && <div className="problems" role="alert">
        <p>{failure.message}</p>
        {failure.code === "idempotency_conflict" && <p>This card already started a run with different settings. <button type="button" className="inline" onClick={() => { setKey(crypto.randomUUID()); setFailure(null); }}>Start it as a new run</button></p>}
        {failure.code === "quota_exceeded" && <p>The alpha allowance for today is used up. Try again tomorrow.</p>}
      </div>}

      <div className="go">
        <button type="button" className="sbtn" onClick={start} disabled={busy}>{busy ? "Starting" : failure?.retryable ? "Try again" : "Start research run"}</button>
        <p className="fine">Private to this browser's guest account. It runs in the background, so you can close the tab once it starts.</p>
      </div>
    </article>
  );
}

// A failed guide leaves the visitor's own notes, with no unfinished loading indicators.
export function RequestDraft({ crumbs: [topic, ...answers], writing, interrupted }: Draft) {
  if (interrupted) return (
    <article className="spec guide-notes" aria-labelledby="guide-topic">
      <p className="spec-tag shell-label bracket">Your topic</p>
      <h2 id="guide-topic">{topic}</h2>
      {answers.length > 0 && <dl>{answers.map(({ q, a }, i) => <div key={i}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>}
      <p className="guide-handoff"><Icon name="pen" /><span>No run has started. If you write the request yourself, the question field will include your topic{answers.length > 0 && " and answers"}.</span></p>
    </article>
  );
  return (
    <article className={`spec ${writing ? "writing" : ""}`} aria-busy={writing}>
      <p className="spec-tag shell-label bracket">Research request, draft</p>
      <h2>{topic}</h2>
      {answers.map(({ a }, i) => <p className="q" key={i}>{a}</p>)}
      {["Question", "Scope", "Sources and evidence depth", "Spending cap and cycles"].map((h, i) => <section key={h} className="blank"><h3>{h}</h3><i style={{ width: `${88 - i * 9}%` }} /><i style={{ width: `${64 + i * 6}%` }} /></section>)}
    </article>
  );
}
