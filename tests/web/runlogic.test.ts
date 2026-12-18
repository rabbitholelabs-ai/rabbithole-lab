import assert from "node:assert/strict";
import { test } from "node:test";
import { reportProblems, type RunEvent, type RunView, STOP_REASONS, validateRequest } from "../../packages/contracts/src/index.ts";
import { fixture, FIXTURE_IDS } from "../../packages/fixtures/src/fixtures.ts";
import {
  addPhrase, ALPHA_LIMITS, elapsed, apiBaseFrom, CAPS, candidateGroups, candidateNote, cardFromPrepared, cardToRequest, checkCard, CYCLES, lastWorkingPhase,
  mergeEvents, newCard, priorComparison, progress, PROPOSED_TESTS, runTitle, shownLimitations, snippets, soFar, statusLine, STOP_REASON, stopReasonText, uncertainty, willWont,
} from "../../apps/web/src/api/runlogic.ts";

const q = "Why do some songs get stuck in your head for hours?";

test("a card maps into exactly the request the API takes", () => {
  const card = newCard({ question: `  ${q}  `, context: " I study music cognition. ", in_scope: ["Unfamiliar tunes"], out_of_scope: ["Clinical OCD"], sources: ["pubmed", "arxiv"], max_cost_usd: "0.25", max_cycles: 1, include_datasets: true });
  assert.deepEqual(cardToRequest(card), {
    question: q,
    context: "I study music cognition.",
    constraints: { in_scope: ["Unfamiliar tunes"], out_of_scope: ["Clinical OCD"], allowed_sources: ["arxiv", "pubmed"], evidence_access: "abstracts", include_datasets: true },
    budget: { max_cost_usd: "0.25", max_cycles: 1 },
    metadata: { origin: "direct" },
  });
  const v = validateRequest(cardToRequest(card));
  assert.ok(v.ok);
});

test("an empty context is left out, and the defaults validate", () => {
  const r = cardToRequest(newCard({ question: q }));
  assert.equal("context" in r, false);
  assert.ok(validateRequest(r).ok);
});

test("the card's choices stay within the alpha limits", () => {
  assert.deepEqual(CAPS, ["0.25", "0.50", "1.00"]);
  assert.deepEqual(CYCLES, [1, 2, 3]);
  assert.equal(newCard().max_cost_usd, "0.50");
});

test("a prepared request fills the card and is marked guided", () => {
  const c = cardFromPrepared({ request: { question: q, context: "ctx", constraints: { in_scope: ["a"], out_of_scope: ["b"] } }, lab_name: "Mind on Repeat" });
  assert.equal(c.question, q);
  assert.deepEqual([c.in_scope, c.out_of_scope, c.origin], [["a"], ["b"], "guided"]);
});

test("card problems come back in words a visitor can act on", () => {
  const short = checkCard(newCard({ question: "Songs?" }));
  assert.equal(short.ok, false);
  if (!short.ok) assert.deepEqual(short.problems, ["Write a question of 10 to 400 characters."]);
  const none = checkCard(newCard({ question: q, sources: [] }));
  assert.ok(!none.ok && none.problems[0] === "Pick at least one source to search.");
  const both = checkCard(newCard({ question: q, in_scope: ["Sleep"], out_of_scope: ["sleep"] }));
  assert.ok(!both.ok && /both in and out of scope: Sleep/.test(both.problems[0]));
  assert.ok(checkCard(newCard({ question: q })).ok);
});

test("scope phrases are tidied, deduplicated and capped", () => {
  assert.deepEqual(addPhrase([], "  open   datasets ").list, ["open datasets"]);
  assert.match(addPhrase(["Sleep"], "sleep").error!, /already there/);
  assert.match(addPhrase([], "Sleep", ["sleep"]).error!, /other list/);
  assert.match(addPhrase(Array.from({ length: 8 }, (_, i) => `p${i}`), "one more").error!, /At most 8/);
  assert.deepEqual(addPhrase(["a"], "   ").list, ["a"]);
});

