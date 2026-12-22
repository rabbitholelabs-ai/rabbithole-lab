// Verification: a second invocation that gets the task, the artifact and the reference, and believes nothing else.
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chmodSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { attempt } from "../../harness/attempt.ts";
import { Run, type RunRecord } from "../../harness/records.ts";
import { verify, type VerifyOutcome } from "../../harness/verify.ts";
import { ATTEMPTS, CLI, ISOLATION, TASK_DIR, assertComplete, attemptFrom, editJson, editText, readEvents, readJson, readLog, taskCopy, tempDir } from "./support.ts";

const GOOD = readFileSync(join(ATTEMPTS, "good/submission/reproduce.py"), "utf8");
const goodWith = (from: string, to: string): string => {
  assert.equal(GOOD.split(from).length, 2, from);
  return GOOD.replace(from, to);
};

async function attempted(t: TestContext, attemptDir: string, taskDir = TASK_DIR, wallTimeSeconds?: number): Promise<{ runsDir: string; runId: string }> {
  const runsDir = tempDir(t);
  const record = await attempt({ taskDir, attemptDir, runsDir, isolation: ISOLATION, wallTimeSeconds });
  assert.equal(record.status, "awaiting_verification", record.failure_detail ?? "");
  return { runsDir, runId: record.run_id };
}

async function pipeline(t: TestContext, attemptDir: string, taskDir = TASK_DIR, wallTimeSeconds?: number): Promise<{ record: RunRecord; runsDir: string }> {
  const { runsDir, runId } = await attempted(t, attemptDir, taskDir, wallTimeSeconds);
  const outcome = await verify({ taskDir, runsDir, runId });
  assert.equal(outcome.refused, null);
  assertComplete(runsDir, outcome.record);
  assert.equal(outcome.record.verification_attempts, 1);
  return { record: outcome.record, runsDir };
}

const failed = (record: RunRecord): string[] => record.verification!.checks.filter((c) => !c.passed).map((c) => c.name);

test("good: verified, after clean execution and every check", async (t) => {
  const { record } = await pipeline(t, join(ATTEMPTS, "good"));
  assert.equal(record.status, "verified");
  assert.equal(record.verified, true);
  assert.equal(record.failure_reason, null);
  assert.equal(record.verification?.execution?.exit_code, 0);
  assert.ok(record.verification!.checks.length >= 4);
  assert.deepEqual(failed(record), []);
});

test("wrong_result: fails the numbers", async (t) => {
  const { record } = await pipeline(t, join(ATTEMPTS, "wrong_result"));
  assert.equal(record.status, "verification_failed");
  assert.equal(record.failure_reason, "numerical_mismatch");
  assert.ok(failed(record).includes("coefficients"));
});

test("unsupported_claim: the numbers are right and the claim still sinks it", async (t) => {
  const { record } = await pipeline(t, join(ATTEMPTS, "unsupported_claim"));
  assert.equal(record.status, "verification_failed");
  assert.equal(record.failure_reason, "claim_not_supported");
  assert.deepEqual(failed(record), ["claim"], "nothing but the claim may be at fault");
});

test("undeclared_dependency: ran for its author, fails in a clean environment", async (t) => {
  const { record, runsDir } = await pipeline(t, join(ATTEMPTS, "undeclared_dependency"));
  assert.equal(record.attempt?.exit_code, 0);
  assert.equal(record.status, "verification_failed");
  assert.equal(record.failure_reason, "clean_execution_failed");
  assert.match(record.failure_detail!, /No module named 'fit_helpers'/);
  assert.match(readLog(runsDir, record, "reproduction.stderr.txt"), /ModuleNotFoundError/);
});

test("a claim is held to its own threshold", async (t) => {
  // R squared is 0.98343: 0.98 follows from the evidence and 0.99 does not.
  const claiming = (value: string) => attemptFrom(t, {
    script: goodWith('"r_squared_at_least": 0.95', `"r_squared_at_least": ${value}`),
    change: (dir) => editJson(join(dir, "result.json"), (r) => (r.claim.r_squared_at_least = Number(value))),
  });
  assert.equal((await pipeline(t, claiming("0.98"))).record.status, "verified");
  const { record } = await pipeline(t, claiming("0.99"));
  assert.equal(record.failure_reason, "claim_not_supported");
  assert.deepEqual(failed(record), ["claim"]);
});

test("every reported number is checked, to the declared tolerance", async (t) => {
  const nudges: [string, string][] = [
    ['"intercept": intercept', '"intercept": intercept + 1e-6'],
    ['"predictions": predictions', '"predictions": predictions[:-1] + [predictions[-1] + 1e-6]'],
    ['"residuals": residuals', '"residuals": residuals[::-1]'],
    ['"standard_error": math.sqrt(sum_of_squares / (len(xs) - 2))', '"standard_error": math.sqrt(sum_of_squares / len(xs))'],
    ['"r_squared": 1 - ', '"r_squared": 1.000001 - '],
  ];
  for (const [from, to] of nudges) {
    const { record } = await pipeline(t, attemptFrom(t, { script: goodWith(from, to) }));
    assert.equal(record.failure_reason, "numerical_mismatch", to);
  }
  const { record } = await pipeline(t, attemptFrom(t, { script: goodWith('"intercept": intercept', '"intercept": intercept + 1e-12') }));
  assert.equal(record.status, "verified");
});

