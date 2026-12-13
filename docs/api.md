# Rabbithole API

Give your agent a research lab. You send a research question. Rabbithole runs a bounded investigation in the background: hypotheses from scholarly abstracts, review against fixed criteria and prior work, and a proposed next test. You get back an evidence report.

There are four ways in, and they share one contract (`packages/contracts`) and one service (`supabase/functions/research-api`):

| Interface | Use it for |
| --- | --- |
| HTTP API, `/v1/...` | Any language, any runtime |
| TypeScript SDK, `@rabbithole/sdk` | Node 18+, Deno, browsers, edge runtimes |
| Hosted MCP, `POST /mcp` | MCP hosts that connect to remote servers (Claude Code, ...) |
| stdio MCP, `rabbithole-mcp` | MCP hosts that start local servers (Claude Desktop, Cursor, ...) |

Base URL: `https://vkgwylcynvnntirqfdbr.supabase.co/functions/v1/research-api`. The OpenAPI 3.1 description is served at `<base>/openapi.json`, and a copy is kept in [`openapi.json`](openapi.json).

This is a capped alpha. Costs are estimates (see Limits).

## Preview a request

The first authenticated request can validate a draft for free. It returns the normalized question, scope, sources, metadata and spending limits. Quota and concurrent-run capacity are evaluated only when a caller later asks to launch.

```sh
export RH=https://rabbithole-psi-ten.vercel.app/api
# Set RABBITHOLE_API_KEY to the key from Connect your agent.
curl --fail-with-body -sS "$RH/v1/runs/preview" \
  -H "Authorization: Bearer $RABBITHOLE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"question":"Which transit signals help identify a new planet?","budget":{"max_cost_usd":"0.10","max_cycles":1}}'
```

A successful response is HTTP 200. The budget is an upper bound for a future launch. The preview creates no run ID, queue entry or spending reservation.

```json
{
  "mode": "preview",
  "request": {
    "question": "Which transit signals help identify a new planet?",
    "context": null,
    "constraints": {
      "in_scope": [], "out_of_scope": [],
      "allowed_sources": ["arxiv", "openalex", "crossref", "pubmed"],
      "evidence_access": "abstracts", "include_datasets": false
    },
    "budget": {"max_cost_usd":"0.10","max_duration_seconds":600,"max_cycles":1,"max_searches":24},
    "metadata": {}
  }
}
```

For the TypeScript SDK call `await rh.runs.preview(draft)`. In an MCP host ask it to call **only** `rabbithole_preview_research`, giving it the question and flat options such as `max_cost_usd` and `max_cycles`. Both transports return the same preview object. Malformed drafts return `invalid_request` and unsupported limits return `unsupported_constraint`. Preview as often as needed. To launch intentionally, submit the original input draft through the regular create path with an idempotency key. The normalized response includes output-only defaults such as a nullable context.

### Choosing paper and dataset indexes

| Constraint | Supported IDs | When omitted |
| --- | --- | --- |
| `allowed_sources` | `arxiv`, `openalex`, `crossref`, `pubmed`, `europepmc` | The original four paper indexes, excluding Europe PMC |
| `include_datasets` | `true`, `false` | `false` |
| `allowed_dataset_sources` | `datacite`, `zenodo`, `dryad` | DataCite only when discovery is enabled |

Pass non-empty arrays of IDs. Keep paper and dataset selections separate. Set `include_datasets` to `true` before sending `allowed_dataset_sources`. Preview and start reject unsupported IDs. The server sorts and deduplicates the selected IDs in catalogue order. Requests that omit the dataset index list retain their original normalized form and idempotency hash.

For example, to look for life science abstracts in Europe PMC and dataset records in Zenodo and Dryad, send the following draft to the HTTP or SDK preview. MCP takes these same constraint fields as flat tool arguments.

```json
{
  "question": "How does evening light exposure relate to sleep onset?",
  "constraints": {
    "allowed_sources": ["europepmc"],
    "include_datasets": true,
    "allowed_dataset_sources": ["zenodo", "dryad"]
  }
}
```

