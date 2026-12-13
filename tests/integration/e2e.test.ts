// End to end, with nothing faked but the model and the search providers:
// the HTTP API (pure router) -> the real rh_* SQL on PGlite (through rpc_store) -> the real stages.
// This is the seam where the separate fakes of each team could disagree, so it gets its own test.
import { after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { closeAll, closeClones, freshDb } from "../execution/db.ts";
import { handle, type Deps as ApiDeps } from "../../supabase/functions/research-api/router.ts";
import { sha256Hex } from "../../supabase/functions/_shared/http/auth.ts";
import { createSearchClient, createSources } from "../../supabase/functions/_shared/research/sources.ts";
import { executeJob } from "../../supabase/functions/_shared/research/run_job.ts";
import type { Deps } from "../../supabase/functions/_shared/research/types.ts";
import type { RunStore } from "../../supabase/functions/_shared/execution/port.ts";
import { reportProblems } from "../../packages/contracts/src/index.ts";
import { FakeModel, FakeSearch } from "../research/fakes.ts";
import { ADAPT, EXPLORE, PLAN, idea, judged, verdict } from "../research/scenario.ts";

afterEach(closeClones);
after(closeAll);

const KEY = "rh_live_" + "e".repeat(64);
const OTHER = "rh_live_" + "f".repeat(64);
const QUESTION = "Why do some songs get stuck in your head for hours?";

async function world(review: (claim: string) => ReturnType<typeof verdict>) {
  const db = await freshDb();
  const store: RunStore = db.store;
  await store.createApiKey(await store.workspaceForUser(crypto.randomUUID()), { prefix: KEY.slice(0, 12), hash: await sha256Hex(KEY), name: "e2e" });
  await store.createApiKey(await store.workspaceForUser(crypto.randomUUID()), { prefix: OTHER.slice(0, 12), hash: await sha256Hex(OTHER), name: "other" });
  const api: ApiDeps = { store, verifyJwt: async () => null, wakeWorker: async () => {} };
  const call = async (method: string, path: string, body?: unknown, key = KEY) => {
    const res = await handle(new Request(`https://x.supabase.co/research-api${path}`, {
      method, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": "e2e-1" }, body: body === undefined ? undefined : JSON.stringify(body),
    }), api);
    const text = await res.text();
    try { return { status: res.status, body: JSON.parse(text) }; } catch { return { status: res.status, body: text }; }
  };
  const model = new FakeModel((c, n) => {
    switch (c.label) {
      case "plan": return PLAN;
      case "explore": return EXPLORE;
      case "synthesize": return { ideas: [1, 2, 3].map((i) => idea(n, i)) };
      case "review": return review(judged(c));
      case "adapt": return ADAPT;
      default: throw new Error(`unexpected ${c.label}`);
    }
  });
  const deps: Deps = { store, model, search: new FakeSearch(), now: () => new Date(), log: { info() {}, warn() {}, error() {} } };
  const drain = async (limit = 200) => {
    const ran: string[] = [];
    for (let i = 0; i < limit; i++) {
      const [job] = await store.claim(1, 150);
      if (!job) return ran;
      ran.push(job.key);
      await executeJob(job, deps);
    }
    throw new Error("did not settle");
  };
  return { db, store, call, drain, model, deps };
}

test("a run started over HTTP adapts once, passes in cycle 2, and returns a publishable report", async () => {
  // Cycle 1: every idea fails K1. Cycle 2: idea 2.2 passes everything.
  const w = await world((claim) => verdict(claim === "2.2" ? ["pass", "pass", "pass", "pass"] : ["fail", "pass", "pass", "pass"]));
  const a = await w.call("POST", "/v1/runs", { question: QUESTION, budget: { max_cost_usd: "2.00", max_cycles: 2 } });
  assert.equal(a.status, 202, JSON.stringify(a.body));
  const id = a.body.run_id;

  // The same request with the same key returns the same run.
  const again = await w.call("POST", "/v1/runs", { question: QUESTION, budget: { max_cost_usd: "2.00", max_cycles: 2 } });
  assert.equal(again.body.run_id, id);
  assert.equal(again.body.created, false);

  const notReady = await w.call("GET", `/v1/runs/${id}/result`);
  assert.equal(notReady.status, 409);
  assert.equal(notReady.body.error.code, "not_ready");

  const ran = await w.drain();
  assert.deepEqual(ran.filter((k) => !k.includes("explore") && !k.includes("review")), ["plan", "c1-synthesize", "c1-decide", "c1-adapt", "c2-synthesize", "c2-decide", "assemble"]);

  const run = await w.call("GET", `/v1/runs/${id}`);
  assert.equal(run.body.status, "completed");
  assert.equal(run.body.research_outcome, "candidate_passed_checks");
  assert.equal(run.body.stop_reason, "objective_met");
  assert.equal(run.body.report_completeness, "full");
  assert.equal(run.body.poll_after_seconds, null);

  const res = await w.call("GET", `/v1/runs/${id}/result`);
  assert.equal(res.status, 200);
  const report = res.body.report;
  assert.deepEqual(reportProblems(report), []);
  assert.equal(report.assessment.recommended_candidate_id, "C2.2");
  assert.equal(report.candidates.filter((c: any) => c.status === "rejected").length, 5);
  assert.equal(report.strategy_history.length, 2);
  assert.equal(report.review_contract.criteria[0].id, "K1");

  const md = await w.call("GET", `/v1/runs/${id}/result?format=markdown`);
  assert.match(md.body, /Proposed test \(not run\)/);

  const events = await w.call("GET", `/v1/runs/${id}/events?after=0&limit=200`);
  const types = events.body.events.map((e: any) => e.type);
  for (const t of ["run.accepted", "run.started", "plan.ready", "candidates.proposed", "strategy.revised", "run.finished"]) assert.ok(types.includes(t), `missing event ${t}`);
  assert.equal(events.body.done, true);

  const telemetry = await w.call("GET", `/v1/runs/${id}/telemetry`);
  assert.equal(telemetry.status, 200);
  assert.equal(telemetry.body.published_report.rejected, 5);
  assert.equal(telemetry.body.published_report.passed_checks, 1);
  assert.equal(telemetry.body.event_window.strategy_revisions, 1);
  assert.equal(telemetry.body.current_usage.model_calls, w.model.calls.length);
  assert.equal(telemetry.body.current_usage.reserved_cost_usd, "0.000000");
  assert.equal((await w.call("GET", `/v1/runs/${id}/telemetry`, undefined, OTHER)).status, 404);

  // Usage was reserved and settled for every model call.
  assert.equal(run.body.usage.model_calls, w.model.calls.length);
  assert.equal(run.body.usage.reconciliation, "settled");

  // Another workspace cannot see any of it.
  for (const path of [`/v1/runs/${id}`, `/v1/runs/${id}/result`, `/v1/runs/${id}/events`]) assert.equal((await w.call("GET", path, undefined, OTHER)).status, 404);
  assert.equal((await w.call("POST", `/v1/runs/${id}/cancel`, undefined, OTHER)).status, 404);

  // Hosted MCP returns the same run as a compact summary.
  const mcp = await w.call("POST", "/mcp", { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "rabbithole_get_result", arguments: { run_id: id } } });
  assert.equal(mcp.status, 200);
  assert.equal(mcp.body.result.isError ?? false, false);
  assert.match(JSON.stringify(mcp.body.result.structuredContent), /candidate_passed_checks/);
});

