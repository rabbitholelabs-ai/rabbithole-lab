// Pure logic behind the request card, the run page and "Connect your agent". No React, no network,
// so the rules that decide what a visitor reads are unit-tested in tests/web/.
import {
  type Candidate, type ExecutionStatus, isTerminal, LIMITS, type Phase, type Report, type ResearchOutcome, type ResearchRequest,
  type RunEvent, type RunView, SERVICE_DEFAULTS, SOURCES, type SourceId, type StopReason, toMicros, validateRequest,
} from "../packages/contracts/src/index.ts";

/* ---------- Request card ---------- */

export const SOURCE_LABEL: Record<SourceId, string> = { arxiv: "arXiv", openalex: "OpenAlex", crossref: "Crossref", pubmed: "PubMed" };
const within = (usd: string) => toMicros(usd) >= toMicros(LIMITS.max_cost_usd.min) && toMicros(usd) <= toMicros(LIMITS.max_cost_usd.max);
export const CAPS = ["0.25", "0.50", "1.00"].filter(within);
export const CYCLES = Array.from({ length: LIMITS.max_cycles.max - LIMITS.max_cycles.min + 1 }, (_, i) => LIMITS.max_cycles.min + i);
export const MAX_PHRASES = 8;

export type Card = {
  question: string;
  context: string;
  in_scope: string[];
  out_of_scope: string[];
  sources: SourceId[];
  max_cost_usd: string;
  max_cycles: number;
  include_datasets: boolean;
  origin: "guided" | "direct";
};

/** What the legacy dig function's "prepare" action returns. */
export type Prepared = { request: { question: string; context?: string | null; constraints?: { in_scope?: string[]; out_of_scope?: string[] } }; lab_name?: string };

export const newCard = (init: Partial<Card> = {}): Card => ({
  question: "", context: "", in_scope: [], out_of_scope: [], sources: [...SOURCES],
  max_cost_usd: CAPS.includes(LIMITS.max_cost_usd.default) ? LIMITS.max_cost_usd.default : CAPS[0],
  max_cycles: LIMITS.max_cycles.default, include_datasets: false, origin: "direct", ...init,
});

export const cardFromPrepared = (p: Prepared): Card => newCard({
  question: p.request.question ?? "",
  context: p.request.context ?? "",
  in_scope: (p.request.constraints?.in_scope ?? []).slice(0, MAX_PHRASES),
  out_of_scope: (p.request.constraints?.out_of_scope ?? []).slice(0, MAX_PHRASES),
  origin: "guided",
});

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();

/** Add a scope phrase, or say why it cannot be added. */
export function addPhrase(list: string[], text: string, other: string[] = []): { list: string[]; error?: string } {
  const t = tidy(text);
  if (!t) return { list };
  if (t.length > 160) return { list, error: "Keep each phrase under 160 characters." };
  if (list.some((x) => x.toLowerCase() === t.toLowerCase())) return { list, error: "That phrase is already there." };
  if (other.some((x) => x.toLowerCase() === t.toLowerCase())) return { list, error: "That phrase is already on the other list." };
  if (list.length >= MAX_PHRASES) return { list, error: `At most ${MAX_PHRASES} phrases.` };
  return { list: [...list, t] };
}

/** The card, mapped into exactly the request POST /v1/runs takes. */
export function cardToRequest(c: Card): ResearchRequest {
  const req: ResearchRequest = {
    question: tidy(c.question),
    constraints: {
      in_scope: c.in_scope.map(tidy).filter(Boolean),
      out_of_scope: c.out_of_scope.map(tidy).filter(Boolean),
      allowed_sources: SOURCES.filter((s) => c.sources.includes(s)),
      evidence_access: "abstracts",
      include_datasets: c.include_datasets,
    },
    budget: { max_cost_usd: c.max_cost_usd, max_cycles: c.max_cycles },
    metadata: { origin: c.origin },
  };
  if (c.context.trim()) req.context = c.context.trim();
  return req;
}

