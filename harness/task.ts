// A task package: loading it, checking it, and the hashes that say which task and environment a run used.
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import { hashFiles, isFile, isSafePath, listFiles, type Problem } from "./files.ts";

const Path = z.string().min(1);

const TaskSpec = z.strictObject({
  schema: z.literal("task.v1"),
  task_id: z.string().regex(/^[a-z0-9_]+$/),
  title: z.string().min(1),
  instructions: z.string().min(1),
  inputs: z.array(Path).min(1),
  budget: z.strictObject({
    cost_usd: z.number().nonnegative(),
    wall_time_seconds: z.number().positive().max(3600),
    human_minutes: z.number().nonnegative(),
    verification_attempts: z.int().positive(),
  }),
  permissions: z.strictObject({ network: z.boolean() }),
  environment: z.strictObject({ definition: Path }),
  submission: z.strictObject({ result_schema: z.record(z.string(), z.unknown()) }),
  verifier: z.strictObject({
    entry_point: Path,
    wall_time_seconds: z.number().positive().max(3600),
    tolerances: z.record(z.string(), z.number().nonnegative()),
  }),
});
export type TaskSpec = z.infer<typeof TaskSpec>;
export type Budget = TaskSpec["budget"];

const Environment = z.strictObject({
  schema: z.literal("environment.v1"),
  python: z.string().regex(/^\d+\.\d+\.\d+$/),
  packages: z.record(z.string(), z.string()),
});
export type Environment = z.infer<typeof Environment>;

export interface Task {
  dir: string;
  spec: TaskSpec;
  environment: Environment;
  resultSchema: z.ZodType;
  /** The last FROM in the Dockerfile, digest included. */
  baseImage: string;
  taskHash: string;
  environmentHash: string;
  inputsHash: string;
}

export class TaskError extends Error {
  readonly problems: Problem[];
  constructor(problems: Problem[]) {
    super(problems.map((p) => `${p.code}: ${p.message}`).join("\n"));
    this.name = "TaskError";
    this.problems = problems;
  }
}

const fail = (code: string, message: string): never => {
  throw new TaskError([{ code, message }]);
};

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export function schemaProblems(error: z.ZodError, code: string): Problem[] {
  return error.issues.map((issue) => ({ code, message: `${issue.path.join(".") || "(top level)"}: ${issue.message}` }));
}

export function loadTask(path: string): Task {
  if (!isFile(join(path, "task.yaml"))) fail("missing_task_file", `${path} has no task.yaml`);
  const dir = realpathSync(path);

  let raw: unknown;
  try {
    raw = parse(readFileSync(join(dir, "task.yaml"), "utf8"));
  } catch (error) {
    return fail("malformed_task_file", messageOf(error));
  }
  const checked = TaskSpec.safeParse(raw);
  if (!checked.success) throw new TaskError(schemaProblems(checked.error, "invalid_task_file"));
  const spec = checked.data;

  const problems: Problem[] = [];
  const mustBeIn = (folder: string, file: string): void => {
    if (!isSafePath(file) || !file.startsWith(folder + "/")) problems.push({ code: "unsafe_path", message: `${file} must be inside ${folder}/` });
    else if (!isFile(join(dir, file))) problems.push({ code: "missing_file", message: `${file} does not exist` });
  };
  for (const input of spec.inputs) mustBeIn("inputs", input);
  mustBeIn("environment", spec.environment.definition);
  mustBeIn("environment", "environment/Dockerfile");
  mustBeIn("verifier", spec.verifier.entry_point);
  if (problems.length > 0) throw new TaskError(problems);

  const { files, irregular } = listFiles(dir);
  if (irregular.length > 0) fail("unsafe_path", `not a regular file: ${irregular.join(", ")}`);

  const { environment, baseImage } = loadEnvironment(dir, spec);
  let resultSchema: z.ZodType;
  try {
    resultSchema = z.fromJSONSchema(spec.submission.result_schema as Parameters<typeof z.fromJSONSchema>[0]);
  } catch (error) {
    return fail("invalid_task_file", `submission.result_schema: ${messageOf(error)}`);
  }

  return {
    dir,
    spec,
    environment,
    baseImage,
    resultSchema,
    // README.md is for people. Everything else in the package can change a result, so it is in the hash.
    taskHash: hashFiles(dir, files.filter((file) => file !== "README.md")),
    environmentHash: hashFiles(dir, files.filter((file) => file.startsWith("environment/"))),
    inputsHash: hashFiles(join(dir, "inputs"), inputNames(spec)),
  };
}

/** The declared inputs, as a step sees them: without the inputs/ in front. */
export const inputNames = (spec: TaskSpec): string[] => spec.inputs.map((path) => path.slice("inputs/".length));

/** Whether a folder holds exactly the task's inputs, unchanged. */
export function inputsIntact(task: Task, dir: string): boolean {
  const { files, irregular } = listFiles(dir);
  return irregular.length === 0 && hashFiles(dir, files) === task.inputsHash;
}

function loadEnvironment(dir: string, spec: TaskSpec): { environment: Environment; baseImage: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(join(dir, spec.environment.definition), "utf8"));
  } catch (error) {
    return fail("invalid_environment", messageOf(error));
  }
  const checked = Environment.safeParse(raw);
  if (!checked.success) throw new TaskError(schemaProblems(checked.error, "invalid_environment"));

  const bases = [...readFileSync(join(dir, "environment/Dockerfile"), "utf8").matchAll(/^FROM\s+(\S+)/gim)].map((match) => match[1]!);
  if (bases.length === 0 || !bases.every((base) => /@sha256:[0-9a-f]{64}$/.test(base))) {
    fail("unpinned_image", "every FROM in environment/Dockerfile needs an @sha256 digest");
  }
  if (!bases.at(-1)!.startsWith(`python:${checked.data.python}-`)) {
    fail("environment_mismatch", `the Dockerfile starts from ${bases.at(-1)}, but the definition says Python ${checked.data.python}`);
  }
  return { environment: checked.data, baseImage: bases.at(-1)! };
}
