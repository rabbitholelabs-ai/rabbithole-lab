# Rabbithole

**Give your agent a research lab.** Tell your own AI agent what you want to achieve. Rabbithole reviews the field, derives a question worth testing, and runs the experiment on its own hardware once you approve a budget and the compute hours. Each result shapes the next test. The results and the full run history come back to your agent.

**The website** is the investor-ready prototype of the complete product: https://rabbitholelabs.dev. Its current design is [`docs/superpowers/specs/2026-12-18-film-look-redesign-design.md`](docs/superpowers/specs/2026-12-18-film-look-redesign-design.md), in the look of the launch film, and its brand kit is [`docs/brand.md`](docs/brand.md).

**The research run** behind the review half is available on the website, over HTTP, from the TypeScript SDK and from an MCP host, in a capped alpha. It reads real scholarly abstracts, proposes rival hypotheses, reviews each one against fixed criteria and a prior-work search, revises its strategy when they all fail, and returns an evidence report with a proposed test. A hypothesis that passes has cleared AI review against the papers it found; review alone does not prove it. Costs are estimates and every run has a hard spending cap. See [`docs/api.md`](docs/api.md).

Live: https://rabbitholelabs.dev · API base: `https://vkgwylcynvnntirqfdbr.supabase.co/functions/v1/research-api` (also at `/api` on the website)