const FRIENDLY: [RegExp, string][] = [
  [/^question must be/, "Write a question of 10 to 400 characters."],
  [/^constraints\.allowed_sources/, "Pick at least one source to search."],
  [/both in and out of scope: (.*)/, "These phrases are both in and out of scope: $1."],
  [/^context must be at most/, "Keep the context under 4000 characters."],
];
const friendly = (m: string) => {
  for (const [re, say] of FRIENDLY) { const x = m.match(re); if (x) return say.replace("$1", x[1] ?? ""); }
  return m.charAt(0).toUpperCase() + m.slice(1) + (/[.!?]$/.test(m) ? "" : ".");
};

/** Validate with the same rules the API uses, in words a visitor can act on. */
export function checkCard(c: Card): { ok: true; request: ResearchRequest } | { ok: false; problems: string[] } {
  const request = cardToRequest(c);
  if (!request.constraints!.allowed_sources!.length) return { ok: false, problems: ["Pick at least one source to search."] };
  const v = validateRequest(request);
  if (v.ok) return { ok: true, request };
  const raw = (v.error.details?.problems as string[] | undefined) ?? [v.error.message];
  return { ok: false, problems: [...new Set(raw.map(friendly))] };
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
export const money = (usd: string | number) => `$${Number(usd).toFixed(2)}`;

/** One plain statement of what the run will and will not do, read from the card. */
export function willWont(c: Card): { will: string; wont: string } {
  const sources = list(SOURCES.filter((s) => c.sources.includes(s)).map((s) => SOURCE_LABEL[s])) || "no sources";
  const cycles = c.max_cycles === 1 ? "one cycle" : `up to ${c.max_cycles} cycles`;
  return {
    will: `It will search ${sources} for titles and abstracts, propose competing hypotheses, try to knock each one down against fixed review criteria, and propose a test, over ${cycles}${c.include_datasets ? ", and look for datasets on DataCite for proposed tests" : ""}. It stops at an estimated ${money(c.max_cost_usd)}.`,
    wont: "It won't read full texts or show the run to anyone else, and it won't run a proposed test until you approve its budget and compute hours on the report. A candidate that passes has cleared AI review checks against the abstracts found, nothing more.",
  };
}

/** What a report's proposed tests are, in the website's words: a test runs once the person approves it. */
export const PROPOSED_TESTS = "A proposed test runs only after you approve its budget and compute hours.";

/** A report's limitations as its page shows them. The contract's line about experiments describes the review on its
 *  own; the page, which carries the launch step, says it as PROPOSED_TESTS. Downloads keep the contract's words. */
export const shownLimitations = (lines: readonly string[]) => [...new Set(lines.map((line) => (/^No experiment was run\b/.test(line) ? PROPOSED_TESTS : line)))];

/* ---------- Run status ---------- */

export const STEPS: { phase: Exclude<Phase, "finished">; label: string }[] = [
  { phase: "planning", label: "Planning" },
  { phase: "retrieving", label: "Searching" },
  { phase: "synthesizing", label: "Proposing" },
  { phase: "reviewing", label: "Reviewing" },
  { phase: "adapting", label: "Revising strategy" },
  { phase: "reporting", label: "Reporting" },
];
export type StepState = "done" | "now" | "todo" | "skipped" | "halted";

export const isActive = (s: ExecutionStatus) => !isTerminal(s);

/** The calm progress strip: one state per phase, from the run view and the last phase seen in its events. */
export function progress(run: Pick<RunView, "status" | "phase" | "cycle">, lastPhase?: Phase): { phase: Phase; label: string; state: StepState }[] {
  const idx = (p: Phase) => STEPS.findIndex((s) => s.phase === p);
  const adapt = idx("adapting");
  const revised = run.cycle > 1;
  if (run.status === "queued") return STEPS.map((s) => ({ ...s, state: "todo" }));
  if (run.status === "completed") return STEPS.map((s, i) => ({ ...s, state: i === adapt && !revised ? "skipped" : "done" }));
  const terminal = isTerminal(run.status);
  const at = run.phase === "finished" ? (lastPhase && lastPhase !== "finished" ? lastPhase : "reporting") : run.phase;
  const cur = Math.max(0, idx(at));
  return STEPS.map((s, i) => {
    let state: StepState = i < cur ? "done" : i === cur ? (terminal ? "halted" : "now") : "todo";
    if (i === adapt && i < cur && !revised) state = "skipped";
    if (i === adapt && i > cur && revised) state = "done"; // a later cycle has already been through revision
    return { ...s, state };
  });
}

export const STATUS_LABEL: Record<ExecutionStatus, string> = {
  queued: "Queued", running: "Running", cancelling: "Cancelling", completed: "Completed", stopped: "Stopped", cancelled: "Cancelled", failed: "Failed",
};

const PHASE_TEXT: Record<Phase, string> = {
  planning: "Planning the investigation and fixing the review criteria",
  retrieving: "Searching scholarly sources",
  synthesizing: "Proposing competing hypotheses",
  reviewing: "Reviewing each candidate against the fixed criteria",
  adapting: "Revising the research strategy",
  reporting: "Writing the report",
  finished: "Finished",
};

export const STOP_REASON: Record<StopReason, string> = {
  objective_met: "A candidate passed every review check, so the lab stopped.",
  cycle_limit: "Every planned cycle ran and no candidate passed every review check.",
  budget_limit: "The run reached its spending or search cap.",
  deadline: "The run reached its time limit.",
  user_cancelled: "The run was cancelled from this account.",
  needs_clarification: "The question was too ambiguous to plan. Answer the questions below and start a new run.",
  policy_refusal: "The lab does not research this kind of request.",
  insufficient_evidence: "The searches worked, but too little relevant evidence came back to judge.",
  provider_failure: "Essential search or model providers stayed unavailable.",
  internal_error: "Something went wrong inside the lab.",
};

export const stopReasonText = (r: StopReason | null | undefined, status?: ExecutionStatus) =>
  r ? STOP_REASON[r] : status === "cancelled" ? STOP_REASON.user_cancelled : status === "failed" ? STOP_REASON.internal_error : "";

type Line = Pick<RunView, "status" | "phase" | "cycle" | "stop_reason" | "limits">;
/** What is happening, after the status word: the phase while active, the stop reason once terminal. */
export function statusDetail(run: Line): string {
  if (run.status === "queued") return "It starts in a moment; you can close this tab.";
  if (run.status === "cancelling") return "No new paid work starts; calls already in flight may finish.";
  if (run.status === "running") return `${PHASE_TEXT[run.phase]}, cycle ${run.cycle} of ${run.limits.max_cycles}.`;
  return stopReasonText(run.stop_reason, run.status);
}
/** One line for the aria-live status region. */
export const statusLine = (run: Line) => `${STATUS_LABEL[run.status]}. ${statusDetail(run)}`.trim();

export const OUTCOME_TEXT: Record<ResearchOutcome, string> = {
  candidate_passed_checks: "A candidate passed the configured AI review checks",
  no_candidate_passed: "No candidate passed every review check",
  insufficient_evidence: "Too little relevant evidence to judge",
  not_assessed: "Not assessed",
};

/* ---------- Report ---------- */

export type CandidateGroup = { key: string; title: string; items: Candidate[] };

/** Passed candidates first (the recommended one leading), then the rest by cycle. */
export function candidateGroups(r: Report): CandidateGroup[] {
  const rec = r.assessment.recommended_candidate_id;
  const passed = r.candidates.filter((c) => c.status === "passed_checks")
    .sort((a, b) => Number(b.id === rec) - Number(a.id === rec) || a.cycle - b.cycle || a.id.localeCompare(b.id, undefined, { numeric: true }));
  const rest = r.candidates.filter((c) => c.status !== "passed_checks");
  const cycles = [...new Set(rest.map((c) => c.cycle))].sort((a, b) => a - b);
  const groups: CandidateGroup[] = passed.length ? [{ key: "passed", title: "Passed review", items: passed }] : [];
  for (const k of cycles) {
    const items = rest.filter((c) => c.cycle === k)
      .sort((a, b) => Number(a.status === "unassessed") - Number(b.status === "unassessed") || a.id.localeCompare(b.id, undefined, { numeric: true }));
    const kinds = new Set(items.map((c) => c.status));
    const what = kinds.size > 1 ? "did not pass or not reviewed" : kinds.has("unassessed") ? "not reviewed" : "did not pass";
    groups.push({ key: `cycle-${k}`, title: `Cycle ${k}: ${what}`, items });
  }
  return groups;
}

export const MARK = {
  pass: { symbol: "✓", word: "pass" },
  fail: { symbol: "✕", word: "FAIL" },
  unknown: { symbol: "?", word: "unknown" },
} as const;

export const tally = (c: Candidate) => ({
  pass: c.review.filter((x) => x.result === "pass").length,
  fail: c.review.filter((x) => x.result === "fail").length,
  unknown: c.review.filter((x) => x.result === "unknown").length,
});

export const CANDIDATE_STATUS: Record<Candidate["status"], string> = {
  passed_checks: "Passed the configured AI review checks",
  rejected: "Did not pass review",
  unassessed: "Not reviewed",
};

/** Compare only against a source that the report actually contains. */
export function priorComparison(candidate: Candidate, report: Report) {
  const prior = candidate.prior_work;
  const source = report.sources.find((entry) => entry.id === prior?.closest_source_id);
  const inspected = source?.access === "abstract" || source?.access === "full_text";
  const access = source ? { abstract: "Abstract inspected", full_text: "Full text inspected", metadata: "Metadata only" }[source.access] : null;
  return {
    source,
    access,
    finding: inspected ? prior?.what_it_shows?.trim() : undefined,
    difference: inspected ? prior?.difference?.trim() : undefined,
  };
}

/** The candidate the report recommends, or failing that the first that passed. */
export const focusCandidate = (r: Report) =>
  r.candidates.find((c) => c.id === r.assessment.recommended_candidate_id) ?? r.candidates.find((c) => c.status === "passed_checks") ?? null;

/** A portable note for one idea, without a private run link. */
export function candidateNote(candidate: Candidate, report: Report): string {
  const test = candidate.proposed_test;
  const prior = priorComparison(candidate, report);
  const sections = [
    `${candidate.name}\n${CANDIDATE_STATUS[candidate.status]}`,
    `Research question\n${report.question.original}`,
    `Hypothesis\n${candidate.hypothesis}`,
  ];
  if (prior.source) {
    sections.push(`Closest prior work\n${prior.source.title}\n${prior.source.url}\n${prior.access}`);
    if (prior.finding) sections.push(`What the lab found in this source\n${prior.finding}`);
    if (prior.difference) sections.push(`What this idea might add\n${prior.difference}`);
    if (prior.source.access === "metadata") sections.push("The difference still needs checking against the paper.");
  } else {
    sections.push("Closest prior work\nThe report does not link a closest source.");
  }
  if (test) {
    sections.push(`Proposed test\n${test.summary}`);
    if (test.setup && test.setup !== test.summary) sections.push(`Setup\n${test.setup}`);
    if (test.baseline) sections.push(`Baseline\n${test.baseline}`);
    if (test.measurements.length) sections.push(`Measurements\n${test.measurements.join("\n")}`);
    sections.push(`What would count against it\n${test.falsification || "The report does not specify a result."}`);
  } else {
    sections.push("Proposed test\nThe report does not record an experiment for this idea.");
  }
  return sections.join("\n\n");
}

/** What is still unresolved about the focus candidate, plus the question's own assumptions. */
export function uncertainty(r: Report): string[] {
  const c = focusCandidate(r);
  const name = new Map(r.review_contract.criteria.map((k) => [k.id, k.name]));
  const out: string[] = [];
  if (c) {
    for (const x of c.review) if (x.result === "unknown") out.push(`${name.get(x.criterion_id) ?? x.criterion_id} could not be assessed: ${x.note}`);
    out.push(...c.counterevidence);
    for (const m of c.proposed_test?.missing ?? []) out.push(`Missing from the proposed test: ${m.replace(/^./, (ch) => ch.toLowerCase())}`);
  }
  for (const a of r.question.assumptions) out.push(`Assumed: ${a}`);
  return out;
}

export const failedSearches = (r: Report) => r.coverage.queries.filter((q) => !q.ok);

/* ---------- Launching the proposed test ---------- */

/** What the person types before a launch: a budget in US dollars and whole compute hours. */
export type LaunchForm = { budget: string; hours: string };
/** The caps a launch was queued with, and when. A queued launch holds nothing else: no progress and no result. */
export type Launch = { budget_usd: string; compute_hours: number; queued_at: string };
export type LaunchCaps = Pick<Launch, "budget_usd" | "compute_hours">;
export type LaunchProblem = { ok: false; budget: boolean; hours: boolean; message: string };
export type LaunchCheck = ({ ok: true } & LaunchCaps) | LaunchProblem;

/** The most one launch may ask for. */
export const LAUNCH_MAX = { budget_usd: 100_000, compute_hours: 1_000 } as const;
/** Where a full run can be watched from launch to result: a recorded study. */
export const LAUNCH_STUDY = { label: "Watch a full run on the encrypted-math study", href: "/?example=encrypted-math" } as const;
/** The line under the two fields. A problem takes its place, so no problem may be longer than it. */
export const LAUNCH_HINT = "The budget is the most this experiment may spend. Compute hours are the most it may run.";

/** Where this browser keeps the launch queued for one run's proposed test. */
export const launchKey = (runId: string) => `rh-launch-${runId}`;

/** "$250", "$250.50", "$100,000": whole dollars are written without cents. */
export const dollars = (usd: string | number) => {
  const [whole, cents] = Number(usd).toFixed(2).split(".");
  return `$${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${cents === "00" ? "" : `.${cents}`}`;
};

// A plain decimal: no exponent and no separators, so what was typed is what is queued.
const PLAIN_NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)$/;

