# Expanded sources and automatic source carousel

Status: implementation and review; production promotion requires owner approval.

## Scope and audit baseline

This feature expands the actual sources available to the research engine and makes the homepage source panels advance automatically on desktop and mobile. It does not redesign the homepage, change the lab's review criteria, introduce full-text reading, or run experiments.

- Repository: `rohit661x/rabbithole-lab`, the active repository identified by the README's Origin section. The earlier `rohit661x/rabbithole` preserves the event version.
- Baseline: `3a8e8be1290cdcf8aa92d97c9094e1c6e75fe28b` on `main`, inspected on 13 December 2026. GitHub's Vercel status reports this commit successfully deployed.
- Live page inspected: <https://rabbithole-psi-ten.vercel.app/>. The source strip sits below the recorded earworm replay. Its lead reads “Searches for papers and datasets across”. Five tiles show OpenAlex, arXiv, Crossref, PubMed and DataCite. The adjacent agent-connection row is a separate interface.
- Stack: React and Vite on Vercel; Supabase Edge Functions for the API and research worker; private Postgres research tables with admitted search/model usage, leases, fencing and append-only provenance.
- Existing motion: `Proof.tsx` advances only an instrument highlight every 2.6 seconds. It never changes the visible panels and starts disabled on coarse pointers. `proof.css` makes the five panels a desktop grid and a manually scrollable phone rail.
- Existing source configuration: `src/tools.ts` duplicates provider presentation independently of `packages/contracts/src/request.ts` and backend adapters. `SOURCES` contains four paper providers. Optional dataset discovery makes one DataCite search when a reviewed candidate supplies a dataset query and its search batch is admitted.
- Existing constraints: three database checks restrict provider IDs; report and retrieval types, OpenAPI, MCP, SDK, planner advice and request labels also encode provider identities. Adding a tile alone would leave an unsupported product claim.
- Existing release behavior: Vercel deploys `main` independently of the GitHub workflow that checks and deploys Supabase. Production rollout must account for the API and worker versions separately.

## Design decisions

### One source catalogue

Maintain one dependency-free catalogue in `packages/contracts` with stable IDs, names, kinds and concise coverage descriptions. Use it for supported request values, adapter names, source/report labels and the live homepage strip. Keep paper IDs separate from dataset IDs. A provider is listed only when its adapter and report path are implemented.

Existing recorded demonstrations retain the source inventory used by those recordings. The new inventory must not rewrite historical evidence.

### Expansion

| Provider | Kind | Change | Intended use |
| --- | --- | --- | --- |
| OpenAlex | Papers | Existing | Scholarly work across disciplines |
| arXiv | Papers | Existing | Computing, mathematics and physics preprints |
| Crossref | Papers | Existing | Published article records and available abstracts |
| PubMed | Papers | Existing | Biomedical literature |
| DataCite | Datasets | Existing | Dataset DOI metadata |
| Europe PMC | Papers | Added | Life-science literature, including indexed preprints, with available abstracts |
| Zenodo | Datasets | Added | Open dataset records in a general research repository |
| Dryad | Datasets | Added | Published research dataset records |

These are overlapping discovery services, not eight disjoint collections. A shared DOI must not inflate the evidence count. Dataset discovery reads metadata and descriptions; it does not download data, establish fitness for a proposed test or run that test.

Official API references used in provider review:

- Europe PMC: <https://dev.europepmc.org/RestfulWebService>. `resultType=core` exposes abstracts; search only the metadata/abstract API.
- Zenodo: <https://developers.zenodo.org/>. Use the public records API, an identifiable User-Agent, a dataset filter, an open-access filter and bounded result counts. Search endpoints have a documented 30 requests/minute limit.
- Dryad: <https://github.com/datadryad/dryad-app/blob/main/documentation/apis/README.md> and <https://github.com/datadryad/dryad-app/blob/main/documentation/apis/api_accounts.md>. Anonymous search exposes published records. Do not follow download links.

The review team observed anonymous HTTP 200 responses containing records from all three APIs. These low-volume probes establish adapter feasibility, not sustained availability or a production worker end-to-end check.