Each paper query uses one search slot and may fall back within the selected paper indexes. When a candidate supplies a dataset query, each selected dataset index uses one additional search slot. A review with three paper queries and two dataset indexes needs five slots. If the review batch does not fit, its reservations are released before any searches start and the run stops at the budget limit. Failures count as searches and appear separately from successful searches with no results.

Reviewers see up to six distinct dataset records across the selected indexes. A dataset can suggest a test. It cannot replace prior-work evidence. The worker reads metadata and descriptions without downloading data or verifying its suitability. Europe PMC, Zenodo and Dryad use public search endpoints and need no additional keys.

### PubMed papers and DataCite datasets

In the request editor, choose **Use PubMed only for papers + DataCite for datasets**. You can still add other paper indexes or turn dataset discovery off. For the HTTP, SDK or MCP preview, send this request body:

```json
{
  "question": "How does evening light exposure relate to sleep onset?",
  "constraints": {
    "allowed_sources": ["pubmed"],
    "include_datasets": true
  }
}
```

Preview validates the settings without searching. During research, paper searches stay within the allowed indexes. Reviewers query DataCite when dataset discovery is enabled and a candidate supplies a dataset query, subject to the search budget. A dataset DOI is a lead for a proposed test. The worker does not download the data or check access rights. PubMed works without an account; the worker supports an optional server-side `NCBI_API_KEY`. DataCite public dataset discovery requires no credential.

## Launch with curl

```sh
export RH=https://vkgwylcynvnntirqfdbr.supabase.co/functions/v1/research-api
export RABBITHOLE_API_KEY=rh_live_...   # create one on the website: Connect your agent

# 1. Start a run. Keep the Idempotency-Key: send the same one if you retry.
curl -sS -X POST "$RH/v1/runs" \
  -H "Authorization: Bearer $RABBITHOLE_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: 7d1f6c1e-quickstart-1" \
  -d '{"question": "Which retrieval strategies reduce unsupported claims in research assistants?",
       "budget": {"max_cost_usd": "0.50", "max_cycles": 2}}'
# 202 {"run_id": "…", "status": "queued", "poll_after_seconds": 3, "created": true, "links": {…}}

# 2. Poll until poll_after_seconds is null (the run is finished).
curl -sS "$RH/v1/runs/$RUN_ID" -H "Authorization: Bearer $RABBITHOLE_API_KEY"

# 3. Read the report: JSON, or Markdown.
curl -sS "$RH/v1/runs/$RUN_ID/result" -H "Authorization: Bearer $RABBITHOLE_API_KEY"
curl -sS "$RH/v1/runs/$RUN_ID/report.md" -H "Authorization: Bearer $RABBITHOLE_API_KEY"

# Changed your mind? Cancel. Safe to repeat.
curl -sS -X POST "$RH/v1/runs/$RUN_ID/cancel" -H "Authorization: Bearer $RABBITHOLE_API_KEY"
```

Before the run finishes, `/result` answers `409 not_ready` with `details: { status, phase, poll_after_seconds }` and a `Retry-After` header.

## Quickstart (TypeScript SDK)

```ts
import { Rabbithole } from "@rabbithole/sdk";

const rh = new Rabbithole({ apiKey: process.env.RABBITHOLE_API_KEY });
const preview = await rh.runs.preview({ question: "Which retrieval strategies reduce unsupported claims in research assistants?" });
console.log(preview.request.question, preview.request.budget);
```

Run `node examples/quickstart.ts "your question"` to preview. Adding `--launch` explicitly starts a capped research run and waits for its report. Reuse the printed idempotency key when retrying that launch across process restarts. [Runnable example](../examples/quickstart.ts)

SDK surface:

| Call | Does |
| --- | --- |
| `new Rabbithole({ apiKey?, accessToken?, baseUrl?, client?, fetch?, timeoutMs?, maxRetries? })` | `apiKey` defaults to `RABBITHOLE_API_KEY` in Node. `accessToken` may be a function returning a fresh website session token |
| `runs.create(request, { idempotencyKey? })` | Generates a key when you pass none and reuses it on its own retries |
| `runs.get(id)`, `runs.list({ limit, cursor })`, `runs.events(id, { after, limit })` | |
| `runs.result(id)` / `runs.result(id, { format: "markdown" })` / `runs.markdown(id)` | Throws `not_ready` while running |
| `runs.cancel(id)` | Idempotent |
| `runs.waitForResult(id, { timeoutMs, onUpdate, signal })` | Polls, honours `poll_after_seconds`. Never starts a run. On timeout throws `wait_timeout` with `runId` set; the run carries on |
| `keys.create({ name })`, `keys.list()`, `keys.revoke(id)` | Website sessions only |

