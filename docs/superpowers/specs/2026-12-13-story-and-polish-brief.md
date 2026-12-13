# Brief: tell one investigation end to end, and bring the front end to go-to-market quality

Date: 13 December 2026. Baseline: `main` at `d342172`, live at https://rabbitholelabs.dev.

Status: a statement of two problems for the team that takes this on. Nothing here has been built. The "suggested approach" sections are suggestions; the "definition of done" is the contract.

## Summary

The site has two separate problems, and fixing one will not fix the other.

**1. The story stops before the product starts.** Rabbithole is a research laboratory that an AI agent can call: it derives a question worth testing from a person's goal, runs the experiments on its own hardware, lets each finding shape the next test, and returns the evidence and the experimental history to the agent. The site shows roughly the first third of that. The featured replay ends when an idea survives review. A first-time viewer leaves believing the product suggests hypotheses.

**2. The finish is below what serious startups ship.** The site is attractive and has a real identity, but measured against sites such as Firecrawl, Linear, Stripe and Resend it falls short in type, rhythm, consistency, states, phone layout and delivery details, and it is often caught half-loaded.

The owner's bar for this work: a product presented with the quality and detail that established companies such as Firecrawl show when they go to market, telling the full story of what Rabbithole does.

## Part 1. The story

### What the product is

The founder's definition, which this work treats as the source of truth:

> Rabbit Hole is an autonomous, recursive research laboratory that gives AI agents the ability to conduct original scientific research. It generates novel, technically rigorous research questions, designs and executes long-running experiments on its own computational infrastructure, and recursively uses findings to guide subsequent investigations. Through MCP, a single agent can initiate and manage multiple research investigations, receiving verifiable evidence and experimental histories directly within its existing environment.

Two capabilities carry equal weight: generating a question worth testing from a person's goal, and running the experiment and learning from it. "Recursive" has a precise meaning here: a decision caused by evidence. Several agents searching in parallel, repeated reviews, or a clock advancing through a queue do not show that an experiment informed the next one.

The audience is people working through any AI agent that speaks the Model Context Protocol (MCP), in a chat, a code editor or an automated workflow.

### What the site shows today

- **First screen.** The headline "Put your name on something new." captures the motivation. The next line and the input ask the visitor to supply a question. "Connect your agent" is a small text link with three logos.
- **Featured replay.** 9 seconds. It opens on a fully formed question about songs getting stuck in your head, shows specialists searching, six ideas reviewed, a lesson slip, a revised strategy and one survivor. The rabbit leaps and the status reads "[ SURFACED ]". It shows no person, no goal, no agent, no run and no measurement.
- **Launch.** A separate section 5.3 screens down on desktop (7.0 on a phone). It is a simulated queue of four jobs from four different studies, in which a "day" lasts 36 seconds and results read only "Stop rule met".
- **Agent access.** 6.95 screens down on desktop (9.45 on a phone). Code tabs, and a field of a hundred rabbits labelled as an illustration. No conversation between a person and their agent appears anywhere.
- **Featured report.** The songs report, whose proposed test is correctly marked "Not run".
- **Different studies in different sections.** Songs in the replay, encrypted math in "Why now" and the first Launch row, three other studies in the rest of the queue. A visitor has to connect separate studies across a long page to assemble the loop.
- **The page contradicts itself.** The hero lead and one FAQ answer say experiments are designed and run on Rabbithole's own hardware. The Launch caption says no experiments are running, and the notebook and report say "Test not run".

### Measured baseline

The test of success is simple: after the first screen, and after watching the featured replay once without sound or scrolling, can a new viewer answer the questions below?

We ran it on 13 December with fresh AI viewers playing first-time visitors (an engineer, a researcher, an investor, an agent builder; two on desktop, two on a phone), who saw only the first screen and one frame per second of the replay. One further viewer was shown the founder's "Agent Lab" film instead. They are a proxy for people, not a substitute; the protocol is in `docs/research/2026-12-13-comprehension-test.md` so it can be rerun with anyone.

