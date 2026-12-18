import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FEATURED, HOME, investigationFacts } from "../../apps/web/src/content/copy.home.ts";
import { DOC, historyGot, ideaTally } from "../../apps/web/src/content/study-markdown.ts";
import { ENCRYPTED, reviewOf, totalHours } from "../../apps/web/src/content/study.ts";

// The homepage's investigation section states facts. Each one is made from the recorded study and its review record,
// never typed, so the page cannot drift from the record (AGENTS.md: every measurement comes from a recorded study).
const facts = investigationFacts(ENCRYPTED);
/** Labels the site never puts on anything it shows (AGENTS.md). */
const HEDGES = ["preview", "illustration", "illustrative", "simulated", "coming", "not run"];

test("the featured investigation is the recorded encrypted-math study", () => {
  assert.equal(FEATURED, ENCRYPTED);
  assert.equal(facts.question, ENCRYPTED.question);
});

test("every fact the homepage states is computed from the study", () => {
  assert.equal(String(ENCRYPTED.sources), "61");
  assert.equal(facts.sources, 61);
  assert.equal(facts.runs, ENCRYPTED.runs.length);
  assert.equal(facts.runs, 3);
  assert.equal(totalHours(ENCRYPTED), "19 to 20 hours");
  assert.equal(facts.result.number, "≥ 0.5 bit");
  assert.equal(facts.result.measure, "Median precision gain");
  assert.deepEqual(facts.result, { number: ENCRYPTED.result.number, measure: ENCRYPTED.result.measure });

  const review = reviewOf(ENCRYPTED);
  assert.ok(review, "the study has a recorded review");
  assert.equal(facts.ideas, review.ideas.length);
  assert.equal(facts.ideas, 2);
  assert.equal(facts.survivors, review.ideas.filter((idea) => idea.status === "survived").length);
  assert.equal(facts.survivors, 1);
  assert.equal(facts.struck, 1);
});

test("the three fact lines use the report's own words for the same facts", () => {
  const review = reviewOf(ENCRYPTED);
  assert.ok(review);
  assert.deepEqual(facts.lines, [`${ENCRYPTED.sources} ${DOC.counts.sources.toLowerCase()}.`, ideaTally(review), historyGot(ENCRYPTED)]);
  // As a visitor reads them.
  assert.deepEqual(facts.lines, [
    "61 sources reviewed.",
    "Two ideas proposed. One struck down. One survived.",
    "Three runs, 19 to 20 hours of compute.",
  ]);
  assert.ok(facts.lines[2].includes(totalHours(ENCRYPTED)));
  // The figure beside them says the same in words, for a screen reader.
  assert.equal(facts.figure, "61 sources around the question. Of 2 ideas, 1 was struck down in review and 1 survived it.");
});

test("a survivor cleared review: nothing on the homepage is called proven", () => {
  const said = [...facts.lines, facts.figure].join(" ");
  assert.doesNotMatch(said, /\bprove[dn]?\b|\bproof\b|breakthrough|\bnovel\b|discovery/i);
});

test("the homepage's words carry no hedging label", () => {
  const source = readFileSync(new URL("../../apps/web/src/content/copy.home.ts", import.meta.url), "utf8");
  for (const label of HEDGES) assert.doesNotMatch(source, new RegExp(`\\b${label}\\b`, "i"), `copy.home.ts says "${label}"`);
  // The words themselves, too, whatever the comments say.
  const words = JSON.stringify(HOME);
  for (const label of HEDGES) assert.doesNotMatch(words, new RegExp(`\\b${label}\\b`, "i"), `the homepage says "${label}"`);
});
