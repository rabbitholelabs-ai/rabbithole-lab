// The harness from the command line. See "Run a verifiable task" in the README.
import { spawnSync } from "node:child_process";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { attempt } from "./attempt.ts";
import { interruptRuns, Run, type RunRecord } from "./records.ts";
import type { IsolationMode } from "./isolation.ts";
import { TaskError, loadTask } from "./task.ts";
import { verify } from "./verify.ts";

const USAGE = `Usage: node harness/cli.ts <command>

  validate <task>                 check a task package
  attempt  <task> <attempt>       run one attempt and freeze its submission; prints the run record
  verify   <task> <run-id>        verify that submission in a clean environment; prints the run record
  run      <task> <attempt>...    attempt each one, then verify it in a separate process; prints a table

Options
  --isolation container|process   where code runs (default: container). "process" is for development only
                                  and is not isolated. Also RABBITHOLE_ISOLATION
  --runs-dir <folder>             where runs are recorded (default: runs). Also RABBITHOLE_RUNS_DIR
  --wall-time-seconds <n>         a tighter limit than the task's, for attempt and run
  --cost-usd <n>, --human-minutes <n>   what the attempt used beyond local compute (default: 0)

Exit codes: 0 all good, 1 not verified or refused, 2 a mistake on the command line.`;

class UsageError extends Error {}

const print = (value: unknown): void => console.log(JSON.stringify(value, null, 2));

async function main(): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        isolation: { type: "string", default: process.env.RABBITHOLE_ISOLATION ?? "container" },
        "runs-dir": { type: "string", default: process.env.RABBITHOLE_RUNS_DIR ?? fileURLToPath(new URL("../runs", import.meta.url)) },
        "wall-time-seconds": { type: "string" },
        "cost-usd": { type: "string" },
        "human-minutes": { type: "string" },
      },
    });
  } catch (error) {
    throw new UsageError((error as Error).message);
  }
  const { values, positionals } = parsed;
  const [command, taskDir, ...rest] = positionals;
  const number = (name: "wall-time-seconds" | "cost-usd" | "human-minutes"): number | undefined => {
    const text = values[name];
    if (text === undefined) return undefined;
    const value = Number(text);
    if (text.trim() === "" || !Number.isFinite(value)) throw new UsageError(`--${name} needs a number, not "${text}"`);
    return value;
  };
  if (values.isolation !== "container" && values.isolation !== "process") throw new UsageError(`--isolation is container or process, not "${values.isolation}"`);
  const isolation: IsolationMode = values.isolation;
  const runsDir = resolve(values["runs-dir"]);
  if (command === undefined || !["validate", "attempt", "verify", "run"].includes(command)) throw new UsageError(command ? `there is no command "${command}"` : "say which command");
  if (taskDir === undefined) throw new UsageError(`${command} needs a task folder`);

  if (command === "validate") {
    const task = loadTask(taskDir);
    print({ task_id: task.spec.task_id, valid: true, budget: task.spec.budget, permissions: task.spec.permissions, task_hash: task.taskHash, environment_hash: task.environmentHash });
    return 0;
  }

  if (command === "verify") {
    if (rest.length !== 1) throw new UsageError("verify needs one run id");
    try {
      Run.open(runsDir, rest[0]!);
    } catch (error) {
      throw new UsageError((error as Error).message);
    }
    const outcome = await verify({ taskDir, runsDir, runId: rest[0]! });
    if (outcome.refused !== null) {
      console.error(`refused: ${outcome.refused} (${outcome.detail}). Nothing was run; the recorded result stands: ${outcome.record.status}`);
      return 1;
    }
    print(outcome.record);
    return outcome.record.verified ? 0 : 1;
  }

  if (rest.length === 0 || (command === "attempt" && rest.length > 1)) throw new UsageError(`${command} needs ${command === "attempt" ? "one attempt folder" : "at least one attempt folder"}`);
  const wallTimeSeconds = number("wall-time-seconds");
  const usage = { cost_usd: number("cost-usd") ?? 0, human_minutes: number("human-minutes") ?? 0 };
  if (isolation === "process") console.error("Development only: this run is not isolated (--isolation process). Its records say process_non_isolated.");
  const start = (attemptDir: string): Promise<RunRecord> => attempt({ taskDir, attemptDir, runsDir, isolation, wallTimeSeconds, usage });

  if (command === "attempt") {
    const record = await start(rest[0]!);
    print(record);
    return record.status === "awaiting_verification" ? 0 : 1;
  }

  let allVerified = true;
  const width = Math.max(...rest.map((dir) => basename(resolve(dir)).length));
  for (const attemptDir of rest) {
    let record = await start(attemptDir);
    if (record.status === "awaiting_verification") {
      // A process of its own, handed a task and a run id, so nothing the attempt held in memory can reach it.
      const cli = fileURLToPath(import.meta.url);
      const done = spawnSync(process.execPath, [cli, "verify", taskDir, record.run_id, "--runs-dir", runsDir], { encoding: "utf8" });
      if (done.stderr) console.error(done.stderr.trimEnd());
      record = Run.open(runsDir, record.run_id).record;
    }
    allVerified &&= record.verified;
    console.log([basename(resolve(attemptDir)).padEnd(width), record.status.padEnd(19), (record.failure_reason ?? "-").padEnd(24), record.isolation_mode, join(runsDir, record.run_id)].join("  "));
    if (record.failure_detail) console.error(`${" ".repeat(width)}  ${record.failure_detail}`);
  }
  return allVerified ? 0 : 1;
}

for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143]] as const) {
  process.on(signal, () => {
    interruptRuns();
    process.exit(code); // running programs, containers and staging folders are cleared on the way out
  });
}

try {
  process.exitCode = await main();
} catch (error) {
  if (error instanceof TaskError) {
    console.error(`The task package is not valid.\n${error.message}`);
    process.exitCode = 1;
  } else if (error instanceof UsageError || error instanceof RangeError) {
    console.error(`${error.message}\n\n${USAGE}`);
    process.exitCode = 2;
  } else throw error;
}