Explore a finished example before starting a run. It is adapted from a recorded public lab and opens without an account. [Open the earworm report](https://rabbitholelabs.dev/library/earworms), or [the Technical Library](https://rabbitholelabs.dev/library).

## Use it

| From | How |
| --- | --- |
| Website | Type a goal on the homepage or at `/start`, adjust the request, start the run, read the report at `/run/<id>` |
| HTTP | `POST /v1/runs` with a bearer API key and an `Idempotency-Key`, poll `GET /v1/runs/{id}`, read `GET /v1/runs/{id}/result` |
| TypeScript | `@rabbithole/sdk` (`packages/sdk-typescript`): `rh.runs.create(...)`, then `rh.runs.waitForResult(id)` |
| MCP, remote | Point your host at `<API base>/mcp` with `Authorization: Bearer rh_live_...` |
| MCP, local | `packages/mcp-server` (`npm run build:mcp`, then `node packages/mcp-server/dist/index.js`) with `RABBITHOLE_API_KEY` set |

Create an API key on the website under **Connect your agent**. Try `rabbithole_preview_research` to inspect the effective scope and budget without launching. The other four MCP tools are `rabbithole_start_research`, `rabbithole_get_run`, `rabbithole_get_result` and `rabbithole_cancel_run`.

## How a run works

1. **Plan.** The question is turned into an interpreted question, explicit assumptions, scope, a team of three search specialists, and a review contract: the prior-work check `K1` plus three criteria a demanding reviewer in that field would insist on. The contract is frozen and hashed before any idea exists.
2. **Explore.** Each specialist searches one allowed index (arXiv, OpenAlex, Crossref, PubMed), reads the abstracts and reports what is known and what is open.
3. **Synthesize.** Up to three rival candidates, each with a mechanism, the papers behind it and a proposed test. Never padded.
4. **Review.** Each candidate gets its own prior-work searches and a pass, fail or unknown on every criterion. Unknown never passes.
5. **Decide and adapt.** If a candidate passed, the run assembles its report. If not, and cycles remain, it writes a new strategy version that says what failed and changes the team. It can never change its criteria.
6. **Assemble.** A deterministic report (`report.v1`) with sources, evidence links, every candidate and its review, the strategy history, coverage and standard limitations. It is checked for integrity before it is published.

A run also stops on its cost cap, search cap, deadline, cancellation, a clarification it needs, or a refusal. It always says which, and it still publishes what it has.

## How it is built

| Path | What it is |
| --- | --- |
| `packages/contracts` | The shared contract: request validation, limits, prices, run and report types, report integrity checks, Markdown rendering, MCP tool definitions. No dependencies |
| `supabase/migrations/202612110000*` | The private `research` schema and the `rh_*` functions: runs, jobs with leases and fencing, budget reservations, idempotency, events, reports, and a 10-second `pg_cron` tick that recovers stuck work and wakes the worker |
| `supabase/functions/_shared/execution` | `RunStore`, the port between the engine and Postgres, and its implementation over the `rh_*` functions |
| `supabase/functions/_shared/research` | The engine: sources, metered model calls, prompts, one file per stage, the report assembler |
| `supabase/functions/research-worker` | Claims jobs and runs stages. Woken by the API, by itself and by the cron tick |
| `supabase/functions/research-api` | The HTTP API, API keys and hosted MCP |
| `supabase/functions/dig` | The original lab engine, still serving the guided questions and older labs |
| `packages/sdk-typescript`, `packages/mcp-server` | The SDK and the stdio MCP server |
| `apps/web/` | The website (Vite and React): one screen per address, from `apps/web/src/routes/` |
| `evals/` | A versioned question set, a scorer and a capped runner. See [`docs/evaluation.md`](docs/evaluation.md) |
| `harness/`, `tasks/` | Runs one task under a budget and verifies the submission in a clean environment. See [below](#run-a-verifiable-task) |

Decisions are recorded in [`docs/adr/`](docs/adr), the module map and team workflow in [`docs/architecture.md`](docs/architecture.md), and the product brief in [`docs/product-direction.md`](docs/product-direction.md).

## Develop

To exercise the prototype before launching research, run the offline evidence audit and then check the hosted interfaces. Set `RABBITHOLE_API_KEY` only for the authenticated HTTP and MCP previews. The public check works without a key.

```sh
npm run --silent eval:offline
npm run --silent eval:historical-control
node scripts/prelaunch-smoke.mjs
```

The site's browser journeys are `scripts/check-browser.py` (below). The verification steps and version-control restore points are in the [prototype release plan](docs/superpowers/plans/2026-12-11-prototype-release.md); its list of frontend journeys predates the redesign and names the old site's addresses.

See the [production verification record](docs/releases/2026-12-11-prelaunch.md) for the observed results, or [test the packaged SDK and local MCP server](docs/packaged-clients.md) in a fresh consumer.

```sh
npm ci
npm test            # contracts, execution layer on PGlite, engine with fakes, API, SDK, MCP, end to end
npm run typecheck
npm run check:deno  # needs Deno
npm run dev
```

`npm run build` needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`, read from a `.env*` file at the repository root or from the environment. Placeholders are fine for a local build:

```sh
VITE_SUPABASE_URL=https://placeholder.supabase.co VITE_SUPABASE_KEY=placeholder npm run build
```

The parts of the website that are designed but not built or connected yet are listed in [`docs/placeholders.md`](docs/placeholders.md).

The browser journeys exercise that build in Chromium against local fakes (nothing leaves the machine):

```sh
python3 -m venv ~/.venvs/rabbithole-journeys  # outside the repository
~/.venvs/rabbithole-journeys/bin/python -m pip install -r scripts/browser-requirements.txt
~/.venvs/rabbithole-journeys/bin/python -m playwright install --only-shell chromium
~/.venvs/rabbithole-journeys/bin/python scripts/check-browser.py               # all of them, about three to six minutes
~/.venvs/rabbithole-journeys/bin/python scripts/check-browser.py --only "lab"  # the journeys whose name contains "lab"
```

No keys are needed for the tests. A live run costs money: keep `max_cost_usd` small.

## Run a verifiable task

`harness/` measures one thing: whether a submission holds up when someone else runs it. An attempt runs in a fresh workspace under a budget, only its `submission/` folder is kept, and a separate process then rebuilds the result in a clean environment and has the task's own grader judge it. The first task, [`tasks/task_001`](tasks/task_001/README.md), fits a line to ten noisy points. No agent is involved yet: the attempts are fixtures.

It needs `npm ci` and a container engine (Docker or Podman; the first run builds the task's small Python image, which needs the network once). Without an engine a run ends as `runner_error`. For development only, `export RABBITHOLE_ISOLATION=process` uses a plain process and any local Python 3 instead. That is not isolation, and every record it writes says `process_non_isolated`.

```sh
# 1. Validate the task package
node harness/cli.ts validate tasks/task_001

# 2. Run and verify the good submission
node harness/cli.ts run tasks/task_001 tests/harness/fixtures/attempts/good

# 3. Run all four verification fixtures (exits 1: three of them must fail)
node harness/cli.ts run tasks/task_001 tests/harness/fixtures/attempts/*

# 4. Watch the wall-time limit end a program that never finishes, and the child it started (exits 1)
node harness/cli.ts run tasks/task_001 tests/harness/fixtures/timeout --wall-time-seconds 1

# 5. Run the harness tests in containers (also part of `npm test`), and check that they notice a broken harness
RABBITHOLE_ISOLATION=container node --test "tests/harness/*.test.ts"
RABBITHOLE_ISOLATION=container node tests/harness/faults.ts
```

The [Harness in containers](.github/workflows/harness.yml) workflow runs these cases and step 5 on Linux with Docker and with rootless Podman, for every pull request that touches the harness, and keeps the test output and run records as artifacts for 90 days. Once it is on `main` it can also be started by hand: `gh workflow run harness.yml`. Where both engines are installed, `RABBITHOLE_CONTAINER_ENGINE=podman` picks Podman. To keep the records of a local run, set `RABBITHOLE_EVIDENCE_DIR=runs/evidence`.

Each run leaves `runs/<run_id>/` (ignored by git): `result.json`, the append-only `events.jsonl`, `logs/` and the frozen `artifact/`. A run is `verified` only after clean execution and every check. Other endings are `verification_failed`, `invalid_submission`, `execution_failed`, `timeout`, `budget_exceeded` and `runner_error`, each with a `failure_reason`. What was tested, and what was not, is in the [milestone 1 report](docs/milestone-1-report.md).

## Origin

Built solo at Supabase Builder Day Toronto, 10 December 2026, then rebuilt the same night as a callable research lab. Frontend, service and release changes for the Vercel application live in [rabbithole-lab](https://github.com/rohit661x/rabbithole-lab). The [original event repository](https://github.com/rohit661x/rabbithole) preserves the earlier project history.
