# task_001: fit a line to ten noisy points

A deliberately easy task. Its job is to exercise the harness: execution, budgets, isolation, checking numbers and checking a claim.

Run these from the repository root. See [Run a verifiable task](../../README.md#run-a-verifiable-task) for what they need.

```sh
node harness/cli.ts validate tasks/task_001
node harness/cli.ts run tasks/task_001 tests/harness/fixtures/attempts/good
```

Or as two steps, the way an agent's work will be graded:

```sh
node harness/cli.ts attempt tasks/task_001 tests/harness/fixtures/attempts/good   # prints the run_id
node harness/cli.ts verify tasks/task_001 <run_id>                                # allowed once
```

| Path | What it is | Who sees it |
| --- | --- | --- |
| `task.yaml` | Instructions, budget, permissions, the schema of `result.json`, tolerances | everyone |
| `inputs/` | The data | the submission and the grader, read-only |
| `environment/` | The locked environment: a Python image pinned by digest, standard library only | everyone |
| `verifier/` | The grader. It works the answer out again from the inputs in exact fractions | the grader's own step |
| `reference/` | The known answer. It guards the grader against drift: if the two disagree, nobody is graded | the grader's own step |

**Handing in.** An attempt is a folder with `submission/` in it. The submission holds `manifest.json` (entry point, every file, dependencies), `result.json`, the code, and how to run it. The code runs as `python3 <entry_point> --inputs <folder> --output <folder>` and writes `result.json` again. Verification compares what it wrote with the exact answer and with what was handed in.

**What the code gets.** The input folder, read-only. It may write to its working folder, the output folder and `/tmp` (64 MB), and nowhere else. No network, no host environment. In a container it also has 1 GB of memory, 128 processes and one processor (`LIMITS` in `harness/isolation.ts`), and each run's record repeats them.

**Claims.** `exact_fit` says every residual is zero. `noisy_linear_fit` says the residuals are real and R squared is at least the number given. A claim the residuals contradict fails the submission, however good its numbers are.