Every failure is a `RabbitholeError` with `code`, `status` (null without an HTTP answer), `retryable`, `details`, and `runId` / `idempotencyKey` where known. Client-only codes: `network_error`, `request_timeout`, `wait_timeout`, `aborted`, `invalid_response`.

Build: `npm run build:sdk` writes plain ESM JavaScript and `.d.ts` files to `packages/sdk-typescript/dist/` (entry `dist/index.js`). It uses `tsc` with `rewriteRelativeImportExtensions`; the contracts are compiled in, so the package has no runtime dependencies. No bundler is involved.

## Authentication

Send `Authorization: Bearer <credential>` on every call except `/v1/health` and `/openapi.json`.

- **API keys** (`rh_live_…`) are for servers and agents. Create them on the website (Connect your agent), or with `POST /v1/keys` while signed in. The key is shown once; only its SHA-256 hash is stored. Revoking it takes effect on the next request.
- **Website session tokens** (a Supabase access token) are used by the website itself. They are the only credential that can create, list or revoke keys.

Your workspace comes from the credential, never from the request. Runs are private to that workspace: another workspace's run id returns `404 not_found`, exactly like an id that does not exist.

## Idempotency

`POST /v1/runs` takes an `Idempotency-Key` header (1 to 200 printable characters), scoped to your workspace.

| You send | You get |
| --- | --- |
| A new key | A new run, `202`, `created: true` |
| The same key and the same request (after normalization) | The same run, `202`, `created: false` |
| The same key and a different request | `409 idempotency_conflict` |
| A key older than 72 hours | `409 idempotency_expired`: send a new key |
| No key | A new run every time. The SDK always sends one |

An HTTP timeout never cancels an accepted run. If a create call fails without an answer, retry it with the same key: you either get the run that was accepted or a new one, never two.

## Errors

Every error has the same body:

```json
{ "error": { "code": "not_ready", "message": "The run is still running (phase: reviewing). Poll again later.", "retryable": true,
             "details": { "status": "running", "phase": "reviewing", "poll_after_seconds": 5 } } }
```

| Code | HTTP | Retryable | Meaning |
| --- | --- | --- | --- |
| `invalid_request` | 400 | no | Malformed body or parameter. `details.problems` lists every problem |
| `unauthorized` | 401 | no | Missing, invalid, expired or revoked credential (or an API key used to manage keys) |
| `quota_exceeded` | 402 | no | The workspace or global daily allowance is used up |
| `not_found` | 404 | no | No such run in your workspace |
| `idempotency_conflict` | 409 | no | Same key, different request |
| `idempotency_expired` | 409 | no | Key past its 72-hour window |
| `not_ready` | 409 | yes | The report is not ready; poll after `details.poll_after_seconds` |
| `run_terminal` | 409 | no | The run ended without a report (for example, forced to stop before any evidence) |
| `unsupported_constraint` | 422 | no | Well-formed, but not available in this version (`full_text`, a budget above the alpha cap, an unknown source) |
| `rate_limited` | 429 | yes | Too many active runs; wait for one to finish |
| `internal_error` | 500 | yes | Our fault. Safe to retry; reuse the Idempotency-Key |
| `service_busy` | 503 | yes | Temporary capacity or dependency problem |

Retry only retryable errors, with backoff. Unknown routes are `404 not_found`; a wrong method on a known route is `405` with an `Allow` header.

## Routes