test("every idea failing in every cycle completes with no candidate passed and a full report", async () => {
  const w = await world(() => verdict(["fail", "pass", "pass", "pass"]));
  const id = (await w.call("POST", "/v1/runs", { question: QUESTION, budget: { max_cost_usd: "2.00", max_cycles: 2 } })).body.run_id;
  await w.drain();
  const run = (await w.call("GET", `/v1/runs/${id}`)).body;
  assert.deepEqual([run.status, run.research_outcome, run.stop_reason, run.report_completeness], ["completed", "no_candidate_passed", "cycle_limit", "full"]);
  const report = (await w.call("GET", `/v1/runs/${id}/result`)).body.report;
  assert.deepEqual(reportProblems(report), []);
  assert.equal(report.assessment.recommended_candidate_id, null);
});

test("cancelling mid-run admits no new paid work and ends cancelled with a published report", async () => {
  const w = await world(() => verdict(["pass", "pass", "pass", "pass"]));
  const id = (await w.call("POST", "/v1/runs", { question: QUESTION })).body.run_id;
  const [plan] = await w.store.claim(1, 150);
  await executeJob(plan, { store: w.store, model: w.model, search: new FakeSearch(), now: () => new Date(), log: { info() {}, warn() {}, error() {} } });
  const callsBefore = w.model.calls.length;
  const c = await w.call("POST", `/v1/runs/${id}/cancel`);
  assert.equal(c.status, 200);
  assert.equal(c.body.status, "cancelling");
  assert.equal((await w.call("POST", `/v1/runs/${id}/cancel`)).body.status, "cancelling"); // idempotent
  const ran = await w.drain();
  assert.deepEqual(ran, ["assemble"]);
  assert.equal(w.model.calls.length, callsBefore, "no model call after the cancel");
  const run = (await w.call("GET", `/v1/runs/${id}`)).body;
  assert.equal(run.status, "cancelled");
  assert.equal(run.stop_reason, "user_cancelled");
  assert.notEqual(run.report_completeness, "full");
  const res = await w.call("GET", `/v1/runs/${id}/result`);
  assert.equal(res.status, 200);
  assert.deepEqual(reportProblems(res.body.report), []);
});

