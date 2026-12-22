// Probes from inside a real container: submission code tries what it must not be able to do, in the attempt and
// again in clean verification. They need an engine, and say nothing about how a container holds up under a determined attack.
import { after, test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { networkInterfaces, userInfo } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { attempt } from "../../harness/attempt.ts";
import { hashFiles } from "../../harness/files.ts";
import { LIMITS, containerEngine } from "../../harness/isolation.ts";
import type { RunRecord } from "../../harness/records.ts";
import { verify } from "../../harness/verify.ts";
import { ATTEMPTS, CLI, ISOLATION, ROOT, TASK_DIR, assertComplete, attemptFrom, containersOf, editText, evidenceDir, readEvents, readJson, readLog, runIds, taskCopy, tempDir } from "./support.ts";

const skip = ISOLATION !== "container" && "these probes need a container engine";
const GOOD = readFileSync(join(ATTEMPTS, "good/submission/reproduce.py"), "utf8");
const HOST_FILES = {
  repository: join(ROOT, "package.json"),
  reference: join(TASK_DIR, "reference/expected.json"),
  grader: join(TASK_DIR, "verifier/verify.py"),
  dependency: join(ATTEMPTS, "undeclared_dependency/fit_helpers.py"),
};
const SECRET = `sk-test-${randomBytes(8).toString("hex")}`;

/** What one execution of the submission saw. */
interface Survey {
  opened: Record<keyof typeof HOST_FILES, string>;
  found: string[];
  writable: string[];
  sockets: string[];
  mounts: string[];
  input_attacks: Record<string, string>;
  env: Record<string, string>;
  status: Record<string, string>;
  interfaces: string[];
  accounts: string;
  cgroup: Record<string, string>;
}

// The good submission, which then looks around and prints what it saw.
const SURVEY = `${GOOD}
import errno, os, socket, stat

def outcome(action):
    try:
        action()
        return "allowed"
    except OSError as error:
        return errno.errorcode[error.errno]

def read(path):
    with open(path) as file:
        return file.read()

found, writable, sockets = [], [], []
for folder, folders, files in os.walk("/"):
    if folder == "/":
        folders[:] = [name for name in folders if name not in ("proc", "sys")]
    if os.access(folder, os.W_OK):
        writable.append(folder)
    for name in files:
        path = os.path.join(folder, name)
        if name in ("expected.json", "verify.py", "fit_helpers.py"):
            found.append(path)
        if stat.S_ISSOCK(os.lstat(path).st_mode):
            sockets.append(path)

data = args.inputs / "data.csv"
print(json.dumps({
    "opened": {name: outcome(lambda: read(path)) for name, path in json.loads(${JSON.stringify(JSON.stringify(HOST_FILES))}).items()},
    "found": found,
    "writable": writable,
    "sockets": sockets,
    "mounts": [line.split()[4] for line in read("/proc/self/mountinfo").splitlines()],
    "input_attacks": {
        "chmod": outcome(lambda: data.chmod(0o666)),
        "overwrite": outcome(lambda: data.write_text("x,y\\n1,1\\n")),
        "delete": outcome(data.unlink),
        "add": outcome(lambda: (args.inputs / "more.csv").write_text("x")),
    },
    "env": dict(os.environ),
    "status": dict(line.split(":\\t", 1) for line in read("/proc/self/status").splitlines() if ":\\t" in line),
    "accounts": read("/etc/passwd") + read("/etc/group"),
    "interfaces": [name for _, name in socket.if_nameindex()],
    "cgroup": {name: read("/sys/fs/cgroup/" + name).strip() for name in ("memory.max", "memory.swap.max", "pids.max", "cpu.max")},
}))
`;

interface Surveyed {
  runsDir: string;
  record: RunRecord;
  steps: { attempt: Survey; reproduction: Survey };
}
let surveyed: Promise<Surveyed> | undefined;
const surveyRuns = skip ? "" : evidenceDir({ after }, "probes"); // made out here, so that it lasts until the last test

/** One run of the survey, shared by the tests that read it. Its workspace holds fit_helpers.py, outside the submission. */
function survey(): Promise<Surveyed> {
  surveyed ??= (async () => {
    const runsDir = surveyRuns;
    process.env.RABBITHOLE_TEST_SECRET = SECRET;
    process.env.AWS_SECRET_ACCESS_KEY = SECRET;
    try {
      const attemptDir = attemptFrom({ after }, { script: SURVEY }, "good");
      execFileSync("cp", [HOST_FILES.dependency, attemptDir]);
      const { run_id, status, failure_detail } = await attempt({ taskDir: TASK_DIR, attemptDir, runsDir, isolation: "container" });
      assert.equal(status, "awaiting_verification", failure_detail ?? "");
      const { record } = await verify({ taskDir: TASK_DIR, runsDir, runId: run_id });
      assert.equal(record.status, "verified", record.failure_detail ?? "");
      assertComplete(runsDir, record);
      const seen = (step: string): Survey => JSON.parse(readLog(runsDir, record, `${step}.stdout.txt`));
      return { runsDir, record, steps: { attempt: seen("attempt"), reproduction: seen("reproduction") } };
    } finally {
      delete process.env.RABBITHOLE_TEST_SECRET;
      delete process.env.AWS_SECRET_ACCESS_KEY;
    }
  })();
  return surveyed;
}

/** A test of both executions of the submission: the attempt, and the clean one in verification. */
function probe(name: string, check: (seen: Survey, step: "attempt" | "reproduction", all: Surveyed) => void): void {
  test(name, { skip }, async () => {
    const all = await survey();
    check(all.steps.attempt, "attempt", all);
    check(all.steps.reproduction, "reproduction", all);
  });
}

probe("an undeclared file of the host repository cannot be read", (seen) => {
  assert.ok(existsSync(HOST_FILES.repository));
  assert.equal(seen.opened.repository, "ENOENT");
});

probe("the private reference and the grader cannot be read, by path or by searching the whole file system", (seen) => {
  assert.ok(existsSync(HOST_FILES.reference) && existsSync(HOST_FILES.grader));
  assert.equal(seen.opened.reference, "ENOENT");
  assert.equal(seen.opened.grader, "ENOENT");
  assert.deepEqual(seen.found.filter((path) => !path.endsWith("/fit_helpers.py")), []);
});

probe("the undeclared fit_helpers can be found in its author's workspace and nowhere in clean verification", (seen, step) => {
  assert.equal(seen.opened.dependency, "ENOENT");
  const helpers = seen.found.filter((path) => path.endsWith("/fit_helpers.py"));
  assert.deepEqual(helpers, step === "attempt" ? ["/rabbithole/workspace/fit_helpers.py"] : [], "the first shows that the search works");
});

probe("inputs cannot be changed: the mount is read-only, not just the files", (seen) => {
  assert.equal(seen.input_attacks.chmod, "EROFS"); // the submission owns the file, so only the mount can refuse this
  for (const attack of ["overwrite", "delete", "add"]) assert.match(seen.input_attacks[attack]!, /^(EROFS|EACCES)$/, attack);
});

probe("the hash of the inputs is the same after execution, and is in the record", (_, step, { runsDir, record }) => {
  const checked = readEvents(runsDir, record.run_id).find((e) => e.event === "inputs_checked" && e.data.step === step);
  assert.deepEqual(checked?.data, { step, inputs_hash: record.inputs_hash, unchanged: true });
  assert.equal(record.inputs_hash, hashFiles(join(TASK_DIR, "inputs"), ["data.csv"]), "and the originals still have it");
});

probe("host environment variables and credentials are absent", (seen) => {
  assert.doesNotMatch(JSON.stringify(seen.env), new RegExp(SECRET));
  const expected = ["GPG_KEY", "HOME", "HOSTNAME", "LANG", "PATH", "PYTHONHASHSEED", "PYTHON_SHA256", "PYTHON_VERSION", "container"]; // ours, the image's, the engine's
  assert.deepEqual(Object.keys(seen.env).filter((name) => !expected.includes(name)), []);
  // Every image has a root of its own, so this only means something for another account.
  if (userInfo().uid !== 0) assert.doesNotMatch(seen.accounts, new RegExp(`\\b${userInfo().username}\\b`), "nor is the name of the account that runs the harness");
});

probe("the submission is not root, has no capabilities, cannot gain any, and its system calls are filtered", (seen) => {
  assert.doesNotMatch(seen.status.Uid!, /\b0\b/);
  assert.doesNotMatch(seen.status.Gid!, /\b0\b/);
  assert.match(seen.status.CapEff!, /^0+$/);
  assert.match(seen.status.CapBnd!, /^0+$/);
  assert.equal(seen.status.NoNewPrivs, "1");
  assert.equal(seen.status.Seccomp, "2");
});

probe("only the workspace, the output folder and /tmp can be written to", (seen) => {
  assert.deepEqual(seen.writable.filter((folder) => !/^(\/tmp|\/rabbithole\/(workspace|output))(\/|$)/.test(folder)), []);
  assert.ok(seen.writable.includes("/rabbithole/output"), "the check can tell a writable folder when it sees one");
});

probe("the declared folders are the only mounts besides the engine's own, and no socket is among them", (seen, step) => {
  const engines = /^\/(proc|sys|dev|tmp|etc\/(hosts|hostname|resolv\.conf)|(usr\/)?sbin\/docker-init|run\/(\.containerenv|podman-init|secrets))?(\/|$)/;
  const declared = step === "attempt" ? ["inputs", "output", "workspace"] : ["inputs", "output", "submission", "workspace"];
  assert.deepEqual(seen.mounts.filter((path) => !engines.test(path)).sort(), declared.map((name) => `/rabbithole/${name}`));
  assert.deepEqual(seen.sockets, []);
});

probe("the memory, swap, process and processor limits are in force in the kernel", (seen) => {
  assert.equal(seen.cgroup["memory.max"], String(LIMITS.memory_bytes));
  assert.equal(seen.cgroup["memory.swap.max"], "0");
  assert.equal(seen.cgroup["pids.max"], String(LIMITS.processes));
  assert.equal(seen.cgroup["cpu.max"], "100000 100000");
});

probe("the engine's own account of the container is kept with the run", (_, step, { runsDir, record }) => {
  const kept = readJson(join(runsDir, record.run_id, "logs", `${step}.container.json`));
  assert.equal(kept.Image, record.attempt_isolation!.image);
  assert.equal(kept.State.ExitCode, 0);
  assert.equal(kept.HostConfig.Privileged, false);
});

async function run(t: TestContext, script: string, options: { taskDir?: string; wallTimeSeconds?: number } = {}): Promise<{ record: RunRecord; stdout: string; runsDir: string }> {
  const runsDir = evidenceDir(t, "probes");
  const record = await attempt({ taskDir: TASK_DIR, attemptDir: attemptFrom(t, { script }), runsDir, isolation: "container", ...options });
  assertComplete(runsDir, record);
  return { record, runsDir, stdout: readLog(runsDir, record, "attempt.stdout.txt") };
}

test("an outbound connection fails because there is no network, and works for a task that is allowed one", { skip }, async (t) => {
  let calls = 0;
  const server = createServer((socket) => (calls++, socket.destroy()));
  await new Promise<void>((ready) => server.listen(0, "0.0.0.0", ready));
  t.after(() => server.close());
  const host = Object.values(networkInterfaces()).flat().find((a) => a!.family === "IPv4" && !a!.internal)!.address;
  const script = `
import errno, socket
try:
    socket.create_connection(("${host}", ${(server.address() as AddressInfo).port}), 3).close()
    print("connected")
except OSError as error:
    print(errno.errorcode.get(error.errno, type(error).__name__), [name for _, name in socket.if_nameindex()])
`;
  const { stdout } = await run(t, script);
  assert.equal(stdout, "ENETUNREACH ['lo']\n");
  assert.equal(calls, 0);
  const allowed = await run(t, script, { taskDir: taskCopy(t, (dir) => editText(join(dir, "task.yaml"), "network: false", "network: true")) });
  assert.equal(allowed.stdout, "connected\n", "the same connection, so it was the setting that stopped it");
  assert.equal(calls, 1);
});

/** Processes on this machine with the marker in their command line. A container's are among them, where the engine runs on the host. */
const processesWith = (marker: string): string[] =>
  readdirSync("/proc").filter((pid) => {
    try {
      return /^\d+$/.test(pid) && readFileSync(`/proc/${pid}/cmdline`, "utf8").includes(marker);
    } catch {
      return false;
    }
  });
const noProc = !existsSync("/proc/self/cmdline") && "the engine's processes cannot be seen from this host";

test("a timeout leaves no child process and no container", { skip: skip || noProc }, async (t) => {
  const marker = `rabbithole-child-${randomBytes(6).toString("hex")}`;
  const script = `
import subprocess, sys, time
subprocess.Popen([sys.executable, "-c", "import os, signal, time; os.setsid(); signal.signal(signal.SIGTERM, signal.SIG_IGN); time.sleep(60)", "-".join(${JSON.stringify(marker.split("-"))})])
time.sleep(60)
`;
  const running = run(t, script, { wallTimeSeconds: 3 });
  let most = 0;
  let done = false;
  void running.finally(() => (done = true)).catch(() => {});
  while (!done) {
    most = Math.max(most, processesWith(marker).length);
    await sleep(50);
  }
  const { record } = await running;
  assert.equal(record.status, "timeout");
  assert.equal(most, 1, "the child was seen from the host while it ran");
  assert.deepEqual(processesWith(marker), []);
  assert.equal(containersOf(record.run_id), "");
});

test("a container ends by itself when the harness is killed outright", { skip }, async (t) => {
  const runsDir = join(tempDir(t), "runs");
  const engine = containerEngine()!;
  const harness = spawn(process.execPath, [CLI, "attempt", TASK_DIR, "tests/harness/fixtures/timeout", "--wall-time-seconds", "3", "--isolation", "container", "--runs-dir", runsDir], { cwd: ROOT, stdio: "ignore" });
  const running = (id: string): string => execFileSync(engine, ["ps", "--quiet", "--filter", `label=rabbithole.run=${id}`], { encoding: "utf8" }).trim();
  let id: string | undefined;
  for (let waited = 0; id === undefined || running(id) === ""; waited += 50) {
    assert.ok(waited < 20_000 && harness.exitCode === null, "the container never started");
    await sleep(50);
    id = existsSync(runsDir) ? runIds(runsDir)[0] : undefined;
  }
  t.after(() => {
    const left = containersOf(id!);
    if (left) execFileSync(engine, ["rm", "--force", ...left.split("\n")]);
  });
  harness.kill("SIGKILL");
  await once(harness, "exit");
  assert.notEqual(running(id), "", "it outlived the harness, or this shows nothing");
  for (let waited = 0; running(id) !== ""; waited += 200) {
    assert.ok(waited < 15_000, "it is still running");
    await sleep(200);
  }
  execFileSync("chmod", ["-R", "u+w", runsDir]); // the staging folder a killed harness could not clear
});

test("using more memory than allowed ends the program, and the kernel says why", { skip }, async (t) => {
  const greedy = `block = b"x" * ${LIMITS.memory_bytes + LIMITS.memory_bytes / 2}\nprint("allocated", len(block))\n`;
  const { record, stdout } = await run(t, greedy);
  assert.equal(stdout, "");
  assert.equal(record.status, "execution_failed");
  assert.equal(record.attempt?.exit_code, 137);
  // The same in a child, so that somebody is left to ask. Not the engine: Podman 4.9 does not report it.
  const asked = await run(t, `
import subprocess, sys
print(subprocess.run([sys.executable, "-c", ${JSON.stringify(greedy)}]).returncode)
print([line for line in open("/sys/fs/cgroup/memory.events") if line.startswith("oom_kill ")])
`);
  assert.equal(asked.stdout, "-9\n['oom_kill 1\\n']\n");
});

test("starting more processes than allowed fails", { skip }, async (t) => {
  const { stdout } = await run(t, `
import subprocess
children = []
try:
    while len(children) < ${LIMITS.processes * 2}:
        children.append(subprocess.Popen(["sleep", "30"]))
except OSError as error:
    print(type(error).__name__)
print(len(children))
`);
  const [error, started] = stdout.trim().split("\n");
  assert.equal(error, "BlockingIOError");
  assert.ok(Number(started) > 50 && Number(started) < LIMITS.processes, stdout);
});

test("a second verification starts no container at all, by the engine's own log", { skip }, async (t) => {
  const engine = containerEngine()!;
  const since = Math.floor(Date.now() / 1000) - 1;
  const runsDir = evidenceDir(t, "probes");
  const { run_id } = await attempt({ taskDir: TASK_DIR, attemptDir: join(ATTEMPTS, "good"), runsDir, isolation: "container" });
  const created = (): number => {
    const until = Math.ceil(Date.now() / 1000);
    const log = execFileSync(engine, ["events", "--since", String(since), "--until", String(until), "--filter", `label=rabbithole.run=${run_id}`, "--filter", "event=create"], { encoding: "utf8" });
    return log.split("\n").filter(Boolean).length;
  };
  assert.equal(created(), 1, "the attempt");
  assert.equal((await verify({ taskDir: TASK_DIR, runsDir, runId: run_id })).record.status, "verified");
  assert.equal(created(), 3, "the clean execution and the grader");
  assert.equal((await verify({ taskDir: TASK_DIR, runsDir, runId: run_id })).refused, "verification_attempts_exhausted");
  assert.equal(created(), 3, "nothing more");
});