function budgetProblem(text: string): string | null {
  if (!text) return "Set a budget before you launch.";
  if (!PLAIN_NUMBER.test(text)) return "Enter the budget as a number of dollars.";
  const value = Number(text);
  if (value <= 0) return "Set a budget above $0.";
  if ((text.split(".")[1] ?? "").replace(/0+$/, "").length > 2) return "Enter the budget in dollars and cents.";
  if (value > LAUNCH_MAX.budget_usd) return `Set a budget of ${dollars(LAUNCH_MAX.budget_usd)} or less.`;
  return null;
}

function hoursProblem(text: string): string | null {
  if (!text) return "Set the compute hours before you launch.";
  if (!PLAIN_NUMBER.test(text) || !Number.isInteger(Number(text))) return "Enter the compute hours as a whole number.";
  const value = Number(text);
  if (value < 1) return "Set at least 1 compute hour.";
  if (value > LAUNCH_MAX.compute_hours) return `Set ${LAUNCH_MAX.compute_hours.toLocaleString("en-US")} compute hours or fewer.`;
  return null;
}

/** The two caps, checked. One sentence says what to fix: the budget first, then the hours. */
export function validateLaunch(form: LaunchForm): LaunchCheck {
  const budget = form.budget.trim(), hours = form.hours.trim();
  const b = budgetProblem(budget), h = hoursProblem(hours);
  if (b === null && h === null) return { ok: true, budget_usd: Number(budget).toFixed(2), compute_hours: Number(hours) };
  return { ok: false, budget: b !== null, hours: h !== null, message: !budget && !hours ? "Set a budget and compute hours before you launch." : (b ?? h)! };
}

