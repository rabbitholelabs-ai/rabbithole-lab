import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { auditReport, main } from "../../evals/offline.ts";
import { fixture } from "../../packages/fixtures/src/fixtures.ts";

test("offline demo audit is repeatable, reports both terminal outcomes and marks fixture costs as illustrative", () => {
  const output = main([]);
  assert.deepEqual(output, main([]));
  assert.equal(output.schema_version, "offline-audit.v1");
  const [full, partial] = output.results;
  assert.deepEqual([full.execution.completeness, partial.execution.completeness], ["full", "partial"]);
  assert.equal(full.citations.resolved, 30);
  assert.equal(full.citations.described_and_inspected, 30);
  assert.deepEqual([full.tests.proposed, full.tests.with_falsifier, full.tests.with_both], [6, 6, 1]);
  assert.equal(full.usage_at_publication?.basis, "illustrative_fixture");
  assert.equal(partial.candidates.reviewed, 3);
  assert.equal(partial.usage_at_publication?.reserved_cost_usd, "0.02");
  assert.equal(partial.usage_at_publication?.reconciliation, "pending");
  assert.equal(partial.events?.by_type["search.failed"], 1);
});

test("orphan links, metadata-only citations and incomplete tests count separately", () => {
  const report = fixture("fixture").report!;
  const c = report.candidates[0];
  const source = report.sources[0];
  report.sources = [source];
  report.candidates = [c];
  c.review = [];
  c.supporting = [
    { source_id: source.id, stance: "context", reason: "Records the paper", access: "metadata" },
    { source_id: "absent", stance: "supports", reason: "An orphan", access: "abstract" },
    { source_id: source.id, stance: "challenges", reason: " ", access: "abstract" },
  ];
  c.prior_work = { closest_source_id: source.id, what_it_shows: "A recorded result", difference: "A proposed change" };
  c.proposed_test!.datasets = [source.id, "absent"];
  c.proposed_test!.falsification = " ";
  const result = auditReport(report);
  assert.deepEqual(result.citations, { occurrences: 4, resolved: 3, resolved_with_locator: 3, described_and_inspected: 1 });
  assert.equal(result.candidates.with_inspected_prior_work_and_difference, 1);
  assert.equal(result.tests.resolved_dataset_refs, 0);
  assert.equal(result.tests.dataset_refs, 2);
  assert.equal(result.tests.with_falsifier, 0);
  source.access = "metadata";
  assert.equal(auditReport(report).candidates.with_inspected_prior_work_and_difference, 0);
  source.url = "";
  source.doi = null;
  assert.equal(auditReport(report).citations.resolved_with_locator, 0);
});

test("absent snapshots and event extracts remain unknown; recorded zeroes remain zero", () => {
  const { report } = fixture("fixture");
  const raw = { ...report, execution: { ...report!.execution, usage_at_publication: undefined } };
  assert.equal(auditReport(raw).usage_at_publication, null);
  assert.equal(auditReport(raw).events, null);
  const some = auditReport({ ...raw, execution: { ...raw.execution, usage_at_publication: { model_calls: 0, estimated_cost_usd: "0.00" } } }, []);
  assert.equal(some.usage_at_publication?.input_tokens, null);
  assert.equal(some.usage_at_publication?.model_calls, 0);
  assert.equal(some.usage_at_publication?.estimated_cost_usd, "0.00");
  assert.equal(some.events?.observed, 0);
  assert.equal(some.events?.by_type["plan.ready"], 0);
});

test("local result and event exports load with no network and output aggregate fields only", () => {
  const dir = mkdtempSync(join(tmpdir(), "rh-audit-"));
  try {
    const { report, events } = fixture("fixture");
    report!.question.original = "PRIVATE QUESTION ONLY";
    const reportPath = join(dir, "result.json"), eventsPath = join(dir, "events.json");
    writeFileSync(reportPath, JSON.stringify({ report, current_usage: { estimated_cost_usd: "99.99" } }));
    writeFileSync(eventsPath, JSON.stringify({ events, next_cursor: 39, done: true }));
    const root = fileURLToPath(new URL("../../", import.meta.url));
    const guard = join(dir, "deny-network.mjs");
    writeFileSync(guard, 'import { Socket } from "node:net"; const deny = () => { throw new Error("Unexpected network access"); }; globalThis.fetch = deny; Socket.prototype.connect = deny;');
    const child = spawnSync(process.execPath, ["--import", guard, "evals/offline.ts", "--report", reportPath, "--events", eventsPath], {
      cwd: root, encoding: "utf8",
    });
    assert.equal(child.status, 0, child.stderr);
    const result = JSON.parse(child.stdout).results[0];
    assert.equal(result.events.observed, 39);
    assert.equal(result.usage_at_publication.estimated_cost_usd, "0.19");
    assert.doesNotMatch(child.stdout, /PRIVATE QUESTION ONLY|99\.99|Inner Voice Fit/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("audit rejects ambiguous references, invalid inputs and misspelled CLI options", () => {
  const { report, events } = fixture("fixture");
  assert.throws(() => auditReport(null), /Invalid report/);
  assert.throws(() => auditReport({ ...report, schema_version: "report.v2" }), /schema_version/);
  assert.throws(() => auditReport(report, [events[0], events[0]]), /Duplicate event cursor/);
  assert.throws(() => auditReport({ ...report, sources: [report!.sources[0], report!.sources[0]] }), /Duplicate source ID/);
  assert.throws(() => main(["--events", "events.json"]), /requires --report/);
  assert.throws(() => main(["--launch"]), /Unknown option/);
});
