# Film-look redesign and repo restructure: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the front end with a short, dark, serif site in the launch film's look, living in `apps/web/`, with every working product path and every handed-out link still working.

**Architecture:** The old `src/` is copied to `reviews/old-src/` (git-ignored) as a read-only reference, then removed from the tree. A new Vite + React app in `apps/web/` is built from a small token sheet, a hand-written path router and a shared `ui/` kit; the kept pieces (animations, API and run logic, recorded content) are ported into it. Three lanes (homepage, product screens, document screens) then fill in route files that Task 1 creates as stubs.

**Tech Stack:** Vite 8, React 19, TypeScript 7, hand-written CSS, Node's test runner, Playwright (Python) for journeys, Vercel static hosting, Supabase (unchanged).

**Spec:** `docs/superpowers/specs/2026-12-18-film-look-redesign-design.md`. Film reference frames: `reviews/film-ref/*.jpg` (git-ignored; `t_10.0` constellation, `t_13.5` serif type with the orange dot, `t_25.5` end card).

## Global Constraints

- Work on branch `redesign/film-look`. Never push, never touch `main`, never deploy.
- No change under `supabase/`, `packages/contracts`, `packages/sdk-typescript`, `packages/mcp-server`, `evals/` logic, or migrations (import paths to moved fixtures may change).
- Honesty rules from `AGENTS.md` hold word for word: present tense; no "preview", "illustration", "simulated", "coming", "not run"; every measurement from a recorded study; "passed" never called proven, a discovery, novel or a breakthrough; execution status, research outcome, report completeness and stop reason stay four separate facts.
- Colours and font families appear only in `apps/web/src/styles/tokens.css`. Everything else uses `var(--…)`.
- Palette, exactly: `--bg #111111`, `--lift #1c1b1a`, `--text #f6f4ef`, `--muted #86817d`, `--line-1 #313131`, `--line-2 #454241`, `--line-3 #55504c`, `--line-4 #6f6a65` (a control's edge, added in the final review), `--accent #e5763b`, `--dot #de8a5a`, `--coral #ea856b`, `--rib-top #e89556` and `--rib-end #df6267` (the end card's ribbons, added while building it).
- Type: Lora 400 (headlines, questions, wordmark), Inter 400/500 (body, controls), IBM Plex Mono 400 (numbers, the rare label). No other family, no bold serif, no uppercase tracked labels.
- Orange only on results, the survivor, and one primary button per screen. No cards, badges, pills, gradients on panels, glows or drop shadows. Groups are separated by space and one hairline.
- At most one small label per graphic; no explanatory sub-lines, unit tags or section counters.
- All motion stops under `prefers-reduced-motion: reduce` and pauses off screen or in a hidden tab. Nothing is hidden waiting for an animation.
- Breakpoints: `640px` and `1024px` only. Controls are at least 44px tall on touch widths. No horizontal scroll at 360px.
- Old source is read from `reviews/old-src/` (and old tests from `reviews/old-tests/`). Port behaviour and wording; do not port class names, `.cross`, or the old tokens.
- Before reporting a task done: `npm run typecheck`, `npm test`, and `VITE_SUPABASE_URL=https://placeholder.supabase.co VITE_SUPABASE_KEY=placeholder npm run build` all pass (lanes A to C: no errors in the lane's own files).

## Review Focus

1. An old link with extra parts (`/?run=abc&utm_source=x#top`) still opens `/run/abc`, and Back does not bounce through the old address. (Task 1 test.)
2. An unknown report slug, lab id or malformed path under a known prefix shows the app's not-found screen, never a blank page. (Task 1 test for `parse`; lanes render `NotFound`.)
3. The goal box works before any script loads (plain GET form to `/start?goal=`), and an empty or under-3-character goal does not start a dig. (Lane A test on the static frame; Task 5 journey.)
4. With reduced motion, the hero and soil canvases draw one still frame and the end-card arcs are complete. (Task 5 journey.)
5. When a screen's code fails to arrive (offline, a deploy in between), the screen says so and offers a reload. (Ported with `screen-code.ts`; its test moves in Task 1.)

---

### Task 1: New skeleton (restructure, tokens, router, UI kit)

**Files:**
- Copy (not tracked): `src/` to `reviews/old-src/`, `tests/web/`, `tests/layout.test.ts`, `tests/learned.test.ts` to `reviews/old-tests/`, `index.html`, `404.html`, `vite.config.ts` to `reviews/old-root/`
- Move: `index.html`, `404.html`, `public/`, `vite.config.ts` to `apps/web/`; `src/fixtures.ts`, `src/fixture-data.ts`, `src/featured.json` to `packages/fixtures/src/`
- Create: `apps/web/package.json`, `apps/web/tsconfig.json`, `packages/fixtures/package.json`, `apps/web/src/{main.tsx,route.ts,nav.tsx,static.tsx}`, `apps/web/src/styles/{tokens.css,base.css}`, `apps/web/src/ui/{TopBar.tsx,Footer.tsx,Wordmark.tsx,NotFound.tsx,ui.css}`, stub route files (below), `apps/web/src/content/{study.ts,specimens.ts,study-markdown.ts}` (ported), `apps/web/src/lib/{screen-code.ts,hooks.ts,focus.ts}` (ported)
- Modify: root `package.json`, `tsconfig.json`, `vercel.json`, `.github/workflows/ci.yml` (build env and paths only), `evals/offline.ts`, `tests/evals/offline.test.ts`, `scripts/make-fixture.mjs`, `scripts/make-specimens.mjs`
- Delete: the rest of `src/`, `tests/web/*` (lanes add new ones), `tests/layout.test.ts`, `tests/learned.test.ts`, `scripts/lint-tokens.mjs`, `scripts/scope-home-css.mjs`, dependency `d3-hierarchy`
- Test: `tests/web/route.test.ts`, `tests/web/tokens.test.ts`, `tests/web/screen-code.test.ts` (ported)

**Interfaces (produces):**

```ts
// apps/web/src/route.ts  (pure; no DOM access)
export type Route =
  | { name: "home" } | { name: "investigation" } | { name: "reports" }
  | { name: "report"; slug: string }
  | { name: "start"; goal: string } | { name: "request" }
  | { name: "run"; id: string } | { name: "connect" } | { name: "digs" }
  | { name: "lab"; id: string } | { name: "notfound" };
export const REPORT_SLUGS = ["encrypted-math", "scent-trails", "earworms"] as const;
export const LEGACY_PARAMS = ["example", "run", "dig", "ask", "start"] as const;
/** Path patterns the host must send to index.html, in vercel.json's `:name` syntax. */
export const APP_PATHS: readonly string[];
export function parse(pathname: string, search: string): Route;
/** The new address for an old one (query or hash scheme), or null when the address is already new. */
export function legacy(search: string, hash: string): string | null;
export function href(route: Route): string;

// apps/web/src/nav.tsx
export function go(to: string, opts?: { replace?: boolean; state?: unknown }): void; // pushState + notifies useRoute
export function useRoute(): Route;
export function A(props: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }): JSX.Element; // same-origin clicks call go()

// apps/web/src/lib/hooks.ts  (ported from old home/primitives.tsx, unchanged behaviour)
export function usePrefersReducedMotion(): boolean;
export function useInView<T extends Element>(): [React.RefObject<T | null>, boolean];
export function useAwake(): boolean;            // false while the tab is hidden
export function useMedia(query: string): boolean;

// apps/web/src/ui
export function TopBar(props: { primary?: { label: string; href: string } }): JSX.Element; // wordmark, Reports, Connect, one primary
export function Footer(): JSX.Element;          // one row of links and the alpha sentence
export function Wordmark(props: { size?: "bar" | "card" }): JSX.Element;
export function NotFound(props: { what?: string }): JSX.Element;
```

Route stubs, each a named export that renders its name inside `<main className="page">` for now, lazy-loaded from `main.tsx` through `screenCode()`: `routes/Home.tsx` (`Home`), `Investigation.tsx`, `Reports.tsx`, `Report.tsx` (`Report({ slug })`), `Start.tsx` (`Start({ goal })`), `Request.tsx`, `Run.tsx` (`Run({ id })`), `Connect.tsx`, `Digs.tsx`, `Lab.tsx` (`Lab({ id })`). `main.tsx` owns the switch from `Route` to screen, the legacy redirect (`history.replaceState` before first render) and the document title; lanes never edit it.

`base.css` class kit (lanes use these and add only screen-specific rules): `.page` (centred column, `--w-page`), `.read` (reading column, `--w-read`), `.display`, `.statement` (a homepage serif line almost as large as the headline), `.title`, `.lead`, `.serif`, `.muted`, `.mono`, `.rule` (one hairline), `.rows` (label/value rows divided by hairlines), `.btn` (the orange primary), `.btn-quiet` (hairline button), `.link` (text link with a trailing arrow), `.field` (hairline input), `.stack-1`…`.stack-6` (vertical rhythm), `.sr` (screen-reader only), `:focus-visible` ring in `--text`.

`tokens.css` adds to the palette: `--font-serif`, `--font-sans`, `--font-mono`; `--fs-wordmark: clamp(2.25rem, 6.1vw, 5.5rem)`, `--fs-display: clamp(2.5rem, 4.75vw, 4.25rem)`, `--fs-statement: clamp(2rem, 4vw, 3.625rem)`, `--fs-title: clamp(1.75rem, 3vw, 2.5rem)`, `--fs-lead: clamp(1.125rem, 1.8vw, 1.625rem)`, `--fs-lg: 1.25rem`, `--fs-md: 1rem`, `--fs-sm: 0.875rem`, `--fs-xs: 0.8125rem` (the wordmark, statement and lead sizes were added while matching the film); `--s-1…--s-8: 4 8 16 24 40 64 104 168px`; `--r: 4px`; `--ease: cubic-bezier(.2,.7,.2,1)`; `--t-fast: 150ms`, `--t: 400ms`, `--t-slow: 1200ms`; `--w-page: 1312px`, `--w-read: 680px`.

- [ ] **Step 1: Copy the reference trees** into `reviews/` as listed. Check `git status` shows nothing new (the folder is ignored).
- [ ] **Step 2: Write `tests/web/route.test.ts`** with these assertions:

```ts
import { parse, legacy, href, APP_PATHS } from "../../apps/web/src/route.ts";
eq(parse("/", ""), { name: "home" });
eq(parse("/run/abc-123", ""), { name: "run", id: "abc-123" });
eq(parse("/reports/encrypted-math", ""), { name: "report", slug: "encrypted-math" });
eq(parse("/reports/nope", ""), { name: "notfound" });
eq(parse("/start", "?goal=Why%20do%20cats%20purr"), { name: "start", goal: "Why do cats purr" });
eq(parse("/start/request", ""), { name: "request" });
eq(parse("/lab/7", ""), { name: "lab", id: "7" });
eq(parse("/run/", ""), { name: "notfound" });
eq(parse("/run/a/b", ""), { name: "notfound" });
eq(parse("/connect/", ""), { name: "connect" });           // one trailing slash is forgiven
eq(legacy("?run=abc&utm_source=x", "#top"), "/run/abc");
eq(legacy("?example=scent-trails", ""), "/reports/scent-trails");
eq(legacy("?start=ant%20trails", ""), "/start?goal=ant%20trails");
eq(legacy("?ask=1", ""), "/start/request");
eq(legacy("?dig=42", ""), "/lab/42");
eq(legacy("", "#connect-cursor"), "/connect#cursor");
eq(legacy("", "#example-curl"), "/connect#example-curl");
eq(legacy("", "#replay"), "/investigation");
eq(legacy("", "#get-title"), "/reports");
eq(legacy("", "#digs"), "/digs");
eq(legacy("", ""), null);
eq(legacy("?goal=x", "#cursor"), null);                    // new-scheme addresses are left alone
for (const r of [{ name: "run", id: "a" }, { name: "report", slug: "earworms" }, { name: "lab", id: "9" }] as const) eq(parse(href(r), ""), r);
// vercel.json rewrites exactly the app paths, and never has a catch-all
const rewrites = JSON.parse(read("vercel.json")).rewrites.map((r) => r.source);
for (const p of APP_PATHS) ok(rewrites.includes(p));
ok(!rewrites.some((s) => s === "/(.*)" || s === "/:path*"));
```

- [ ] **Step 3: Run `npm test`**; expect the new file to fail on the missing module.
- [ ] **Step 4: Move and create the files.** Root `package.json`: workspaces `["packages/*", "apps/*"]`; scripts `dev`, `build`, `preview`, `typecheck` become `npm run <name> -w @rabbithole/web`; `test` unchanged. Front-end dependencies (react, react-dom, @supabase/supabase-js, vite, @vitejs/plugin-react, @types/react*) move to `apps/web/package.json`; run `npm install` once to refresh the lock. `vercel.json`: add `"buildCommand": "npm run build"`, `"outputDirectory": "apps/web/dist"` and one rewrite per `APP_PATHS` entry to `/index.html`, keeping the `/api` rewrite and headers. `index.html`: fonts link for Lora 400, Inter 400;500 and IBM Plex Mono 400; `theme-color` `#111111`; entry `/src/main.tsx`.
- [ ] **Step 5: `vite.config.ts`.** Keep the `staticFrame` plugin's mechanics. Its inline head script marks `data-screen` when `location.pathname !== "/"`, when any `LEGACY_PARAMS` name is in the query, or when the hash is one `legacy()` would redirect. Required marks in the frame: `id="hero-title"`, `class="lead"`, `id="investigation"`. Chunk groups: `style` (all CSS except the 404 page's), `base` (react, `ui/`, `nav`, `route`).
- [ ] **Step 6: Write `tests/web/tokens.test.ts`**: every `.css` and `.tsx` file under `apps/web/src` except `styles/tokens.css` contains no `#rgb`/`#rrggbb` literal, no `rgb(`/`hsl(` with numeric arguments, and no `font-family` other than `var(--font-…)`; `tokens.css` declares each palette token with exactly the values in Global Constraints.
- [ ] **Step 7: Port `screen-code.ts` and its test**, the hooks, `focus.ts`, `study.ts`, `study-markdown.ts`, and `specimens.ts` narrowed to the `ckks` and `earworms` entries (update `scripts/make-specimens.mjs` to write only those to the new path; update `make-fixture.mjs`, `evals/offline.ts` and `tests/evals/offline.test.ts` for `packages/fixtures`).
- [ ] **Step 8: Build the UI kit and stubs.** `TopBar`: the serif wordmark at left linking home; "Reports", "Connect" as quiet text links; the primary button defaults to `{ label: "Start a dig", href: "/#goal" }`. Under 640px the two text links collapse into the footer and the bar keeps wordmark and primary. `Footer`: Reports, Connect, Your digs, API reference (`/api/openapi.json`), and the sentence "Rabbithole is in alpha. The lab reads titles and abstracts, not full papers, and AI review is not proof."
- [ ] **Step 9: Verify.** `npm run typecheck`, `npm test`, and the placeholder build all pass; `npm run dev -w @rabbithole/web` serves `/`, `/connect`, `/run/x` as stubs and `/?run=x` lands on `/run/x`.
- [ ] **Step 10: Commit** in two commits: "repo: move the front end to apps/web and fixtures to packages/fixtures", then "web: tokens, router and shared UI for the film look".

