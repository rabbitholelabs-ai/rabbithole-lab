import assert from "node:assert/strict";
import { test } from "node:test";
import { STANDARD_LIMITATIONS } from "../../packages/contracts/src/report.ts";
import { notebookMarkdown, PAGE, REVIEW_LIMITATIONS, reviewTally } from "../../src/home/notebook-entry.ts";
import { SPECIMENS } from "../../src/home/specimens.ts";
import { ENCRYPTED } from "../../src/home/study.ts";

test("the notebook page belongs to the study the site follows", () => {
  assert.equal(PAGE.study, ENCRYPTED);
  assert.equal(PAGE.entry.slug, ENCRYPTED.specimen);
  assert.ok(PAGE.study.runs.length > 0, "the page shows the result of an experiment that ran");
});

test("the notebook export holds the hypothesis, its source, its test, the experiment result and the limitations", () => {
  const { study, entry } = PAGE, s = entry.survivor, r = study.result;
  const text = notebookMarkdown(PAGE, "Ada Lovelace");
  assert.ok(s.closest?.url && s.test && s.baseline && s.proveWrong && study.question);
  for (const field of ["Ada Lovelace", entry.ranOn, study.question, entry.question, entry.field, s.id, s.name, s.claim,
    `[${s.closest.title}](${s.closest.url}) (${s.closest.year})`, s.shows, s.adds, s.test, s.baseline,
    s.proveWrong, r.number, r.measure, r.target, r.word, ...study.checks.map((c) => `- ${c.name}: ${c.said}`),
    "- Run 1: 15 hours", "- Run 2: 2 hours", "- Run 3: 2 to 3 hours",
    "One launch, three runs, 19 to 20 hours of compute. No new prompts, no manual restarts.",
    "Full report: https://rabbitholelabs.dev/?example=encrypted-math", ...REVIEW_LIMITATIONS]) {
    assert.ok(field && text.includes(field), `missing ${field}`);
  }
  // Every limitation of the review is kept. Only the line that says no experiment was run is dropped, because one was.
  assert.deepEqual(STANDARD_LIMITATIONS.filter((line) => !REVIEW_LIMITATIONS.includes(line)), ["No experiment was run. Proposed tests are proposals."]);
  assert.doesNotMatch(text, /No experiment was run/);
  assert.match(text, /Sample signature/);
  assert.match(text, /no authorship or discovery credit/);
  assert.match(text, /## Hypothesis\n\n\*\*Survived AI review\*\* \(4 of 4 review checks passed\)\n\n/);
  // The experiment ran, so the page says how it came out. It never marks the test as waiting.
  assert.match(text, /## Proposed test\n\n[^]*## Experiment result\n\n\*\*≥ 0\.5 bit\*\* · Median precision gain\n\nTarget: at least 0\.5 bit\n\nVerdict: Target met\n\n/);
  assert.doesNotMatch(text, /not run|preview|illustrat|simulated|coming/i);
  assert.doesNotMatch(text, /\$0\.19|Proposed by/);
  for (const other of SPECIMENS) if (other !== entry) assert.ok(!text.includes(other.survivor.claim));
  assert.ok(text.endsWith("\n"));
});

test("signature stays literal, supports multilingual names and never invents a signer", () => {
  assert.match(notebookMarkdown(PAGE, "   "), /Sample signature\*\* — Unsigned/);
  const name = "李 Ada``\r\n![x](https://example.invalid/) <img>";
  assert.ok(notebookMarkdown(PAGE, name).includes("``` 李 Ada`` ![x](https://example.invalid/) <img> ```"));
});

test("the review tally counts only recorded passes for the survivor", () => {
  const entry = structuredClone(PAGE.entry);
  const selected = entry.ideas.find((idea) => idea.id === entry.survivor.id)!;
  const total = selected.checks.length;
  selected.checks[0].result = "unknown";
  selected.checks[1].result = "fail";
  assert.deepEqual(reviewTally(entry), { passed: total - 2, total });
});
