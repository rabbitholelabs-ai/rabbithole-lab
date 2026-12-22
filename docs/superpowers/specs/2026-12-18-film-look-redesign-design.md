# Front-end redesign in the film's look, and repo restructure

Date: 2026-12-18. Owner decision: approved in conversation ("Run with it"). Branch: `redesign/film-look`.

## Intent

The owner finds the current site cluttered and, apart from the homepage background animations, does not like it.
The launch film (`film-v8`, "The Freedom to Experiment") carries the signals the site should carry: near-black,
one serif voice, one orange accent, thin construction lines, a lot of empty space, very few words.
The site is rebuilt to match, and the repository is reorganised so the front end is one clearly bounded thing.

Today's homepage is about 13 screens tall, 1,700 words, 10 sections and four typefaces on cream. The film says its
piece in about 20 words. Most of the clutter is volume, so most of this design is deciding what leaves the homepage.

## Goals

- A homepage of four sections, about three screens on a desktop, that a visitor can take in without scrolling far.
- One visual system shared by every screen: the film's palette and typefaces, about 30 design tokens.
- The homepage background animations kept, recoloured for the dark page.
- Every working product path still works: start a dig, the request card, the run page, connecting an agent and
  making keys, "Your digs", downloading a report as Markdown.
- Links already handed out keep working (`/?run=<id>` from the API and MCP server, `/?example=<slug>`).
- The front end lives in `apps/web/`; nothing outside it imports from it except its tests and scripts (the journeys
  and `scripts/make-specimens.mjs` read it).

## Non-goals

- No change to the research API, the contracts, the SDK, the MCP server, migrations or Edge Functions.
- No change to the product's claims or the recorded studies' facts.
- No new framework. It stays Vite, React and TypeScript with hand-written CSS.
- The film is shown in one place, `/about`, under the lead, at the owner's request (2026-12-19): a web-sized copy (`apps/web/public/film.mp4`, about 7 MB) that plays only when asked and loads nothing but its poster until then. It is not on the homepage. Clearing its footage is the owner's call.
- No light theme.

## Anti-goals

- A generic dark dashboard: boxed cards, badges, status pills, section counters, glows, gradients on panels.
- Small mono text that explains each part of a graphic. The owner called this "slop" on the film.
- A redesign that quietly drops a working path or breaks a link an agent already printed.
- Hedging labels or invented measurements (the existing honesty rules stay; see Constraints).

## Constraints

- Every push to `main` deploys. Work stays on the branch and lands by pull request.
- CI must pass: typecheck, `npm test`, build, the Playwright journeys, the packaged SDK/MCP check, evals, Deno check.
- The honesty rules in `AGENTS.md` stay: present tense, no "preview/simulated/coming" labels, every measurement
  from a recorded study, "passed" never called proven, four separate facts per run.
- The homepage at rest renders without a browser (the build draws it into `index.html`).
- All motion stops under reduced motion and pauses off screen or in a hidden tab.
- The Vercel project builds from the repo root. `vercel.json` stays at the root and names the new output
  directory, so no dashboard setting has to change.

## Approaches considered

1. **Reskin in place.** Swap the tokens to dark, trim sections, leave the files where they are. Cheapest, but the
   141 tokens, the `.cross` scoping, the per-section stylesheets and the 10-section structure all survive, and the
   owner dislikes the structure as much as the colours.
2. **Rebuild alongside, then swap (chosen).** Build the new front end in `apps/web/`, port only what is kept
   (the animations, the API and run logic, the recorded content), then delete the old `src/`. The new code never
   has to live with the old conventions, and the diff reads as "old out, new in".
3. **Move to a site framework (Astro or Next).** Real routes and prerendering for free, but it changes the deploy,
   the build checks and the test harness at the same time as the look, for a site with six screens.

Chosen: 2. It is the only one that removes the clutter in the code as well as on the page, without also changing
the platform.

## The look

Taken from the film's own theme file.