### Task 2 (Lane A): Homepage and the kept animations

**Files (owned):** `apps/web/src/motion/{Burrow.tsx,Drift.tsx,Ground.tsx,motion.css}`, `apps/web/src/home/{Hero.tsx,Ask.tsx,Investigation.tsx,Constellation.tsx,Clients.tsx,EndCard.tsx}`, `apps/web/src/routes/Home.tsx`, `apps/web/src/styles/home.css`, `apps/web/src/content/copy.home.ts`, `apps/web/src/static.tsx`, `apps/web/src/assets/clients/*`, `tests/web/delivery.test.ts`, `tests/web/home-facts.test.ts`

**Interfaces:** consumes Task 1's `ui/`, `nav`, hooks, `content/study.ts` (`ENCRYPTED`, `totalHours`, `reviewOf`). Produces `Home()` and `frame(): string` in `static.tsx`.

- [ ] **Step 1: Port `Burrow`, `Drift`, `Ground`** from `reviews/old-src/home/`. Token mapping: `--ink`→`--text`, `--hair`→`--line-1`, `--hair-strong`→`--line-2`, `--carrot`→`--accent`, `--card`→`--lift`, `--mono`→`--font-mono`, `--white`→`--text`. Keep every behaviour (avoiding text boxes, pointer lift, pause off screen, reduced motion). Tune alphas so the grid reads as faint construction lines on `#111`, about as strong as the lines in `reviews/film-ref/t_10.0.jpg`.
- [ ] **Step 2: Write `tests/web/home-facts.test.ts`**: the strings the Investigation section shows are computed from the study, not typed: `String(ENCRYPTED.sources) === "61"`, runs `3`, hours "19 to 20", result `"≥ 0.5 bit"`, measure `"Median precision gain"`, ideas `2` and survivors `1` from `reviewOf(ENCRYPTED)`; and `copy.home.ts` contains none of the hedge words in Global Constraints.
- [ ] **Step 3: Build the four sections** per the spec's "The homepage".
  - Hero: `<h1 id="hero-title" class="display">Give your agent a research lab.</h1>`, `<p class="lead">` with today's lead, the goal box as `<form id="goal" action="/start" method="get">` with `<input name="goal" minlength="3" required>` and the orange arrow button (the page's one primary), and under it one quiet link "I already have a precise question" to `/start/request`. `Burrow` behind.
  - Investigation (`id="investigation"`): a screen-reader-only heading "One investigation"; the study's question as a `.statement`; three fact lines; the result in `--accent` with its measure beside it in `--muted`; links "See the whole investigation" (`/investigation`) and "Open the report" (`/reports/encrypted-math`). `Constellation` at right (below on phones): an SVG with one centre dot in `--text`, 61 small dots in `--dot` at seeded positions on three faint rings, two larger idea dots, the struck-down one in `--line-3`, the survivor in `--accent` joined to the centre by one line. A slow drift (each dot within 2px, period over 6s). No text in the figure; it carries `role="img"` and an `aria-label` that states the same facts.
  - Clients: the heading "Works in your agent." as a `.statement`, the five names with their marks drawn in `--text` (single colour), each linking `/connect#<app>`, and "Connect your agent" as a `.link`.
  - EndCard: the film's end card (`reviews/film-ref/t_25.5.jpg`): `Wordmark size="card"` centred between two arcs, a hairline running to both edges, "Accelerating scientific discovery." in Inter `--muted` beneath. The arcs are one SVG path each in `--accent`, drawn once with `stroke-dashoffset` when first in view and complete without script. `Ground` behind at low opacity. Then `Footer`.
