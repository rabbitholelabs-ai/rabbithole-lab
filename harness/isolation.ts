// Where code runs. A container is the real thing. The process runner is for development on a machine without one:
// it is labelled process_non_isolated in every record, and it must be asked for.
import { spawnSync } from "node:child_process";
import { mkdirSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { execute, undoOnExit, type Execution } from "./execution.ts";
import type { Isolation } from "./records.ts";
import type { Task } from "./task.ts";

export type IsolationMode = "container" | "process";

/** A folder the step may see, and nothing else of the host. */
export interface Mount {
  name: string;
  dir: string;
  writable: boolean;
}

interface Place {
  mount: string;
  path: string;
}

/** One Python script, run with named folders. The runtime decides what their paths look like from inside. */
export interface Step {
  runId: string;
  mounts: Mount[];
  cwd: string;
  script: Place;
  args: (string | Place)[];
  network: boolean;
  limitSeconds: number;
}

export interface Runtime {
  isolation: Isolation;
  run(step: Step): Promise<Execution>;
}

export class IsolationUnavailable extends Error {}

export function openRuntime(mode: IsolationMode, task: Task, runsDir: string): Runtime {
  return mode === "container" ? containerRuntime(task) : processRuntime(task, runsDir);
}

const quiet = (file: string, args: string[], timeout = 30_000): { ok: boolean; out: string; err: string } => {
  const done = spawnSync(file, args, { encoding: "utf8", timeout, maxBuffer: 50_000_000 });
  return { ok: done.status === 0, out: done.stdout?.trim() ?? "", err: done.error?.message ?? done.stderr?.trim() ?? "" };
};

// Containers

/** The first container engine that answers, or null. RABBITHOLE_CONTAINER_ENGINE names one instead. */
export function containerEngine(): string | null {
  const named = process.env.RABBITHOLE_CONTAINER_ENGINE;
  return (named ? [named] : ["docker", "podman"]).find((engine) => quiet(engine, ["ps", "--quiet"]).ok) ?? null;
}

const INSIDE = "/rabbithole";

export function containerArgs(step: Omit<Step, "limitSeconds"> & { name: string; image: string; user: string; keepId: boolean }): string[] {
  const inside = (place: Place): string => join(INSIDE, place.mount, place.path);
  return [
    "create", "--name", step.name, "--label", `rabbithole.run=${step.runId}`,
    "--init", "--read-only", "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
    "--pids-limit", "128", "--memory", "1g", "--cpus", "1",
    "--user", step.user, ...(step.keepId ? ["--userns", "keep-id"] : []),
    ...(step.network ? [] : ["--network", "none"]),
    "--tmpfs", "/tmp:rw,size=64m", "--env", "HOME=/tmp", "--env", "PYTHONHASHSEED=0",
    ...step.mounts.flatMap((m) => ["--mount", `type=bind,source=${m.dir},target=${INSIDE}/${m.name}${m.writable ? "" : ",readonly"}`]),
    "--workdir", `${INSIDE}/${step.cwd}`,
    step.image, "python3", "-s", "-B", inside(step.script), ...step.args.map((arg) => (typeof arg === "string" ? arg : inside(arg))),
  ];
}

function containerRuntime(task: Task): Runtime {
  const engine = containerEngine();
  if (engine === null) {
    throw new IsolationUnavailable("no container engine answered (tried docker and podman, or RABBITHOLE_CONTAINER_ENGINE). For development only, --isolation process runs without one");
  }
  const tag = `rabbithole-${task.spec.task_id}:${task.environmentHash.slice("sha256:".length, "sha256:".length + 16)}`;
  const imageId = (): string => {
    const found = quiet(engine, ["image", "inspect", "--format", "{{.Id}}", tag]);
    return found.ok ? found.out : ""; // some engines print "[]" for an image they do not have
  };
  if (imageId() === "") {
    const folder = join(task.dir, "environment");
    const built = quiet(engine, ["build", "--tag", tag, "--file", join(folder, "Dockerfile"), folder], 600_000);
    if (!built.ok) throw new IsolationUnavailable(`could not build the task environment: ${built.err.slice(-1000)}`);
  }
  const uid = process.getuid?.() ?? 0;
  const user = uid === 0 ? "65534:65534" : `${uid}:${process.getgid?.() ?? uid}`;

  return {
    isolation: {
      mode: "container",
      network_blocked: !task.spec.permissions.network,
      host_files_blocked: true,
      python: task.environment.python,
      python_matches_environment: true,
      engine: basename(engine),
      image: imageId(),
    },
    async run(step) {
      const name = `rabbithole-${step.runId}-${process.hrtime.bigint()}`;
      const created = quiet(engine, containerArgs({ ...step, name, image: tag, user, keepId: basename(engine) === "podman" && uid !== 0 }));
      if (!created.ok) throw new Error(`could not create the container: ${created.err}`);
      const remove = (): void => void quiet(engine, ["rm", "--force", "--volumes", name]);
      const forget = undoOnExit(remove);
      try {
        const execution = await execute({
          file: engine,
          args: ["start", "--attach", name],
          env: process.env as Record<string, string>, // for the engine's own client; the container gets none of it
          limitSeconds: step.limitSeconds,
          stop: () => void quiet(engine, ["kill", name]),
        });
        if (execution.timedOut) return execution;
        // The client's exit code can be the client's own. Ask the engine what the program returned.
        const state = quiet(engine, ["inspect", "--format", "{{.State.Status}} {{.State.ExitCode}}", name]).out.split(" ");
        if (state[0] !== "exited") throw new Error(`the container did not run to an end: ${state[0] || "unknown"}`);
        return { ...execution, exitCode: Number(state[1]) };
      } finally {
        remove();
        forget();
      }
    },
  };
}

// Processes, for development only

interface Python {
  version: string;
  file: string;
  prefix: string;
}

const ABOUT = "import json, platform, sys; print(json.dumps([platform.python_version(), getattr(sys, '_base_executable', sys.executable), sys.base_prefix]))";

/** The exact version if this machine has it, otherwise any Python 3. The record says which it was. */
function findPython(version: string): Python | null {
  const found: Python[] = [];
  const candidates = [process.env.RABBITHOLE_PYTHON, `python${version.replace(/\.\d+$/, "")}`, quiet("uv", ["--no-python-downloads", "python", "find", version]).out, "python3"];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const about = quiet(candidate, ["-I", "-c", ABOUT]); // -I: a json.py in the current folder must not be imported
    if (!about.ok) continue;
    const [has, file, prefix] = JSON.parse(about.out) as [string, string, string];
    const python = { version: has, file: realpathSync(file), prefix: realpathSync(prefix) };
    if (has === version || candidate === process.env.RABBITHOLE_PYTHON) return python;
    found.push(python);
  }
  return found[0] ?? null;
}