| Token | Value | Use |
|---|---|---|
| `--bg` | `#111111` | page |
| `--lift` | `#1c1b1a` | the hero grid's pointer lift |
| `--text` | `#f6f4ef` | serif type, body, construction lines at low alpha |
| `--muted` | `#86817d` | secondary text, mono labels |
| `--line-1` `--line-2` `--line-3` | `#313131` `#454241` `#55504c` | hairlines, from faintest to strongest |
| `--line-4` | `#6f6a65` | a control's edge: fields, selects, check boxes, quiet buttons (3:1 on the page) |
| `--accent` | `#e5763b` | results, the one primary button, the survivor |
| `--dot` | `#de8a5a` | terracotta dots |
| `--coral` | `#ea856b` | errors and "fell short" |
| `--rib-top` `--rib-end` | `#e89556` `#df6267` | the end card's ribbons, which run from `--rib-top` through `--accent` to `--rib-end` |

- **Type.** Lora 400 for headlines, questions and the wordmark. Inter 400/500 for body and controls. IBM Plex Mono
  400 for numbers in tables and the rare label. Two display sizes, a statement and a title, a lead, four text sizes.
- **Colour discipline.** Orange appears on results, on the survivor and on the one primary button per screen.
  Nothing else is coloured. State is carried by words and weight, not by pills.
- **Surfaces.** No cards. Groups are separated by space and a single hairline. Inputs are a box on the page
  colour, edged in `--line-4`. Radius is small (4px) and used only on controls.
- **Words.** Headline words and at most one small label per graphic. No section counters, no "ALPHA" badge
  (the alpha sentence stays in the footer), no explanatory sub-lines under graphics.
- **Brand.** The serif wordmark replaces the orange rabbit logo. The rabbit lives on as a pixel figure inside
  the hero animation. Favicon: an orange dot on `#111`. Share image: the end card.
- **Motion.** Slow and sparse. Easing and three durations as tokens. No scroll-triggered entrances that hide
  content; the end card's two ribbons are complete in the static frame, and their tips creep once when first seen.

## The homepage

```
Rabbithole                         About   Reports   Talk to us   ( Sign in )

              Give your agent a research lab.
     Give your AI the freedom to pursue your next breakthrough
              [ |                                          → ]
              Connect your agent
   · · · the hero animation: grid, pixel figures, tunnels, soil along the bottom · · ·
   · · · the ground mirrored under the hero's edge, fading out · · ·

   Plug-and-play swarm intelligence.
   Built around your question.

            ◉ agent                      │ Many questions. One to chase.
           /|\                           │ Rabbithole turns ideas into questions. Questions into …
          / | \    (a search grows from   │
        o/  |  \o   the agent; most       │ The work changes. So does your team.
        /\  o  /\   branches end in a     │ Learn. Adapt. Repeat. Until completion.
       o  ●    o  o  cap, one finds, and  │
                     its path back turns  │ Start it once. Leave the rest to us.
                     orange)              │ Hours of research. Results straight back to your agent.

   Plugs into the agent you already use.
   Claude   ChatGPT   Cursor   Gemini CLI   Any MCP app
   Connect your agent →

            ───────◠  Rabbithole  ◡───────
            Accelerating scientific discovery.
   About · Reports · Connect your agent · Your digs · Talk to us · Sign in · API reference    Rabbithole is in alpha.
```

0. **The bar.** The same on every screen: the wordmark home, then About (`/about`), Reports and Talk to us (`/talk`)
   as quiet links, and "Sign in" (`/sign-in`) as the bar's hairline button, never orange, so each screen keeps its
   one primary; each is marked current on its own screen. There is no "Start a dig" in the bar and no "Connect":
   the connect page is always named in full, "Connect your agent" (the footer, the homepage). On phones the bar
   keeps the wordmark and the button; the links are in the footer, whose row is About, Reports, Connect your
   agent, Your digs, Talk to us, Sign in, API reference. The static `404.html` draws the same bar.
