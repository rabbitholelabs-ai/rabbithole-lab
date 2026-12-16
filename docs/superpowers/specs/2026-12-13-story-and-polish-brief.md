# Brief: the investor-ready prototype

Rebuild the front end so it presents the complete product, from a person's goal to experimental results back in their agent, at go-to-market quality.

Date: 13 December 2026, revised the same day. Baseline: `main` at `d342172`, live at https://rabbitholelabs.dev.

Status: a statement of the work for the team that takes it on. Nothing here has been built. The "suggested approach" sections are suggestions; the "definition of done" is the contract.

## Summary

This site is the investor-ready prototype of Rabbithole. Its job is to show the complete product, holistically, as it works: Rabbithole reviews the field, derives a question worth testing, **runs the experiment**, and gives the results back to the person's agent. That last half is the key. The site presents it as the product, in the present tense, without hedging.

Two things stand between today's site and that.

**1. The story stops before the product starts.** The featured replay ends when an idea survives review. The experiment, the findings that shape the next test, and the results returning to the agent are missing or buried, and where they appear they are labelled "preview", "illustration", "simulated" or "not run". A first-time viewer leaves believing the product suggests hypotheses.

**2. The finish is below what serious startups ship.** The site is attractive and has a real identity, but measured against sites such as Firecrawl, Linear, Stripe and Resend it falls short in type, rhythm, consistency, states, phone layout and delivery details, and it is often caught half-loaded.

The owner's bar: a product presented with the quality and detail that established companies such as Firecrawl show when they go to market.

## The product the site presents

The founder's definition is the source of truth:

> Rabbit Hole is an autonomous, recursive research laboratory that gives AI agents the ability to conduct original scientific research. It generates novel, technically rigorous research questions, designs and executes long-running experiments on its own computational infrastructure, and recursively uses findings to guide subsequent investigations. Through MCP, a single agent can initiate and manage multiple research investigations, receiving verifiable evidence and experimental histories directly within its existing environment.

As a sequence, which the whole site follows:

1. **A goal.** A person tells their own AI agent what they want to achieve. Any agent that speaks the Model Context Protocol (MCP) will do: a chat, a code editor, an automated workflow.
2. **A question worth testing.** Rabbithole reviews prior work, weighs competing ideas, strikes down the weak ones and derives a rigorous question: a constraint, a credible comparison, and a result that could disprove it.
3. **Launch.** The person sees the proposed test, sets the budget and the compute hours, and launches it. That approval is the only thing asked of them.
4. **The experiment runs.** Rabbithole prepares the code, data and compute and runs controlled comparisons on its own hardware, for hours. Each result shapes the next test: it can change the test, open a related investigation, or justify stopping.
5. **Results come back to the agent.** The finding, its uncertainty, the failed attempts and the full run history arrive in the environment the person started from.

"Recursive" has a precise meaning: a decision caused by evidence. Agents searching in parallel, repeated reviews, or a clock advancing through a queue do not show that an experiment informed the next one.

**Voice.** The site states all five steps as what Rabbithole does. It does not label any of them "preview", "illustration", "simulated", "coming" or "not run", and it does not contradict itself between sections.

## Part 1. The story

### What the site shows today

- **First screen.** The headline "Put your name on something new." captures the motivation. The next line and the input ask the visitor to supply a question. "Connect your agent" is a small text link with three logos.
- **Featured replay.** 9 seconds. It opens on a fully formed question about songs getting stuck in your head, shows specialists searching, six ideas reviewed, a lesson slip, a revised strategy and one survivor. The rabbit leaps and the status reads "[ SURFACED ]". It shows no person, no goal, no agent, no run and no measurement.
- **Launch.** A separate section 5.3 screens down on desktop (7.0 on a phone): a queue of four jobs from four different studies, in which a "day" lasts 36 seconds and results read only "Stop rule met". It carries an "illustration" label and a caption saying no experiments are running. There is no step where a person sets a budget or compute hours.
- **Agent access.** 6.95 screens down on desktop (9.45 on a phone). Code tabs, and a field of a hundred rabbits. No conversation between a person and their agent appears anywhere, and no result is shown arriving in one.
- **Featured report.** The songs report. Its proposed test is marked "Not run".
- **Different studies in different sections.** Songs in the replay, encrypted math in "Why now" and the first Launch row, three other studies in the rest of the queue. A visitor has to connect separate studies across a long page to assemble the loop.
- **Two voices.** The hero lead and one FAQ answer say experiments are designed and run on Rabbithole's own hardware. The Launch caption, the notebook and the report say the opposite.

