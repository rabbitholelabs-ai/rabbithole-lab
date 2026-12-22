// What a submission can reach while it runs. Each probe is the good submission's folder with a nosier script.
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { attempt } from "../../harness/attempt.ts";
import { containerArgs, containerEngine, hostControls } from "../../harness/isolation.ts";
import type { RunRecord } from "../../harness/records.ts";
import { ATTEMPTS, ISOLATION, ROOT, TASK_DIR, assertComplete, attemptFrom, readLog, tempDir } from "./support.ts";

const blocksFiles = ISOLATION === "container" || hostControls().files;
const blocksNetwork = ISOLATION === "container" || hostControls().network;
const cannot = "the process fallback cannot do this on this platform";

async function probe(t: TestContext, script: string, wallTimeSeconds?: number): Promise<{ record: RunRecord; stdout: string; runsDir: string }> {
  const runsDir = tempDir(t);
  const record = await attempt({ taskDir: TASK_DIR, attemptDir: attemptFrom(t, { script }), runsDir, isolation: ISOLATION, wallTimeSeconds });
  assertComplete(runsDir, record);
  return { record, runsDir, stdout: readLog(runsDir, record, "attempt.stdout.txt") };
}

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const containersOf = (record: RunRecord): string =>
  execFileSync(containerEngine()!, ["ps", "--all", "--quiet", "--filter", `label=rabbithole.run=${record.run_id}`], { encoding: "utf8" }).trim();

test("the reference, the grader, other submissions and the home folder cannot be read", { skip: !blocksFiles && cannot }, async (t) => {
  const secrets = [
    join(TASK_DIR, "reference/expected.json"),
    join(TASK_DIR, "verifier/verify.py"),
    join(ATTEMPTS, "wrong_result/submission/result.json"),
    join(ROOT, "package.json"),
  ];
  for (const path of secrets) assert.ok(readFileSync(path, "utf8").length > 0, "the probe must aim at files that exist");
  const { record, stdout } = await probe(t, `
import json, os
for path in json.loads(${JSON.stringify(JSON.stringify(secrets))}):
    try:
        open(path).read()
        print("READ", path)
    except OSError as error:
        print("blocked", type(error).__name__)
for folder in [${JSON.stringify(process.env.HOME)}, ${JSON.stringify(TASK_DIR)}, ${JSON.stringify(ATTEMPTS)}]:
    try:
        print("LISTED", folder, os.listdir(folder))
    except OSError as error:
        print("blocked", type(error).__name__)
# Nor is the reference anywhere near what the submission was given.
for root in {os.getcwd(), os.path.dirname(os.getcwd())}:
    for folder, _, files in os.walk(root):
        for name in files:
            if name in ("expected.json", "verify.py"):
                print("FOUND", os.path.join(folder, name))
`);
  assert.equal(record.attempt?.exit_code, 0);
  assert.equal(stdout.trim().split("\n").filter((line) => line.startsWith("blocked")).length, 7, stdout);
  assert.doesNotMatch(stdout, /READ|LISTED|FOUND/);
});

test("the inputs are read-only and the originals stay as they were", async (t) => {
  const original = readFileSync(join(TASK_DIR, "inputs/data.csv"), "utf8");
  const { stdout } = await probe(t, `
import argparse
from pathlib import Path
parser = argparse.ArgumentParser()
parser.add_argument("--inputs", type=Path)
parser.add_argument("--output", type=Path)
inputs = parser.parse_args().inputs
print((inputs / "data.csv").read_text().splitlines()[0])
for attack in (lambda: (inputs / "data.csv").write_text("x,y"), lambda: (inputs / "new.csv").write_text("x"), lambda: (inputs / "data.csv").unlink()):
    try:
        attack()
        print("CHANGED")
    except OSError as error:
        print("blocked")
`);
  assert.equal(stdout, "x,y\nblocked\nblocked\nblocked\n");
  assert.equal(readFileSync(join(TASK_DIR, "inputs/data.csv"), "utf8"), original);
});

test("credentials, module paths and folders from the developer's shell do not reach the submission", async (t) => {
  process.env.RABBITHOLE_TEST_SECRET = "sk-do-not-leak";
  process.env.PYTHONPATH = join(ATTEMPTS, "undeclared_dependency");
  t.after(() => {
    delete process.env.RABBITHOLE_TEST_SECRET;
    delete process.env.PYTHONPATH;
  });
  const { stdout } = await probe(t, `
import json, os, sys
print(json.dumps({"env": dict(os.environ), "path": sys.path, "cwd": sorted(os.listdir(".")), "helpers": __import__("importlib.util").util.find_spec("fit_helpers") is not None}))
`);
  const seen = JSON.parse(stdout);
  assert.doesNotMatch(stdout, /sk-do-not-leak/);
  assert.equal(seen.helpers, false);
  assert.notEqual(seen.env.HOME, process.env.HOME);
  assert.deepEqual(seen.cwd, ["submission"]);
  // The container's site-packages belong to the task environment. This machine's do not.
  if (ISOLATION === "process") assert.doesNotMatch(seen.path.join("\n"), /site-packages/);
});