| Method and path | Returns |
| --- | --- |
| `POST /v1/runs/preview` | `200 ResearchPreview` containing the normalized draft. Authenticated, safe to retry, zero research spend. |
| `POST /v1/runs` | `202` AcceptResponse. Headers: `Idempotency-Key`, `X-Rabbithole-Client` (`api`, `sdk`, `mcp`, `web`; default `api`) |
| `GET /v1/runs?limit=&cursor=` | Your runs, newest first. `limit` 1 to 100 (default 20). Pass `next_cursor` as `cursor` for the next page |
| `GET /v1/runs/{id}` | RunView: status, phase, cycle, outcome, completeness, stop reason, effective limits, usage, deadline, `poll_after_seconds` (null once finished), links |
| `GET /v1/runs/{id}/result?format=json` | `{ report, current_usage }`, or `format=markdown` for `text/markdown` |
| `GET /v1/runs/{id}/report.md` | The report as Markdown |
| `GET /v1/runs/{id}/events?after=&limit=` | `{ events, next_cursor, done }`. Pass `next_cursor` as `after`. `done` means no more events will come |
| `GET /v1/runs/{id}/telemetry` | Workspace-scoped usage, reservations, event-window counts and report coverage. [Telemetry fields](run-telemetry.md) |
| `POST /v1/runs/{id}/cancel` | RunView. Idempotent; a finished run is returned unchanged |
| `POST /v1/keys` `{ "name": "laptop" }` | `201` with the raw `key` (shown once) and its `prefix` |
| `GET /v1/keys` | `{ keys: [...] }`, never the secret |
| `DELETE /v1/keys/{id}` | `{ id, revoked: true }` |
| `POST /mcp` | Hosted MCP endpoint (below) |
| `GET /openapi.json`, `GET /v1/health` | No credential needed |

The API also answers under `/api/v1/...` when reached through a proxy that forwards that path. CORS allows any origin with `Authorization`, `Content-Type`, `Idempotency-Key` and `X-Rabbithole-Client`.

### Replace a rejected connector key

In **Connect your agent**, pick Claude, Cursor, Another app, or API & SDK. Claude has separate chat and CLI instructions. ChatGPT setup requires OAuth and is pending. The icons identify the client; choosing one does not sign you in. **Test connection** sends an authenticated MCP `tools/list` request. If the server rejects the credential, the page hides the displayed secret. Choose **Set up a replacement**, enter a key name and select **Create key**. Copy the new key to your agent’s private configuration and test it. Replacing the displayed key leaves any existing keys in your workspace under your control. Revoke the old key explicitly if it is still active. If the connection was interrupted, retry discovery with the displayed key.

## Lifecycle

A run has four separate facts. Do not collapse them.

| Fact | Values |
| --- | --- |
| `status` | `queued` → `running` → (`cancelling`) → `completed`, `stopped`, `cancelled` or `failed` |
| `research_outcome` | `candidate_passed_checks`, `no_candidate_passed`, `insufficient_evidence`, `not_assessed` (null while pending) |
| `report_completeness` | `full`, `partial`, `none` |
| `stop_reason` | `objective_met`, `cycle_limit`, `budget_limit`, `deadline`, `user_cancelled`, `needs_clarification`, `policy_refusal`, `insufficient_evidence`, `provider_failure`, `internal_error` |

A completed run may have no passing candidate. A failed run may still carry a partial report. If planning finds the question too ambiguous, the run stops with `needs_clarification` and `clarification.questions`; start a new run with a sharper question.

What the words mean: a candidate that **passed review** cleared the recorded AI review checks against the abstracts inspected in this run. It is not proven, not experimentally verified and not certified novel. "No match in our search" is about these searches only. A proposed test is a proposal; v1 runs no experiments.

## Limits (alpha)

| Limit | Default | Range |
| --- | --- | --- |
| `budget.max_cost_usd` | 0.50 | 0.05 to 2.00 |
| `budget.max_duration_seconds` | 600 | 60 to 1800, counted from acceptance |
| `budget.max_cycles` | 2 | 1 to 3 |
| `budget.max_searches` | 24 | 4 to 40 |
| Daily spend per workspace | 2.00 USD | |
| Daily spend across the service | 15.00 USD | |
| Active runs per workspace | 2 | |
| Question | | 10 to 400 characters; `context` up to 4000 |