test("the minimum cap stops on budget_limit, never exceeds the cap, and still publishes a valid report", async () => {
  const w = await world(() => verdict(["fail", "pass", "pass", "pass"]));
  const id = (await w.call("POST", "/v1/runs", { question: QUESTION, budget: { max_cost_usd: "0.05", max_cycles: 3 } })).body.run_id;
  await w.drain();
  const run = (await w.call("GET", `/v1/runs/${id}`)).body;
  assert.equal(run.stop_reason, "budget_limit");
  assert.equal(run.status, "stopped");
  assert.ok(Number(run.usage.estimated_cost_usd) <= 0.05, `spent ${run.usage.estimated_cost_usd}`);
  const [{ s }] = await w.db.sql<{ s: string }>("select coalesce(sum(coalesce(actual_micros, reserved_micros)), 0)::text s from research.usage where run_id = $1", [id]);
  assert.ok(Number(s) <= 50_000, `ledger total ${s} micros`);
  const res = await w.call("GET", `/v1/runs/${id}/result`);
  assert.equal(res.status, 200);
  assert.deepEqual(reportProblems(res.body.report), []);
});

test("telemetry can see a later event window while a cancelled run publishes its partial report", async (t) => {
  const w = await world(() => verdict(["pass", "pass", "pass", "pass"]));
  const created = await w.call("POST", "/v1/runs", { question: QUESTION });
  const id = created.body.run_id;
  const path = `/v1/runs/${id}/telemetry`;
  const [plan] = await w.store.claim(1, 150);
  await executeJob(plan, w.deps);
  const [explore] = await w.store.claim(1, 150);
  const pending = await w.store.reserve({ job_id: explore.id, attempt: explore.attempt }, { kind: "model", micros: 1200 });
  assert.ok(pending.ok);
  await w.store.settle(pending.reservation_id, { uncertain: true });
  await executeJob(explore, w.deps);
  await w.call("POST", `/v1/runs/${id}/cancel`);
  const before = await w.call("GET", path);
  assert.equal(before.status, 200);
  assert.equal(before.body.status, "cancelling");
  assert.equal(before.body.current_usage.reconciliation, "pending");
  assert.equal(before.body.current_usage.reserved_cost_usd, "0.001200");

  // The run row has been read. Let a worker publish before the event-prefix RPC runs.
  const events = w.store.events.bind(w.store);
  t.mock.method(w.store, "events", async (...args: Parameters<RunStore["events"]>) => {
    assert.deepEqual(await w.drain(), ["assemble"]);
    return events(...args);
  }, { times: 1 });
  const during = await w.call("GET", path);
  assert.equal(during.status, 200);
  assert.equal(during.body.status, "cancelling");
  assert.equal(during.body.finished_at, null);
  assert.equal(during.body.published_report, null);
  assert.deepEqual(during.body.current_usage, before.body.current_usage);
  assert.ok(during.body.event_window.last_included_cursor > before.body.event_window.last_included_cursor);

  const published = await w.call("GET", path);
  assert.equal(published.status, 200);
  assert.equal(published.body.status, "cancelled");
  assert.equal(published.body.report_completeness, "partial");
  assert.ok(published.body.published_report.sources_inspected > 0);
  assert.deepEqual(published.body.event_window, during.body.event_window);
  assert.equal(published.body.current_usage.reserved_cost_usd, "0.001200");

  // A late settlement changes current usage even after the report is frozen.
  await w.store.settle(pending.reservation_id, { micros: 700, input_tokens: 8, output_tokens: 3 });
  const settled = await w.call("GET", path);
  assert.equal(settled.status, 200);
  assert.equal(settled.body.current_usage.reserved_cost_usd, "0.000000");
  assert.equal(settled.body.current_usage.reconciliation, "settled");
  assert.equal(settled.body.current_usage.settled_cost_usd, (Number(published.body.current_usage.settled_cost_usd) + 0.000700).toFixed(6));
  assert.equal(settled.body.current_usage.input_tokens, published.body.current_usage.input_tokens + 8);
  assert.equal(settled.body.current_usage.output_tokens, published.body.current_usage.output_tokens + 3);
  assert.deepEqual(settled.body.published_report, published.body.published_report);
});