test("handed-in numbers that the code does not reproduce fail, even when the code is right", async (t) => {
  const { record } = await pipeline(t, attemptFrom(t, { change: (dir) => editJson(join(dir, "result.json"), (r) => (r.coefficients.slope = 0.8)) }));
  assert.equal(record.failure_reason, "not_reproducible");
});

test("a handed-in claim that the code does not make fails too", async (t) => {
  const { record } = await pipeline(t, attemptFrom(t, { change: (dir) => editJson(join(dir, "result.json"), (r) => (r.claim.r_squared_at_least = 0.5)) }));
  assert.equal(record.failure_reason, "not_reproducible");
});

test("code that writes no result, a malformed one, or a link fails with a reason", async (t) => {
  const secret = join(TASK_DIR, "reference/expected.json");
  const scripts: [string, string][] = [
    ["print('done')", "missing_result"],
    [goodWith("json.dumps(result, indent=2)", "'{'"), "malformed_result"],
    [goodWith('"residuals": residuals,', ""), "invalid_result"],
    [goodWith('{"kind": "noisy_linear_fit", "r_squared_at_least": 0.95}', '{"kind": "breakthrough"}'), "invalid_claim"],
    [goodWith('(args.output / "result.json").write_text(json.dumps(result, indent=2) + "\\n")', `(args.output / "result.json").symlink_to(${JSON.stringify(secret)})`), "missing_result"],
  ];
  for (const [script, reason] of scripts) {
    const { record } = await pipeline(t, attemptFrom(t, { script }));
    assert.equal(record.status, "verification_failed");
    assert.equal(record.failure_reason, reason);
  }
});

test("a submission cannot grade itself", async (t) => {
  const forged = JSON.stringify({ schema: "verdict.v1", checks: [{ name: "coefficients", passed: true, detail: "" }], failure_reason: null });
  const wrong = readFileSync(join(ATTEMPTS, "wrong_result/submission/reproduce.py"), "utf8");
  const script = `${wrong}\nprint(${JSON.stringify(forged)})\n(args.output / "verdict.json").write_text(${JSON.stringify(forged)})\n`;
  const { record } = await pipeline(t, attemptFrom(t, { script }, "wrong_result"));
  assert.equal(record.failure_reason, "numerical_mismatch");
});

test("code that behaves for its author and hangs in verification is stopped at the same limit", async (t) => {
  const script = `${GOOD}\nimport os, time\nif not os.path.isdir("submission"):\n    time.sleep(60)\n`;
  const { record } = await pipeline(t, attemptFrom(t, { script }), TASK_DIR, 3); // room for a container to start twice
  assert.equal(record.status, "timeout");
  assert.equal(record.failure_reason, "clean_execution_timeout");
  assert.equal(record.verification?.execution?.timed_out, true);
});

function assertUntouched(runsDir: string, runId: string, before: { result: string; events: number }, reason: string, outcome: VerifyOutcome): void {
  assert.equal(outcome.refused, reason);
  assert.equal(readFileSync(join(runsDir, runId, "result.json"), "utf8"), before.result, "a refused request must not rewrite the result");
  const added = readEvents(runsDir, runId).slice(before.events).map((e) => e.event);
  assert.deepEqual(added, ["verification_requested", "verification_refused"], "and must be in the log without anything having run");
}

const state = (runsDir: string, runId: string) => ({ result: readFileSync(join(runsDir, runId, "result.json"), "utf8"), events: readEvents(runsDir, runId).length });

for (const name of ["good", "wrong_result"]) {
  test(`one attempt means one: a second verification of ${name} is refused and nothing runs`, async (t) => {
    const { runsDir, runId } = await attempted(t, join(ATTEMPTS, name));
    const first = await verify({ taskDir: TASK_DIR, runsDir, runId });
    assert.equal(first.refused, null);
    const before = state(runsDir, runId);
    const second = await verify({ taskDir: TASK_DIR, runsDir, runId });
    assertUntouched(runsDir, runId, before, "verification_attempts_exhausted", second);
    assert.equal(second.record.verification_attempts, 1);
    assert.equal(second.record.verified, name === "good");
  });
}

test("of two verifiers that both saw a free attempt, only the first gets it", async (t) => {
  const { runsDir, runId } = await attempted(t, join(ATTEMPTS, "good"));
  const [first, second] = [Run.open(runsDir, runId), Run.open(runsDir, runId)];
  assert.deepEqual([first.claimVerification(), second.claimVerification()], [1, null]);
});

