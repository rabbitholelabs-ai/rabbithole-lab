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
const GRACE_SECONDS = 2;

/** What every container is held to, beside the task's own time limit. */
export const LIMITS = { memory_bytes: 1024 ** 3, processes: 128, cpus: 1 };

type ContainerStep = Step & { name: string; image: string; user: string; engineArgs: string[] };

export function containerArgs(step: ContainerStep): string[] {
  const inside = (place: Place): string => join(INSIDE, place.mount, place.path);
  return [
    "create", "--name", step.name, "--label", `rabbithole.run=${step.runId}`,
    "--init", "--read-only", "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
    "--ipc", "none", // no /dev/shm, which would be a place to write that nobody declared
    "--memory", String(LIMITS.memory_bytes), "--memory-swap", String(LIMITS.memory_bytes), // the same number: no swap on top
    "--pids-limit", String(LIMITS.processes), "--cpus", String(LIMITS.cpus),
    "--user", step.user, ...step.engineArgs,
    ...(step.network ? [] : ["--network", "none"]),
    "--tmpfs", "/tmp:rw,size=64m",
    "--tmpfs", "/dev/mqueue:ro,size=4k", // in place of the message queues, which would be writable
    "--env", "HOME=/tmp", "--env", "PYTHONHASHSEED=0",
    ...step.mounts.flatMap((m) => ["--mount", `type=bind,source=${m.dir},target=${INSIDE}/${m.name}${m.writable ? "" : ",readonly"}`]),
    "--workdir", `${INSIDE}/${step.cwd}`,
    step.image,
    // The harness keeps the time. This is for when the harness itself is killed and nobody is left to stop the container.
    "timeout", "--signal=KILL", String(step.limitSeconds + GRACE_SECONDS),
    "python3", "-s", "-B", inside(step.script), ...step.args.map((arg) => (typeof arg === "string" ? arg : inside(arg))),
  ];
}

/** The part of `docker container inspect` that says what a container may do. */
interface Container {
  Id: string;
  Image: string;
  Config: { User: string; Env?: string[] | null };
  HostConfig: {
    Privileged: boolean; NetworkMode: string; IpcMode: string; PidMode: string; ReadonlyRootfs: boolean;
    CapAdd: string[] | null; CapDrop: string[] | null; SecurityOpt: string[] | null;
    Memory: number; MemorySwap: number; PidsLimit: number | null; NanoCpus: number; Devices: unknown[] | null;
    Tmpfs: Record<string, string> | null;
  };
  Mounts: { Type: string; Source: string; Destination: string; RW: boolean }[];
  State: { Status: string; ExitCode: number; OOMKilled: boolean };
  /** Podman only. It lists what is left, where docker repeats what was dropped. */
  EffectiveCaps?: string[] | null;
  BoundingCaps?: string[] | null;
}

/**
 * Where the container differs from what was asked for. An engine can drop a setting with no more than a warning
 * (a memory limit without cgroup support, for one), so asking is not enough.
 */