/** The launch as it joins the queue. */
export const queueLaunch = (caps: LaunchCaps, now: Date): Launch => ({ budget_usd: caps.budget_usd, compute_hours: caps.compute_hours, queued_at: now.toISOString() });

/** A stored launch, read back. Anything this page did not write is no launch at all, and nothing but the caps and the time is kept. */
export function parseLaunch(text: string | null | undefined): Launch | null {
  if (!text) return null;
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!raw || typeof raw !== "object") return null;
  const { budget_usd, compute_hours, queued_at } = raw as Record<string, unknown>;
  if (typeof budget_usd !== "string" || typeof compute_hours !== "number" || typeof queued_at !== "string") return null;
  const check = validateLaunch({ budget: budget_usd, hours: String(compute_hours) });
  if (!check.ok || check.budget_usd !== budget_usd) return null;
  const at = Date.parse(queued_at);
  if (Number.isNaN(at) || new Date(at).toISOString() !== queued_at) return null;
  return { budget_usd, compute_hours, queued_at };
}

/** The form a withdrawn launch goes back to: its two caps, ready to edit. */
export const launchForm = (launch: Launch | null): LaunchForm =>
  launch ? { budget: launch.budget_usd.replace(/\.00$/, ""), hours: String(launch.compute_hours) } : { budget: "", hours: "" };