Europe PMC core responses had variable latency: four-record queries sometimes exceeded the 20-second request limit. The adapter therefore requests at most two abstracts. Expanded paper fallback chains have a 30-second aggregate deadline; new dataset adapters have a 20-second request timeout. Timeouts and HTTP errors are recorded as failures, without repeated rate-limit retries. A small response is a reliability bound, not a guarantee that the provider will respond.

### Compatibility and accounting

- Omitted paper selections normalize to the original four providers, in the original order. Adding support must not change old normalized request hashes or idempotency behavior.
- `include_datasets` remains false by default. Existing requests that enable it and omit the new dataset allowlist retain DataCite-only behavior.
- `constraints.allowed_dataset_sources` is optional, explicit and valid only when dataset discovery is enabled. It is normalized only when supplied. Unknown IDs and malformed lists are rejected before work begins.
- The existing source controls offer the additional supported choices. The PubMed-only plus DataCite preset retains its meaning.
- When a candidate supplies a dataset query and its batch is admitted, each requested dataset provider gets its own search reservation, retrieval record and error result. No hidden dataset fanout under one reservation. The existing paper fallback chain remains one logical paper search. Limits remain unchanged.
- Failures remain distinct from successful searches with zero matches. The report records the responding provider, not an invented provider label.
- Dataset records cannot satisfy a paper-only prior-work check. Duplicates and shared identifiers require kind-aware consumption.
- The legacy dig flow, recorded samples, fixed review contract and private workspace rules retain their behavior.

### Carousel interaction

Keep the existing notebook frame, fonts, colors, source heading and agent-connection row. Replace the source-only icon scan with a single semantic list in a native horizontal scroller.

- Advance approximately one tile every 3.5 seconds, including touch devices. Reverse direction at the ends without a long jump or duplicated tiles.
- Provide Previous, Pause/Resume and Next controls. Touch, keyboard and explicit manual navigation must not fight an autoplay timer.
- Pause when hovered or focused, while outside the viewport, and while the document is hidden. Explicit pause persists until Resume.
- Honor reduced motion initially and when the operating-system preference changes. All sources remain manually reachable without animation.
- Preserve vertical page scrolling, horizontal swipe, visible keyboard focus and adequate touch targets. Do not hijack page scrolling.
- Use one copy of each tile, no autoplay live-region announcements, no focus movement and no new carousel dependency.
- Keep tile dimensions stable across movement and preserve existing responsive breakpoints where practical.

The owner's explicit request authorizes the source carousel's repeated horizontal motion. Other brand motion rules and all unrelated sections remain in force.

## Team and review process

Three GPT-6.3 Astra agents with `xhigh` reasoning handle backend/contracts, frontend/interaction, and independent API/quality review. The integration owner audits the current artifacts, resolves interfaces and scope, runs browser acceptance checks, and prepares the preview and draft pull request.

Work is contract-first, followed by backend and source-only UI integration. Independent review checks source truthfulness, backwards compatibility, malformed inputs, search admission, database migrations, provenance and browser behavior. Findings are fixed before the review preview is presented.

## Acceptance checks

Record actual outcomes below; this checklist itself is not evidence of a passing check.

1. Shared catalogue agrees with selectable IDs, adapters and report labels; all eight sources are reachable in the carousel.
2. Existing request normalization and PubMed/DataCite preset retain their behavior. REST and MCP honor explicit source choices; unsupported or malformed choices fail before a run is created.
3. Provider adapters parse real-shaped responses, normalize IDs, enforce provider/kind constraints, distinguish failure from no results and remain bounded on slow or failing upstreams.
4. Each dataset source consumes a separate search slot. Exhausting a cap prevents requests, and failures/cancellation/fencing do not bypass the ledger.
5. The additive migration accepts new provider IDs in source and retrieval records while retaining existing records and privacy rules.
6. The complete Node suite, TypeScript check, Edge Function check and production build pass. Run the existing browser journeys with mocked services so no paid research is launched.
7. Check desktop, intermediate and narrow phone widths for movement, all-source reachability, clipping and horizontal page overflow. Check a touch context explicitly.
8. Check Pause/Resume, manual arrows, keyboard, hover/focus, off-screen/hidden pause, reduced motion and runtime preference changes.
9. Compare the affected strip with the baseline; the app row, recorded replay, navigation and the rest of the homepage retain their existing behavior.
10. Confirm the review branch and preview, and confirm `main` remains unchanged. No merge or production rollout occurs before owner approval.

