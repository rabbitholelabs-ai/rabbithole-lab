# Rabbithole: briefing for AI collaborators

Read this first, then [`docs/architecture.md`](docs/architecture.md) and the ADRs in [`docs/adr/`](docs/adr). For front-end work, read the current brief: [`docs/superpowers/specs/2026-12-13-story-and-polish-brief.md`](docs/superpowers/specs/2026-12-13-story-and-polish-brief.md).

**Live app:** https://rabbitholelabs.dev
**API:** `https://vkgwylcynvnntirqfdbr.supabase.co/functions/v1/research-api` ([`docs/api.md`](docs/api.md))

## The product

The founder's definition is the source of truth:

> Rabbit Hole is an autonomous, recursive research laboratory that gives AI agents the ability to conduct original scientific research. It generates novel, technically rigorous research questions, designs and executes long-running experiments on its own computational infrastructure, and recursively uses findings to guide subsequent investigations. Through MCP, a single agent can initiate and manage multiple research investigations, receiving verifiable evidence and experimental histories directly within its existing environment.

As a sequence: a person gives their own agent a goal; Rabbithole reviews the field and derives a question worth testing; the person approves the test with a budget and compute hours and launches it; the experiment runs on Rabbithole's hardware, each result shaping the next test; the results and the run history come back to the agent.

The website is the investor-ready prototype of that complete product. It presents all of it as what Rabbithole does.

The engine behind the review half is one durable research run, reachable through the website, HTTP, the TypeScript SDK or MCP: plan, explore, synthesize, review, then adapt and repeat, or assemble. It returns a structured evidence report (`report.v1`) with a proposed test.

## Decisions that are settled

- One contract for every interface: `packages/contracts`. Change it first, in its own commit, with tests.
- The review contract (K1 prior work plus three criteria) is frozen and hashed before any candidate exists. A run may revise its strategy and team, never its criteria.
- Four separate facts per run: execution status, research outcome, report completeness, stop reason. Never merge them into one word.
- "Passed" means a candidate cleared AI review against the evidence inspected. Never call it proven, a discovery, globally novel or a breakthrough. Every report carries the standard limitations.
- Sources shown to people come only from search results, never from model text. Citations that do not resolve to a stored source are dropped and counted.
- Over-limit requests are refused (`unsupported_constraint`), never silently capped.
- Every paid call reserves its worst-case cost first and settles afterwards. Prices are OpenAI's published Standard rates for the deployed models (`packages/contracts/src/pricing.ts`); update them if the models change.
- The workspace always comes from the verified credential, never from the request body.
- "Recursive" is the founder's word and may be used in product copy. It means a decision caused by evidence: a finding changes the next test. Do not use it for parallel search or repeated review alone.
- Plain words on screen. Warm, playful, soil and rabbits. No generic dark dashboard.
- The look and voice follow the brand kit, [`docs/brand.md`](docs/brand.md): notebook paper inside one hairline frame, soil as deliberate dark bands, one carrot accent, the rabbit in four fixed poses, monospace labels that count depth (`[ −03 M ] · THE NOTEBOOK`). Colour tokens live in `src/style.css` and a test keeps the kit, its generator and the share image in step with them.
- The website presents the complete product in the present tense: Rabbithole derives the question, runs the experiment once the person approves a budget and compute hours, and returns the results and run history to the agent. No "preview", "illustration", "simulated", "coming" or "not run" labels, and no section may contradict another.
- Every measurement on the website comes from a recorded study. The prototype never invents a result for a question a visitor types in.
- Report and run pages keep their careful wording about review: a "survivor" cleared AI review; nothing is called proven or a discovery.
- All CSS ships in one bundle. Every homepage rule is scoped under `.cross` (a test enforces it; `node scripts/scope-home-css.mjs <file>` adds the prefix).

## Where things stand

- **Live and checked on the real backend:** runs over HTTP (full runs complete for $0.05 to $0.07), the report and Markdown, hosted MCP and the stdio MCP server through the official MCP client, two runs at once without interference, idempotent retries, cancel, and workspace isolation (another account gets 404).
- **Tested only offline:** heavy contention between many workers (PGlite has one connection; two live runs at once were fine), desktop MCP apps such as Claude Desktop and Cursor, and long runs near the 30-minute deadline.
- **Carried by the website prototype, from recorded studies:** the launch step, the experiment runs, the results and their return to the agent. The research API, SDK and MCP server expose the research run and its report.
- **Not built:** metered billing, organisations and team keys, webhooks, full-text reading.

## Working together

- Branches: `feat/<area>` from `main`, merged with `--no-ff` into `integration`, checked, then into `main`. Every push to `main` deploys the website.
- Collaborators do not push, deploy, run migrations or touch secrets. Claude Code integrates.
- To propose a change, hand over a patch based on the latest `main` and name its commit.
- Before proposing code: `npm ci`, `npm test`, `npm run typecheck`, and `npm run check:deno` if you touched Edge Functions. No keys are needed.
- A live run costs the owner money. Keep `max_cost_usd` small and launch at most one.
