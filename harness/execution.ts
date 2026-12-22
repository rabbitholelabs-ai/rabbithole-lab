// Running one command under a deadline, and making sure nothing it started is left when it ends.
import { spawn } from "node:child_process";
import { hrtime } from "node:process";

export const MAX_LOG_BYTES = 1_000_000;
const DRAIN_MS = 1000;

export interface Execution {
  exitCode: number | null;
  signal: string | null;
  timedOut: boolean;
  /** From the monotonic clock, so a clock change during a run cannot stretch or shrink it. */
  wallTimeSeconds: number;
  startedAt: string;
  finishedAt: string;
  stdout: { kept: Uint8Array; bytes: number };
  stderr: { kept: Uint8Array; bytes: number };
  /** What the engine says it ran, in its own words. Absent for a process. */
  container?: unknown;
}

export interface Command {
  file: string;
  args: string[];
  cwd?: string;
  env: Record<string, string>;
  limitSeconds: number;
  /** Extra work at the deadline, for a command whose processes live elsewhere (a container). */
  stop?: () => void;
}

/** Things to undo if the harness itself is told to stop, newest first: a program ends before its folders go. */
const cleanups = new Set<() => void>();
process.on("exit", () => {
  for (const undo of [...cleanups].reverse()) undo();
});

/** Registers `undo` for an early exit. Call the returned function once the normal path has done the work. */
export function undoOnExit(undo: () => void): () => void {
  cleanups.add(undo);
  return () => void cleanups.delete(undo);
}

export function execute(command: Command): Promise<Execution> {
  return new Promise((resolve, reject) => {
    const startedAt = new Date().toISOString();
    const start = hrtime.bigint();
    // `detached` gives the command its own process group, so one signal reaches everything it started.
    const child = spawn(command.file, command.args, { cwd: command.cwd, env: command.env, detached: true, stdio: ["ignore", "pipe", "pipe"] });

    const killGroup = (): void => {
      if (child.pid === undefined) return;
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        // Nothing is left in the group.
      }
    };
    const stop = (): void => {
      command.stop?.();
      killGroup();
    };
    const forget = undoOnExit(stop);

    const stdout = capture(child.stdout);
    const stderr = capture(child.stderr);
    let timedOut = false;
    const deadline = setTimeout(() => {
      timedOut = true;
      stop();
    }, command.limitSeconds * 1000);

    child.on("error", (error) => {
      clearTimeout(deadline);
      forget();
      reject(error);
    });
    child.on("exit", (exitCode, signal) => {
      const wallTimeSeconds = Number(hrtime.bigint() - start) / 1e9;
      const finishedAt = new Date().toISOString();
      clearTimeout(deadline);
      killGroup(); // a child left in the background would otherwise outlive the run and hold the pipes open
      forget();
      const finish = (): void => {
        clearTimeout(drain);
        child.stdout.destroy();
        child.stderr.destroy();
        // A program can finish in the instant before the timer fires. The limit is the limit.
        const late = timedOut || wallTimeSeconds > command.limitSeconds;
        resolve({ exitCode: late ? null : exitCode, signal: late ? "SIGKILL" : signal, timedOut: late, wallTimeSeconds, startedAt, finishedAt, stdout: stdout(), stderr: stderr() });
      };
      const drain = setTimeout(finish, DRAIN_MS);
      child.on("close", finish);
    });
  });
}

/** Counts everything and keeps the beginning, so a noisy program costs neither memory nor disk. */
function capture(stream: NodeJS.ReadableStream): () => { kept: Uint8Array; bytes: number } {
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  stream.on("data", (chunk: Uint8Array) => {
    if (bytes < MAX_LOG_BYTES) chunks.push(chunk.subarray(0, MAX_LOG_BYTES - bytes));
    bytes += chunk.length;
  });
  return () => ({ kept: Buffer.concat(chunks), bytes });
}