| Question | Current site (4 viewers) | Agent Lab film (1 viewer) |
| --- | --- | --- |
| Who comes up with the research question? | 4 of 4: the visitor | Unclear in the opening seconds; later frames say "Generated by Rabbithole" |
| Where do experiments run? | 0 of 4 could say | "Rabbithole's own hardware" |
| How does an AI agent take part? | 0 of 4: "a link with logos; not shown" | Correct: the person asks their agent, the agent calls Rabbithole |
| Which two approaches were tested, and what was held constant? | 0 of 4 | Correct: round separately against round together; same inputs, same bit budget |
| What was observed, and how did it change the next test? | 0 of 4 | Partly: runs adapt, but what each run found is not shown |
| What evidence and history did the agent receive? | 0 of 4 | Correct: gain of at least 0.5 bit, target met, both checks passed, run history |
| Was an experiment run? | 0 of 4 said yes | "Unclear, leaning yes" |

Of the film's 18 beats, the homepage shows 1 fully, 8 partly and 9 never.

### The story that should be told

The founder's Agent Lab film already tells it in 59 seconds, with a caption on every beat:

1. A person studying encryption tells their own agent: "Find a way to make encrypted calculations more accurate." The agent calls Rabbithole.
2. Rabbithole reads the field: 12 searches, 61 sources.
3. It turns the topic into a question it can test: could rounding numbers together make encrypted math more accurate, using the same number of bits? A three-line arithmetic example makes the idea plain (exact 2.4 + 2.4 = 4.8; rounded separately 2 + 2 = 4; rounded together 2 + 3 = 5).
4. The agent receives the question and a Launch button. One click, and Rabbithole takes over.
5. Same inputs, two methods: A rounds separately, B rounds together. Precision is compared on the same encrypted inputs, on Rabbithole's own hardware.
6. The first run takes 15 hours. Results shape the next test (measure, adapt, run again). The second run takes 2 hours. It adapts again. A final run takes 2 to 3 hours.
7. One launch, three runs, 19 to 20 hours of compute, no new prompts, no manual restarts.
8. The results and run history go back to the agent: median precision gain of at least 0.5 bit, target met; rare errors pass; boundary errors pass.

A second film, "Scent Trails", shows the other outcome. A software engineer asks whether three search agents could find more relevant results by leaving a scent trail, as ants do. Rabbithole reviews 26 sources, proposes an experiment called Two Read Echo, and runs it across 5,500 questions. The signal gets through, but there is no clear gain overall, which raises a sharper question: when should an agent follow the trail? It is the example of a result that falls short and still moves the research forward.

Both films are made in the site's existing brand.

### What exists to build from

- **A real record for the first half.** A hosted run saved from 11 December matches the film's opening exactly: 12 searches, 61 sources, the idea "Coupled Rounding", a comparison on the same ciphertexts within the same modulus budget, a target of at least 0.5 bit of median gain, and two error checks (the rare tail and the boundary). It also records a first idea that failed review and the lesson that shaped the second.
- **No record in this repository for the second half.** The three runs, their durations, the adaptations and "target met" come from the founder's film and report of runs on locally configured hardware. The hosted report for that study ends "No experiment was run."
- **The replay engine.** `src/home/Replay.tsx`, `src/home/story.ts`, `scripts/home-recording.ts`. Playback is paced by event count (70 steps of about 129 ms), and the layout is hard-coded to the songs recording. Extending it needs a scripted timeline with a dwell per step, per-beat captions, new step kinds, a region above ground and a deeper band. The existing den, instrument chip, tick, lesson slip, tunnel, shaft and leap can carry the new beats.
- **An offline experiment record.** The unpublished local branch `feat/experiment-workflow` contains `packages/contracts/src/experiment.ts`, design record 0003, queue rehearsal tests and `docs/experiment-readiness.md`. These model permission, reservation, run, verification and outcome, and are honest that no study is ready to run. That branch's homepage changes should not be merged: they feature the songs study, show no run, and conflict with `main`.

### What only the founder can supply

The films do not show what the first run measured, what was changed before the second, or why there were three runs. That is exactly the part that makes the research recursive. Needed, one sentence each:

1. What run 1 measured and found, and what was changed because of it.
2. What run 2 measured and found, and what was changed because of it.
3. What run 3 measured, and why it was the last.
4. The achieved median gain (the film shows only the floor of 0.5 bit), the sample size, and the thresholds of the two error checks.
5. The defensible wording for where the experiments ran ("Rabbithole's own hardware" in one film, "local run" in the other).

Without these, a replay can show three runs and their durations but not a decision caused by evidence, and a silent viewer will answer that question only in part.

### Suggested approach

Keep the replay's visual language: the underground setting, the branching paths, the rabbits carrying instruments, the lesson slip and the leap. The founder likes it. Change what counts as the ending.

