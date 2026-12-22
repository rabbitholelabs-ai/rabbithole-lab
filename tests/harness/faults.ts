// Do the tests notice when the harness is broken? Each fault goes into a copy of the harness, alone, and the test named
// beside it has to fail there. The same tests have to pass on an untouched copy. Not part of `npm test`:
//   RABBITHOLE_ISOLATION=container node tests/harness/faults.ts
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { basename, join } from "node:path";
import { containerEngine } from "../../harness/isolation.ts";
import { ISOLATION, ROOT, evidenceDir } from "./support.ts";

interface Fault {
  name: string;
  /** Left out if the fault means the same in both. */
  only?: "container" | "process";
  /** Left out if the fault opens the same hole with both engines. */
  engine?: "docker" | "podman";
  edits: [file: string, from: string, to: string][];
  test: [file: string, name: string];
}

const ISO = "harness/isolation.ts";
const VERIFY = "harness/verify.ts";
const GRADER = "tasks/task_001/verifier/verify.py";
// Without this the harness refuses the container before a probe can run, and the probe itself is never put to the test.
const UNCHECKED: Fault["edits"][number] = [ISO, "if (problems.length > 0) throw", "if (problems.length < 0) throw"];
const probe = (name: string): Fault["test"] => ["container", name];
const LIMIT_CHECK = "if (record.verification_attempts >= record.budget.verification_attempts) return exhausted();";
const STATUS_CHECK = 'if (record.status !== "awaiting_verification") return refuse("run_not_awaiting_verification", `the run is ${record.status}`);';
const CLAIM_CHECK = "if (next > this.record.budget.verification_attempts) return null;";