### Measured baseline

The test of success: after the first screen, and after watching the featured replay once without sound or scrolling, can a new viewer answer the questions below?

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

### The story to tell

The founder's Agent Lab film already tells it in 59 seconds, with a caption on every beat. This is the featured investigation for the whole site.

1. A person studying encryption tells their own agent: "Find a way to make encrypted calculations more accurate." The agent calls Rabbithole.
2. Rabbithole reads the field: 12 searches, 61 sources.
3. It turns the topic into a question it can test: could rounding numbers together make encrypted math more accurate, using the same number of bits? A three-line arithmetic example makes the idea plain (exact 2.4 + 2.4 = 4.8; rounded separately 2 + 2 = 4; rounded together 2 + 3 = 5).
4. The agent receives the question and a Launch button. One click, and Rabbithole takes over.
5. Same inputs, two methods: A rounds separately, B rounds together. Precision is compared on the same encrypted inputs, on Rabbithole's own hardware.
6. The first run takes 15 hours. Results shape the next test: measure, adapt, run again. The second run takes 2 hours. It adapts again. A final run takes 2 to 3 hours.
7. One launch, three runs, 19 to 20 hours of compute, no new prompts, no manual restarts.
8. The results and run history go back to the agent: median precision gain of at least 0.5 bit, target met; rare errors pass; boundary errors pass.

A second film, "Scent Trails", shows the other outcome. A software engineer asks whether three search agents could find more relevant results by leaving a scent trail, as ants do. Rabbithole reviews 26 sources, proposes an experiment called Two Read Echo, and runs it across 5,500 questions. The signal gets through, but there is no clear gain overall, which raises a sharper question: when should an agent follow the trail? It is the example of a result that falls short and still moves the research forward.

Both films are made in the site's existing brand.

### What the site must show that the films do not

The films show the three runs and their durations. They do not show what the first run measured, what was changed before the second, or why there were three. That is the part that makes the research recursive, and it is the one question the film's own viewer could answer only in part. The site must show it: for each run, what it saw, what it changed, and why.

The facts come from the founder (see "Open decisions"). One sentence per run is enough.

### Suggested approach

Keep the replay's visual language: the underground setting, the branching paths, the rabbits carrying instruments, the lesson slip and the leap. The founder likes it. Change what counts as the ending.

**The replay.** About 30 to 40 seconds, in five to seven captioned beats, on the encrypted-math study:

| Beat | Where | What appears |
| --- | --- | --- |
| The goal | Above ground | A chat: the person types the goal to their agent; the agent calls Rabbithole |
| The dig | Soil | The request drops down the hole. Specialists with instruments: 12 searches, 61 sources. Rival ideas; one is struck; the lesson slip |
| The question | Soil, then above ground | The surviving idea becomes a question card with the arithmetic example and the checks fixed in advance. The leap happens here: it marks a question that has earned a test, and carries it up to the chat |
| Launch | Above ground | The agent shows the question, the budget and the compute hours, and a Launch button. One click. "Running" |
| Two methods | A deeper band | One encrypted input feeds two burrows: A round separately, B round together. Everything else is marked the same |
| Three runs | The deeper band | 15 hours, 2 hours, 2 to 3 hours. After each, a slip: what it saw, what it changed, and why. The last one meets the target, and the lab stops |
| The return | Up the shaft, then above ground | The result card and the run history in the agent's chat |

- The frame at rest, the frame before JavaScript and the reduced-motion frame are all the finished cross-section: goal and result above, the dig, the runs below. A screenshot at any moment looks finished, and the still alone answers the test.
- A caption on every beat, as the film has. The current replay has one caption for the whole sequence.
- **saw / changed / because** is the fixed shape of every step between runs. None of the experiment tracking tools we studied shows why one run followed another; this is the device that shows a decision caused by evidence.
- Result cards lead with the number, then the target, then the verdict word. A result that fell short gets the same size and care as one that met its target.