const SEATBELT = "/usr/bin/sandbox-exec";
let seatbelt: boolean | undefined;

/** What this machine lets a plain process be denied. macOS can refuse files and network; elsewhere nothing is attempted. */
export function hostControls(): { files: boolean; network: boolean } {
  seatbelt ??= process.platform === "darwin" && quiet(SEATBELT, ["-p", "(version 1)(allow default)", "/usr/bin/true"]).ok;
  return { files: seatbelt, network: seatbelt };
}

/** Later rules win: hide the places where people keep files, then reopen the step's own folders and Python itself. */
function seatbeltProfile(step: Step, scratch: string, python: Python, hidden: string[]): string {
  const under = (dirs: string[]): string => dirs.map((dir) => `(subpath ${JSON.stringify(dir)})`).join(" ");
  const writable = [scratch, ...step.mounts.filter((m) => m.writable).map((m) => m.dir)];
  return [
    "(version 1)",
    "(allow default)",
    ...(step.network ? [] : ["(deny network*)"]),
    `(deny file-read-data ${under(hidden)})`,
    `(allow file-read-data ${under([scratch, python.prefix, ...step.mounts.map((m) => m.dir)])} (literal ${JSON.stringify(python.file)}))`,
    "(deny file-write*)",
    `(allow file-write* ${under(writable)} (literal "/dev/null"))`,
  ].join("\n");
}

function processRuntime(task: Task, runsDir: string): Runtime {
  if (Object.keys(task.environment.packages).length > 0) {
    throw new IsolationUnavailable("the process fallback has only the Python standard library, and this environment declares packages");
  }
  const python = findPython(task.environment.python);
  if (python === null) throw new IsolationUnavailable(`no Python 3 found for the process fallback (the task wants ${task.environment.python})`);
  const controls = hostControls();
  const hidden = [homedir(), "/private/tmp", "/private/var/folders", "/Volumes", task.dir, runsDir].map((dir) => {
    try {
      return realpathSync(dir);
    } catch {
      return dir;
    }
  });

  return {
    isolation: {
      mode: "process_non_isolated",
      network_blocked: controls.network && !task.spec.permissions.network,
      host_files_blocked: controls.files,
      python: python.version,
      python_matches_environment: python.version === task.environment.python,
      engine: null,
      image: null,
    },
    run(step) {
      const dirOf = (name: string): string => step.mounts.find((m) => m.name === name)!.dir;
      const inside = (place: Place): string => join(dirOf(place.mount), place.path);
      const scratch = join(dirname(dirOf(step.cwd)), "scratch");
      mkdirSync(scratch, { recursive: true });
      // -S leaves out site-packages: whatever this machine has installed is not part of the task environment.
      const command = [python.file, "-s", "-S", "-B", inside(step.script), ...step.args.map((arg) => (typeof arg === "string" ? arg : inside(arg)))];
      if (controls.files) command.unshift(SEATBELT, "-p", seatbeltProfile(step, scratch, python, hidden));
      return execute({
        file: command[0]!,
        args: command.slice(1),
        cwd: dirOf(step.cwd),
        env: { PATH: "/usr/bin:/bin", HOME: scratch, TMPDIR: scratch, LANG: "C.UTF-8", PYTHONHASHSEED: "0" },
        limitSeconds: step.limitSeconds,
      });
    },
  };
}