/* ---------- The tab title ---------- */

const SITE = "Rabbithole", TITLE_LENGTH = 60;

/** What the tab says for a run: its question once it has loaded, cut at a word near 60 characters. */
export function runTitle(state: { question?: string | null; missing?: boolean }): string {
  if (state.missing) return `Run not found | ${SITE}`;
  const chars = Array.from((state.question ?? "").replace(/\s+/g, " ").trim());
  if (!chars.length) return `Research run | ${SITE}`;
  if (chars.length <= TITLE_LENGTH) return `${chars.join("")} | ${SITE}`;
  const head = chars.slice(0, TITLE_LENGTH + 1).join(""), space = head.lastIndexOf(" ");
  const kept = space >= TITLE_LENGTH / 2 ? head.slice(0, space) : chars.slice(0, TITLE_LENGTH).join("");
  return `${kept.replace(/[\s,;:.!?-]+$/, "")}… | ${SITE}`;
}

/* ---------- Events ---------- */

/** Merge a new page of events into what is already shown: no duplicates, in cursor order. */
export function mergeEvents(have: RunEvent[], page: RunEvent[]): RunEvent[] {
  if (!page.length) return have;
  const all = new Map(have.map((e) => [e.id, e]));
  for (const e of page) all.set(e.id, e);
  return [...all.values()].sort((a, b) => a.id - b.id);
}

