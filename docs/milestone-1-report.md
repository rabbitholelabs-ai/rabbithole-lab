# Milestone 1: one verifiable task, end to end

**Status: partially complete.** Everything works and is tested with the development-only process runner. The container runner is written but has never run in a real container, because the machine used has no container engine. Until it has, the milestone is not done.

Measured on 22 December 2026 at commit `b2d97f1`, in a fresh clone after `npm ci`. macOS 27.2.1 (arm64), Node 26.14.0, Python 3.12.16. Isolation mode: `process_non_isolated`.

## Outcomes

`export RABBITHOLE_ISOLATION=process`, then the commands under "Run a verifiable task" in the [README](../README.md#run-a-verifiable-task):

| Command | Subject | Status | Reason | Exit |
| --- | --- | --- | --- | --- |
| `validate tasks/task_001` | task package | valid | | 0 |
| `run` | `good` | `verified` | | 0 |
| `run` | `wrong_result` | `verification_failed` | `numerical_mismatch`: slope 0.75370, expected 0.74121 | 1 |
| `run` | `unsupported_claim` | `verification_failed` | `claim_not_supported`: claims an exact fit, largest residual 0.419 | 1 |
| `run` | `undeclared_dependency` | `verification_failed` | `clean_execution_failed`: no module named `fit_helpers` | 1 |
| `run --wall-time-seconds 1` | `timeout` | `timeout` | `wall_time_exceeded` after 1.005 s; its child process was gone | 1 |
| `verify`, a second time | the good run | refused | `verification_attempts_exhausted`; nothing ran, the result stands | 1 |
| `attempt --human-minutes 5` | `good` | `budget_exceeded` | `human_minutes_over_budget` | 1 |
| `run`, default isolation | `good` | `runner_error` | `isolation_unavailable`: no container engine | 1 |

Every run left a complete `result.json` and `events.jsonl`. Cost and human minutes are recorded as 0 because a local fixture uses neither.

## Tests

| Command | Tests | Pass | Fail | Skipped |
| --- | --- | --- | --- | --- |
| `node --test "tests/harness/*.test.ts"` | 82 | 82 | 0 | 0 |
| `npm test` (whole repository) | 457 | 454 | 0 | 3 |

The three skips are website tests that also skip on `main`.

Fourteen deliberate faults, put into copies of the harness one at a time (kill only the parent process, leave the network on, ignore the attempt limit, accept any claim, and so on), were each caught by at least one test.

## What was not tested

- **A real container.** The container code was run against a stand-in for the `docker` command, which isolates nothing. Creating, stopping and cleaning up worked. The file-access and network tests failed there, as they should. This says nothing about isolation, the image build or Podman.
- **Linux and Node 22**, which CI uses.

## Limits

- The process runner is not a security boundary. On macOS it blocks the network and reading personal files through `sandbox-exec`. Elsewhere it blocks neither, the two tests for that are skipped, and the record says so (`network_blocked`, `host_files_blocked`).
- In a process run, a program that moves itself to a new session can outlive the deadline. Memory and disk use are not limited. A container caps memory and processes, but not what is written to the output folder.
- Wall time in a container includes the engine's start-up.
- Money and human minutes are what the caller reports. Only wall time and verification attempts are measured.
- The attempt limit is per run. The same submission can be attempted again as a new run, with a new record.
- This repository is public, so `reference/` is hidden from submissions while they run, not from anyone who reads GitHub. That is harmless here, since the answer follows from the data. A task with a real secret needs a private home.

## To finish

Run the harness tests where Docker or Podman works: `RABBITHOLE_ISOLATION=container node --test "tests/harness/*.test.ts"`. CI is set to do this in `npm test` on its first run of this branch.
