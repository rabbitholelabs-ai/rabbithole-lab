import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkSubmission } from "../../harness/submission.ts";
import { loadTask } from "../../harness/task.ts";
import { ATTEMPTS, TASK_DIR, attemptFrom, editJson } from "./support.ts";

const task = loadTask(TASK_DIR);

for (const name of ["good", "wrong_result", "unsupported_claim", "undeclared_dependency"]) {
  test(`${name} is well formed, so whatever stops it later is not its shape`, () => {
    assert.deepEqual(checkSubmission(join(ATTEMPTS, name, "submission"), task).problems, []);
  });
}

const result = (change: (value: any) => void) => (dir: string) => editJson(join(dir, "result.json"), change);
const manifest = (change: (value: any) => void) => (dir: string) => editJson(join(dir, "manifest.json"), change);

const cases: [name: string, change: (dir: string) => void, code: string][] = [
  ["no manifest", (d) => rmSync(join(d, "manifest.json")), "missing_manifest"],
  ["a manifest that is not JSON", (d) => writeFileSync(join(d, "manifest.json"), "{"), "malformed_manifest"],
  ["a manifest without an entry point", manifest((m) => delete m.entry_point), "invalid_manifest"],
  ["a manifest with a field nobody defined", manifest((m) => (m.note = "hi")), "invalid_manifest"],
  ["a manifest for another task", manifest((m) => (m.task_id = "task_002")), "wrong_task"],
  ["an entry point left out of the file list", manifest((m) => (m.entry_point = "other.py")), "entry_point_not_listed"],
  ["a listed file that is missing", (d) => rmSync(join(d, "README.md")), "missing_file"],
  ["missing reproduction code", (d) => rmSync(join(d, "reproduce.py")), "missing_file"],
  ["a file the manifest does not declare", (d) => writeFileSync(join(d, "extra.txt"), "x"), "undeclared_file"],
  ["an undeclared file in a folder", (d) => (mkdirSync(join(d, "lib")), writeFileSync(join(d, "lib/x.py"), "x")), "undeclared_file"],
  ["a path that climbs out", manifest((m) => m.files.push("../fit_helpers.py")), "unsafe_path"],
  ["an absolute path", manifest((m) => m.files.push("/etc/hosts")), "unsafe_path"],
  ["a symbolic link", (d) => (rmSync(join(d, "README.md")), symlinkSync("/etc/hosts", join(d, "README.md"))), "unsafe_path"],
  ["a dependency the environment lacks", manifest((m) => m.dependencies.push("numpy")), "dependency_not_in_environment"],
  ["no result", (d) => (rmSync(join(d, "result.json"))), "missing_result"],
  ["a result that is not JSON", (d) => writeFileSync(join(d, "result.json"), "slope: 1"), "malformed_result"],
  ["a result with NaN, which is not JSON", (d) => writeFileSync(join(d, "result.json"), '{"coefficients": NaN}'), "malformed_result"],
  ["a result without coefficients", result((r) => delete r.coefficients), "invalid_result"],
  ["a coefficient that is text", result((r) => (r.coefficients.slope = "0.74")), "invalid_result"],
  ["too few predictions", result((r) => r.predictions.pop()), "invalid_result"],
  ["no claim", result((r) => delete r.claim), "invalid_claim"],
  ["a claim of a kind nobody defined", result((r) => (r.claim = { kind: "discovery" })), "invalid_claim"],
  ["a claim missing its threshold", result((r) => (r.claim = { kind: "noisy_linear_fit" })), "invalid_claim"],
  ["a claim with an impossible threshold", result((r) => (r.claim = { kind: "noisy_linear_fit", r_squared_at_least: 2 })), "invalid_claim"],
];

for (const [name, change, code] of cases) {
  test(`refused before anything runs: ${name}`, (t) => {
    const { problems } = checkSubmission(join(attemptFrom(t, { change }), "submission"), task);
    assert.deepEqual([...new Set(problems.map((p) => p.code))], [code], JSON.stringify(problems));
    assert.ok(problems.every((p) => p.message.length > 0));
  });
}

test("a submission folder that does not exist is a problem, not a crash", () => {
  assert.deepEqual(checkSubmission(join(ATTEMPTS, "nobody"), task).problems.map((p) => p.code), ["missing_submission"]);
});