1. **Hero.** The existing headline in Lora and the owner's lead, "Give your AI the freedom to experiment and
   discover your next breakthrough." (the one place the site says "breakthrough": AGENTS.md). The goal box stands
   blank: no visible label (its name, "What is your goal?", is for screen readers) and no placeholder text, but a
   drawn caret blinking at its start while it is empty and not focused (CSS only; steady under reduced motion and
   off screen; hidden once the box is focused or holds text). Under it the quiet link "Connect your agent", a real
   anchor to `#your-agent` (the agents section): a smooth scroll where motion is allowed, one jump otherwise, and
   the keyboard on that section's heading. The request card is reached from the guided start's "Write the request
   myself". The hero animation (`Burrow`) behind it. One primary button (the goal box's arrow). The soil runs along
   the whole bottom, banked up either side of the goal box and dipping low beneath it; no line closes the hero, the
   ground is mirrored under its edge (a little stronger since the owner's fourth round) and fades out. When the
   pointer comes over the goal box or it takes focus, one thin orange line (1.5px, `--accent`) slips out from
   under the middle of the row, runs along its underside both ways a few pixels outside it and curls up its two
   ends on the row's own corner radius, fading to nothing before the top corners (700ms, the site's easing); the
   soil beneath brightens a little as it passes. It holds while the pointer stays or the box has focus and retreats
   the way it came in 400ms. Under reduced motion it is simply present while the box has focus. The box itself
   takes no focus ring and no brighter border: holding the caret, only its bottom edge warms to the accent.
2. **The research lab.** The owner moved the study off the homepage (it lives in Reports and on
   `/investigation`); this section says what the lab is, a team of agents that remakes itself and goes one level
   deeper with every result, with no example, no result and no link. The `h2` reads "Plug-and-play swarm intelligence.
   Built around your question." with each sentence on its own line. Three statements in a list, each a serif `h3` and one
   plain sentence or two, joined by one hairline down their left with a small dot at each: "Many questions. One
   to chase." / "The work changes. So does your team." / "Start it once. Leave the rest to us." Under the first,
   one quiet line of names in the mono face, a list: what the lab reads (OpenAlex · arXiv · Crossref · PubMed ·
   DataCite), all real and connected. (A second line under the third, of interfaces, was removed by the owner.) From 1024px
   up the heading runs across the top (at statement size its second line is wider than any right-hand column), the
   figure (560px wide at 1440) stands under it on the left, its left edge on the column's, and the statements sit on
   the right, centred against it; narrower, heading, figure (440px from 640px, at most 320px under it), statements.
   The figure (`LabFigure`, drawn by the pure `home/lab/forms.ts`, `scene.ts` and `render.ts`, a port of the art
   director's discovery figure, `reviews/figure-spec/fractal/`) is a search that grows from your agent (the dot with
   its ring and the one label "agent"): branches grow outward, each growing branch led by an orange dot; most end
   in a small hollow cap and cool to grey; one finds the answer, the result runs back up its path to the agent, and
   that path turns orange and holds before the figure clears. Six growth forms (Umbel, Lattice, Fan, Fountain, Bloom,
   Delta) play from a shuffled bag, never the same twice running, each on curated seeds (16 to 22.5 s a run). A run is accepted only inside per-form quality bands (it fills the slot and hangs balanced, shows several scales of its motif and real depth, never lulls, and keeps its winning path clear, with no thicket, knot or storm of closings), so no boring and no overloaded figure plays. Its three phases (the search spreading, the branches ending and narrowing to one, the answer returning) light
   the three statements in turn. Nothing follows the pointer. The build draws one fixed run at its hold as inline SVG; that still is what shows without script and under reduced motion, with no
   statement lit. On the client a canvas takes over, paused off screen and in a hidden tab. No control, readout,
   form name, seed or debug text ships: the review hook (`window.__lab`, `data-form`) exists only in development
   builds. No number anywhere in the section.
3. **Plugs into the agent you already use.** The heading is a serif statement. Five agents with their marks in
   one row (Claude, ChatGPT, Cursor, Gemini CLI, Any MCP app), each opening its own setup or status on
   `/connect#<id>`, and one link to the connect page. GitHub Copilot stays on the connect page's picker but leaves
   this row at the owner's request.