/** The latest phase the events mention before the run finished, for runs that stop mid-way. */
export const lastWorkingPhase = (events: RunEvent[]): Phase | undefined => [...events].reverse().find((e) => e.phase !== "finished")?.phase;

/** A running summary while no report exists yet. */
export function soFar(events: RunEvent[]) {
  const n = (t: RunEvent["type"]) => events.filter((e) => e.type === t).length;
  const reviews = events.filter((e) => e.type === "review.done");
  return {
    searches: n("search.done"), failed: n("search.failed"),
    proposed: events.filter((e) => e.type === "candidates.proposed").reduce((a, e) => a + (Array.isArray(e.data.candidates) ? e.data.candidates.length : typeof e.data.count === "number" ? e.data.count : 0), 0),
    reviewed: reviews.length, passed: reviews.filter((e) => e.data.status === "passed_checks" || e.data.passed === true).length, revisions: n("strategy.revised"),
  };
}

export const elapsed = (from: string, to: string) => {
  const s = Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 1000)), m = Math.floor(s / 60), h = Math.floor(m / 60);
  return h ? `${h}h ${String(m % 60).padStart(2, "0")}m` : m ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
};

/* ---------- Connect your agent ---------- */

/** "alpha": keys and the hosted MCP endpoint are offered. "soon": the section only describes them. */
export type AgentAccess = "alpha" | "soon";