- [ ] **Step 4: `static.tsx`** renders `Home` to markup for the build, as the old one did.
- [ ] **Step 5: Write `tests/web/delivery.test.ts`** (rewrite of the old one in `reviews/old-tests/`): head title and descriptions equal `copy.home.ts`; `theme-color` is `#111111`; the built `dist/index.html`, when present, holds `id="hero-title"`, `class="lead"`, `id="investigation"` and a `<form` with `action="/start"`; exactly one app stylesheet; `404.html`, `robots.txt`, `sitemap.xml` exist and the sitemap lists `/`, `/investigation`, `/reports`, the three report addresses and `/connect`; `vercel.json` keeps the four security headers.
- [ ] **Step 6: Verify** in a browser at 1440, 1024 and 390 wide, and with reduced motion. Report without committing (the coordinator commits the lane's files).

### Task 3 (Lane B): Product screens

**Files (owned):** `apps/web/src/api/{supabase.ts,client.ts,runlogic.ts,agentConnection.ts}`, `apps/web/src/routes/{Start.tsx,Request.tsx,Run.tsx,Connect.tsx,Digs.tsx,Lab.tsx}`, `apps/web/src/styles/{start.css,run.css,connect.css,digs.css}`, `apps/web/src/content/copy.app.ts`, `tests/web/{runlogic,launch,agent-connection}.test.ts` (ported from `reviews/old-tests/`)

**Interfaces:** consumes Task 1. Produces the six route components with the props in Task 1, plus `export function RunView(props)` in `routes/Run.tsx` with the same props the old `RunPage` took, so Lane C can show the earworm sample from fixtures.

- [ ] **Step 1: Port the logic unchanged**: `data.ts` to `api/supabase.ts` keeping only `supabase`, `ensureUser`, `narrow`, `prepare`, `loadMine`, `loadRun`, `loadNodes`, `checkName`, `failName` and their types (drop realtime, `nudge`, `openLab`, `countPapers`); `api.ts` to `api/client.ts`; `runlogic.ts`; `agentConnection.ts`. Port their three tests and make them pass.
- [ ] **Step 2: Start and Request.** `Start({ goal })` runs the guided start for `goal` (under 3 characters: show the goal field again, start nothing). When the question is ready it calls `go("/start/request", { replace: true, state: draft })`, so the card replaces the guide's history entry and Back from the card skips the guide. `Request` reads its draft from `history.state`; with none, it shows the "write the request myself" form, prefilled from a `{ question }` state when the homepage's precise-question link put one there (never from the address). Creating a run calls `go("/run/" + id)`. Keep every validation message and the failed-request path.
- [ ] **Step 3: Run.** Port `RunPage` behaviour whole (polling, the four separate facts, limitations, Markdown download, the launch step, cancel). Restyle: serif question as the title, facts as `.rows`, candidates as plain sections divided by hairlines with the verdict as a word, the survivor's name in `--accent`. `?run=fixture*` ids keep working in dev or with `VITE_RH_FIXTURES=1`, reading `packages/fixtures`.
- [ ] **Step 4: Connect.** Port `Connect` (app picker, per-app steps, key creation and listing, the connection test) and the curl / SDK / MCP example tabs from old `home/Agents.tsx` (ids `example-curl`, `example-sdk`, `example-mcp` kept). `location.hash` `#<app>` opens that app. Four FAQ entries from old `Faq`/`copy.ts`, as plain question and answer, chosen for people connecting an agent. Section "Are you an AI agent?" from old Agents is kept as two lines linking `/llms.txt` and the API reference.
- [ ] **Step 5: Digs and Lab.** `Digs`: runs from `api.listRuns` linking `/run/<id>`, then earlier labs from `loadMine()` linking `/lab/<id>`; the empty state is one sentence and the primary button. `Lab({ id })`: the lab's question, status in words (the old `STATUS` map) and each node's finding as rows; not found renders `NotFound`.
- [ ] **Step 6: Verify** each screen at 1440 and 390 wide with keyboard only, a failed request (block the API host), and a fixture run in dev. Report without committing.

### Task 4 (Lane C): Document screens

**Files (owned):** `apps/web/src/routes/{Investigation.tsx,Reports.tsx,Report.tsx}`, `apps/web/src/docs/*` (parts of a report), `apps/web/src/styles/docs.css`, `apps/web/src/content/copy.docs.ts`, `tests/web/{study,study-markdown}.test.ts` (ported)

**Interfaces:** consumes Task 1 and `RunView` from Lane B (import it lazily; until it exists, the earworm slug may render a stub).

- [ ] **Step 1: Port the study tests** (`study.test.ts` and the Markdown test from `reviews/old-tests/`) against `content/`.
- [ ] **Step 2: Investigation.** The featured study's seven steps (old `Stage.tsx` and `copy.ts`) as one page in `.read`: a serif title, then each step as a numbered serif heading with a few plain lines beneath. No player, no chat chrome, no bands. The result is the only orange. Ends with links to the report and `/connect`.
- [ ] **Step 3: Reports.** Three entries: the question in serif, one `--muted` line (field, outcome in words), linking `/reports/<slug>`.
- [ ] **Step 4: Report.** Port `StudyReport` for `encrypted-math` and `scent-trails` with its Markdown download and its careful review wording; `earworms` renders Lane B's `RunView` from fixtures as `PublicExample` did. Restyle as a document: `.read` column, a contents list as plain links, sections divided by hairlines, checks as `.rows` with the verdict as a word. Sets the document title as the old `studyTitle` did.
- [ ] **Step 5: Verify** at 1440 and 390 wide; download the Markdown and compare it with the old site's download for `encrypted-math`: identical except for addresses (`/?example=<slug>` became `/reports/<slug>`). Report without committing.

### Task 5: Journeys, share image and icons, 404, documents

**Files:** `scripts/check-browser.py`, `scripts/browser_*.py`, `scripts/brand-assets.mjs`, `scripts/og.html`, `apps/web/404.html`, `apps/web/src/styles/notfound.css`, `apps/web/public/{og.png,icon.svg,favicon.ico,apple-touch-icon.png,sitemap.xml,llms.txt}`, `AGENTS.md`, `CLAUDE.md`, `docs/brand.md`, `README.md`, `.github/workflows/ci.yml`

- [ ] **Step 1: Local server.** `check-browser.py` serves `apps/web/dist`, rewrites each `APP_PATHS` pattern to `index.html`, and answers anything else that is not a file with `404.html` and status 404. The traffic fence allows those paths.
- [ ] **Step 2: Rewrite the journeys** to cover, each as its own function: the static frame with scripts blocked (headline, lead, goal form present); goal typed on the homepage reaching `/start?goal=…` and then the request card; an empty goal starting nothing; `/connect` choosing an app and creating a key against the faked API; the three code examples; `/reports/encrypted-math` and its download; `/run/<id>` fed by faked API routes; each `legacy()` address in the route test landing on its new address with one history entry; an unknown path giving status 404 and an unknown report slug giving the in-app not-found; reduced motion (canvases still, arcs complete); 390px wide with no horizontal scroll on `/`, `/connect` and a report.
- [ ] **Step 3: 404 page** restyled from tokens (its own small stylesheet), its button linking `/reports/encrypted-math`.
- [ ] **Step 4: Share image and icons.** `og.html`: the end card on `#111` at 1200×630. `icon.svg`: an orange dot (`#e5763b`) on `#111`. `brand-assets.mjs` renders `og.png`, `apple-touch-icon.png` and `favicon.ico` (32px PNG wrapped as ICO) from them. Update the `og:image:alt` text to describe the new image.
- [ ] **Step 5: Documents.** `AGENTS.md`: replace the two "settled" bullets on the soil-and-rabbits look and on `.cross` with: "The look follows the launch film: one dark page, one serif voice, one orange accent, very few words (`docs/brand.md`). No cards, badges or explanatory micro-labels." and "The front end lives in `apps/web`; colours and font families appear only in `styles/tokens.css` (a test enforces it)." Leave every other bullet as it is. Rewrite `CLAUDE.md`'s front-end section and `docs/brand.md` (short) from the spec; fix paths in `README.md`.
- [ ] **Step 6: Verify** the whole CI sequence locally in order, then commit in three commits (journeys, brand assets and 404, documents).

### Task 6: Whole-branch review

- [ ] Fresh reviewer reads the spec, this plan and `git diff main...HEAD`, and checks: every spec goal has code; the Review Focus items hold; no honesty rule is broken in any copy file; nothing under the non-goal paths changed except import paths.
- [ ] Coordinator walks every route in a browser at desktop and phone widths against the film frames and fixes what the review and the walk find.
