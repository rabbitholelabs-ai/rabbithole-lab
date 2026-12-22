// The attempt: one execution in a fresh workspace, inside a budget, ending in a frozen artifact and a record.
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { attempt, type AttemptOptions } from "../../harness/attempt.ts";
import type { RunRecord } from "../../harness/records.ts";
import { ATTEMPTS, ISOLATION, TASK_DIR, assertComplete, attemptFrom, readLog, tempDir } from "./support.ts";

async function run(t: TestContext, attemptDir: string, options: Partial<AttemptOptions> = {}): Promise<{ record: RunRecord; runsDir: string }> {
  const runsDir = tempDir(t);
  const record = await attempt({ taskDir: TASK_DIR, attemptDir, runsDir, isolation: ISOLATION, ...options });
  assertComplete(runsDir, record);
  return { record, runsDir };
}

test("an attempt that succeeds is only awaiting verification: its own success never counts as verified", async (t) => {
  const { record } = await run(t, join(ATTEMPTS, "good"));
  assert.equal(record.status, "awaiting_verification");
  assert.equal(record.verified, false);
  assert.equal(record.verification_attempts, 0);
  assert.equal(record.cost_usd, 0);
  assert.equal(record.human_minutes, 0);
  assert.equal(record.attempt?.exit_code, 0);
  assert.ok(record.wall_time_seconds! > 0 && record.wall_time_seconds! < 10);
  assert.match(record.artifact_hash!, /^sha256:[0-9a-f]{64}$/);
});

test("only the submission folder becomes the artifact, not what the producer had lying around", async (t) => {
  const { record, runsDir } = await run(t, join(ATTEMPTS, "undeclared_dependency"));
  assert.equal(record.status, "awaiting_verification", "its author can run it");
  assert.ok(existsSync(join(runsDir, record.run_id, "artifact/reproduce.py")));
  assert.ok(!existsSync(join(runsDir, record.run_id, "artifact/fit_helpers.py")));
});

test("a malformed submission is recorded and never executed", async (t) => {
  const { record, runsDir } = await run(t, attemptFrom(t, { change: (dir) => rmSync(join(dir, "README.md")) }));
  assert.equal(record.status, "invalid_submission");
  assert.equal(record.failure_reason, "missing_file");
  assert.equal(record.attempt, null);
  assert.equal(record.wall_time_seconds, 0);
  assert.ok(!existsSync(join(runsDir, record.run_id, "logs/attempt.stdout.txt")));
});

test("code that fails is an execution failure, with its output kept", async (t) => {
  const { record, runsDir } = await run(t, attemptFrom(t, { script: "import sys\nprint('so far so good')\nsys.exit('ran out of ideas')\n" }));
  assert.equal(record.status, "execution_failed");
  assert.equal(record.failure_reason, "nonzero_exit");
  assert.equal(record.attempt?.exit_code, 1);
  assert.equal(readLog(runsDir, record, "attempt.stdout.txt"), "so far so good\n");
  assert.equal(readLog(runsDir, record, "attempt.stderr.txt"), "ran out of ideas\n");
});

test("endless output is cut off without failing the run or filling the disk", async (t) => {
  const good = readFileSync(join(ATTEMPTS, "good/submission/reproduce.py"), "utf8");
  const { record, runsDir } = await run(t, attemptFrom(t, { script: `${good}\nprint("x" * 5_000_000)\n` }));
  assert.equal(record.status, "awaiting_verification");
  assert.equal(record.attempt?.stdout.bytes, 5_000_001);
  assert.equal(record.attempt?.stdout.truncated, true);
  assert.equal(readLog(runsDir, record, "attempt.stdout.txt").length, 1_000_000);
});

for (const [what, usage] of [["human minutes", { human_minutes: 1 }], ["money", { cost_usd: 0.01 }]] as const) {
  test(`spending ${what} the task does not allow ends the run as budget_exceeded`, async (t) => {
    const { record } = await run(t, join(ATTEMPTS, "good"), { usage });
    assert.equal(record.status, "budget_exceeded");
    assert.equal(record.failure_reason, `${Object.keys(usage)[0]}_over_budget`);
    assert.equal(record.human_minutes, "human_minutes" in usage ? 1 : 0);
    assert.equal(record.cost_usd, "cost_usd" in usage ? 0.01 : 0);
  });
}

test("a caller may tighten the wall-time limit but not loosen it", async (t) => {
  await assert.rejects(run(t, join(ATTEMPTS, "good"), { wallTimeSeconds: 3600 }), /wall-time limit/);
  await assert.rejects(run(t, join(ATTEMPTS, "good"), { wallTimeSeconds: 0 }), /wall-time limit/);
  const { record } = await run(t, join(ATTEMPTS, "good"), { wallTimeSeconds: 9 });
  assert.equal(record.budget.wall_time_seconds, 9);
});

test("without the isolation it was asked for, a run is a runner error, not a quiet fallback", async (t) => {
  const runsDir = tempDir(t);
  process.env.RABBITHOLE_CONTAINER_ENGINE = join(runsDir, "no-such-engine");
  t.after(() => delete process.env.RABBITHOLE_CONTAINER_ENGINE);
  const record = await attempt({ taskDir: TASK_DIR, attemptDir: join(ATTEMPTS, "good"), runsDir, isolation: "container" });
  assert.equal(record.status, "runner_error");
  assert.equal(record.failure_reason, "isolation_unavailable");
  assert.equal(record.isolation_mode, "container");
  assert.equal(record.wall_time_seconds, 0);
  assert.equal(record.attempt, null);
});