export function settingsProblems(container: Container, step: Pick<ContainerStep, "image" | "user" | "network" | "mounts">): string[] {
  const { Config: config, HostConfig: host } = container;
  const mount = (from: string, to: string, writable: boolean): string => `${from} at ${to}${writable ? "" : ", read-only"}`;
  const capabilities = container.BoundingCaps === undefined
    ? host.CapDrop?.includes("ALL") ? [] : ["the default ones"]
    : [...(container.BoundingCaps ?? []), ...(container.EffectiveCaps ?? [])];
  const network = step.network && !["none", "host"].includes(host.NetworkMode) ? "its own" : host.NetworkMode;

  const settings: [name: string, got: unknown, want: unknown][] = [
    ["image", container.Image, step.image],
    ["user", config.User, step.user],
    ["proxy settings", (config.Env ?? []).map((entry) => entry.split("=")[0]!).filter((name) => /_proxy$/i.test(name)), []],
    ["privileged", host.Privileged, false],
    ["network", network, step.network ? "its own" : "none"],
    ["shared memory", host.IpcMode, "none"],
    ["process namespace", host.PidMode || "private", "private"],
    ["read-only system", host.ReadonlyRootfs, true],
    ["added capabilities", host.CapAdd ?? [], []],
    ["capabilities", capabilities, []],
    ["security options", host.SecurityOpt ?? [], ["no-new-privileges"]],
    ["memory", host.Memory, LIMITS.memory_bytes],
    ["memory and swap", host.MemorySwap, LIMITS.memory_bytes],
    ["processes", host.PidsLimit, LIMITS.processes],
    ["cpus", host.NanoCpus / 1e9, LIMITS.cpus],
    ["devices", host.Devices ?? [], []],
    ["folders in memory", Object.keys(host.Tmpfs ?? {}).sort(), ["/dev/mqueue", "/tmp"]],
    [
      "mounts",
      container.Mounts.map((m) => mount(m.Source, m.Destination, m.RW)).sort(),
      step.mounts.map((m) => mount(m.dir, `${INSIDE}/${m.name}`, m.writable)).sort(),
    ],
  ];
  return settings
    .map(([name, got, want]) => [name, JSON.stringify(got), JSON.stringify(want)] as const)
    .filter(([, got, want]) => got !== want)
    .map(([name, got, want]) => `${name}: ${got}, not ${want}`);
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
  const image = imageId(); // containers start from this, not from the tag, which could be moved in between
  const uid = process.getuid?.() ?? 0;
  const podman = basename(engine) === "podman";
  const user = podman || uid === 0 ? "65534:65534" : `${uid}:${process.getgid?.() ?? uid}`;
  // Left to itself, Podman makes /run and /var/tmp writable in a read-only container without listing them in what it
  // reports. Without root it also has to be told who the caller is inside. Nobody, by number: a plain keep-id would
  // write the caller's account name into the container.
  const engineArgs = !podman ? [] : ["--read-only-tmpfs=false", ...(uid === 0 ? [] : ["--userns", "keep-id:uid=65534,gid=65534"])];

  const inspect = (name: string): Container => {
    const found = quiet(engine, ["container", "inspect", name]);
    if (!found.ok) throw new Error(`could not inspect the container: ${found.err}`);
    return (JSON.parse(found.out) as Container[])[0]!;
  };

  /** One container, from the check of what the engine made to the exit code it reports. */
  const supervise = async (step: ContainerStep): Promise<Execution> => {
    const problems = settingsProblems(inspect(step.name), step);
    if (problems.length > 0) throw new IsolationUnavailable(`the container is not what was asked for (${problems.join("; ")}), so nothing was run`);
    const execution = await execute({
      file: engine,
      args: ["start", "--attach", step.name],
      env: process.env as Record<string, string>, // for the engine's own client; the container gets none of it
      limitSeconds: step.limitSeconds,
      stop: () => void quiet(engine, ["kill", step.name]),
    });
    const { Id, Image, Config, HostConfig, Mounts, State } = inspect(step.name);
    const ran = { ...execution, container: { Id, Image, Config, HostConfig, Mounts, State } };
    if (execution.timedOut) return ran;
    // The client's exit code can be the client's own. Ask the engine what the program returned.
    if (State.Status !== "exited") throw new Error(`the container did not run to an end: ${State.Status}`);
    return { ...ran, exitCode: State.ExitCode };
  };

  return {
    isolation: {
      mode: "container",
      network_blocked: !task.spec.permissions.network,
      host_files_blocked: true,
      python: task.environment.python,
      python_matches_environment: true,
      engine: basename(engine),
      image,
      base_image: task.baseImage,
      user,
      limits: LIMITS,
    },
    async run(step) {
      const name = `rabbithole-${step.runId}-${process.hrtime.bigint()}`;
      const asked = { ...step, name, image, user, engineArgs };
      const created = quiet(engine, containerArgs(asked));
      if (!created.ok) throw new Error(`could not create the container: ${created.err}`);
      const remove = (): { ok: boolean; err: string } => quiet(engine, ["rm", "--force", "--volumes", name]);
      const forget = undoOnExit(() => void remove());
      try {
        return await supervise(asked);
      } finally {
        const removed = remove();
        if (!removed.ok) throw new Error(`could not remove the container ${name}: ${removed.err}`);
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
      base_image: null,
      user: null,
      limits: null,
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
