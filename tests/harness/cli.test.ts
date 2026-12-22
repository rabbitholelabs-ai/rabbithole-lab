// The commands in the README, run the way a person runs them.
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { ATTEMPTS, CLI, ISOLATION, ROOT, TASK_DIR, readEvents, readJson, runIds, taskCopy, tempDir } from "./support.ts";

const env = (runsDir: string) => ({ ...process.env, RABBITHOLE_ISOLATION: ISOLATION, RABBITHOLE_RUNS_DIR: runsDir });

function harness(t: TestContext, args: string[], runsDir = tempDir(t)): { status: number | null; out: string; err: string; runsDir: string } {
  const done = spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", env: env(runsDir), cwd: ROOT });
  return { status: done.status, out: done.stdout, err: done.stderr, runsDir };
}

test("validate accepts the task package and names what is wrong with a broken one", (t) => {
  const ok = harness(t, ["validate", "tasks/task_001"]);
  assert.equal(ok.status, 0, ok.err);
  assert.match(ok.out, /task_001/);
  const broken = harness(t, ["validate", taskCopy(t, (dir) => rmSync(join(dir, "inputs/data.csv")))]);
  assert.equal(broken.status, 1);
  assert.match(broken.err, /missing_file/);
});

test("run takes the good submission through an attempt and a separate verification", (t) => {
  const { status, out, runsDir } = harness(t, ["run", "tasks/task_001", join(ATTEMPTS, "good")]);
  assert.equal(status, 0, out);
  const [id, ...others] = runIds(runsDir);
  assert.deepEqual(others, []);
  assert.equal(readJson(join(runsDir, id!, "result.json")).verified, true);
  const events = readEvents(runsDir, id!);
  const pid = (event: string): number => events.find((e) => e.event === event).pid;
  assert.notEqual(pid("run_created"), pid("verification_started"), "attempt and verification must be separate processes");
});

test("run takes several attempts, records each, and exits 1 unless all were verified", (t) => {
  const names = ["good", "wrong_result", "unsupported_claim", "undeclared_dependency"];
  const { status, out, runsDir } = harness(t, ["run", "tasks/task_001", ...names.map((name) => join(ATTEMPTS, name))]);
  assert.equal(status, 1);
  const lines = out.trim().split("\n");
  const want: [string, RegExp][] = [
    ["good", /\bverified\b/],
    ["wrong_result", /verification_failed\s+numerical_mismatch/],
    ["unsupported_claim", /verification_failed\s+claim_not_supported/],
    ["undeclared_dependency", /verification_failed\s+clean_execution_failed/],
  ];
  for (const [name, outcome] of want) assert.match(lines.find((line) => line.startsWith(name)) ?? "", outcome);
  assert.equal(runIds(runsDir).length, 4);
});

test("attempt and verify work as two commands, and a second verify is refused", (t) => {
  const first = harness(t, ["attempt", "tasks/task_001", join(ATTEMPTS, "good")]);
  assert.equal(first.status, 0, first.err);
  const { run_id, status } = JSON.parse(first.out);
  assert.equal(status, "awaiting_verification");
  const second = harness(t, ["verify", "tasks/task_001", run_id], first.runsDir);
  assert.equal(second.status, 0, second.err);
  assert.equal(JSON.parse(second.out).verified, true);
  const third = harness(t, ["verify", "tasks/task_001", run_id], first.runsDir);
  assert.equal(third.status, 1);
  assert.equal(third.out, "");
  assert.match(third.err, /verification_attempts_exhausted/);
});

test("the timeout demonstration ends in a timeout record", (t) => {
  const { status, out, runsDir } = harness(t, ["run", "tasks/task_001", "tests/harness/fixtures/timeout", "--wall-time-seconds", "1"]);
  assert.equal(status, 1);
  assert.match(out, /timeout\s+wall_time_exceeded/);
  const record = readJson(join(runsDir, runIds(runsDir)[0]!, "result.json"));
  assert.equal(record.verified, false);
  assert.equal(record.verification_attempts, 0);
});

test("a process run says in plain words that it is not isolated", { skip: ISOLATION !== "process" && "containers are in use" }, (t) => {
  assert.match(harness(t, ["run", "tasks/task_001", join(ATTEMPTS, "good")]).err, /not isolated/);
});

test("the default is a container, so a machine without one is told, not quietly downgraded", (t) => {
  const runsDir = tempDir(t);
  const { RABBITHOLE_ISOLATION: _, ...rest } = env(runsDir);
  const done = spawnSync(process.execPath, [CLI, "run", TASK_DIR, join(ATTEMPTS, "good")], {
    encoding: "utf8", cwd: ROOT, env: { ...rest, RABBITHOLE_CONTAINER_ENGINE: "/no/such/engine" },
  });
  assert.equal(done.status, 1);
  assert.match(done.stdout, /runner_error\s+isolation_unavailable/);
  assert.match(done.stderr, /--isolation process/);
});

test("mistakes on the command line are explained, and exit 2", (t) => {
  for (const args of [[], ["dance"], ["run", "tasks/task_001"], ["verify", "tasks/task_001", "../../etc"], ["run", "tasks/task_001", "good", "--isolation", "vm"], ["run", "tasks/task_001", ATTEMPTS, "--wall-time-seconds", "soon"]]) {
    const { status, err } = harness(t, args);
    assert.equal(status, 2, args.join(" "));
    assert.ok(err.length > 0);
    assert.doesNotMatch(err, /\n\s+at /, "no stack traces");
  }
});

test("stopping the harness stops what it was running and records the run", async (t) => {
  const runsDir = tempDir(t);
  const child = spawn(process.execPath, [CLI, "attempt", "tasks/task_001", "tests/harness/fixtures/timeout"], { cwd: ROOT, env: env(runsDir), stdio: "ignore" });
  const started = (): boolean => existsSync(runsDir) && runIds(runsDir).some((id) => readEvents(runsDir, id).some((e) => e.event === "execution_started"));
  for (let waited = 0; !started(); waited += 50) {
    assert.ok(waited < 10_000 && child.exitCode === null, "the run never started");
    await sleep(50);
  }
  await sleep(300);
  child.kill("SIGINT");
  await once(child, "exit");
  assert.equal(child.exitCode, 130);
  assert.deepEqual(readdirSync(join(runsDir, ".staging")), []);
  const record = readJson(join(runsDir, runIds(runsDir)[0]!, "result.json"));
  assert.equal(record.status, "runner_error");
  assert.equal(record.failure_reason, "interrupted");
});
