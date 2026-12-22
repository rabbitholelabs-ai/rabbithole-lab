// What a run leaves behind: runs/<run_id>/result.json (one, always complete), events.jsonl (append-only), logs/ and artifact/.
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Execution } from "./execution.ts";
import { sha256 } from "./files.ts";
import type { Budget } from "./task.ts";

/**
 * awaiting_verification: the attempt ended well and nothing has been checked yet.
 * running: only seen while a run is in progress, or if the harness itself was killed.
 */
export type RunStatus =
  | "running"
  | "awaiting_verification"
  | "verified"
  | "verification_failed"
  | "invalid_submission"
  | "execution_failed"
  | "timeout"
  | "budget_exceeded"
  | "runner_error";

export type IsolationLabel = "container" | "process_non_isolated";

export interface Isolation {
  mode: IsolationLabel;
  /** What was in force. In a process run these are conveniences for development, not a security boundary. */
  network_blocked: boolean;
  host_files_blocked: boolean;
  python: string;
  python_matches_environment: boolean;
  /** The rest describes the container, and is null for a process run. `image` was built from `base_image`. */
  engine: string | null;
  image: string | null;
  base_image: string | null;
  user: string | null;
  limits: { memory_bytes: number; processes: number; cpus: number } | null;
}

interface Captured {
  bytes: number;
  truncated: boolean;
  /** Of the part that was kept. */
  sha256: string;
}

export interface ExecutionRecord {
  exit_code: number | null;
  signal: string | null;
  timed_out: boolean;
  wall_time_seconds: number;
  started_at: string;
  finished_at: string;
  stdout: Captured;
  stderr: Captured;
}

export interface Check {
  name: string;
  passed: boolean;
  detail: string;
}

export interface RunRecord {
  schema: "run.v1";
  run_id: string;
  task_id: string;
  status: RunStatus;
  verified: boolean;
  failure_reason: string | null;
  failure_detail: string | null;
  cost_usd: number;
  /** The attempt's execution. 0 if nothing was executed, null if it could not be measured. */
  wall_time_seconds: number | null;
  human_minutes: number;
  verification_attempts: number;
  artifact_hash: string | null;
  task_hash: string;
  environment_hash: string;
  inputs_hash: string;
  isolation_mode: IsolationLabel;
  started_at: string;
  finished_at: string | null;
  /** The limits this run was held to: the task's, or tighter ones from the caller. */
  budget: Budget;
  attempt: ExecutionRecord | null;
  attempt_isolation: Isolation | null;
  verification: { execution: ExecutionRecord | null; isolation: Isolation; checks: Check[] } | null;
}

/** Runs this process is working on, so that stopping the harness still leaves each one a final record. */
const open = new Set<Run>();

export function interruptRuns(): void {
  for (const run of open) run.finish("runner_error", "interrupted", "the harness was stopped before the run ended");
}

const RUN_ID = /^run_\d{8}T\d{6}_[0-9a-f]{8}$/;

export class Run {
  readonly dir: string;
  record: RunRecord;

  private constructor(dir: string, record: RunRecord) {
    this.dir = dir;
    this.record = record;
  }

  static create(runsDir: string, fields: Omit<RunRecord, "schema" | "run_id" | "status" | "verified" | "started_at">): Run {
    const now = new Date().toISOString();
    const run_id = `run_${now.replace(/[-:]|\.\d+Z$/g, "")}_${randomBytes(4).toString("hex")}`;
    const run = new Run(join(runsDir, run_id), { schema: "run.v1", run_id, status: "running", verified: false, started_at: now, ...fields });
    mkdirSync(join(run.dir, "logs"), { recursive: true });
    run.event("run_created", { task_id: fields.task_id, task_hash: fields.task_hash, environment_hash: fields.environment_hash, inputs_hash: fields.inputs_hash, budget: fields.budget, isolation_mode: fields.isolation_mode });
    run.save();
    open.add(run);
    return run;
  }

  static open(runsDir: string, runId: string): Run {
    const dir = join(runsDir, runId);
    if (!RUN_ID.test(runId) || !existsSync(join(dir, "result.json"))) throw new Error(`there is no run ${runId} in ${runsDir}`);
    return new Run(dir, JSON.parse(readFileSync(join(dir, "result.json"), "utf8")) as RunRecord);
  }

  /** The process id shows which invocation wrote the line: an attempt and its verification never share one. */
  event(event: string, data: Record<string, unknown> = {}): void {
    const line = { schema: "event.v1", run_id: this.record.run_id, at: new Date().toISOString(), pid: process.pid, event, data };
    appendFileSync(join(this.dir, "events.jsonl"), JSON.stringify(line) + "\n");
  }

  update(fields: Partial<RunRecord>): void {
    this.record = { ...this.record, ...fields };
    this.save();
  }

  /** Every way a run can end goes through here, so `verified` can never disagree with `status`. */
  finish(status: RunStatus, failure_reason: string | null = null, failure_detail: string | null = null): RunRecord {
    this.update({ status, verified: status === "verified", failure_reason, failure_detail, finished_at: new Date().toISOString() });
    this.event("status_changed", { status, failure_reason, failure_detail });
    open.delete(this);
    return this.record;
  }

  keepExecution(name: string, execution: Execution): ExecutionRecord {
    const captured = (stream: "stdout" | "stderr"): Captured => {
      const { kept, bytes } = execution[stream];
      writeFileSync(join(this.dir, "logs", `${name}.${stream}.txt`), kept);
      return { bytes, truncated: bytes > kept.length, sha256: sha256(kept) };
    };
    if (execution.container) writeFileSync(join(this.dir, "logs", `${name}.container.json`), JSON.stringify(execution.container, null, 2) + "\n");
    const record: ExecutionRecord = {
      exit_code: execution.exitCode,
      signal: execution.signal,
      timed_out: execution.timedOut,
      wall_time_seconds: execution.wallTimeSeconds,
      started_at: execution.startedAt,
      finished_at: execution.finishedAt,
      stdout: captured("stdout"),
      stderr: captured("stderr"),
    };
    this.event("execution_finished", { step: name, ...record });
    return record;
  }

  /**
   * Takes the next verification attempt, or returns null if none is left. Creating the file is the lock: of two
   * verifiers started at once only one gets it, and a verifier that crashes has still used its attempt.
   */
  claimVerification(): number | null {
    const next = readdirSync(this.dir).filter((name) => name.startsWith("verification-")).length + 1;
    if (next > this.record.budget.verification_attempts) return null;
    try {
      writeFileSync(join(this.dir, `verification-${next}.claim`), `${new Date().toISOString()}\n`, { flag: "wx" });
    } catch (error) {
      if ((error as { code?: string }).code === "EEXIST") return this.claimVerification();
      throw error;
    }
    this.update({ verification_attempts: next });
    open.add(this);
    return next;
  }

  private save(): void {
    const path = join(this.dir, "result.json");
    const draft = `${path}.${process.pid}.tmp`;
    writeFileSync(draft, JSON.stringify(this.record, null, 2) + "\n");
    renameSync(draft, path);
  }
}