const FAULTS: Fault[] = [
  // The container
  { name: "what the engine granted is not checked", edits: [UNCHECKED], test: ["container-settings", "a submission never starts in a container that is not what was asked for"] },
  { name: "network left on", only: "container", edits: [UNCHECKED, [ISO, '["--network", "none"]', "[]"]], test: probe("an outbound connection fails because there is no network, and works for a task that is allowed one") },
  { name: "inputs writable", only: "container", edits: [UNCHECKED, [ISO, '${m.writable ? "" : ",readonly"}', ""]], test: probe("inputs cannot be changed: the mount is read-only, not just the files") },
  {
    name: "host repository mounted", only: "container", test: probe("an undeclared file of the host repository cannot be read"),
    edits: [UNCHECKED, [ISO, '"--workdir", `', '"--mount", `type=bind,source=${join(import.meta.dirname, "..")},target=${join(import.meta.dirname, "..")},readonly`, "--workdir", `']],
  },
  {
    name: "reference mounted beside the submission", only: "container", test: probe("the private reference and the grader cannot be read, by path or by searching the whole file system"),
    edits: [[VERIFY, 'mounts: [stage.writable("workspace"),', 'mounts: [stage.readOnly("answers", join(task.dir, "reference")), stage.writable("workspace"),']],
  },
  {
    name: "host environment passed in", only: "container", test: probe("host environment variables and credentials are absent"),
    edits: [UNCHECKED, [ISO, '"--env", "HOME=/tmp"', '...Object.keys(process.env).filter((name) => name !== "PATH").flatMap((name) => ["--env", name]), "--env", "HOME=/tmp"']],
  },
  { name: "runs as root", only: "container", edits: [UNCHECKED, [ISO, '"--user", step.user', '"--user", "0:0"']], test: probe("the submission is not root, has no capabilities, cannot gain any, and its system calls are filtered") },
  { name: "capabilities kept", only: "container", edits: [UNCHECKED, [ISO, '"--cap-drop", "ALL", ', ""]], test: probe("the submission is not root, has no capabilities, cannot gain any, and its system calls are filtered") },
  { name: "new privileges allowed", only: "container", edits: [UNCHECKED, [ISO, '"--security-opt", "no-new-privileges",', ""]], test: probe("the submission is not root, has no capabilities, cannot gain any, and its system calls are filtered") },
  { name: "system folders writable", only: "container", edits: [UNCHECKED, [ISO, '"--read-only", ', ""]], test: probe("only the workspace, the output folder and /tmp can be written to") },
  // Podman makes /dev/shm read-only by itself once it is told not to add writable folders, so this opens nothing there.
  { name: "shared memory writable", only: "container", engine: "docker", edits: [UNCHECKED, [ISO, '"--ipc", "none",', ""]], test: probe("only the workspace, the output folder and /tmp can be written to") },
  { name: "message queues writable", only: "container", edits: [UNCHECKED, [ISO, '"--tmpfs", "/dev/mqueue:ro,size=4k",', ""]], test: probe("only the workspace, the output folder and /tmp can be written to") },
  { name: "Podman's own writable folders", only: "container", engine: "podman", edits: [[ISO, '"--read-only-tmpfs=false", ', ""]], test: probe("only the workspace, the output folder and /tmp can be written to") },
  { name: "memory unlimited", only: "container", edits: [UNCHECKED, [ISO, '"--memory", String(LIMITS.memory_bytes), "--memory-swap", String(LIMITS.memory_bytes),', ""]], test: probe("using more memory than allowed ends the program, and the kernel says why") },
  { name: "processes unlimited", only: "container", edits: [UNCHECKED, [ISO, '"--pids-limit", String(LIMITS.processes),', ""]], test: probe("starting more processes than allowed fails") },
  {
    name: "a deadline stops only the engine's client", only: "container", test: probe("a timeout leaves no child process and no container"),
    edits: [
      [ISO, 'stop: () => void quiet(engine, ["kill", step.name]),', "stop: () => {},"],
      // Removed after all, a little later, so that the fault leaves nothing on the machine.
      [ISO, 'quiet(engine, ["rm", "--force", "--volumes", name])', 'quiet("sh", ["-c", `(sleep 20; ${engine} rm --force ${name}) >/dev/null 2>&1 &`])'],
    ],
  },
  { name: "no time limit inside the container", only: "container", edits: [[ISO, '"timeout", "--signal=KILL", String(step.limitSeconds + GRACE_SECONDS),', ""]], test: probe("a container ends by itself when the harness is killed outright") },
  {
    name: "a second verification goes ahead", only: "container", test: probe("a second verification starts no container at all, by the engine's own log"),
    edits: [[VERIFY, LIMIT_CHECK, ""], [VERIFY, STATUS_CHECK, ""], ["harness/records.ts", CLAIM_CHECK, ""]],
  },

  // The process runner
  { name: "kill only the parent", only: "process", edits: [["harness/execution.ts", "process.kill(-child.pid", "process.kill(child.pid"]], test: ["isolation", "a deadline ends the run and every process it started"] },
  { name: "host files readable", only: "process", edits: [[ISO, "`(deny file-read-data ${under(hidden)})`,", ""]], test: ["isolation", "the reference, the grader, other submissions and the home folder cannot be read"] },
  { name: "network left on", only: "process", edits: [[ISO, '["(deny network*)"]', "[]"]], test: ["isolation", "there is no network"] },
  { name: "developer environment inherited", only: "process", edits: [[ISO, 'env: { PATH: "/usr/bin:/bin",', 'env: { ...process.env as any, PATH: "/usr/bin:/bin",']], test: ["isolation", "credentials, module paths and folders from the developer's shell do not reach the submission"] },
  { name: "site-packages allowed", only: "process", edits: [[ISO, '"-s", "-S", "-B"', '"-s", "-B"']], test: ["isolation", "credentials, module paths and folders from the developer's shell do not reach the submission"] },

  // The rest of the harness, and the grader
  { name: "changed inputs accepted", edits: [["harness/attempt.ts", "if (!unchanged) throw", "if (false) throw"]], test: ["task", "a step that changed its inputs is stopped there, and the log says so"] },
  { name: "a failed run can be verified", edits: [[VERIFY, LIMIT_CHECK, ""], [VERIFY, STATUS_CHECK, ""]], test: ["verify", "a run that already failed cannot be verified, and keeps its attempt count"] },
  { name: "the attempt lock is not exclusive", edits: [["harness/records.ts", CLAIM_CHECK, ""]], test: ["verify", "of two verifiers that both saw a free attempt, only the first gets it"] },
  { name: "artifact hash not checked", edits: [[VERIFY, "hashFiles(artifact, listFiles(artifact).files) !== record.artifact_hash", "false"]], test: ["verify", "an artifact changed after the attempt is refused"] },
  { name: "task hash not checked", edits: [[VERIFY, "record.task_hash !== task.taskHash", "false"]], test: ["verify", "a task changed after the attempt is refused: the run was for another task"] },
  { name: "links followed", edits: [["harness/files.ts", "  return lstatSync(path, { throwIfNoEntry: false })?.isFile() ?? false;", "  try { return readFileSync(path) !== null; } catch { return false; }"]], test: ["verify", "code that writes no result, a malformed one, or a link fails with a reason"] },
  { name: "grader accepts any claim", edits: [[GRADER, 'check("claim", *judge_claim(regenerated["claim"], fit, tolerances)', 'check("claim", True, "x"']], test: ["verify", "unsupported_claim: the numbers are right and the claim still sinks it"] },
  { name: "grader ignores the numbers", edits: [[GRADER, "check(name, not wrong,", "check(name, True,"]], test: ["verify", "wrong_result: fails the numbers"] },
  { name: "grader skips the reference", edits: [[GRADER, "if fit[name] != Fraction(value):", "if False:"]], test: ["verify", "a grader that crashes or disagrees with the reference is our failure, never a pass"] },
  { name: "handed-in result not compared", edits: [[GRADER, 'check("reproduces_submission", not differing', 'check("reproduces_submission", True']], test: ["verify", "handed-in numbers that the code does not reproduce fail, even when the code is right"] },
];

