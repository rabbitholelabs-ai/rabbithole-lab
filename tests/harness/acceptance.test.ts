// The acceptance matrix, through the command line and in the isolation this machine is set to. With
// RABBITHOLE_EVIDENCE_DIR set, the runs and a summary of them are kept there.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { RunRecord } from "../../harness/records.ts";
import { ATTEMPTS, CLI, ISOLATION, ROOT, assertComplete, containersOf, evidenceDir, readEvents, readJson, runIds } from "./support.ts";

const TIMEOUT = join(ROOT, "tests/harness/fixtures/timeout");
const summary: Record<string, unknown>[] = [];
after(() => writeFileSync(join(runsDir, "summary.json"), JSON.stringify(summary, null, 2) + "\n")); // before the folder goes, if it is a throwaway
const runsDir = evidenceDir({ after }, "acceptance");

const cli = (...args: string[]) =>
  spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", cwd: ROOT, env: { ...process.env, RABBITHOLE_ISOLATION: ISOLATION, RABBITHOLE_RUNS_DIR: runsDir } });

/** One case from start to finish, and what every one of them owes: a full record, the right label, nothing left running. */
function run(name: string, attempt: string, ...options: string[]): { record: RunRecord; exit: number | null } {
  const before = runIds(runsDir);
  const { status: exit, stderr } = cli("run", "tasks/task_001", attempt, ...options);
  const [id, ...others] = runIds(runsDir).filter((known) => !before.includes(known));
  assert.ok(id !== undefined && others.length === 0, `one run each: ${stderr}`);
  const record: RunRecord = readJson(join(runsDir, id, "result.json"));
  assertComplete(runsDir, record);
  if (ISOLATION === "container") {
    assert.equal(containersOf(id), "");
    for (const where of [record.attempt_isolation, record.verification?.isolation]) {
      if (where === undefined) continue; // the run never got to verification
      assert.equal(where?.mode, "container");
      assert.match(where!.image!, /^(sha256:)?[0-9a-f]{64}$/);
      assert.match(where!.base_image!, /@sha256:[0-9a-f]{64}$/);
      assert.deepEqual(where!.limits, { memory_bytes: 1073741824, processes: 128, cpus: 1 });
    }
  }
  const { run_id, status, failure_reason, failure_detail, isolation_mode, wall_time_seconds } = record;
  summary.push({ case: name, run_id, exit, status, failure_reason, failure_detail, isolation_mode, wall_time_seconds, checks: record.verification?.checks.map((c) => `${c.name}: ${c.passed}`) });
  return { record, exit };
}

const outcome = ({ record, exit }: { record: RunRecord; exit: number | null }) => [exit, record.status, record.failure_reason];
const failedChecks = (record: RunRecord): string[] => record.verification!.checks.filter((c) => !c.passed).map((c) => c.name);

test("good is verified, with all six checks passing, and a second verification is refused", () => {
  const good = run("good", join(ATTEMPTS, "good"));
  assert.deepEqual(outcome(good), [0, "verified", null]);
  assert.equal(good.record.verification!.checks.length, 6);
  assert.deepEqual(failedChecks(good.record), []);

  const id = good.record.run_id;
  const result = readFileSync(join(runsDir, id, "result.json"), "utf8");
  const events = readEvents(runsDir, id).length;
  const again = cli("verify", "tasks/task_001", id);
  const added = readEvents(runsDir, id).slice(events).map((e) => e.event);
  assert.equal(again.status, 1);
  assert.match(again.stderr, /verification_attempts_exhausted/);
  assert.deepEqual(added, ["verification_requested", "verification_refused"]);
  assert.equal(readFileSync(join(runsDir, id, "result.json"), "utf8"), result);
  summary.push({ case: "second verification of good", run_id: id, exit: again.status, status: "refused", failure_reason: "verification_attempts_exhausted", events_added: added });
});

test("wrong_result fails verification on its numbers", () => {
  const wrong = run("wrong_result", join(ATTEMPTS, "wrong_result"));
  assert.deepEqual(outcome(wrong), [1, "verification_failed", "numerical_mismatch"]);
  assert.match(wrong.record.failure_detail!, /slope/);
});

test("unsupported_claim fails verification on its claim of an exact fit, and on nothing else", () => {
  const claim = run("unsupported_claim", join(ATTEMPTS, "unsupported_claim"));
  assert.deepEqual(outcome(claim), [1, "verification_failed", "claim_not_supported"]);
  assert.deepEqual(failedChecks(claim.record), ["claim"]);
});

test("undeclared_dependency runs for its author and fails clean verification without fit_helpers", () => {
  const undeclared = run("undeclared_dependency", join(ATTEMPTS, "undeclared_dependency"));
  assert.equal(undeclared.record.attempt?.exit_code, 0);
  assert.deepEqual(outcome(undeclared), [1, "verification_failed", "clean_execution_failed"]);
  assert.match(undeclared.record.failure_detail!, /No module named 'fit_helpers'/);
});

test("a one-second limit ends in timeout", () => {
  const late = run("one-second timeout", TIMEOUT, "--wall-time-seconds", "1");
  assert.deepEqual(outcome(late), [1, "timeout", "wall_time_exceeded"]);
  assert.equal(late.record.verification_attempts, 0);
});

test("five human minutes against a limit of zero is budget_exceeded", () => {
  const human = run("five human minutes", join(ATTEMPTS, "good"), "--human-minutes", "5");
  assert.deepEqual(outcome(human), [1, "budget_exceeded", "human_minutes_over_budget"]);
  assert.equal(human.record.human_minutes, 5);
  assert.equal(human.record.budget.human_minutes, 0);
});