Supply the spending cap in whole cents. Both `"0.50"` and `0.5` mean fifty cents. A fractional-cent cap such as `"0.056"` returns `400 invalid_request`. Usage accounting retains micro-dollar precision.

Asking for more than a limit is `422 unsupported_constraint`, never silently capped. Costs are estimates under a versioned price table (`usage.price_version`); a call whose cost is uncertain stays reserved (`reconciliation: "pending"`).

## Retention

- Idempotency keys protect a create for **72 hours**, then answer `idempotency_expired` for one more window instead of starting new work.
- Runs, events and reports are kept. There is no delete endpoint yet.

## MCP

Both hosted and stdio servers expose five tools. `rabbithole_preview_research` validates a draft and carries the MCP read-only annotation. The other four are `rabbithole_start_research`, `rabbithole_get_run`, `rabbithole_get_result` (format `summary` by default, `markdown` or `json`), `rabbithole_cancel_run`. Results carry both `structuredContent` and a text block. A report that is not ready yet is a normal result ("still running (phase X), poll again in N s"), not an error. Tool errors come back with `isError: true` and the API error code.

### Claude Code (hosted endpoint)

```sh
claude mcp add --transport http rabbithole \
  https://vkgwylcynvnntirqfdbr.supabase.co/functions/v1/research-api/mcp \
  --header "Authorization: Bearer $RABBITHOLE_API_KEY"
```

The hosted endpoint is stateless Streamable HTTP with JSON responses: `POST` only (`GET` and `DELETE` answer 405; there are no sessions or server-sent events). It negotiates protocol versions `2025-11-25`, `2025-06-18`, `2025-03-26` and `2024-11-05`, and accepts JSON-RPC batches. It authenticates with an API key in the `Authorization` header; there is no OAuth flow yet, so hosts that only support OAuth for remote servers cannot use it.

### Claude Desktop, Cursor and other stdio hosts

The stdio server is not published to npm yet. Build it from this repository (`npm ci && npm run build:mcp`), then point your host at the built file:

```json
{
  "mcpServers": {
    "rabbithole": {
      "command": "node",
      "args": ["/absolute/path/to/rabbithole/packages/mcp-server/dist/index.js"],
      "env": { "RABBITHOLE_API_KEY": "rh_live_..." }
    }
  }
}
```

Claude Desktop reads this from `claude_desktop_config.json`; Cursor from `.cursor/mcp.json` (project) or `~/.cursor/mcp.json`. Optional: `RABBITHOLE_BASE_URL` to point at another deployment. The server logs to stderr only, and starts without a key (tool calls then say the key is missing).

### Tested compatibility

What has actually been tested, and how:

| Client | Transport | Tested how | Result |
| --- | --- | --- | --- |
| `@modelcontextprotocol/sdk` 1.32.2 `Client` | Streamable HTTP, against the hosted endpoint's router served locally with a fake store | Automated (`tests/mcp/hosted.test.ts`): initialize, tools/list, tools/call, ping | Pass |
| `@modelcontextprotocol/sdk` 1.32.2 `Client` | stdio, spawning the built `dist/index.js` with plain `node` against the router served locally | Automated (`tests/mcp/stdio.test.ts`): initialize, tools/list, tools/call | Pass |
| `@rabbithole/sdk` | HTTP, against the router served locally | Automated (`tests/sdk/sdk.test.ts`) | Pass |
| Claude Code, Claude Desktop, Cursor | | Not yet tested against a deployed endpoint | Unknown |
| The deployed Supabase function | | Not yet tested end to end (needs the live database and worker) | Unknown |

Each host has its own connector, authentication and transport support, so treat anything not in the "Pass" rows as unverified.

## Building the packages

| Command | Output |
| --- | --- |
| `npm run build:sdk` | `packages/sdk-typescript/dist/index.js` + `.d.ts` (ESM, no runtime dependencies) |
| `npm run build:mcp` | `packages/mcp-server/dist/index.js` (executable; runtime dependency `@modelcontextprotocol/sdk`) |

Both compile with `tsc` (`rewriteRelativeImportExtensions`) and post-process `.d.ts` specifiers; see `packages/sdk-typescript/build.mjs`.