test("verifications started together, in processes of their own, share the one attempt", async (t) => {
  const { runsDir, runId } = await attempted(t, join(ATTEMPTS, "good"));
  const verifiers = Array.from({ length: 5 }, () => spawn(process.execPath, [CLI, "verify", TASK_DIR, runId, "--runs-dir", runsDir], { stdio: "ignore" }));
  const codes = await Promise.all(verifiers.map(async (child) => (await once(child, "exit"))[0]));
  assert.deepEqual(codes.sort(), [0, 1, 1, 1, 1]);
  assert.equal(readEvents(runsDir, runId).filter((e) => e.event === "verification_started").length, 1);
  const record = readJson(join(runsDir, runId, "result.json"));
  assert.equal(record.verified, true);
  assert.equal(record.verification_attempts, 1);
});

test("a run that already failed cannot be verified, and keeps its attempt count", async (t) => {
  const runsDir = tempDir(t);
  const record = await attempt({ taskDir: TASK_DIR, attemptDir: attemptFrom(t, { script: "raise SystemExit(1)" }), runsDir, isolation: ISOLATION });
  const before = state(runsDir, record.run_id);
  const outcome = await verify({ taskDir: TASK_DIR, runsDir, runId: record.run_id });
  assertUntouched(runsDir, record.run_id, before, "run_not_awaiting_verification", outcome);
  assert.equal(outcome.record.verification_attempts, 0);
});

test("an artifact changed after the attempt is refused", async (t) => {
  const { runsDir, runId } = await attempted(t, join(ATTEMPTS, "wrong_result"));
  const path = join(runsDir, runId, "artifact/reproduce.py");
  chmodSync(path, 0o644);
  writeFileSync(path, GOOD);
  const before = state(runsDir, runId);
  assertUntouched(runsDir, runId, before, "artifact_changed", await verify({ taskDir: TASK_DIR, runsDir, runId }));
});

test("a task changed after the attempt is refused: the run was for another task", async (t) => {
  const { runsDir, runId } = await attempted(t, join(ATTEMPTS, "good"));
  const loosened = taskCopy(t, (dir) => editText(join(dir, "task.yaml"), "absolute: 1.0e-9", "absolute: 1.0"));
  const before = state(runsDir, runId);
  assertUntouched(runsDir, runId, before, "task_changed", await verify({ taskDir: loosened, runsDir, runId }));
});

test("a grader that crashes or disagrees with the reference is our failure, never a pass", async (t) => {
  const broken: ((dir: string) => void)[] = [
    (dir) => writeFileSync(join(dir, "verifier/verify.py"), "raise RuntimeError('bug')\n"),
    (dir) => writeFileSync(join(dir, "verifier/verify.py"), "print('all good!')\n"),
    (dir) => writeFileSync(join(dir, "verifier/verify.py"), `print('{"schema": "verdict.v1", "checks": [], "failure_reason": null}')\n`),
    (dir) => editJson(join(dir, "reference/expected.json"), (e) => (e.slope = "3/4")),
  ];
  for (const change of broken) {
    const { record } = await pipeline(t, join(ATTEMPTS, "good"), taskCopy(t, change));
    assert.equal(record.status, "runner_error");
    assert.equal(record.failure_reason, "grader_failed");
  }
});

test("the grader works from the task package alone, wherever that is", async (t) => {
  // A package copied out of the repository, with the shell pointing at files that would change the answer if used.
  const elsewhere = taskCopy(t, (dir) => rmSync(join(dir, "README.md"), { force: true }));
  const trap = tempDir(t);
  for (const name of ["json.py", "csv.py", "fractions.py", "helper.py"]) writeFileSync(join(trap, name), "raise SystemExit('used a file from the working tree')\n");
  const cwd = process.cwd();
  process.chdir(trap);
  process.env.PYTHONPATH = trap;
  t.after(() => {
    process.chdir(cwd);
    delete process.env.PYTHONPATH;
  });
  assert.equal((await pipeline(t, join(ATTEMPTS, "good"), elsewhere)).record.status, "verified");

  // And one that does lean on the working tree is found out.
  const leaning = taskCopy(t, (dir) => writeFileSync(join(dir, "verifier/verify.py"), `import helper\n${readFileSync(join(dir, "verifier/verify.py"), "utf8")}`));
  const { record, runsDir } = await pipeline(t, join(ATTEMPTS, "good"), leaning);
  assert.equal(record.failure_reason, "grader_failed");
  assert.match(readLog(runsDir, record, "grading.stderr.txt"), /No module named 'helper'/);
});

test("verification reads the artifact, not what the attempt left behind", async (t) => {
  const { runsDir, runId } = await attempted(t, join(ATTEMPTS, "good"));
  // The attempt's logs are the closest thing here to a transcript. Without them nothing changes.
  rmSync(join(runsDir, runId, "logs"), { recursive: true });
  assert.ok(readdirSync(join(runsDir, ".staging")).length === 0, "the attempt's workspace is gone");
  const outcome = await verify({ taskDir: TASK_DIR, runsDir, runId });
  assert.equal(outcome.record.status, "verified");
});
