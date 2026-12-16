# The Notebook Underground: go-to-market front end

Status: approved by the owner on 2026-12-11. This is the creative brief and build plan for the whole team. Read it fully before touching a file.

Update, 13 December 2026: the story, the voice and the rules about what the site may claim are replaced by [`2026-12-13-story-and-polish-brief.md`](2026-12-13-story-and-polish-brief.md). The site now presents the complete product, experiments included, without a preview label. The visual language described here stays.

## Why this exists

The site is a prototype that shows investors what the finished product is. The first Firecrawl-inspired pass (merged as PR #10) borrowed the structure but not the finish: it is static, wordy, shows no working demos and no proof, and its copy undersells the product. This pass brings it to a standard a funded developer-tools company would ship, with Rabbithole's own identity.

## The fantasy we sell

> You bring a curiosity. You leave with an achievement: something new, with your name on it.

It can be a small corner of a small field. What matters is that you pushed human understanding forward and the record says you did. Before, that took a lab, a grant and years. Rabbithole does the three hard parts:

1. **Generates the ideas.** Competing hypotheses for your question.
2. **Strikes down the ones that are already known or do not hold.** Each idea is checked against published work and fixed review criteria. Most die. That is the point.
3. **Launches the experiment** that tests the survivor, on Rabbithole's own compute, for as long as it takes.

A person can do this by hand on the website. An agent can do it through the API, SDK or MCP, a hundred digs at a time, consistently. That scale is the leap.

Emotional register: the quiet thrill of the lab notebook at 2 a.m. Tesla, Curie, Ramanujan, and you. Confident and plain. Never hype, never "revolutionary", never exclamation marks.

### Fixed lines

- Headline: **Put your name on something new.** (carrot on "something new")
- Tagline for titles and share cards: "Rabbithole: put your name on something new"
- The three verbs of the product, always in this order: **generate, strike down, launch.**

### What we may claim

- This is a prototype of the end product. The marketing page presents the full loop, including launched experiments, as the product. The Launch section carries a small `[ PREVIEW ]` label.
- Never state that a specific idea shown on the page is proven or is a confirmed discovery. Ideas shown from real runs "survived review" and come with "how to prove it wrong".
- Aspirational lines are about the visitor ("put your name on something new"), not about a result.
- The run page and report pages (`src/RunPage.tsx`) keep their existing careful wording. Do not change it.

## Creative direction

Firecrawl's world is the web as a grid. Ours is **the lab notebook that goes underground**. The page is one descent: you start at the surface with a question and go down, metre by metre, to the place where an idea either dies or gets your name on it.

- **Paper above, soil below.** Most of the page is warm notebook paper inside one hairline frame. Soil appears as deliberate dark bands (the dig, the launch console, the bottom of the burrow), the way Firecrawl uses its one orange block.
- **Depth, not page numbers.** Section labels read `[ −03 M ] · THE NOTEBOOK`. A depth gauge on the left rail follows the scroll.
- **The rabbit is the cursor of the story.** Three fixed poses: digging (working), asleep (an idea that failed), leaping (one that survived).
- **One accent.** Carrot marks exactly one phrase per heading and the primary action. Leaf green means "survived". Red-orange means "struck down". Sun yellow is a note the lab wrote to itself.
- **Type carries texture.** Soil is drawn in monospace specks. Labels are monospace in square brackets. A handwritten face appears in exactly one place: a name signed in the notebook.

### What we take from Firecrawl, and our twist

| Their move | Ours |
| --- | --- |
| Flickering cell grid and drifting ASCII in the hero | A living cross-section: faint tunnels dig themselves across a cell grid, specks drift |
| `[ 01 / 09 ]` section counter | Depth in metres and a gauge on the rail |
| Use-case list that swaps a live demo | "Pick a curiosity": four real runs; watch ideas get proposed, struck down, one survive |
| Token counter | Kill counter: proposed, struck down, survived, cost, time |
| Auto-advancing tabs with a product mock | The Dig: five steps of a real run in one soil panel |
| Customer quotes and logos | A specimen wall of real surviving ideas; a strip of the indexes we search and the apps we work in |
| Tabbed Prompt / MCP / CLI panels, "Are you an AI agent?" | The same, plus "one agent, a hundred holes" |
| (nothing) | **The notebook entry**: the report as a dated notebook page with "Proposed by ______", where the visitor types their name |

Do not copy Firecrawl's code, images, icons or sentences. Structure and craft only.

## Brand tokens (source of truth: `src/style.css` `:root`)

| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `#f8f5ec` | page |
| `--card` | `#fffdf7` | raised surfaces |
| `--hair` / `--hair-strong` | `#e7e0cd` / `#d3c9b1` | rules, borders |
| `--ink` | `#24170f` | text |
| `--soft` | `#6d5c4c` | secondary text |
| `--label` | `#7a6b59` | monospace labels (4.5:1 on paper) |
| `--carrot` / `--carrot-ink` / `--carrot-soft` | `#f05e1b` / `#a93a05` / `#fde8dc` | accent, accent text on light, tint |
| `--leaf` / `--leaf-ink` / `--leaf-soft` | `#a9d86a` / `#2f4d0c` / `#e3f2c9` | survived |
| `--struck` / `--struck-soft` | `#e2573a` / `#ffe0d6` | struck down |
| `--sun` | `#ffd166` | the lab's own notes |
| `--s0` … `--s6` | `#5f3f2c #523526 #452b1e #382217 #2b1910 #1f120b #140b07` | soil, shallow to deep |
| `--cream` / `--tan` | `#fff6e6` / `#e6d2ba` | text on soil |
| `--rule` | `#ffffff17` | hairlines on soil |

Type: **Bricolage Grotesque** 500–600 for headings (tracking −0.03em, never 800), **Instrument Sans** 400–600 for text, **Geist Mono** 400–500 for labels and code, **Caveat** for the signature only. Buttons on carrot use dark text `#2a1204` (white fails contrast).

Scale: headings 52 / 40 / 28 / 21 px desktop; body 16–17; small 14; labels 12 mono, letter-spacing .06em, uppercase. Radii 8 / 12 / 20. Motion: 150 ms for hovers, 350 ms for reveals, `cubic-bezier(.2,.8,.2,1)`.

The two-tone sentence is the standard sub-heading: a bold ink claim followed by a soft continuation in the same paragraph.

## The page

One framed column, max 1240 px, rails on both sides, a `+` where rails meet rules. Sections in order:

| # | id | Label | Purpose | Owner |
| --- | --- | --- | --- | --- |
| 0 | `top` | (hero) | Headline, sub, two actions, the question box, the living background. Below it the replay window, then a proof strip: indexes searched and apps supported. | director + motion |
| 1 | `why` | `[ −01 M ] · WHY NOW` | Thesis in one two-tone line. "Pick a curiosity" switcher: list on the left, a kill-list demo and counter on the right, driven by real run data. | demo A |
| 2 | `how` | `[ −02 M ] · THE DIG` | Soil band. Five auto-advancing steps of one real run: build the lab, search, strike down, revise, surface. | demo A |
| 3 | `notebook` | `[ −03 M ] · THE NOTEBOOK` | Signature piece. The surviving idea as a dated notebook entry: claim, closest earlier work, how to prove it wrong, "Proposed by" with a name field that signs the page. Keeps the heading id `get-title` and the link named "Explore the earworm sample report". | demo B |
| 4 | `launch` | `[ −04 M ] · LAUNCH` `[ PREVIEW ]` | "Then Rabbithole runs the experiment." A launch console: queued and running experiments, days elapsed, a stop rule. You never touch a GPU or a queue. | agents |
| 5 | `agents` | `[ −05 M ] · FOR AGENTS` | "One agent can dig a hundred holes." Tabbed code panel (Prompt, MCP, SDK, cURL), a 10 × 10 field of burrows lighting up, an "Are you an AI agent?" block, then the existing working `<Connect />` flow. | agents |
| 6 | `specimens` | `[ −06 M ] · SPECIMENS` | (component file `Wall.tsx`) A wall of real surviving ideas, each with its field, closest earlier work, how to prove it wrong, cost and time. | demo B |
| 7 | `access` | `[ −07 M ] · ACCESS` | Three cells: Dig (free in alpha), Agents (API, SDK, MCP), Lab (launches on our compute, talk to us). Then an FAQ. | closing |
| 8 | `labs` | `[ −08 M ] · YOUR TURN` | Closing statement, the question box again, the visitor's runs, and a real footer at the bottom of the burrow. | closing |

## Data

Demos use real data only. `src/home/specimens.ts` holds compact extracts of real runs (question, every candidate with its verdicts, the survivor, closest earlier work, falsification, cost, duration, sources). The legacy earworm run in `src/data.ts` (`featured`) keeps driving the replay and The Dig, because it has the fullest story (six ideas, five struck down, a revised strategy).

## Rules for everyone

- **Files.** Each role owns the files named in its brief and touches no others. Shared pieces live in `src/home/primitives.tsx`, `src/home/primitives.css` and `src/home/copy.ts`; ask the director instead of editing them.
- **No new runtime dependencies.** React, CSS and canvas are enough.
- **Accessibility.** Text contrast 4.5:1 (3:1 for 24 px+). Everything works by keyboard with a visible focus ring. Every animation stops under `prefers-reduced-motion: reduce` and the page still makes sense. Decorative canvases and textures are `aria-hidden`.
- **Performance.** No layout shift from late content. Canvases pause when off screen and when the tab is hidden, cap device pixel ratio at 2, and never run at more than 30 frames a second for ambient motion.
- **Responsive.** Design for 1440, check 1024, 768 and 390. No sideways scroll at 320.
- **Names CI depends on** (`scripts/check-browser.py`): the label "What are you curious about?", exactly one link named "Connect your agent" pointing to `#agents`, the heading "Connect your agent" and everything inside `<Connect />`, the link "Explore the earworm sample report", a button named "I already have a precise question", and the `get-title` anchor.
- **Checks before you report done:** `npm run typecheck`, `npm test`, a production build with placeholder settings, and screenshots at 1440 and 390 that you have looked at yourself and compared with the brief.

## Team and order

1. **Wave 1, in parallel:** Firecrawl analyst (nuance checklist), brand designer (`docs/brand.md`, rabbit poses, share image, icons), copywriter (`src/home/copy.ts`). The director builds tokens, primitives, the page shell and the data.
2. **Wave 2, in parallel, each on its own branch and worktree:** motion, demo A, demo B, agents, closing.
3. **Wave 3:** the director integrates. Two adversarial critics compare the result with Firecrawl side by side and list every place ours is worse. Fix. Second critic round. QA (accessibility, contrast, performance, the CI journey). Ship.
