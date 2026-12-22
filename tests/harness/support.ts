// Shared by the harness tests: paths, throwaway folders, and attempts built from an inline script.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { containerEngine, type IsolationMode } from "../../harness/isolation.ts";
import type { RunRecord } from "../../harness/records.ts";

export const ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const TASK_DIR = join(ROOT, "tasks/task_001");
export const ATTEMPTS = join(ROOT, "tests/harness/fixtures/attempts");
export const CLI = join(ROOT, "harness/cli.ts");

/** A test, or a whole test file: whatever says when a folder is no longer needed. */
export interface Cleanup {
  after(undo: () => void): void;
}

/** A throwaway folder inside the git-ignored runs/, because container runtimes on macOS only share the home folder. */
export function tempDir(t: Cleanup): string {
  mkdirSync(join(ROOT, "runs"), { recursive: true });
  const dir = mkdtempSync(join(ROOT, "runs/test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** Where runs worth keeping go: RABBITHOLE_EVIDENCE_DIR if it is set, as CI does, otherwise a throwaway folder. */
export function evidenceDir(t: Cleanup, name: string): string {
  if (!process.env.RABBITHOLE_EVIDENCE_DIR) return tempDir(t);
  const dir = resolve(process.env.RABBITHOLE_EVIDENCE_DIR, name);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export const readJson = (path: string): any => JSON.parse(readFileSync(path, "utf8"));

/** The good attempt, with its reproduce.py replaced or its files edited. */
export function attemptFrom(t: Cleanup, edit: { script?: string; change?: (submission: string) => void } = {}, base = "good"): string {
  const dir = join(tempDir(t), "attempt");
  cpSync(join(ATTEMPTS, base), dir, { recursive: true });
  const submission = join(dir, "submission");
  if (edit.script !== undefined) writeFileSync(join(submission, "reproduce.py"), edit.script);
  edit.change?.(submission);
  return dir;
}

/** A copy of the task package that a test may change. */
export function taskCopy(t: Cleanup, change?: (dir: string) => void): string {
  const dir = join(tempDir(t), "task_001");
  cpSync(TASK_DIR, dir, { recursive: true });
  change?.(dir);
  return dir;
}

export function editJson(path: string, change: (value: any) => void): void {
  const value = readJson(path);
  change(value);
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
}

export function editText(path: string, from: string, to: string): void {
  const text = readFileSync(path, "utf8");
  const count = text.split(from).length - 1;
  if (count === 0 || (count > 1 && from !== "\n")) throw new Error(`${path} has ${count} of ${JSON.stringify(from)}`);
  writeFileSync(path, text.replace(from, to));
}

export const runIds = (runsDir: string): string[] => readdirSync(runsDir).filter((name) => name.startsWith("run_"));

/** Containers when this machine has them, so CI and a laptop with Docker test the real thing without a flag. */
export const ISOLATION: IsolationMode =
  (process.env.RABBITHOLE_ISOLATION as IsolationMode | undefined) ?? (containerEngine() ? "container" : "process");

/** Every container of a run that the engine still knows about, stopped ones included. */
export const containersOf = (runId: string): string =>
  execFileSync(containerEngine()!, ["ps", "--all", "--quiet", "--filter", `label=rabbithole.run=${runId}`], { encoding: "utf8" }).trim();

export const readLog = (runsDir: string, record: RunRecord, name: string): string => readFileSync(join(runsDir, record.run_id, "logs", name), "utf8");

export const readEvents = (runsDir: string, runId: string): any[] =>
  readFileSync(join(runsDir, runId, "events.jsonl"), "utf8").trimEnd().split("\n").map((line) => JSON.parse(line));

const REQUIRED = [
  "run_id", "task_id", "status", "verified", "failure_reason", "cost_usd", "wall_time_seconds", "human_minutes", "verification_attempts",
  "artifact_hash", "task_hash", "environment_hash", "isolation_mode", "started_at", "finished_at",
];

/** What every run owes, however it ended: the full record on disk, and an event log that agrees with it. */
export function assertComplete(runsDir: string, record: RunRecord): void {
  const saved = readJson(join(runsDir, record.run_id, "result.json"));
  assert.deepEqual(saved, record);
  for (const field of REQUIRED) assert.ok(field in saved, `result.json has no ${field}`);
  assert.equal(saved.isolation_mode, ISOLATION === "container" ? "container" : "process_non_isolated");
  assert.equal(saved.verified, saved.status === "verified");
  assert.equal(saved.failure_reason === null, saved.status === "verified" || saved.status === "awaiting_verification");
  assert.ok(Date.parse(saved.finished_at!) >= Date.parse(saved.started_at));
  const events = readEvents(runsDir, record.run_id);
  assert.equal(events[0].event, "run_created");
  assert.ok(events.every((e) => e.run_id === record.run_id && !Number.isNaN(Date.parse(e.at))));
  assert.equal(events.filter((e) => e.event === "status_changed").at(-1).data.status, record.status);
}