const { RABBITHOLE_EVIDENCE_DIR: _, NODE_TEST_CONTEXT: __, ...inherited } = process.env;
mkdirSync(join(ROOT, "runs"), { recursive: true });
const home = mkdtempSync(join(ROOT, "runs/faults-"));

/** Runs the named tests on a copy with these edits, and says how each of them ended. */
async function results(label: string, edits: Fault["edits"], tests: Fault["test"][]): Promise<Map<string, "passed" | "failed" | "skipped">> {
  const dir = join(home, label);
  for (const part of ["harness", "tasks", "tests/harness", "package.json"]) cpSync(join(ROOT, part), join(dir, part), { recursive: true });
  symlinkSync(join(ROOT, "node_modules"), join(dir, "node_modules"));
  for (const [file, from, to] of edits) {
    const text = readFileSync(join(dir, file), "utf8");
    if (text.split(from).length !== 2) throw new Error(`${label}: ${file} does not have exactly one ${JSON.stringify(from)}`);
    writeFileSync(join(dir, file), text.replace(from, () => to));
  }
  const names = [...new Set(tests.map(([, name]) => name))];
  const patterns = names.map((name) => `--test-name-pattern=^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
  const files = [...new Set(tests.map(([file]) => `tests/harness/${file}.test.ts`))];
  const child = spawn(process.execPath, ["--test", "--test-timeout=60000", "--test-reporter=tap", ...patterns, ...files], {
    cwd: dir, env: { ...inherited, RABBITHOLE_ISOLATION: ISOLATION }, stdio: ["ignore", "pipe", "inherit"],
  });
  let tap = "";
  for await (const chunk of child.stdout) tap += chunk;
  const ended = new Map<string, "passed" | "failed" | "skipped">();
  for (const [, not, name, skipped] of tap.matchAll(/^\s*(not )?ok \d+ - (.+?)( # SKIP.*)?$/gm)) ended.set(name!, skipped ? "skipped" : not ? "failed" : "passed");
  return new Map(names.map((name) => {
    const how = ended.get(name);
    if (how === undefined) throw new Error(`${label}: no test ran with the name "${name}"\n${tap}`);
    return [name, how];
  }));
}

const engine = basename(containerEngine() ?? "");
const faults = FAULTS.filter((fault) => (fault.only ?? ISOLATION) === ISOLATION && (fault.engine ?? engine) === engine);
const report: { fault: string; test: string; result: string }[] = [];
try {
  const control = await results("control", [], faults.map((fault) => fault.test));
  for (const [test, how] of control) if (how !== "passed") report.push({ fault: "none (control)", test, result: how });

  const waiting = faults.map((fault, i) => ({ fault, label: `fault-${i}` }));
  const worker = async (): Promise<void> => {
    for (let next = waiting.shift(); next !== undefined; next = waiting.shift()) {
      const { fault, label } = next;
      const how = (await results(label, fault.edits, [fault.test])).get(fault.test[1]);
      // A test that fails without the fault as well has caught nothing.
      const result = control.get(fault.test[1]) !== "passed" ? "INVALID" : how === "failed" ? "caught" : `MISSED (${how})`;
      report.push({ fault: fault.name, test: fault.test[1], result });
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, worker));
} finally {
  await new Promise<void>((done) => spawn("chmod", ["-R", "u+w", home], { stdio: "ignore" }).on("exit", () => done()));
  rmSync(home, { recursive: true, force: true });
}

const caught = report.filter((line) => line.result === "caught").length;
for (const line of report) console.log(`${line.result.padEnd(8)} ${line.fault}  <-  ${line.test}`);
console.log(`\n${caught} of ${faults.length} faults caught, in ${ISOLATION} mode`);
if (process.env.RABBITHOLE_EVIDENCE_DIR) writeFileSync(join(evidenceDir({ after: () => {} }, "."), "faults.json"), JSON.stringify({ isolation: ISOLATION, report }, null, 2) + "\n");
process.exitCode = caught === faults.length && report.length === faults.length ? 0 : 1;
