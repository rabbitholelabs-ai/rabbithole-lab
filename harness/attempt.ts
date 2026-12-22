// The attempt: run a producer's workspace once, inside the task's budget, and freeze its submission/ as the artifact.
// In this milestone the producer is a fixture. Later it is an agent, and nothing below should need to know.
import { lstatSync, mkdirSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { copyFiles, hashFiles, isDirectory, listFiles } from "./files.ts";
import { IsolationUnavailable, openRuntime, type IsolationMode } from "./isolation.ts";
import { Run, type RunRecord } from "./records.ts";
import { Stage } from "./stage.ts";
import { checkSubmission } from "./submission.ts";
import { inputNames, inputsIntact, loadTask, type Task } from "./task.ts";

const MAX_ARTIFACT_BYTES = 20_000_000;

export interface AttemptOptions {
  taskDir: string;
  /** A folder with submission/ and anything else the producer works with. Only submission/ is handed in. */
  attemptDir: string;
  runsDir: string;
  isolation: IsolationMode;
  /** Tighter than the task's limit, never looser. */
  wallTimeSeconds?: number;
  /** What the attempt used beyond compute. A local fixture uses nothing, so both really are zero. */
  usage?: { cost_usd?: number; human_minutes?: number };
}

export async function attempt(options: AttemptOptions): Promise<RunRecord> {
  const task = loadTask(options.taskDir);
  const limit = options.wallTimeSeconds ?? task.spec.budget.wall_time_seconds;
  if (!(limit > 0 && limit <= task.spec.budget.wall_time_seconds)) {
    throw new RangeError(`the wall-time limit must be above 0 and at most the task's ${task.spec.budget.wall_time_seconds} seconds`);
  }
  const usage = { cost_usd: 0, human_minutes: 0, ...options.usage };
  if (!Object.values(usage).every((amount) => Number.isFinite(amount) && amount >= 0)) throw new RangeError("usage must be zero or more");

  mkdirSync(options.runsDir, { recursive: true });
  const runsDir = realpathSync(options.runsDir);
  const budget = { ...task.spec.budget, wall_time_seconds: limit };
  const run = Run.create(runsDir, {
    task_id: task.spec.task_id,
    task_hash: task.taskHash,
    environment_hash: task.environmentHash,
    inputs_hash: task.inputsHash,
    isolation_mode: options.isolation === "container" ? "container" : "process_non_isolated",
    budget,
    ...usage,
    failure_reason: null,
    failure_detail: null,
    wall_time_seconds: 0,
    verification_attempts: 0,
    artifact_hash: null,
    finished_at: null,
    attempt: null,
    attempt_isolation: null,
    verification: null,
  });

  /** Keeps what was handed in, whether or not it is any good. */
  const freeze = (submission: string): void => {
    if (!isDirectory(submission)) return;
    const { files } = listFiles(submission);
    const bytes = files.reduce((sum, file) => sum + lstatSync(join(submission, file)).size, 0);
    if (bytes > MAX_ARTIFACT_BYTES) throw new Error(`the submission is larger than ${MAX_ARTIFACT_BYTES} bytes`);
    copyFiles(submission, join(run.dir, "artifact"));
    const artifact_hash = hashFiles(join(run.dir, "artifact"), files);
    run.update({ artifact_hash });
    run.event("artifact_frozen", { artifact_hash, files });
  };

  let stage: Stage | undefined;
  try {
    const source = resolve(options.attemptDir);
    const before = checkSubmission(join(source, "submission"), task);
    run.event("submission_checked", { problems: before.problems });
    if (before.manifest === null || before.problems.length > 0) {
      freeze(join(source, "submission"));
      return run.finish("invalid_submission", before.problems[0]!.code, before.problems.map((p) => p.message).join("; "));
    }

    const runtime = openRuntime(options.isolation, task, runsDir);
    run.update({ attempt_isolation: runtime.isolation });

    stage = new Stage(runsDir);
    const workspace = stage.writable("workspace");
    copyFiles(source, workspace.dir);
    const inputs = stage.readOnly("inputs", join(task.dir, "inputs"), inputNames(task.spec));
    const output = stage.writable("output");

    run.event("execution_started", { step: "attempt", limit_seconds: limit });
    run.update({ wall_time_seconds: null });
    const execution = await runtime.run({
      runId: run.record.run_id,
      mounts: [workspace, inputs, output],
      cwd: "workspace",
      script: { mount: "workspace", path: `submission/${before.manifest.entry_point}` },
      args: ["--inputs", { mount: "inputs", path: "" }, "--output", { mount: "output", path: "" }],
      network: task.spec.permissions.network,
      limitSeconds: limit,
    });
    run.update({ attempt: run.keepExecution("attempt", execution), wall_time_seconds: execution.wallTimeSeconds });
    requireSameInputs(run, task, "attempt", inputs.dir);
    const after = checkSubmission(join(workspace.dir, "submission"), task); // the producer may have rewritten it
    freeze(join(workspace.dir, "submission"));

    if (execution.timedOut) return run.finish("timeout", "wall_time_exceeded", `stopped at the limit of ${limit} s`);
    if (usage.cost_usd > budget.cost_usd) return run.finish("budget_exceeded", "cost_usd_over_budget", `${usage.cost_usd} of ${budget.cost_usd} USD`);
    if (usage.human_minutes > budget.human_minutes) {
      return run.finish("budget_exceeded", "human_minutes_over_budget", `${usage.human_minutes} of ${budget.human_minutes} minutes`);
    }
    if (execution.exitCode !== 0) {
      return run.finish("execution_failed", "nonzero_exit", `exit code ${execution.exitCode}, signal ${execution.signal}: ${lastLine(execution.stderr.kept)}`);
    }
    if (after.problems.length > 0) return run.finish("invalid_submission", after.problems[0]!.code, after.problems.map((p) => p.message).join("; "));
    return run.finish("awaiting_verification");
  } catch (error) {
    const reason = error instanceof IsolationUnavailable ? "isolation_unavailable" : "harness_error";
    return run.finish("runner_error", reason, error instanceof Error ? error.message : String(error));
  } finally {
    stage?.remove();
  }
}

/** The inputs are read-only, so a change means the isolation failed and nothing that ran on them can be trusted. */
export function requireSameInputs(run: Run, task: Task, step: string, dir: string): void {
  const unchanged = inputsIntact(task, dir);
  run.event("inputs_checked", { step, inputs_hash: task.inputsHash, unchanged });
  if (!unchanged) throw new Error(`the inputs changed during the ${step}, although they were read-only`);
}

export const lastLine = (stderr: Uint8Array): string => new TextDecoder().decode(stderr).trimEnd().split("\n").at(-1)!.slice(0, 500);