- **Feature one study everywhere:** the encrypted-math study. Songs becomes a second example. Scent Trails is the result that fell short.
- **Extend the replay** to about 30 to 40 seconds in five to seven captioned beats: the person's goal typed to their agent, above ground; the dig, with the real search counts and a struck idea; the derived question, with the leap marking "this question earned a test"; one click to launch; two methods on the same inputs in a deeper band; three runs, each with a slip that says what it saw, what it changed and why; the result and run history carried back up to the agent's chat.
- **Make the resting frame tell the whole story.** The frame at rest, before JavaScript, and under reduced motion should be the finished cross-section: goal and result above, the dig, the runs below. A screenshot at any moment should look finished.
- **Give "a finding changed the next test" a fixed shape:** saw / changed / because. None of the experiment tracking tools we studied shows why one run followed another.
- **Lead result cards with the number,** then the target, then the verdict word. Give a result that fell short the same size and care as one that met its target.
- **Draw the return honestly.** Chat applications cannot be pushed an unprompted message when a long run finishes. Show the agent checking back, and always offer a link to the report.
- **Make the sections follow the same study:** the question (goal, question, constraint, comparison, what would disprove it, checks fixed in advance); the experiment (two methods with the one changed thing marked, then the runs); the agent's side (a chat holding the result, one agent managing several investigations, then how to connect). Launch and agent access should not sit five and seven screens down.
- **Fix the first screen:** say that the lab derives the question from a goal, where experiments run, and that any agent can take part. Ask for a goal.
- **Reuse the films' components,** which already match the brand: the chat card, the "your agent" and Rabbithole circles with a labelled arrow, the clock, the run history list, the result card.
- **Test stills before animating.** Run the comprehension test on static frames of the storyboard first.

### What is real and what is staged

The site is a prototype that communicates the finished product. The hosted alpha today turns a question into a bounded review run (at most 30 minutes and $2.00) and proposes a test; it does not run experiments. The site should say this once, plainly, and stop both overclaiming and apologising:

- One line near the replay naming its sources: which part is a hosted run, which part was run outside the hosted alpha, and what is in preview.
- One short page, "What is live and what is coming", linked from the footer.
- Report pages for hosted review runs keep their careful wording. Nothing there is called proven or a discovery.
- The scattered labels ("illustration", "simulated", "no experiments are running") and the contradiction with the hero are removed.
- A staged scientific result is never presented as a hosted measurement.

### The documents contradict the definition too

A contributor who follows today's instructions faithfully will describe only a review service. We counted 106 statements that conflict with or narrow the definition, including:

- `AGENTS.md` and `docs/brand.md` discourage the word "recursive"; the definition uses it.
- `README.md`, `docs/product-direction.md` and design record 0001 define success as reviewing hypotheses and proposing a test.
- The MCP tool descriptions and server instructions, which are the first thing an AI agent reads, describe a review service only.
- `CLAUDE.md` says demos show real run data only, which any staged result breaks without a stated exception.
- The name is written three ways: "Rabbithole" (logo, title, films, domain), "Rabbit Hole" (the definition) and "RabbitHole" (the current hero lead).
- "Launch" means starting a review run in the MCP text and starting an experiment in the Launch section and the films.

These should be aligned with the definition, with a plain statement beneath it of what the hosted alpha does today.

## Part 2. The finish

### The standard

We measured the marketing sites of Linear, Vercel, Stripe, Resend and Cursor, six developer-tool sites including Firecrawl, and nine brand-led sites. What they share, in numbers:

| Property | Standard | Rabbithole today |
| --- | --- | --- |
| Type sizes on a page | 7 to 9 | 14 rendered, 34 declared |
| Smallest text | 12 to 14 px, used rarely | 49% of all text is 12 px or smaller; 40% of text is monospace |
| Radii, shadows, breakpoints | 3 to 6 each | 19, 62 and 32 |
| Buttons and tabs | one implementation each | 4 button families, 5 tab implementations |
| Section spacing | 67 to 128 px, varied with purpose | ten identical 305 px gaps |
| Page length on a phone | median about 12 screens | 20.9 screens (17,609 px); 15.7 on desktop (14,106 px) |
| Product shown | a real interface in or just below the first screen | 297 px of the replay shows in a 900 px screen; the richest interface is 1,400 px down |
| Animations running at load | Claude 1, Railway 12, Granola 74 | 106, with 11 canvases; yet several long stretches of the page do not move at all |
| HTML before JavaScript | headline and copy present | empty; no words for about 4.6 s on a slow phone |
| Unknown address | a designed page | the host's plain-text 404 |
| Footer and company pages | documents, pricing, changelog, legal, status | none of these exist |

