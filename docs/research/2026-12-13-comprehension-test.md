# Comprehension test: can a first-time viewer retell one investigation?

This is the test behind the baseline in `docs/superpowers/specs/2026-12-13-story-and-polish-brief.md`. Run it again on any new build, with people or with fresh AI viewers.

## What the viewer sees

1. One image: the first screen of the site, exactly as it appears on arrival (1440 x 900 for a laptop, 390 x 844 for a phone). No scrolling.
2. Then the featured replay, watched once from its start, without sound and without scrolling elsewhere. For AI viewers, capture one frame per second for the replay's full length and show the frames in order.

The viewer has never heard of the product, sees nothing else, and may not look anything up. Where the images do not show something, the correct answer is "not shown".

## Questions

After the first screen only:

- A1. In one sentence, what does this product do?
- A2. Why would an engineer or a researcher use it?
- A3. Who comes up with the research question: the visitor, or the product? What on the screen tells you?
- A4. Does the product run experiments? If so, where do they run? What on the screen tells you?
- A5. How does an AI agent that the visitor already uses take part, if at all?

After watching the replay once:

- B1. Describe what happened, in three to five sentences.
- B2. What goal did the person bring, and what research question did the lab arrive at?
- B3. Which two approaches did the lab actually test, and what did it hold constant between them?
- B4. What did the lab observe or measure, and how did that affect the next test or the decision to stop?
- B5. What evidence and history did the person's AI agent receive at the end?
- B6. What does the final frame mean has happened? What happens next, and who does it?
- B7. Was any experiment run in what you watched? Answer yes, no or unclear, and say why.
- B8. If you had to tell a colleague what this product is for, after seeing only this, what would you say?

Each answer carries a confidence from 1 (guessing) to 5 (the images say it plainly).

## Viewers

Use at least five, each fresh, with different backgrounds: a machine-learning engineer who uses a coding assistant daily; an academic researcher; an early-stage investor; a developer who builds AI agents; one more of your choice. Mix laptop and phone. Do not tell them what the product is supposed to do.

## Scoring

An answer is correct when it matches what the product is meant to communicate:

- A3: the lab derives the question from the person's goal.
- A4: yes, on Rabbithole's own hardware.
- A5: the person asks their own agent, which calls Rabbithole and receives the result.
- B2: the goal in the person's words, and the question the lab derived from it.
- B3: both approaches by name, and at least one thing held constant.
- B4: what at least one run found, and the change or stop it caused.
- B5: the result with its number, and the run history.
- B7: yes.

Pass: at least 4 of 5 viewers correct on each of A3, A4, A5, B2, B3, B4, B5 and B7.

## Baseline, 13 December 2026

Build: `main` at `d342172`, on https://rabbitholelabs.dev. Four AI viewers on the site (two laptop, two phone) and one AI viewer shown the founder's "Agent Lab" film in place of the site.

| Question | Site, 4 viewers | Film, 1 viewer |
| --- | --- | --- |
| A3. Who comes up with the question | 4 of 4 said the visitor | Unclear from the opening seconds |
| A4. Experiments, and where | All four read "designs and runs computational experiments" in the lead; 0 of 4 could say where; two noted the "in preview" tag as a doubt | Where: not shown in the opening; later "Rabbithole's own hardware" |
| A5. How an agent takes part | 0 of 4: "a link with logos; how is not shown" | Correct |
| B3. Two approaches; held constant | 0 of 4. Two answered "Version 1 and Version 2" | Correct |
| B4. Observation and its effect | 0 of 4. All saw only unlabelled ticks and the "New rule" slip | Partly: runs adapt, the measurements are not shown |
| B5. Evidence and history to the agent | 0 of 4: "not shown" | Correct |
| B7. Was an experiment run | 0 of 4 said yes (three "unclear", one "no") | "Unclear, leaning yes" |

The replay on that build lasts 9 seconds and ends on the status "[ SURFACED ]".