**The launch step.** The product asks one thing of the person: approve the test and its cost. The site needs that step as real interface, both in the replay and in the product screens: the proposed test, the two methods, what is held constant, the checks fixed in advance, a budget, the compute hours, and Launch. After launch: a run view with the runs, their elapsed time, and each saw / changed / because step as it lands; then the result and its history.

**The agent's side.** The films' chat frame is the missing picture: the person's message, the agent's call to Rabbithole, the launch, the wait, the result card, the run history. It belongs in or directly under the first screen, not seven screens down. Follow it with one agent managing several investigations at a glance (a list with state, current step and elapsed time), then how to connect. For a run of many hours, draw the result arriving when the agent checks back, with a link to the full report always present; chat applications do not receive unprompted messages.

**The sections follow the same study.** The question (goal, question, constraint, comparison, what would disprove it, checks fixed in advance, and the rivals it struck down). The experiment (two methods with the one changed thing marked, then the three runs). The agent's side. Then Scent Trails as the result that fell short. Then the record: the report for this investigation with its experiment history, and the notebook page with your name on it.

**The first screen.** Say that the lab derives the question from a goal, that it runs the experiments on its own hardware, and that the results come back to your agent. Ask for a goal. Make "Connect your agent" a real button. Show the top of the replay, the person's chat, in the first screen.

**The report.** The featured report is the encrypted-math investigation, complete: the review, the question, the experiment, each run, the result. The proposed test on any report is something to launch, with its budget and compute hours, not something marked "Not run".

**Reuse the films' components,** which already match the brand: the chat card, the "your agent" and Rabbithole circles with a labelled arrow, the clock, the run history list, the result card.

**Test stills before animating.** Run the comprehension test on static frames of the storyboard first.

### How the prototype delivers the experiment

For the builders. This work is the front end.

- The review, the derived question and the proposed test come from the research API as they do today.
- The launch step, the runs, the results and their return to the agent are built in the front end from recorded studies. The encrypted-math study and Scent Trails are the two recorded studies; their figures come from the founder's runs.
- An offline experiment record already exists on the unpublished local branch `feat/experiment-workflow` (`packages/contracts/src/experiment.ts`, design record 0003, and rehearsal tests). It is a sound shape for the recorded studies' data. That branch's homepage changes should not be merged: they feature the songs study, show no run, and conflict with `main`.
- **One rule for results.** Every measurement on the site comes from a recorded study. The prototype never invents a result for a question a visitor types in. What a visitor's own launch leads to after they approve the budget is an open decision below.
- The API, the SDK, the MCP server and the report contract are unchanged by this work.

### The replay engine today

`src/home/Replay.tsx`, `src/home/story.ts`, `scripts/home-recording.ts`. Playback is paced by event count (70 steps of about 129 ms), and the layout is hard-coded to the songs recording. Extending it needs a scripted timeline with a dwell per step, per-beat captions, new step kinds (experiment, measurement, adapt, result), a region above ground and a deeper band, and more than two views on a phone. The existing den, instrument chip, tick, lesson slip, tunnel, shaft and leap can carry the new beats.

### Documents that pull the other way

A contributor who follows the older documents will describe a review service and hedge everything after it. We counted 106 statements that conflict with or narrow the definition.

Corrected in this pull request, because they are the first things a contributor or an AI collaborator reads: `AGENTS.md`, `CLAUDE.md` and the opening of `README.md` now put the definition first, state the prototype's voice, allow "recursive", and point here.

Left for the team, because they change with the build:

- `src/home/copy.ts` and `index.html`: every string, the title and the share text.
- `docs/brand.md`: it discourages "recursive", fixes the three verbs as "generate, strike down, launch", and lists words to avoid that the new voice needs.
- The share image text (`scripts/og.html`).
- The name, written three ways today: "Rabbithole" (logo, title, films, domain), "Rabbit Hole" (the definition) and "RabbitHole" (the current hero lead).
- "Launch", which means starting a review run in the MCP text and starting an experiment everywhere else.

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