export function apiBaseFrom(env: { VITE_RH_API_URL?: string; VITE_SUPABASE_URL?: string }): string {
  const base = env.VITE_RH_API_URL?.trim() || `${(env.VITE_SUPABASE_URL ?? "").trim().replace(/\/+$/, "")}/functions/v1/research-api`;
  return base.replace(/\/+$/, "");
}

/** Commands reference the user's local secret. The snippets themselves are safe to share. */
export function snippets(apiBase: string) {
  const auth = 'Authorization: Bearer $RABBITHOLE_API_KEY';
  return {
    claude: `claude mcp add --transport http rabbithole ${apiBase}/mcp --header "${auth}"`,
    // Gemini CLI: the user scope, so the server is there in every project (the default scope is the project).
    gemini: `gemini mcp add --scope user --transport http --header "${auth}" rabbithole ${apiBase}/mcp`,
    // GitHub Copilot reads header values from the environment, so the key itself never goes in the file.
    copilot: JSON.stringify({ mcpServers: { rabbithole: { type: "http", url: `${apiBase}/mcp`, headers: { Authorization: "Bearer ${RABBITHOLE_API_KEY}" }, tools: ["*"] } } }, null, 2),
    json: JSON.stringify({ mcpServers: { rabbithole: { type: "http", url: `${apiBase}/mcp`, headers: { Authorization: "Bearer YOUR_API_KEY" } } } }, null, 2),
    curl: `curl -fsS "${apiBase}/v1/runs?limit=1" \\\n  -H "${auth}"`,
    startRun: [
      '# New question: unset RH_REQUEST_ID first. Retry: keep its current value.',
      ': "${RH_REQUEST_ID:=$(uuidgen)}"',
      `curl -sS -X POST "${apiBase}/v1/runs" \\`,
      `  -H "${auth}" \\`,
      '  -H "Content-Type: application/json" \\',
      '  -H "Idempotency-Key: $RH_REQUEST_ID" \\',
      `  -d '{"question": "Why do some songs get stuck in your head?", "budget": {"max_cost_usd": "0.50"}}'`,
      '',
      '# Replace RUN_ID with the ID returned above. Fetch the result when finished.',
      `curl -H "${auth}" "${apiBase}/v1/runs/RUN_ID"`,
      `curl -H "${auth}" "${apiBase}/v1/runs/RUN_ID/result"`,
    ].join("\n"),
    sdk: [
      `import { Rabbithole } from "@rabbithole/sdk";`,
      ``,
      `const client = new Rabbithole({ apiKey: process.env.RABBITHOLE_API_KEY, baseUrl: "${apiBase}" });`,
      `const preview = await client.runs.preview({`,
      `  question: "Why do some songs get stuck in your head?",`,
      `  budget: { max_cost_usd: "0.50" },`,
      `});`,
      `console.log(preview.request.question, preview.request.budget);`,
    ].join("\n"),
  };
}

/** The alpha's limits, stated from the contract so the page cannot drift from the service. */
export const ALPHA_LIMITS = [
  `Each run is capped at ${money(LIMITS.max_cost_usd.max)} (default ${money(LIMITS.max_cost_usd.default)}) and ${LIMITS.max_cycles.max} cycles; an account can spend ${money(SERVICE_DEFAULTS.workspace_daily_usd)} a day and run ${SERVICE_DEFAULTS.max_active_runs_per_workspace} at once.`,
  "Runs are private to the account that started them. Runs your agent starts appear under Your runs here.",
  "Evidence is titles and abstracts only, and every cost shown is an estimate.",
];