Firecrawl in particular finishes every surface: an input card built as an object with layered shadows, buttons with three states, a mode selector that slides with a small overshoot, a strict budget for ambient motion (under 1% of pixels changing per 200 ms, at 12 to 30 frames a second, stopped off screen), fixed rhythm between sections, and labels and junctions drawn with care. That level of detail is the bar. Its faults are not: grey text below contrast limits, invisible keyboard focus, moving text that cannot be stopped, invented demo data, and a page that is too long.

### Where the site falls short

Ranked by how much each makes the site read as unfinished.

1. **It is caught unfinished.** Demos load into empty states: counters at zero, grey placeholder bars, blank panes, for seconds at a time. A screenshot at a random moment often shows a half-built product.
2. **Type is small and mono-heavy.** Half the text is at or under 12 px. Fourteen sizes are in use, with 20, 21, 22, 26 and 28 px all serving as card headings.
3. **One template repeats.** Depth label, large heading with an orange half, grey lede, ruled grid: eight times, with the same 305 px break between each. Heading alignment flips between left and centre with no rule. Everything sits in a ruled box.
4. **Parts do not match.** Design tokens exist but are bypassed (the spacing tokens are used 0 times). The homepage and the app screens are two design systems. Edges are off by 3 to 20 px in several places.
5. **The page is too long, and the phone is a stacked desktop.** On a 390 px phone there is no button to start until 16 screens down; four sideways scrollers have no cue; tapping a tab changes the page height by up to 484 px; the menu does not lock scrolling.
6. **Motion is busy where it means nothing and absent where it would help.** Ambient textures animate constantly while whole sections are still. The two proof rows roll at 36 px a second with no pause control and do not pause on hover.
7. **Layout jumps.** The Connect panel changes height by 208 px between apps; the notebook section by 84 px between entries.
8. **The rabbit is under-drawn and over-used.** It is built from 6 to 13 circles and appears 84 times at 13 to 43 px. Brands that carry a character and stay serious draw it well and use it sparingly.
9. **Delivery details are missing.** Both `rabbitholelabs.dev` and the older address serve the page with no redirect; `www` fails with a certificate error; there is no canonical link; the share image still names the old host; code samples show a raw `supabase.co` address although `/api` on the new domain works; `robots.txt`, `sitemap.xml`, `favicon.ico` and `llms.txt` return 404; only one security header is sent.
10. **There is no company surface.** No documents page (the "API reference" link opens a raw JSON file), no pricing, no privacy or terms, no changelog, no designed 404. Every shared link previews the same card, and tab titles do not change between screens.
11. **Leftovers from the first build are visible:** a "N here now" counter, "Public demo labs from the room", three taglines.

### What is already at standard, and must be kept

- The 1240 px frame with content edges that hold on every section.
- The display type, the primary button and the question box.
- The report page, and the "Why now" explorer as a piece of product interface.
- The notebook sheet with its stamp, ruled lines and signature.
- The Connect panel and the paired Prompt, MCP, SDK and cURL examples.
- The focus rings, the skip link, reduced-motion handling, zero sideways overflow.
- Weight: about 475 KiB in 20 requests, against 1.8 to 4.9 MiB for the reference sites; accessibility, best-practice and search scores of 100.
- The replay's visual language and the meaning of each rabbit pose.

### Why two rounds of fixes did not close the gap

- **Parts were built in parallel by separate owners with no enforced system.** That is where five button builds and thirteen radii came from.
- **Reviews scored the page against a checklist of one site's details.** Scores rose from 7.0 to 7.9 while the owner's verdict did not move. A checklist finds defects; it does not test whether a visitor believes the site.
- **The owner saw the work once, at the end.**

### Suggested approach

- Build one design system first, used by the homepage and the app screens, and enforce it: a linter that rejects values that are not tokens. The films' components belong in it.
- Write for the phone first, with one person responsible for the phone on every page.
- Show the owner work at checkpoints on a preview link, not once at the end.
- Judge finish where it lives: at double pixel density, in crops, in motion, and beside the reference sites at the same size.
- Keep the visual language. Raise its execution.

## Definition of done

### The story

