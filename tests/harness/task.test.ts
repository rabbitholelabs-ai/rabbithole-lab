import { test } from "node:test";
import assert from "node:assert/strict";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { requireSameInputs } from "../../harness/attempt.ts";
import type { Run } from "../../harness/records.ts";
import { inputsIntact, loadTask, TaskError } from "../../harness/task.ts";
import { TASK_DIR, editJson, editText, taskCopy } from "./support.ts";

const codes = (dir: string): string[] => {
  try {
    loadTask(dir);
  } catch (error) {
    assert.ok(error instanceof TaskError, String(error));
    return error.problems.map((p) => p.code);
  }
  return [];
};

test("task_001 loads with the milestone's budget: no money, no people, one verification, no network", () => {
  const task = loadTask(TASK_DIR);
  assert.equal(task.spec.task_id, "task_001");
  assert.equal(task.spec.budget.cost_usd, 0);
  assert.equal(task.spec.budget.human_minutes, 0);
  assert.equal(task.spec.budget.verification_attempts, 1);
  assert.ok(task.spec.budget.wall_time_seconds > 0 && task.spec.budget.wall_time_seconds <= 60);
  assert.equal(task.spec.permissions.network, false);
});

test("the task hash follows the inputs, the grader and the reference; the environment hash follows only the environment", (t) => {
  const before = loadTask(TASK_DIR);
  assert.match(before.taskHash, /^sha256:[0-9a-f]{64}$/);
  const same = loadTask(taskCopy(t));
  assert.deepEqual([same.taskHash, same.environmentHash], [before.taskHash, before.environmentHash]);

  for (const file of ["inputs/data.csv", "verifier/verify.py", "reference/expected.json", "task.yaml"]) {
    const changed = loadTask(taskCopy(t, (dir) => editText(join(dir, file), "\n", "\n\n")));
    assert.notEqual(changed.taskHash, before.taskHash, file);
    assert.equal(changed.environmentHash, before.environmentHash, file);
  }
  const environment = loadTask(taskCopy(t, (dir) => editText(join(dir, "environment/Dockerfile"), "\n", "\n\n")));
  assert.notEqual(environment.taskHash, before.taskHash);
  assert.notEqual(environment.environmentHash, before.environmentHash);
});

test("changed, added and missing inputs are all noticed", (t) => {
  const task = loadTask(TASK_DIR);
  const inputs = (change: (dir: string) => void): string => join(taskCopy(t, (dir) => change(join(dir, "inputs"))), "inputs");
  assert.equal(inputsIntact(task, inputs(() => {})), true);
  assert.equal(inputsIntact(task, inputs((dir) => editText(join(dir, "data.csv"), "1,2.9", "1,2.8"))), false);
  assert.equal(inputsIntact(task, inputs((dir) => writeFileSync(join(dir, "more.csv"), "x"))), false);
  assert.equal(inputsIntact(task, inputs((dir) => rmSync(join(dir, "data.csv")))), false);
});

test("a step that changed its inputs is stopped there, and the log says so", (t) => {
  const task = loadTask(TASK_DIR);
  const events: unknown[] = [];
  const run = { event: (name: string, data: { unchanged: boolean }) => events.push([name, data.unchanged]) } as unknown as Run;
  requireSameInputs(run, task, "attempt", join(TASK_DIR, "inputs"));
  const changed = join(taskCopy(t, (dir) => editText(join(dir, "inputs/data.csv"), "1,2.9", "1,2.8")), "inputs");
  assert.throws(() => requireSameInputs(run, task, "attempt", changed), /inputs changed/);
  assert.deepEqual(events, [["inputs_checked", true], ["inputs_checked", false]]);
});

test("files the operating system or Python leave behind do not change the task hash", (t) => {
  const littered = taskCopy(t, (dir) => writeFileSync(join(dir, "inputs/.DS_Store"), "finder"));
  assert.equal(loadTask(littered).taskHash, loadTask(TASK_DIR).taskHash);
});

test("a broken task package is refused with a reason, not an exception from deep inside", (t) => {
  assert.deepEqual(codes(join(TASK_DIR, "nowhere")), ["missing_task_file"]);
  assert.deepEqual(codes(taskCopy(t, (dir) => writeFileSync(join(dir, "task.yaml"), "a: [1"))), ["malformed_task_file"]);
  assert.deepEqual(codes(taskCopy(t, (dir) => editText(join(dir, "task.yaml"), "human_minutes: 0", "human_minutes: -1"))), ["invalid_task_file"]);
  assert.deepEqual(codes(taskCopy(t, (dir) => editText(join(dir, "task.yaml"), "human_minutes: 0", "human_minuets: 0"))), ["invalid_task_file", "invalid_task_file"]);
  assert.deepEqual(codes(taskCopy(t, (dir) => rmSync(join(dir, "inputs/data.csv")))), ["missing_file"]);
  assert.deepEqual(codes(taskCopy(t, (dir) => rmSync(join(dir, "verifier/verify.py")))), ["missing_file"]);
  assert.deepEqual(codes(taskCopy(t, (dir) => editText(join(dir, "task.yaml"), "- inputs/data.csv", "- reference/expected.json"))), ["unsafe_path"]);
});

test("an environment that could drift is refused: the image needs a digest and the same Python as the definition", (t) => {
  assert.deepEqual(codes(taskCopy(t, (dir) => writeFileSync(join(dir, "environment/Dockerfile"), "FROM python:3.12.16-slim-bookworm\n"))), ["unpinned_image"]);
  assert.deepEqual(codes(taskCopy(t, (dir) => editJson(join(dir, "environment/environment.json"), (e) => (e.python = "3.11.0")))), ["environment_mismatch"]);
});