Firecrawl in particular finishes every surface: an input card built as an object with layered shadows, buttons with three states, a mode selector that slides with a small overshoot, a strict budget for ambient motion (under 1% of pixels changing per 200 ms, at 12 to 30 frames a second, stopped off screen), fixed rhythm between sections, and labels and junctions drawn with care. That level of detail is the bar. Its faults are not: grey text below contrast limits, invisible keyboard focus, moving text that cannot be stopped, and a page that is too long.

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
11. **Leftovers from the first build are visible:** a "N here now" counter, "Public demo labs from the room", three taglines, and the hedging labels listed in Part 1.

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
| One study is followed from the first screen to the report | Yes: goal, question, launch, runs, results, the agent |
| The launch step | A person can see the proposed test, set a budget and compute hours, and launch; then follow the runs to a result and its history |
| The results reach the agent | Shown in the agent's own environment, with the run history |
| A result that falls short | Shown with the same care as a success |
| One voice | No "preview", "illustration", "simulated", "coming" or "not run" label anywhere on the site, and no section contradicts another |
| Every measurement on the site | Comes from a recorded study |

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
- **Tests guard the front end.** `tests/web/home-css-scope.test.ts` requires every homepage selector to start with `.cross`. `tests/web/brand-tokens.test.ts` ties colour values across four files. `scripts/check-browser.py` and its journey scripts find the page by fixed names and routes, including the songs sample report and the words "Usage and costs are illustrative." `tests/web/notebook-entry.test.ts` pins "Test not run" in the notebook export. Change a test and the thing it guards together, in one commit.
- **The report contract is fixed.** `report.v1` and its standard limitations are tested and stored. Experiment records are an addition, in their own commit, not a rewording of the existing contract.
- **This is front-end work.** The API, the MCP server and the database are not changed here. The expanded sources on the unpublished `feat/source-backend` branch are not deployed; the homepage names only the five sources that are live.
- **Merging to `main` deploys the site.** A live research run costs the owner money; do not start one without approval.
- **The repository is public.** No keys, no personal details.

## Open decisions for the owner

1. **The three runs.** What each measured and found, what was changed because of it, and why the third was the last. Also the achieved median gain (the film shows the floor of 0.5 bit), the sample size, and the thresholds of the two error checks. The same for Scent Trails if its history is to be shown.
2. **A visitor's own launch.** When a visitor takes their own question through review and presses Launch with a budget and compute hours, what the prototype shows next. Recommended: the run is accepted and shown as queued, and the two recorded studies remain the place where a full run with results can be watched. The prototype does not invent results for a new question.
3. **The name:** "Rabbithole", "Rabbit Hole" or "RabbitHole". Recommended: "Rabbithole", as on the logo, the films and the domain.
4. **Where the experiments run,** in the site's words: one film says "Rabbithole's own hardware", the other is labelled "local run". Recommended: "Rabbithole's own hardware" throughout.
5. **The featured example.** The encrypted-math study replaces the songs study, which becomes a second example. The browser checks pin the songs sample and change with it.
6. **Company pages in scope now:** documents, pricing (the budget and compute hours as the price), privacy and terms, a designed 404. The legal pages need facts only the owner has.
7. **The domain:** one canonical address, a redirect from the older one, and the `www` certificate. These are settings in the hosting account.
8. **The experiment record from `feat/experiment-workflow`:** whether it lands first, on its own.

## Evidence

This brief summarises two rounds of research carried out on 12 and 13 December: audits of the live site on desktop and phone, a code audit, performance and accessibility measurements, teardowns of 25 reference sites, a study of the founder's three films frame by frame, a map of every statement in the repository that conflicts with the definition, an anatomy of the replay, studies of how the best sites show one task end to end, how experiments and results are presented, and how results return into an agent, and an audit of the unpublished local branches. The full reports, screenshots and film frames are on the owner's machine under `~/Projects/rabbithole-team/context` and `~/Projects/rabbithole-team/context2`.