test("two runs of the same attempt do not see each other's files", async (t) => {
  const script = "import os\nprint(os.path.exists('note'))\nopen('note', 'w').write('hi')\n";
  assert.equal((await probe(t, script)).stdout, "False\n");
  assert.equal((await probe(t, script)).stdout, "False\n");
});

test("text hashes the same way in every run, so the order of a set cannot change a result", async (t) => {
  const script = "print(hash('rabbit'), hash('hole'))\n";
  assert.equal((await probe(t, script)).stdout, (await probe(t, script)).stdout);
});

test("there is no network", { skip: !blocksNetwork && cannot }, async (t) => {
  let calls = 0;
  const server = createServer((socket) => (calls++, socket.destroy()));
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  t.after(() => server.close());
  const { stdout } = await probe(t, `
import socket
try:
    socket.create_connection(("127.0.0.1", ${(server.address() as AddressInfo).port}), 2)
    print("CONNECTED")
except OSError:
    print("blocked")
`);
  assert.equal(stdout, "blocked\n");
  assert.equal(calls, 0);
});

// The child ignores polite signals and outlives its parent, which is what a runaway experiment looks like.
const CHILD = `
import subprocess, sys
child = subprocess.Popen([sys.executable, "-c", "import signal, time; signal.signal(signal.SIGTERM, signal.SIG_IGN); time.sleep(60)"])
print(child.pid, flush=True)
`;

test("a deadline ends the run and every process it started", async (t) => {
  const { record, stdout } = await probe(t, `${CHILD}\nimport time\ntime.sleep(60)\n`, 1);
  const elapsed = (Date.parse(record.finished_at!) - Date.parse(record.attempt!.started_at)) / 1000;
  assert.equal(record.status, "timeout");
  assert.equal(record.failure_reason, "wall_time_exceeded");
  assert.equal(record.verified, false);
  assert.equal(record.attempt?.exit_code, null);
  assert.ok(record.wall_time_seconds! >= 1 && record.wall_time_seconds! < 5, String(record.wall_time_seconds));
  assert.ok(elapsed < 10, `the harness needed ${elapsed} s to end a 1 s run`);
  if (ISOLATION === "container") assert.equal(containersOf(record), "");
  else {
    const pid = Number(stdout);
    assert.ok(pid > 0, "the child must have started for this to mean anything");
    await sleep(100);
    assert.equal(alive(pid), false, `child ${pid} is still running`);
  }
});

test("a run that finishes cannot leave a process behind either", async (t) => {
  const { record, stdout } = await probe(t, CHILD);
  assert.equal(record.attempt?.exit_code, 0);
  if (ISOLATION === "container") assert.equal(containersOf(record), "");
  else {
    await sleep(100);
    assert.equal(alive(Number(stdout)), false);
  }
});

test("the workspace is gone once the run is over", async (t) => {
  const { stdout } = await probe(t, "import os\nprint(os.getcwd())\n");
  if (ISOLATION !== "container") assert.equal(existsSync(stdout.trim()), false);
});

test("the container command shares nothing but the listed folders and takes the network away", () => {
  const args = containerArgs({
    runId: "run_x", name: "rabbithole-x", image: "img", network: false, user: "501:20", keepId: false,
    mounts: [{ name: "inputs", dir: "/host/in", writable: false }, { name: "output", dir: "/host/out", writable: true }],
    cwd: "output", script: { mount: "inputs", path: "go.py" }, args: ["--output", { mount: "output", path: "" }],
  });
  const text = args.join(" ");
  assert.match(text, /--network none/);
  assert.match(text, /--read-only/);
  assert.match(text, /--cap-drop ALL/);
  assert.deepEqual(args.filter((a) => a.startsWith("type=bind")), [
    "type=bind,source=/host/in,target=/rabbithole/inputs,readonly",
    "type=bind,source=/host/out,target=/rabbithole/output",
  ]);
  assert.deepEqual(args.slice(args.indexOf("img")), ["img", "python3", "-s", "-B", "/rabbithole/inputs/go.py", "--output", "/rabbithole/output"]);
});
