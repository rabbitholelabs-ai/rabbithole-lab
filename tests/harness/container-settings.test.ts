// What the harness asks a container engine for, and what it does when the engine gives it something else.
// No engine is needed or used here, so nothing in this file is evidence of isolation. That is container.test.ts.
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { attempt } from "../../harness/attempt.ts";
import { LIMITS, containerArgs, settingsProblems } from "../../harness/isolation.ts";
import type { RunRecord } from "../../harness/records.ts";
import { ATTEMPTS, TASK_DIR, tempDir } from "./support.ts";

const step = {
  runId: "run_x", name: "rabbithole-x", image: "sha256:abc", network: false, user: "1001:1001", engineArgs: ["--of-this-engine"], limitSeconds: 10,
  mounts: [{ name: "inputs", dir: "/host/in", writable: false }, { name: "output", dir: "/host/out", writable: true }],
  cwd: "output", script: { mount: "inputs", path: "go.py" }, args: ["--output", { mount: "output", path: "" }],
};

test("the container command shares only the listed folders, with a time limit of its own behind the harness's", () => {
  const args = containerArgs(step);
  assert.deepEqual(args.filter((a) => a.startsWith("type=bind")), [
    "type=bind,source=/host/in,target=/rabbithole/inputs,readonly",
    "type=bind,source=/host/out,target=/rabbithole/output",
  ]);
  assert.ok(args.indexOf("--of-this-engine") > 0 && args.indexOf("--of-this-engine") < args.indexOf("sha256:abc"));
  assert.deepEqual(args.slice(args.indexOf("sha256:abc") + 1), [
    "timeout", "--signal=KILL", "12", "python3", "-s", "-B", "/rabbithole/inputs/go.py", "--output", "/rabbithole/output",
  ]);
});

/** What `docker inspect` says about a container that got everything it was asked for. */
const granted = () => ({
  Id: "c1",
  Image: "sha256:abc",
  Config: { User: "1001:1001", Env: ["PATH=/usr/bin", "HOME=/tmp"] },
  HostConfig: {
    Privileged: false, NetworkMode: "none", IpcMode: "none", PidMode: "", ReadonlyRootfs: true, CapAdd: null as string[] | null, CapDrop: ["ALL"],
    SecurityOpt: ["no-new-privileges"], Memory: 1073741824, MemorySwap: 1073741824, PidsLimit: 128 as number | null, NanoCpus: 1000000000, Devices: [] as unknown[] | null,
    Tmpfs: { "/tmp": "rw,size=64m", "/dev/mqueue": "ro,size=4k" } as Record<string, string>,
  },
  Mounts: [
    { Type: "bind", Source: "/host/in", Destination: "/rabbithole/inputs", RW: false },
    { Type: "bind", Source: "/host/out", Destination: "/rabbithole/output", RW: true },
  ],
  State: { Status: "created", ExitCode: 0, OOMKilled: false },
});

test("a container that got everything has no problems, and the limits are the ones written here", () => {
  assert.deepEqual(settingsProblems(granted(), step), []);
  assert.deepEqual(LIMITS, { memory_bytes: 1073741824, processes: 128, cpus: 1 });
});

