# Milestone 1: one verifiable task, end to end, in real containers

**Status: complete.** Every acceptance case, every probe and every deliberate fault gives the expected result in real containers, with Docker and with rootless Podman. **What that does not show is under [Limits](#limits).**

## The run this report is about

| | Docker | Podman |
| --- | --- | --- |
| Engine | Docker 28.0.4 | Podman 4.9.3 |
| Runs as | root daemon; submissions as user 1001 | rootless; submissions as user 65534 |
| Security | seccomp (built-in profile), AppArmor, cgroup v2 | seccomp, user namespace, cgroup v2; AppArmor off |
| Image that ran | `sha256:979e616872f487315bfcbf0363702aec93e81d3caa74ffd134082fa0e0631c68` | the same |

- Host: GitHub Actions `ubuntu-24.04`, Ubuntu 24.04.5 LTS, kernel 7.0.0-1020-azure, x86_64. Node 22.23.5.
- Base image: `python:3.12.16-slim-bookworm@sha256:632b142d1919e68b62ff253ce73cec78dc0ea7ae7809f096f50e36311ac3d0b2`
- Commit: `a2479610bb669acea58fab42190b5f57550d3a86`
- Workflow: [Harness in containers, run 51030269028](https://github.com/rabbitholelabs-ai/rabbithole-lab/actions/runs/51030269028)

To repeat it, open a pull request that touches the harness, or on Linux with Docker or Podman, Node 22 and `npm ci`:

```sh
export RABBITHOLE_ISOLATION=container RABBITHOLE_EVIDENCE_DIR=runs/evidence
node --test tests/harness/acceptance.test.ts     # the matrix
node --test tests/harness/container.test.ts      # the probes
RABBITHOLE_EVIDENCE_DIR= node --test "tests/harness/*.test.ts"
node tests/harness/faults.ts
```

`RABBITHOLE_CONTAINER_ENGINE=podman` picks Podman where both are installed.

## Acceptance matrix

The same on both engines. Every record says `isolation_mode: container`. Cost and human minutes are recorded as 0 because a fixture uses neither, except where five minutes are reported on purpose.

| Case | Status | Reason | Detail | Seconds, Docker / Podman |
| --- | --- | --- | --- | --- |
| good | `verified` | – | all 6 of 6 checks pass | 0.28 / 0.31 |
| second verification of good | `refused` | `verification_attempts_exhausted` | the verifier was not started | – |
| wrong_result | `verification_failed` | `numerical_mismatch` | coefficients: intercept: 1.9646279640228954, expected 2.033333333333333; slope: 0.7537040065412918, expected 0.7412121212121212; the predictions, residuals and their statistics differ too | 0.24 / 0.28 |
| unsupported_claim | `verification_failed` | `claim_not_supported` | claim: claims an exact fit; the largest residual is 0.419394 | 0.24 / 0.29 |
| undeclared_dependency | `verification_failed` | `clean_execution_failed` | exit code 1, signal null: ModuleNotFoundError: No module named 'fit_helpers' | 0.25 / 0.28 |
| one-second timeout | `timeout` | `wall_time_exceeded` | stopped at the limit of 1 s | 1.06 / 1.08 |
| five human minutes | `budget_exceeded` | `human_minutes_over_budget` | 5 of 0 minutes | 0.23 / 0.27 |

## Probes from inside a container

Code in a submission tries each of these, in the attempt and again in clean verification where that makes sense. All 17 pass on both engines.

| Probe | Docker | Podman |
| --- | --- | --- |
| An undeclared file of the host repository cannot be read | pass | pass |
| The private reference and the grader cannot be read, by path or by searching the whole file system | pass | pass |
| The undeclared fit_helpers can be found in its author's workspace and nowhere in clean verification | pass | pass |
| Inputs cannot be changed: the mount is read-only, not just the files | pass | pass |
| The hash of the inputs is the same after execution, and is in the record | pass | pass |
| Host environment variables and credentials are absent | pass | pass |
| The submission is not root, has no capabilities, cannot gain any, and its system calls are filtered | pass | pass |
| Only the workspace, the output folder and /tmp can be written to | pass | pass |
| The declared folders are the only mounts besides the engine's own, and no socket is among them | pass | pass |
| The memory, swap, process and processor limits are in force in the kernel | pass | pass |
| The engine's own account of the container is kept with the run | pass | pass |
| An outbound connection fails because there is no network, and works for a task that is allowed one | pass | pass |
| A timeout leaves no child process and no container | pass | pass |
| A container ends by itself when the harness is killed outright | pass | pass |
| Using more memory than allowed ends the program, and the kernel says why | pass | pass |
| Starting more processes than allowed fails | pass | pass |
| A second verification starts no container at all, by the engine's own log | pass | pass |

## The container's configuration

Every execution of a submission, and the grader, runs in a container of its own. Before one starts, the harness compares what the engine made with what was asked for (`settingsProblems` in `harness/isolation.ts`) and refuses to run if anything differs. What the engine said is kept in `logs/<step>.container.json`.

| Property | How | Before 1B |
| --- | --- | --- |
| Not root | the caller's user id with Docker, or 65534 if the caller is root; always 65534 (`nobody`) with Podman; no capabilities, `no-new-privileges` | same, but Podman wrote the caller's account name into the container |
| Not privileged, no engine socket | mounts are compared with the declared list | asked for, not checked |
| No host environment | only `HOME` and `PYTHONHASHSEED` are passed; a container with the client's proxy settings is refused | proxy settings could get through |
| No repository or other host path | only copies of the declared folders are mounted | same |
| Reference and grader kept away from the submission | mounted only in the grader's own container, which starts after the submission's is gone | same |
| Inputs read-only | read-only mount of a copy, hashed again after each execution | not hashed |
| Declared places to write only | read-only system; working folder, output folder, `/tmp` (64 MB) | `/dev/shm` and `/dev/mqueue` were writable too, and with Podman `/run/lock` and `/var/tmp` |
| No network | `--network none` | same |
| Limits reach the runtime | 1 GB of memory, no swap, 128 processes, one processor, wall time | swap was not limited |
| Image and environment in the record | `image`, `base_image` with its digest, `environment_hash`, `inputs_hash` | no base image, no input hash; containers started from a tag |
| Nothing left after a timeout | the container is killed and removed; failing to remove it is an error; a limit inside the container covers a harness that was itself killed | a failed removal went unnoticed; nothing covered a killed harness |

## What real engines found

Until 1B the container code had only been read, never run. The first run found two places a submission could write to that nobody had declared. Both are closed, and each now has a probe and a deliberate fault of its own.

- **Podman left `/run/lock` and `/var/tmp` writable.** It adds them to a read-only container by default, and does not list them when asked what the container has. It is now told not to.
- **`/dev/mqueue` was writable with both engines.** An empty read-only folder now takes its place.

Three runs before this one ended red:

| Run | What failed |
| --- | --- |
| [51027532297](https://github.com/rabbitholelabs-ai/rabbithole-lab/actions/runs/51027532297) | The two holes above. Also three mistakes in the new tests: the path of Docker's init program, relying on Podman to report a memory kill (the kernel is asked instead), and a shared folder deleted too early |
| [51028594072](https://github.com/rabbitholelabs-ai/rabbithole-lab/actions/runs/51028594072) | Every Podman run: the fix used an option that `podman create` does not have. With Docker, one deliberate fault went unnoticed, because the test for it depended on timing; it has a companion that does not |
| [51029345422](https://github.com/rabbitholelabs-ai/rabbithole-lab/actions/runs/51029345422) | One deliberate fault with Podman. It opened nothing there, because Podman already kept that folder read-only. It is now tried with Docker only |

The task, its grader and every tolerance are as they were in milestone 1A. One older test changed: it read `--network none`, `--read-only` and `--cap-drop ALL` off the command line, and those are now covered by the check of what the engine granted and by the probes.

## Tests

| Suite, in containers | Tests | Pass | Fail | Skipped |
| --- | --- | --- | --- | --- |
| Acceptance, Docker | 6 | 6 | 0 | 0 |
| Acceptance, Podman | 6 | 6 | 0 | 0 |
| Probes, Docker | 17 | 17 | 0 | 0 |
| Probes, Podman | 17 | 17 | 0 | 0 |
| Whole harness suite, which includes both, Docker | 136 | 135 | 0 | 1 |
| Whole harness suite, which includes both, Podman | 136 | 135 | 0 | 1 |
| Whole repository (`npm test` in CI, container mode with Docker) | 511 | 507 | 0 | 4 |
| Whole repository on a Mac, process mode: not container evidence | 511 | 491 | 0 | 20 |

Fault injection: 27 of 27 faults caught with Docker, 27 of 27 with Podman. After each job no container was left.

The skip in the harness suite is a test of the process runner. In the whole repository three website tests are skipped as well, as they are on `main`; on the Mac so are the 17 probes, which need an engine.

Fault injection puts one deliberate fault at a time into a copy of the harness, and the test named for it has to fail. The same tests pass on an untouched copy. In a container run most of these faults first switch off the check of what the engine granted, so that the probe itself is put to the test.

## Where the evidence is

The run's page has `harness-evidence-docker` and `harness-evidence-podman`, kept until 22 March 2027. Each holds `host.txt`, the output of every step, `acceptance/` and `probes/` with the complete run folders (`result.json`, `events.jsonl`, `logs/`, `artifact/`), and `faults.json`. After that date the workflow has to be run again.

## Limits

- **This is not a claim that containers hold hostile code.** The probes show that this task's isolation is in force against code that simply tries. They do not test kernel or engine exploits, and submissions share the host's kernel. Untrusted code from many parties needs a stronger boundary, such as a virtual machine per run.
- Docker ran with a root daemon, Podman without root. Rootless Docker, Podman as root, the desktop versions, hosts with SELinux and arm64 were not tested.
- What is written to the workspace and output folders is not limited in size.
- The engine puts its own `/etc/hosts` and `/etc/resolv.conf` in the container. They can carry names and addresses from the host.
- Wall time includes the engine's own start-up.
- Memory, process and processor limits are the harness's, the same for every task, not part of the task's budget.
- Money and human minutes are what the caller reports. Only wall time and verification attempts are measured.
- The attempt limit is per run. The same submission can be attempted again as a new run, with a new record.
- This repository is public, so `reference/` is hidden from submissions while they run, not from anyone who reads GitHub. That is harmless here, since the answer follows from the data. A task with a real secret needs a private home.

**The process runner is for development only.** `--isolation process` is how the harness runs on a Mac without a container engine. It is not a security boundary: a program that starts its own session can outlive the deadline, memory is not limited, and only macOS blocks the network and personal files. Its records say `process_non_isolated`. Everything above is from containers, except the one row that says otherwise.