**Designed, not built or connected.** Every such part is listed in [`docs/placeholders.md`](../../placeholders.md):
the sign-in screen (it saves an email to the access list; authentication is later work), the About page (template text), Talk to
us (a placeholder address, `CONTACT_EMAIL`), and ChatGPT in the agents row (its OAuth connection is later work;
`/connect#chatgpt` says so plainly).
4. **End card and footer.** The film's end card drawn live: the wordmark between two ribbons that run from
   `--rib-top` through `--accent` to `--rib-end`, and the line "Accelerating scientific discovery." Each ribbon's
   free end tapers to a hairline over its last 88 units (the film cuts it square; at the page's size the cut read as
   unfinished), and the end creeps its last 11 degrees once, taper and all, when the card is first seen. The monospace soil texture (`Ground`) sits behind it at low opacity. Below, one row of
   links and the one-sentence note "Rabbithole is in alpha." (the owner dropped its second sentence; the same
   facts stay where the product screens and reports state them).

Everything else on today's homepage leaves it: the seven-step replay, the recorded-digs viewer, the experiment
section, the agents chat and investigations tabs, Scent Trails, the record and notebook, the FAQ.

## The other screens

| Address | What it is | Source today |
|---|---|---|
| `/` | Homepage | `Home.tsx` |
| `/investigation` | The featured study's seven steps as one quiet page, read top to bottom. No player. | `Stage.tsx` |
| `/library` | The Technical Library (2026-12-20; was `/reports`). The newest listed post leads the page (kind and field in mono, the question in the large serif, the result as the one orange, the counts in one mono line, one way in); older posts hang below it as rows. One thin line, the film's, enters from the left edge, turns down beside the posts and ends in a dot at the newest one's result; it draws itself once on arrival (about a second) and is simply there under reduced motion. No dates, no bylines, no filters. One post is listed (`encrypted-math`). | `Reports`, `content/library.ts` |
| `/library/<slug>` | A post (`encrypted-math`, `scent-trails`, `earworms`; the last two unlisted). A study's report as a document: "Technical Library / Study · field", the question, the result, the counts in one line; parts titled without numbers; from 1024px the contents stand at the right and mark the part in view, below 1024px they are not drawn; at the end "Check it yourself" (the Markdown download, the review, the run history), the next listed post when there is one, and "Talk to us". The earworm sample is the run page in sample mode. | `StudyReport`, `PublicExample` |
| `/start?goal=<text>` | Guided start. The homepage goal box is a plain form that submits here, so it works before any script loads. | `Start` |
| `/start/request` | The request card. Its draft rides in `history.state`, as today, so Back and reload land on the right step. The guided start opens it in place of its own history entry, so Back from the card skips the guide. A `{ question }` entry in `history.state` still fills the empty card, never the address (it would land in host logs and the browser's history list). | `Request` |
| `/run/<id>` | The run page | `RunPage` |
| `/connect` | Connect an agent: seven apps (`/connect#<app>` opens that app's steps), keys, the connection test, four example tabs (prompt, MCP, SDK, curl; `#example-prompt`, `#example-mcp`, `#example-sdk`, `#example-curl`), and four FAQ entries | `Connect`, `Agents`, `Faq` |
| `/digs` | "Your digs": runs from the research API, then any earlier labs | `Runs`, `loadMine` |
| `/lab/<id>` | An earlier lab as a plain read-only record: its question, status and findings as rows | replaces the lab view |
| `/sign-in` | "Join the lab" with a small α mark, a lead, one email field and "Request access". The email is saved to a private list (2026-12-22, `access_requests`) and the form gives way to "You’re on the list. We’ll write to you when there’s a place."; a refused or failed request keeps the address and says what to do. It promises no link and no account until they exist. No guest link (removed by the owner). The bar's button to it reads "Request lab access". Accounts are still to come. | new, accounts a placeholder |
| `/about` | "About Rabbithole": a lead, then What we do (the founder's definition), (How it works was removed by the owner on 2026-12-21) and Talk to us. A template: nothing about the company until its own words exist. | new, placeholder |
| `/talk` | "Talk to us": one line and the address (`CONTACT_EMAIL`, a placeholder until there is a mailbox). | new, placeholder |
| anything else | The static 404 page, restyled | `404.html` |

- Old addresses redirect in the browser, keeping the history clean: `/?run=<id>` to `/run/<id>`,
  `/?example=<slug>` to `/library/<slug>`, `/?start=<topic>` to `/start?goal=<topic>`, `/?ask=1` to
  `/start/request`, `/?dig=<id>` to `/lab/<id>`, and the old hash anchors to their new pages (`#connect` and
  `#agents` to `/connect`, `#connect-<app>` to `/connect#<app>`, `#example-*` to `/connect#example-*`,
  `#replay` to `/investigation`, `#digs` to `/digs`, `#record` and `#get-title` to `/library`).
- `/reports` and `/reports/<slug>` moved to `/library` and `/library/<slug>`: the host answers each with a permanent
  redirect (vercel.json `redirects`), and the app moves them in place too (`moved()` in `route.ts`). A study's record
  (what went back to the agent, and its Markdown copy) keeps naming `/reports/<slug>`, which still leads to the post.
- `/run/<id>`, `/library/<slug>` and `/lab/<id>` always arrive as the app (status 200). An unknown report shows
  "This page does not exist.", the static 404 page's words; an unknown lab shows "This lab does not exist.". A run
  page never says whether a run exists: one this browser cannot read shows the old site's private-dig words
  ("This dig is private to the account that started it."), whether or not it exists. By design.
- A trailing slash is dropped by the host (`vercel.json` `trailingSlash: false`, a 308), so `/connect/` opens
  `/connect`; the router forgives one too.
- The API keeps emitting `/?run=<id>`; changing `DEFAULT_WEB_URL` handling is out of scope.
- Inner screens keep their behaviour and their careful wording. They are restyled to the same system: serif
  titles, plain rows with hairlines instead of cards, status in words.
- The legacy lab view (`Hole`, `Spec`, `Telemetry`, `layout`, `learned`, realtime, `nudge`, `d3-hierarchy`) is
  retired. The review found that "Your digs" lists earlier labs and that the lab view's "Copy link" handed out
  `/?dig=<id>` links, so those links keep opening something: `/lab/<id>`, a plain read-only record built from
  `loadRun` and `loadNodes`. The `dig` Edge Function and the `runs`/`nodes` tables are untouched; the guided
  start only uses `narrow` and `prepare`, which create no legacy run. (My call, changed after the review.)
- The recorded-digs viewer is not carried over, but its generated extracts are content the reports depend on:
  the encrypted-math review, its Markdown download, the earworm sample and "2 ideas, 1 survived" all come from
  `specimens.ts`. It moves to `content/` and `scripts/make-specimens.mjs` is narrowed to the entries the site
  uses (`ckks`, `earworms`). (My call.)

## Repository layout

```
apps/web/
  index.html  404.html  vite.config.ts  tsconfig.json  public/
  src/
    main.tsx            entry: which screen, its title, the hand-over from the drawn homepage
    route.ts            what an address names, the old addresses, the app paths (plain TypeScript, tested in node)
    nav.tsx             go(), useRoute() and the link component
    routes/             one file per screen above
    home/               the four homepage sections, the lab figure and its scene
    app/                the product screens' parts: the request card, the run page, Connect
    docs/               the recorded reports and the investigation as documents
    lib/                screen guard, screen-code loading, focus, hooks, file saving, build-time flags
    motion/             Burrow, Drift, Ground and their hooks (palette-agnostic)
    ui/                 TopBar, Footer, Wordmark, NotFound
    api/                the Supabase client, the SDK client, run logic, agent connection
    content/            copy, the recorded studies, report Markdown
    styles/             tokens.css, base.css, then one stylesheet per route
packages/
  contracts/  sdk-typescript/  mcp-server/   (unchanged)
  fixtures/             fixtures.ts, fixture-data.ts, featured.json (moved out of src; evals read them)
supabase/  evals/  tests/  scripts/  docs/   (stay at the root)
```

- Root `package.json` adds `apps/*` to workspaces; root scripts `dev`, `build`, `preview` and `typecheck`
  delegate to `apps/web`, so the commands people and CI already run keep working.
- `vercel.json` stays at the root with `outputDirectory: apps/web/dist` and rewrites that send the known app
  paths to `index.html`; unknown paths still get `404.html` with status 404.
- Routing is a small hand-written path router (no library), replacing the query-parameter scheme.
- The build still draws the homepage into `index.html`, with the simpler rule "the drawn frame is shown only at
  `/` with no legacy query".
- One stylesheet bundle, as today. The `.cross` scoping rule and the 141-token sheet are gone. The token linter
  is replaced by a short check that colours and font families appear only in `tokens.css`.
- Breakpoints: two (`640px`, `1024px`).

## Tests and checks

- **Kept as they are** (logic only, paths updated): run logic, launch, agent connection, example route becomes a
  route/redirect test, plus every non-web test.
- **Rewritten:** delivery (head and meta match the copy, the static frame holds the headline and lead, one
  stylesheet, 404, robots, sitemap, headers, no hedge words), study facts (every number on the investigation page and
  the reports comes from the recorded study), the homepage's words (`home-copy.test.ts`: no hedge word, no number
  or study in the lab section, the agents row's ids are the connect picker's), touch targets (44px on controls).
- **Removed:** design-tokens and brand-tokens as written, home-css-scope, notebook-entry, experiment-caps, and
  tests of the retired lab view.
- **Kept and added:** `brand-assets.test.ts` (the share image, the icons, the 404 page in the app's words, old
  hosts named nowhere), `llms.test.ts` (llms.txt's tools, limits and addresses are the contract's),
  `app-copy.test.ts` (no hedge words on the product screens), `touch-targets.test.ts`, golden copies of the two
  report downloads (`tests/web/golden/`), and `legacy-cases.json`, the old addresses shared by the route test and
  the journeys.
- **Playwright journeys** (`scripts/check-browser.py` and `browser_*.py`, about 1,800 lines, in a CI job of their
  own) are close to a full rewrite: every flow starts from a homepage hash or `/?example=`, and many selectors name today's wording and
  classes. The local server gains the same path rewrites as `vercel.json` and serves `404.html` with status 404
  for the rest; its traffic fence allows the new paths; `DIST` points at `apps/web/dist`. They cover: the static
  frame, goal to request card, connect and create key, the code examples, a report and its download, a run page
  fed by faked API routes (as the existing fakes do, no fixtures flag on the CI build), the 404, each legacy
  redirect, and a phone width.
- `tests/layout.test.ts` and `tests/learned.test.ts` go with the lab view.
- `scripts/brand-assets.mjs` and `scripts/og.html` are redone for the new share image and icons
  (`brand-assets.mjs` drives Chrome over the DevTools protocol, with no package; `favicon.ico` is generated).
  `brand-preview.html` was removed. `scripts/lint-tokens.mjs` and `scripts/scope-home-css.mjs` are removed.
- `public/sitemap.xml`, `public/llms.txt`, `README.md` and the 404 page's button use the new addresses.

## Documents

- `AGENTS.md`: the two "settled" bullets about the warm soil-and-rabbits look and the `.cross` rule are replaced
  by the new look, with this document as the reference. The honesty bullets stay word for word.
- `CLAUDE.md`: the front-end section is rewritten for the new layout.
- `docs/brand.md`: rewritten, short, from "The look" above.
- `README.md`: paths updated.
- Old briefs under `docs/superpowers/` stay as history.

## Left to the builder

- Exact type scale, spacing scale and the lab figure's layout, judged against the film frames.
- How much of each inner screen's markup to simplify while restyling, as long as behaviour and wording hold.
- Whether the short FAQ on `/connect` keeps three or four of today's six questions.
- The order of commits inside each phase, each one reversible.

## Not in this change (noted for later)

- The old host `rabbithole-psi-ten.vercel.app` is still named in `supabase/config.toml`, `DEFAULT_WEB_URL`,
  `docs/api.md` and the pre-launch smoke script.
- `docs/architecture.md` names a `memory_store.ts` that does not exist.