// Exercise the actual provider adapters and reservations, substituting only the HTTP transport.
async function sourceRun(max_searches: number) {
  const w = await world(() => verdict(["pass", "pass", "pass", "pass"], { datasets: ["D1"] }));
  const answer = w.model.script;
  w.model.script = (c, n) => {
    if (c.label === "plan") return { ...PLAN, team: [{ ...PLAN.team[0], source: "europepmc" }] };
    if (c.label === "synthesize") return { ideas: [idea(1, 1, { prior_queries: ["music memory", "auditory recall"], data_query: "music recall" })] };
    return answer(c, n);
  };
  const calls: string[] = [];
  w.deps.search = createSearchClient(createSources({
    env: () => undefined, warn() {},
    fetch: async (url) => {
      const host = new URL(url).host;
      calls.push(host);
      if (host === "www.ebi.ac.uk") return Response.json({ resultList: { result: [
        { source: "MED", id: "42", title: "Auditory memory", abstractText: "Some observations." },
      ] } });
      if (host === "datadryad.org") return Response.json({ _embedded: { "stash:datasets": [
        { identifier: "doi:10.5061/dryad.abc", title: "Recall diary" },
      ] } });
      return new Response("Provider busy", { status: 429 });
    },
  }));
  const created = await w.call("POST", "/v1/runs", {
    question: QUESTION,
    constraints: { allowed_sources: ["europepmc"], include_datasets: true, allowed_dataset_sources: ["dryad", "zenodo"] },
    budget: { max_cycles: 1, max_searches },
  });
  assert.equal(created.status, 202);
  await w.drain();
  const id = created.body.run_id;
  const result = await w.call("GET", `/v1/runs/${id}/result`);
  assert.equal(result.status, 200);
  assert.deepEqual(reportProblems(result.body.report), []);
  assert.equal((await w.call("GET", `/v1/runs/${id}/result`, undefined, OTHER)).status, 404);
  const ledger = await w.db.sql("select label, state from research.usage where run_id = $1 and kind = 'search' order by id", [id]);
  return { calls, ledger, report: result.body.report };
}

test("new providers keep distinct reservations, coverage, failure status and citations through HTTP and SQL", async () => {
  const { calls, ledger, report } = await sourceRun(5);
  assert.deepEqual(calls, ["www.ebi.ac.uk", "www.ebi.ac.uk", "www.ebi.ac.uk", "zenodo.org", "datadryad.org"]);
  assert.deepEqual(ledger, ["europepmc", "europepmc", "europepmc", "zenodo", "dryad"].map((p) => ({ label: `search:${p}`, state: "settled" })));
  assert.equal(report.execution.usage_at_publication.searches, 5);
  assert.deepEqual(report.coverage.providers.map((p: any) => [p.provider, p.searches, p.failed]), [["europepmc", 3, 0], ["zenodo", 1, 1], ["dryad", 1, 0]]);
  assert.deepEqual(report.sources.map((s: any) => [s.id, s.kind, s.provider]), [["S1", "paper", "europepmc"], ["S2", "dataset", "dryad"]]);
  assert.deepEqual(report.candidates[0].proposed_test.datasets, ["S2"]);
  assert.ok(report.limitations.some((text: string) => text.includes("Zenodo did not answer")));
});

test("a denied final dataset reservation releases the batch before any review search starts", async () => {
  const { calls, ledger, report } = await sourceRun(4);
  assert.deepEqual(calls, ["www.ebi.ac.uk"]);
  assert.deepEqual(ledger.map((row) => row.state), ["settled", "released", "released", "released"]);
  assert.equal(report.execution.stop_reason, "budget_limit");
  assert.equal(report.execution.usage_at_publication.searches, 1);
  assert.equal(report.coverage.queries.length, 1);
  assert.equal(report.candidates[0].status, "unassessed");
});
