// The submission contract: what a submission folder must hold before any of its code runs.
import { join } from "node:path";
import { z } from "zod";
import { isDirectory, isFile, isSafePath, listFiles, readUntrusted, type Problem } from "./files.ts";
import { schemaProblems, type Task } from "./task.ts";

export const MANIFEST = "manifest.json";
export const RESULT = "result.json";
const MAX_JSON_BYTES = 1_000_000;
const MAX_FILES = 200;

const Manifest = z.strictObject({
  schema: z.literal("submission.v1"),
  task_id: z.string(),
  entry_point: z.string().min(1),
  files: z.array(z.string().min(1)).min(1).max(MAX_FILES),
  dependencies: z.array(z.string().min(1)),
});
export type Manifest = z.infer<typeof Manifest>;

export interface Checked<T> {
  problems: Problem[];
  value: T | null;
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export function checkSubmission(dir: string, task: Task): { problems: Problem[]; manifest: Manifest | null; result: unknown } {
  if (!isDirectory(dir)) {
    return { problems: [{ code: "missing_submission", message: "there is no submission folder" }], manifest: null, result: null };
  }
  const manifest = checkManifest(dir, task);
  const result = checkResult(join(dir, RESULT), task);
  return { problems: [...manifest.problems, ...result.problems], manifest: manifest.value, result: result.value };
}

function checkManifest(dir: string, task: Task): Checked<Manifest> {
  const no = (code: string, message: string): Checked<Manifest> => ({ problems: [{ code, message }], value: null });
  if (!isFile(join(dir, MANIFEST))) return no("missing_manifest", `there is no ${MANIFEST}`);
  let raw: unknown;
  try {
    raw = JSON.parse(readUntrusted(join(dir, MANIFEST), MAX_JSON_BYTES));
  } catch (error) {
    return no("malformed_manifest", messageOf(error));
  }
  const checked = Manifest.safeParse(raw);
  if (!checked.success) return { problems: schemaProblems(checked.error, "invalid_manifest"), value: null };
  const manifest = checked.data;

  const problems: Problem[] = [];
  const add = (code: string, message: string): void => void problems.push({ code, message });
  if (manifest.task_id !== task.spec.task_id) add("wrong_task", `written for ${manifest.task_id}, not ${task.spec.task_id}`);

  const { files, irregular } = listFiles(dir);
  const declared = new Set([MANIFEST, ...manifest.files]);
  for (const path of irregular) add("unsafe_path", `${path} is not a regular file`);
  for (const path of declared) {
    if (!isSafePath(path)) add("unsafe_path", `${path} is not a path inside the submission`);
    else if (!files.includes(path) && !irregular.includes(path) && path !== RESULT) add("missing_file", `${path} is listed but does not exist`);
  }
  for (const path of files) if (!declared.has(path)) add("undeclared_file", `${path} is not listed in ${MANIFEST}`);
  if (!manifest.files.includes(manifest.entry_point)) add("entry_point_not_listed", `${manifest.entry_point} is not in the list of files`);
  for (const name of manifest.dependencies) {
    if (!Object.hasOwn(task.environment.packages, name)) add("dependency_not_in_environment", `the task environment does not have ${name}`);
  }
  return { problems, value: problems.length === 0 ? manifest : null };
}

/** Checks a result.json against the task's schema: the one handed in, or the one verification regenerated. */
export function checkResult(path: string, task: Task): Checked<unknown> {
  const no = (code: string, message: string): Checked<unknown> => ({ problems: [{ code, message }], value: null });
  if (!isFile(path)) return no("missing_result", `there is no ${RESULT}`);
  let raw: unknown;
  try {
    raw = JSON.parse(readUntrusted(path, MAX_JSON_BYTES));
  } catch (error) {
    return no("malformed_result", messageOf(error));
  }
  const checked = task.resultSchema.safeParse(raw);
  if (checked.success) return { problems: [], value: raw };
  return {
    problems: checked.error.issues.map((issue) => ({
      code: issue.path[0] === "claim" ? "invalid_claim" : "invalid_result",
      message: `${issue.path.join(".") || "(top level)"}: ${issue.message}`,
    })),
    value: null,
  };
}