## Production rollout after approval

The frontend review preview contains the proposed UI; the existing production API must not be described as already upgraded. Backend tests and public adapter probes are separate from a live deployed worker check.

1. Pin the reviewed commit and recheck current `main`. Integrate only this feature's commits using the repository's integration-branch workflow.
2. Apply the additive provider-check migration to the backend.
3. Deploy `research-worker` from the approved revision **before** the new `research-api`. The previous worker always chooses DataCite and cannot enforce a new dataset allowlist; a new API paired with that worker is unsafe.
4. Deploy the compatible legacy `dig` and the new `research-api`. Verify that migration and function deployment steps actually ran, then check the served OpenAPI and a no-work request preview with the new selections. CI can succeed while skipping deployment if its Supabase credentials are absent. A capability document alone does not establish the worker's version.
5. Promote/merge the approved frontend only after backend readiness is verified, then inspect the live carousel at desktop and phone widths. Never claim the source upgrade is live based solely on a Vercel success status.

The production workflow's function deployments are ordered worker before API. Its automatic run is a safety net, not a substitute for controlling frontend promotion.

Rollback: remove new selections from the exposed frontend and API first, drain or stop expanded-source runs, then roll the worker back. Leave the additive database check migration in place so stored new-provider records remain readable. Reverting the worker first could substitute DataCite for an authorized new dataset provider. Do not narrow provider checks while new IDs remain stored.

## Verification record

Verified on 13 December 2026 before creating the review pull request:

| Check | Result |
| --- | --- |
| Original baseline in a separate checkout | 296 tests passed; original browser journeys and production build passed |
| Complete changed Node suite | 318 passed, zero failed/skipped, using `taskset --cpu-list 0,1 npm test` to keep PGlite workers within local memory limits |
| TypeScript and production frontend build | Passed; no dependency or lockfile changes |
| Packed SDK and stdio MCP consumer | Passed clean offline install, typecheck and client exercise |
| Edge Functions | All three entrypoints passed `deno check --cached-only --node-modules-dir=manual --no-lock` using installed dependencies; the registry was unreachable for the usual local command |
| Recorded-report audit and historical controls | Both passed offline |
| Existing release-recovery gate | All five historical rollback rehearsals passed in an isolated clone |
| Complete Chromium browser suite | Existing connection, report, export, guidance and request-preview journeys passed, plus the expanded source checks |
| Source geometry | Passed at 320, 390, 768, 1024 and 1440px; eight unique panels, no page overflow, every panel and both arrow directions reachable |
| Automatic motion | Passed on desktop and coarse-pointer phone: advance, reverse, Pause/Resume, hover/focus, initial and runtime reduced motion, off-screen/hidden suspension and resume |
| Native touch gestures | Horizontal swipe paused rotation; vertical drag over the strip still scrolled the page |
| Accessibility review | Semantic list, decorative marks, labels and keyboard focus checked; isolated axe checks reported no violations at 320/390/1440px, with automated contrast incomplete and manually checked |
| Independent adversarial review | DOI/kind collisions, duplicate citations, provider filtering, cap admission, deployment order and the final browser checks reviewed; identified defects corrected |

The local browser suite blocks outside traffic and replaces Google Fonts with an empty stylesheet. The rendered source strip was also inspected directly at desktop and narrow phone sizes; the hosted Vercel preview is the final visual review surface. Its URL and hosted CI status belong in the accompanying draft pull request.

The HTTP-to-worker integration uses the actual worker and database schema with deterministic provider/model fixtures. Public upstream probes separately returned records from the three new services. Neither constitutes a production worker run. No production migration, research execution or paid model request was made for this feature.

Scope review found no changes to authentication, workspace permissions, spending limits, review criteria, the connection drawer or unrelated homepage content. Necessary adjacent changes are provider selectors and labels, schemas/client exports, database provider checks, deployment ordering, and the tests/documentation that describe them. The recorded replay retains its original five-source inventory.