const refusals: [string, (c: ReturnType<typeof granted>) => void][] = [
  ["another image", (c) => (c.Image = "sha256:def")],
  ["the root user", (c) => (c.Config.User = "0:0")],
  ["no user, which means root", (c) => (c.Config.User = "")],
  ["privileged mode", (c) => (c.HostConfig.Privileged = true)],
  ["a network", (c) => (c.HostConfig.NetworkMode = "bridge")],
  ["shared memory", (c) => (c.HostConfig.IpcMode = "private")],
  ["the host's processes", (c) => (c.HostConfig.PidMode = "host")],
  ["a writable system", (c) => (c.HostConfig.ReadonlyRootfs = false)],
  ["an added capability", (c) => (c.HostConfig.CapAdd = ["SYS_ADMIN"])],
  ["capabilities left in", (c) => (c.HostConfig.CapDrop = [])],
  ["new privileges", (c) => (c.HostConfig.SecurityOpt = [])],
  ["system calls unfiltered", (c) => c.HostConfig.SecurityOpt.push("seccomp=unconfined")],
  ["a memory limit the kernel discarded", (c) => (c.HostConfig.Memory = 0)],
  ["unlimited swap", (c) => (c.HostConfig.MemorySwap = -1)],
  ["no process limit", (c) => (c.HostConfig.PidsLimit = null)],
  ["no processor limit", (c) => (c.HostConfig.NanoCpus = 0)],
  ["a device", (c) => (c.HostConfig.Devices = [{ PathOnHost: "/dev/kvm" }])],
  ["one more folder in memory to write to", (c) => (c.HostConfig.Tmpfs["/run"] = "rw")],
  ["writable inputs", (c) => (c.Mounts[0]!.RW = true)],
  ["a different folder behind a mount", (c) => (c.Mounts[0]!.Source = "/host/reference")],
  ["the engine's socket", (c) => c.Mounts.push({ Type: "bind", Source: "/var/run/docker.sock", Destination: "/var/run/docker.sock", RW: true })],
  ["the proxy settings of the host's engine client, which can hold a password", (c) => c.Config.Env.push("HTTPS_PROXY=http://me:secret@proxy")],
  ["a missing mount", (c) => c.Mounts.pop()],
];

for (const [what, change] of refusals) {
  test(`refused before it starts: a container with ${what}`, () => {
    const container = granted();
    change(container);
    assert.equal(settingsProblems(container, step).length, 1);
  });
}

test("a task that may use the network gets one, and nothing else changes", () => {
  const container = granted();
  container.HostConfig.NetworkMode = "bridge";
  assert.deepEqual(settingsProblems(container, { ...step, network: true }), []);
  assert.ok(!containerArgs({ ...step, network: true }).includes("--network"));
});

test("podman's way of saying the same things is understood", () => {
  const container = { ...granted(), EffectiveCaps: null as string[] | null, BoundingCaps: null as string[] | null };
  container.HostConfig.PidMode = "private";
  container.HostConfig.CapDrop = ["CAP_CHOWN", "CAP_KILL"]; // the ones it would have kept, by name
  assert.deepEqual(settingsProblems(container, step), []);
  container.BoundingCaps = ["CAP_CHOWN"];
  assert.equal(settingsProblems(container, step).length, 1);
});

/** An engine that answers every question, grants nothing, and notes whether it was ever told to start something. */
async function withEngine(t: TestContext, answers: { inspect: string; rm: string }): Promise<{ record: RunRecord; started: boolean }> {
  const dir = tempDir(t);
  const started = join(dir, "started");
  writeFileSync(join(dir, "docker"), `#!/bin/sh
case "$1" in
  image) echo sha256:abc ;;
  container) echo '${answers.inspect}' ;;
  start) touch '${started}' ;;
  rm) ${answers.rm} ;;
esac
`, { mode: 0o755 });
  process.env.RABBITHOLE_CONTAINER_ENGINE = join(dir, "docker");
  t.after(() => delete process.env.RABBITHOLE_CONTAINER_ENGINE);
  const record = await attempt({ taskDir: TASK_DIR, attemptDir: join(ATTEMPTS, "good"), runsDir: join(dir, "runs"), isolation: "container" });
  return { record, started: existsSync(started) };
}

test("a submission never starts in a container that is not what was asked for", async (t) => {
  const container = granted();
  container.HostConfig.Privileged = true;
  const { record, started } = await withEngine(t, { inspect: JSON.stringify([container]), rm: "true" });
  assert.equal(started, false);
  assert.equal(record.status, "runner_error");
  assert.equal(record.failure_reason, "isolation_unavailable");
  assert.match(record.failure_detail!, /privileged/);
  assert.equal(record.attempt, null);
});

test("a container that cannot be removed is reported, never left behind in silence", async (t) => {
  const { record } = await withEngine(t, { inspect: JSON.stringify([granted()]), rm: "echo 'device busy' >&2; exit 1" });
  assert.equal(record.status, "runner_error");
  assert.match(record.failure_detail!, /could not remove .*device busy/);
});