test("the will and won't line reflects the card", () => {
  const w = willWont(newCard({ question: q, sources: ["openalex"], max_cycles: 1, include_datasets: true, max_cost_usd: "0.25" }));
  assert.match(w.will, /search OpenAlex/);
  assert.match(w.will, /one cycle/);
  assert.match(w.will, /datasets on DataCite/);
  assert.match(w.will, /\$0\.25/);
  assert.match(w.wont, /won't read full texts or show the dig to anyone else/);
  // The experiment is part of the product: it waits for the person's approval, and the card says so plainly.
  assert.match(w.wont, /won't run a proposed test until you approve its budget and compute hours/);
  assert.doesNotMatch(w.wont, /run experiments|not run|preview|simulated/i);
});

test("a report page says the standard limitations without a hedge, and keeps every other line", () => {
  const lines = fixture("fixture").report!.limitations;
  const shown = shownLimitations(lines);
  assert.equal(shown.length, lines.length);
  assert.ok(shown.includes(PROPOSED_TESTS));
  for (const line of shown) assert.doesNotMatch(line, /not run|preview|illustrat|simulated|coming/i, line);
  assert.deepEqual(shown.filter((line) => line !== PROPOSED_TESTS), lines.filter((line) => !/^No experiment was run/.test(line)));
});

const run = (over: Partial<RunView>) => ({ ...fixture("fixture").run, ...over });
const states = (p: ReturnType<typeof progress>) => p.map((s) => `${s.phase}:${s.state}`).join(" ");

test("progress: a run in cycle 1 marks earlier phases done and later ones to do", () => {
  assert.equal(states(progress(run({ status: "running", phase: "reviewing", cycle: 1 }))),
    "planning:done retrieving:done synthesizing:done reviewing:now adapting:todo reporting:todo");
});

test("progress: in a later cycle the strategy has already been revised", () => {
  assert.equal(states(progress(run({ status: "running", phase: "retrieving", cycle: 2 }))),
    "planning:done retrieving:now synthesizing:todo reviewing:todo adapting:done reporting:todo");
});

test("progress: queued is all to do; completed in one cycle skips revision", () => {
  assert.ok(progress(run({ status: "queued", phase: "planning", cycle: 1 })).every((s) => s.state === "todo"));
  assert.equal(states(progress(run({ status: "completed", phase: "finished", cycle: 1 }))),
    "planning:done retrieving:done synthesizing:done reviewing:done adapting:skipped reporting:done");
  assert.ok(progress(run({ status: "completed", phase: "finished", cycle: 2 })).every((s) => s.state === "done"));
});

test("progress: a stopped run halts where its events last worked", () => {
  const p = progress(run({ status: "cancelled", phase: "finished", cycle: 1 }), "synthesizing");
  assert.equal(states(p), "planning:done retrieving:done synthesizing:halted reviewing:todo adapting:todo reporting:todo");
  const events = fixture("fixture-cancelled").events;
  assert.equal(lastWorkingPhase(events), "reviewing");
});

test("every stop reason has a plain sentence, and the status line uses it", () => {
  for (const r of STOP_REASONS) assert.ok(STOP_REASON[r].length > 10, r);
  assert.equal(stopReasonText(null, "cancelled"), STOP_REASON.user_cancelled);
  assert.equal(stopReasonText(null, "completed"), "");
  assert.equal(statusLine(run({ status: "stopped", stop_reason: "budget_limit" })), "Stopped. The dig reached its spending or search cap.");
  assert.match(statusLine(run({ status: "running", phase: "reviewing", cycle: 2 })), /Reviewing each candidate.*cycle 2 of 3/);
  assert.match(statusLine(run({ status: "cancelling" })), /No new paid work/);
});

test("candidates: passed first, then the rest by cycle", () => {
  const g = candidateGroups(fixture("fixture").report!);
  assert.deepEqual(g.map((x) => x.title), ["Passed review", "Cycle 1: did not pass", "Cycle 2: did not pass"]);
  assert.deepEqual(g[0].items.map((c) => c.name), ["Inner Voice Fit"]);
  const c = candidateGroups(fixture("fixture-cancelled").report!);
  assert.deepEqual(c.map((x) => x.title), ["Cycle 1: did not pass", "Cycle 2: not reviewed"]);
});

test("candidates: the recommended one leads, and unassessed follow rejected within a cycle", () => {
  const r = structuredClone(fixture("fixture").report!);
  r.candidates.push({ ...r.candidates[0], id: "C1.9", status: "unassessed", review: [] });
  r.candidates.push({ ...r.candidates.find((c) => c.status === "passed_checks")!, id: "C1.0", cycle: 1 });
  const g = candidateGroups(r);
  assert.equal(g[0].items[0].id, r.assessment.recommended_candidate_id);
  assert.equal(g[1].title, "Cycle 1: did not pass or not reviewed");
  assert.equal(g[1].items.at(-1)!.id, "C1.9");
});

test("uncertainty lists unknown checks, counterevidence, missing test parts and assumptions", () => {
  const r = structuredClone(fixture("fixture").report!);
  const u = uncertainty(r);
  assert.ok(u.some((x) => /humming afterward/.test(x)));
  assert.ok(u.some((x) => x.startsWith("Missing from the proposed test")));
  assert.ok(u.some((x) => x.startsWith("Assumed:")));
});

const ev = (id: number, type: RunEvent["type"] = "search.done", data = {}): RunEvent => ({ id, at: "2026-12-10T00:00:00Z", type, phase: "retrieving", cycle: 1, message: `e${id}`, data });

test("events merge without duplicates, in cursor order", () => {
  const a = [ev(1), ev(2), ev(3)];
  const m = mergeEvents(a, [ev(3), { ...ev(2), message: "updated" }, ev(5), ev(4)]);
  assert.deepEqual(m.map((e) => e.id), [1, 2, 3, 4, 5]);
  assert.equal(m[1].message, "updated");
  assert.equal(mergeEvents(a, []), a);
});

test("so far: counts searches, proposals and reviews from events", () => {
  const s = soFar([ev(1), ev(2, "search.failed"), ev(3, "candidates.proposed", { candidates: [{ id: "C1.1" }, { id: "C1.2" }, { id: "C1.3" }] }), ev(4, "review.done", { status: "rejected" }), ev(5, "review.done", { status: "passed_checks" }), ev(6, "strategy.revised")]);
  assert.deepEqual(s, { searches: 1, failed: 1, proposed: 3, reviewed: 2, passed: 1, revisions: 1 });
});

test("elapsed time reads in seconds, minutes or hours", () => {
  assert.equal(elapsed("2026-12-10T00:00:00Z", "2026-12-10T00:00:42Z"), "42s");
  assert.equal(elapsed("2026-12-10T00:00:00Z", "2026-12-10T00:01:39Z"), "1m 39s");
  assert.equal(elapsed("2026-12-10T00:00:00Z", "2026-12-10T05:01:57Z"), "5h 01m");
});

test("the API base comes from VITE_RH_API_URL or the Supabase functions URL", () => {
  assert.equal(apiBaseFrom({ VITE_RH_API_URL: "https://api.example.com/", VITE_SUPABASE_URL: "https://x.supabase.co" }), "https://api.example.com");
  assert.equal(apiBaseFrom({ VITE_SUPABASE_URL: "https://x.supabase.co/" }), "https://x.supabase.co/functions/v1/research-api");
});

test("setup snippets use local credentials and the default HTTP example is read-only", () => {
  const s = snippets("https://api.example.com");
  assert.match(s.claude, /https:\/\/api.example.com\/mcp --header "Authorization: Bearer \$RABBITHOLE_API_KEY"/);
  assert.deepEqual(JSON.parse(s.json), { mcpServers: { rabbithole: { type: "http", url: "https://api.example.com/mcp", headers: { Authorization: "Bearer YOUR_API_KEY" } } } });
  assert.equal(s.gemini, 'gemini mcp add --scope user --transport http --header "Authorization: Bearer $RABBITHOLE_API_KEY" rabbithole https://api.example.com/mcp');
  // Copilot's own file format: the key is read from the environment, never written into the file.
  assert.deepEqual(JSON.parse(s.copilot), { mcpServers: { rabbithole: { type: "http", url: "https://api.example.com/mcp", headers: { Authorization: "Bearer ${RABBITHOLE_API_KEY}" }, tools: ["*"] } } });
  assert.match(s.curl, /v1\/runs\?limit=1/);
  assert.doesNotMatch(s.curl, /POST|Idempotency-Key/);
  assert.match(s.startRun, /Idempotency-Key: \$RH_REQUEST_ID/);
  assert.match(s.sdk, /apiKey: process.env.RABBITHOLE_API_KEY/);
  assert.match(s.sdk, /runs\.preview\(/);
  assert.doesNotMatch(s.sdk, /runs\.create\(/);
  assert.ok(ALPHA_LIMITS.some((l) => /\$2\.00/.test(l)));
});

test("every fixture is a publishable report that says where it came from", () => {
  for (const id of FIXTURE_IDS) {
    const f = fixture(id);
    if (f.report) {
      assert.deepEqual(reportProblems(f.report), [], id);
      // A plain fact, not a hedge: the lab it was adapted from, and that its usage was never metered.
      assert.ok(f.report.limitations.includes("Adapted from a public demo lab that ran before the v1 research API. Its usage and cost were not metered."), id);
      assert.ok(f.report.limitations.every((l) => !/illustrat/i.test(l)), id);
    }
    assert.ok(f.events.every((e, i) => e.id === i + 1), `${id} event ids are a cursor`);
  }
  assert.equal(fixture("fixture-running").report, null);
  assert.equal(fixture("fixture-cancelled").report!.execution.completeness, "partial");
});

test("the fixture shows an unknown check distinctly from a fail", () => {
  const r = fixture("fixture").report!;
  const results = r.candidates.flatMap((c) => c.review.map((x) => x.result));
  assert.ok(results.includes("unknown") && results.includes("fail") && results.includes("pass"));
});

test("prior-work comparisons require inspected content and a source in the report", () => {
  const report = fixture("fixture").report!;
  const source = report.sources[0];
  const candidate = { ...report.candidates[0], prior_work: {
    closest_source_id: source.id, what_it_shows: "Recorded finding", difference: "Proposed difference",
  } };
  for (const access of ["abstract", "full_text"] as const) {
    const result = priorComparison(candidate, { ...report, sources: [{ ...source, access }] });
    assert.equal(result.finding, "Recorded finding");
    assert.equal(result.difference, "Proposed difference");
  }
  const metadata = priorComparison(candidate, { ...report, sources: [{ ...source, access: "metadata" }] });
  assert.equal(metadata.source?.id, source.id);
  assert.equal(metadata.access, "Metadata only");
  assert.equal(metadata.finding, undefined);
  assert.equal(metadata.difference, undefined);
  assert.equal(priorComparison(candidate, { ...report, sources: [] }).source, undefined);
  assert.equal(priorComparison({ ...candidate, prior_work: null }, report).source, undefined);
});

test("an idea note carries the proposed test, its falsifier and the stored source URL", () => {
  const report = fixture("fixture").report!;
  const candidate = report.candidates.find((c) => c.proposed_test?.falsification && c.prior_work?.closest_source_id)!;
  const source = report.sources.find((s) => s.id === candidate.prior_work?.closest_source_id)!;
  const note = candidateNote(candidate, report);
  for (const part of [candidate.hypothesis, candidate.proposed_test!.summary, candidate.proposed_test!.falsification!, source.url]) {
    assert.ok(note.includes(part));
  }
  assert.ok(note.includes(`\n\nProposed test\n${candidate.proposed_test!.summary}`));
  assert.ok(!note.includes("(not run)"));
  const partial = candidateNote({ ...candidate, prior_work: null, proposed_test: null }, report);
  assert.ok(partial.includes("does not link a closest source"));
  assert.ok(partial.includes("does not record an experiment"));
  const inspected = candidateNote(candidate, { ...report, sources: [{ ...source, access: "abstract" }] });
  assert.ok(inspected.includes("Abstract inspected"));
  assert.ok(inspected.includes(candidate.prior_work!.difference));
  assert.ok(inspected.includes(candidate.prior_work!.what_it_shows));
  const metadata = candidateNote(candidate, { ...report, sources: [{ ...source, access: "metadata" }] });
  assert.ok(metadata.includes("Metadata only"));
  assert.ok(metadata.includes("difference still needs checking"));
  assert.ok(!metadata.includes(candidate.prior_work!.difference));
  assert.ok(!metadata.includes(candidate.prior_work!.what_it_shows));
  const incomplete = candidateNote({ ...candidate, proposed_test: { ...candidate.proposed_test!, falsification: null } }, report);
  assert.ok(incomplete.includes("does not specify a result"));
});

test("the tab names the run by its question, cut at a word near 60 characters", () => {
  assert.equal(runTitle({ question: q }), `${q} | Rabbithole`);
  assert.equal(runTitle({ question: `  Why do some\n songs   get stuck?  ` }), "Why do some songs get stuck? | Rabbithole");
  const sixty = "Do short melodic loops recur more often than long ones do???";
  assert.equal(sixty.length, 60);
  assert.equal(runTitle({ question: sixty }), `${sixty} | Rabbithole`);
  const long = "Can a noise-aware bootstrapping schedule cut the cost of encrypted matrix multiplication without losing precision?";
  const title = runTitle({ question: long });
  assert.equal(title, "Can a noise-aware bootstrapping schedule cut the cost of… | Rabbithole");
  const shown = title.slice(0, title.indexOf("… | Rabbithole"));
  assert.ok(shown.length <= 60 && long.startsWith(`${shown} `));
  // A cut never ends on punctuation or splits a character, and a question with no spaces is cut at 60.
  assert.equal(runTitle({ question: `${"a".repeat(54)}, why? ${"b".repeat(30)}` }), `${"a".repeat(54)}, why… | Rabbithole`);
  assert.equal(runTitle({ question: "x".repeat(90) }), `${"x".repeat(60)}… | Rabbithole`);
  assert.equal(runTitle({ question: "🐇".repeat(70) }), `${"🐇".repeat(60)}… | Rabbithole`);
  assert.equal(runTitle({ question: q, missing: true }), "Dig not found | Rabbithole");
  for (const question of [undefined, null, "", "   "]) assert.equal(runTitle({ question }), "Dig | Rabbithole");
});