| Check | Pass |
| --- | --- |
| After the first screen: who generates the question; where experiments run; how an agent takes part | At least 4 of 5 fresh viewers answer each correctly |
| After one silent watch of the replay: the goal and the derived question; the two approaches and what was held constant; what was observed and how it changed the next test; what evidence and history the agent received | At least 4 of 5 fresh viewers answer each correctly |
| The replay's resting frame alone | At least 4 of 5 can answer all four |
| "Was an experiment run?" | At least 4 of 5 say yes |
| One study is followed from the first screen to the report | Yes |
| The page, the documents and the text agents read say the same thing about what is live | No contradictions remain |

### The finish

| Check | Pass |
| --- | --- |
| Screenshots at 0.3, 1, 3, 8 and 20 seconds after load, and of each section after it enters view | Every one looks finished: no placeholder, zero counter or blank pane |
| Side by side with Firecrawl, Linear and Resend at the same width, section by section and at double pixel density | The owner cannot pick ours out as the unfinished one |
| Hover, press and keyboard focus on every control | Present, consistent, recorded |
| Type sizes on a page; values that are not tokens | At most 9; none |
| Page text under 14 px, outside code and dense product interface | None |
| Page length | At most 9 screens on desktop and 12 on a phone |
| A button to start, on a 390 px phone | In the bar at all times |
| Page height change on any tab or toggle; sideways overflow at 320 to 1440 px | 0 px; 0 px |
| Moving content | Can be paused; stops under reduced motion and off screen |
| Headline and lead in the HTML without JavaScript | Present |
| Unknown addresses | A designed page with status 404 |
| One canonical address; share image, samples and links on `rabbitholelabs.dev` | Yes |
| Weight, accessibility | No heavier than today; axe reports no violations; Lighthouse accessibility 100 |
| `npm test`, `npm run typecheck`, the build and the browser checks | Pass |

## Constraints

- **Keep the visual language.** The underground, the rabbits with instruments, the lesson slip, the leap, the paper and soil, the carrot accent.
- **Tests guard the front end.** `tests/web/home-css-scope.test.ts` requires every homepage selector to start with `.cross`. `tests/web/brand-tokens.test.ts` ties colour values across four files. `scripts/check-browser.py` and its journey scripts find the page by fixed names and routes, including the songs sample report. Change a test and the thing it guards together, in one commit.
- **The report contract is fixed.** `report.v1` and its standard limitations are tested and stored. Experiment records need an additive contract, in its own commit, not a rewording of the existing one.
- **Back-end changes need the owner.** The agent-facing tool descriptions live in a shared package. The expanded sources on the unpublished `feat/source-backend` branch are not deployed and need a manual rollout; the homepage should name only the five sources that are live.
- **What an agent can be shown doing is limited by MCP today.** A tool call returns an identifier; checking back is a later call; a web link is the guaranteed view. The server exposes five tools and has no tool that lists runs; the alpha allows two active runs of at most 30 minutes.
- **Merging to `main` deploys the site.** A live research run costs the owner money; do not start one without approval.
- **The repository is public.** No keys, no personal details, nothing that should not be public.

## Open decisions for the owner

1. The facts for the three runs (see "What only the founder can supply").
2. The wording of what is real and what is staged, including "own hardware" against "local run".
3. The name: "Rabbithole", "Rabbit Hole" or "RabbitHole".
4. Whether "recursive" may appear in public copy (the definition and the pitch use it; `AGENTS.md` discourages it).
5. Whether the encrypted-math study replaces the songs study as the featured example. The browser checks pin the songs sample.
6. Whether to update what AI agents read (the MCP tool descriptions and server instructions).
7. Whether the experiment record from `feat/experiment-workflow` lands first, on its own.
8. Which company pages are in scope now (documents, pricing, privacy and terms, a designed 404), and the facts the legal pages need.
9. The domain: one canonical address, a redirect from the old one, and the `www` certificate (a setting in the hosting account).

## Evidence

This brief summarises two rounds of research carried out on 12 and 13 December: audits of the live site on desktop and phone, a code audit, performance and accessibility measurements, teardowns of 25 reference sites, a study of the founder's three films frame by frame, a map of every statement in the repository that conflicts with the definition, an anatomy of the replay, studies of how the best sites show one task end to end, how experiments and results are presented, and how results return into an agent, and an audit of the unpublished local branches. The full reports, screenshots and film frames are kept outside this public repository, on the owner's machine under `~/Projects/rabbithole-team/context` and `~/Projects/rabbithole-team/context2`.
