// Verification: rebuild the evidence from the artifact in a clean environment, then have the task's grader judge it.
// It is given a run id and the task. Of the run it uses the frozen artifact, its hashes and its limits, nothing else.
import { copyFileSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { lastLine, requireSameInputs } from "./attempt.ts";
import { hashFiles, isDirectory, listFiles } from "./files.ts";
import { IsolationUnavailable, openRuntime, type Runtime } from "./isolation.ts";
import { Run, type RunRecord } from "./records.ts";
import { Stage } from "./stage.ts";
import { RESULT, checkResult, checkSubmission } from "./submission.ts";
import { inputNames, loadTask, type Task } from "./task.ts";

const Verdict = z.strictObject({
  schema: z.literal("verdict.v1"),
  failure_reason: z.string().min(1).nullable(),
  checks: z.array(z.strictObject({ name: z.string().min(1), passed: z.boolean(), detail: z.string() })).min(1),
});

export interface VerifyOptions {
  taskDir: string;
  runsDir: string;
  runId: string;
}

export interface VerifyOutcome {
  /** Why nothing was run, or null if the verification went ahead. The run's result is not touched by a refusal. */
  refused: string | null;
  detail: string | null;
  record: RunRecord;
}

export async function verify(options: VerifyOptions): Promise<VerifyOutcome> {
  const task = loadTask(options.taskDir);
  const runsDir = realpathSync(options.runsDir);
  const run = Run.open(runsDir, options.runId);
  run.event("verification_requested", { attempts_used: run.record.verification_attempts, attempts_allowed: run.record.budget.verification_attempts });
  const refuse = (refused: string, detail: string): VerifyOutcome => {
    run.event("verification_refused", { reason: refused, detail });
    return { refused, detail, record: Run.open(runsDir, options.runId).record };
  };

  const { record } = run;
  const exhausted = (): VerifyOutcome => refuse("verification_attempts_exhausted", `the task allows ${record.budget.verification_attempts}`);
  if (record.verification_attempts >= record.budget.verification_attempts) return exhausted();
  if (record.status !== "awaiting_verification") return refuse("run_not_awaiting_verification", `the run is ${record.status}`);
  if (record.task_id !== task.spec.task_id || record.task_hash !== task.taskHash) return refuse("task_changed", "this is not the task the attempt was made for");
  const artifact = join(run.dir, "artifact");
  if (!isDirectory(artifact) || hashFiles(artifact, listFiles(artifact).files) !== record.artifact_hash) {
    return refuse("artifact_changed", "the artifact is not the one the attempt handed in");
  }
  let runtime: Runtime;
  try {
    // The same kind of isolation as the attempt, so one label describes the whole run.
    runtime = openRuntime(record.isolation_mode === "container" ? "container" : "process", task, runsDir);
  } catch (error) {
    if (error instanceof IsolationUnavailable) return refuse("isolation_unavailable", error.message);
    throw error;
  }

  // Everything that could be the machine's fault has been ruled out. From here the attempt is spent.
  const number = run.claimVerification();
  if (number === null) return exhausted();
  run.event("verification_started", { attempt: number });
  run.update({ verification: { execution: null, isolation: runtime.isolation, checks: [] } });
  mkdirSync(join(run.dir, "logs"), { recursive: true });

  const stage = new Stage(runsDir);
  try {
    await regenerateAndGrade(run, task, runtime, stage, artifact);
  } catch (error) {
    run.finish("runner_error", "harness_error", error instanceof Error ? error.message : String(error));
  } finally {
    stage.remove();
  }
  return { refused: null, detail: null, record: run.record };
}

async function regenerateAndGrade(run: Run, task: Task, runtime: Runtime, stage: Stage, artifact: string): Promise<RunRecord> {
  const { manifest, problems } = checkSubmission(artifact, task);
  run.event("submission_checked", { problems });
  if (manifest === null || problems.length > 0) {
    return run.finish("verification_failed", problems[0]!.code, problems.map((p) => p.message).join("; "));
  }

  // 1. The submission's code, alone with the inputs. The reference is not on this stage yet.
  const limit = run.record.budget.wall_time_seconds;
  const inputs = stage.readOnly("inputs", join(task.dir, "inputs"), inputNames(task.spec));
  const submission = stage.readOnly("submission", artifact);
  const output = stage.writable("output");
  run.event("execution_started", { step: "reproduction", limit_seconds: limit });
  const execution = await runtime.run({
    runId: run.record.run_id,
    mounts: [stage.writable("workspace"), inputs, submission, output],
    cwd: "workspace",
    script: { mount: "submission", path: manifest.entry_point },
    args: ["--inputs", { mount: "inputs", path: "" }, "--output", { mount: "output", path: "" }],
    network: task.spec.permissions.network,
    limitSeconds: limit,
  });
  run.update({ verification: { ...run.record.verification!, execution: run.keepExecution("reproduction", execution) } });
  requireSameInputs(run, task, "reproduction", inputs.dir); // the grader is about to use the same copy
  if (execution.timedOut) return run.finish("timeout", "clean_execution_timeout", `stopped at the limit of ${limit} s`);
  if (execution.exitCode !== 0) {
    return run.finish("verification_failed", "clean_execution_failed", `exit code ${execution.exitCode}, signal ${execution.signal}: ${lastLine(execution.stderr.kept)}`);
  }

  // 2. What it wrote, held to the same schema as what was handed in.
  const regenerated = checkResult(join(output.dir, RESULT), task);
  run.event("regenerated_result_checked", { problems: regenerated.problems });
  if (regenerated.problems.length > 0) {
    return run.finish("verification_failed", regenerated.problems[0]!.code, `regenerated result: ${regenerated.problems.map((p) => p.message).join("; ")}`);
  }

  // 3. The grader, in a step of its own: it sees the two results as data, never the code that wrote them.
  const evidence = stage.writable("evidence");
  copyFileSync(join(artifact, RESULT), join(evidence.dir, "submitted.json"));
  writeFileSync(join(evidence.dir, "regenerated.json"), JSON.stringify(regenerated.value));
  writeFileSync(join(evidence.dir, "tolerances.json"), JSON.stringify(task.spec.verifier.tolerances));
  run.event("execution_started", { step: "grading", limit_seconds: task.spec.verifier.wall_time_seconds });
  const grading = await runtime.run({
    runId: run.record.run_id,
    mounts: [
      stage.writable("grading"),
      inputs,
      stage.lock(evidence.name, evidence.dir),
      stage.readOnly("verifier", join(task.dir, "verifier")),
      stage.readOnly("reference", join(task.dir, "reference")),
    ],
    cwd: "grading",
    script: { mount: "verifier", path: task.spec.verifier.entry_point.slice("verifier/".length) },
    args: ["--inputs", { mount: "inputs", path: "" }, "--reference", { mount: "reference", path: "" }, "--evidence", { mount: "evidence", path: "" }],
    network: false,
    limitSeconds: task.spec.verifier.wall_time_seconds,
  });
  run.keepExecution("grading", grading);
  if (grading.timedOut || grading.exitCode !== 0) {
    return run.finish("runner_error", "grader_failed", grading.timedOut ? "the grader ran out of time" : `the grader stopped: ${lastLine(grading.stderr.kept)}`);
  }

  let verdict: z.infer<typeof Verdict>;
  try {
    verdict = Verdict.parse(JSON.parse(new TextDecoder().decode(grading.stdout.kept)));
  } catch {
    return run.finish("runner_error", "grader_failed", "the grader did not print a verdict");
  }
  const passed = verdict.checks.every((check) => check.passed);
  if (passed !== (verdict.failure_reason === null)) return run.finish("runner_error", "grader_failed", "the grader's verdict contradicts its own checks");
  run.update({ verification: { ...run.record.verification!, checks: verdict.checks } });
  run.event("graded", { ...verdict });
  if (passed) return run.finish("verified");
  return run.finish("verification_failed", verdict.failure_reason, verdict.checks.filter((c) => !c.passed).map((c) => `${c.name}: ${c.detail}`).join("; "));
}
