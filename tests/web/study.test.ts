import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { exampleRoute, STUDY_EXAMPLES } from "../../src/example-route.ts";
import { DOC, ORIGIN, studyMarkdown } from "../../src/home/study-markdown.ts";
import { ENCRYPTED, reviewOf, runHoursLong, STUDIES, type Study, studyUrl, totalHours, TRAILS } from "../../src/home/study.ts";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const headings = (markdown: string) => markdown.split("\n").filter((line) => /^#{1,3} /.test(line));
/** Each piece is present, and they come in this order. */
function inOrder(text: string, pieces: string[]) {
  let at = 0;
  for (const piece of pieces) {
    const found = text.indexOf(piece, at);
    assert.ok(found >= 0, `"${piece}" is missing or out of order`);
    at = found + piece.length;
  }
}
/** The words the site may not use about its own product. */
const HEDGE = /preview|illustrat|simulated|coming|not run/i;
/** Everything a study's record holds: the study, its review, and the one total the site adds up from its runs. */
const record = (study: Study) => JSON.stringify(study) + JSON.stringify(reviewOf(study) ?? null) + totalHours(study);

test("each recorded study has a report at its own address", () => {
  assert.deepEqual(STUDIES.map((study) => study.slug), [...STUDY_EXAMPLES]);
  for (const study of STUDIES) {
    assert.equal(studyUrl(study), `/?example=${study.slug}`);
    for (const dev of [true, false]) assert.equal(exampleRoute(studyUrl(study).slice(1), dev), study.slug);
  }
  const route = read("src/PublicExample.tsx");
  assert.match(route, /STUDIES\.find\(\(s\) => s\.slug === route\)/);
  assert.match(route, /<StudyReport study=\{study\} \/>/);
});

test("the featured study states the recorded facts, and no others", () => {
  assert.equal(ENCRYPTED.who, "A person studying encryption");
  assert.equal(ENCRYPTED.goal, "Find a way to make encrypted calculations more accurate.");
  assert.equal(ENCRYPTED.question, "Could rounding numbers together make encrypted math more accurate, using the same number of bits?");
  assert.deepEqual([ENCRYPTED.searches, ENCRYPTED.sources], [12, 61]);
  assert.deepEqual(ENCRYPTED.example, [
    { label: "Exact", sum: "2.4 + 2.4 = 4.8" },
    { label: "Rounded separately", sum: "2 + 2 = 4" },
    { label: "Rounded together", sum: "2 + 3 = 5" },
  ]);
  assert.deepEqual(ENCRYPTED.methods.map((m) => `${m.id}: ${m.name}`), ["A: Round separately", "B: Round together"]);
  assert.deepEqual(ENCRYPTED.constant, ["Same encrypted inputs", "Same number of bits"]);
  assert.deepEqual(ENCRYPTED.runs.map(runHoursLong), ["15 hours", "2 hours", "2 to 3 hours"]);
  assert.equal(totalHours(ENCRYPTED), "19 to 20 hours");
  assert.deepEqual(ENCRYPTED.result, { number: "≥ 0.5 bit", measure: "Median precision gain", target: "Target: at least 0.5 bit", verdict: "pass", word: "Target met" });
  assert.deepEqual(ENCRYPTED.checks.map((c) => [c.name, c.verdict]), [["Median precision", "pass"], ["Rare errors", "pass"], ["Boundary errors", "pass"]]);
  assert.equal(ENCRYPTED.next, null);
  assert.ok(reviewOf(ENCRYPTED), "its review is on record");
});

test("the study that fell short states the recorded facts, and no others", () => {
  assert.equal(TRAILS.who, "A software engineer");
  assert.equal(TRAILS.goal, "Could three search agents find more relevant results by leaving a scent trail, as ants do?");
  assert.deepEqual([TRAILS.sources, TRAILS.experiment, TRAILS.sample], [26, "Two Read Echo", "5,500 questions"]);
  assert.deepEqual(TRAILS.result, { number: "No clear gain", measure: "Relevant results, across 5,500 questions", target: "Target: more relevant results with a trail", verdict: "fail", word: "Fell short" });
  assert.deepEqual(TRAILS.checks.map((c) => [c.name, c.said]), [["The signal", "Gets through"], ["Overall gain", "No clear gain"]]);
  assert.equal(TRAILS.next, "When should an agent follow the trail?");
  // What the record does not hold stays empty, and the page leaves that part out.
  assert.deepEqual([TRAILS.question, TRAILS.searches, TRAILS.plan, TRAILS.specimen], [null, null, null, null]);
  assert.deepEqual([TRAILS.methods, TRAILS.constant, TRAILS.example, TRAILS.runs], [[], [], [], []]);
});

test("every run says what the lab changed, and the last run is where it stopped", () => {
  for (const study of STUDIES) {
    study.runs.forEach((run, i) => {
      assert.equal(run.n, i + 1);
      assert.ok(run.hours.from > 0 && run.hours.to >= run.hours.from, `run ${run.n} has recorded hours`);
      assert.ok(run.step.changed.trim(), `run ${run.n} says what changed`);
      for (const line of [run.step.saw, run.step.because]) assert.ok(line === null || line.trim(), `run ${run.n} leaves an unrecorded line empty`);
      assert.equal(Boolean(run.last), i === study.runs.length - 1);
    });
  }
});

test("the featured report holds the whole investigation, in order", () => {
  const study = ENCRYPTED, review = reviewOf(study)!, markdown = studyMarkdown(study);
  assert.deepEqual(headings(markdown), [
    `# ${study.question}`, `## ${DOC.goal}`, `## ${DOC.review}`, "### Round 1", "### Round 2", `## ${DOC.question}`, `## ${DOC.experiment}`,
    `## ${DOC.runs}`, "### Run 1 · 15 hours", "### Run 2 · 2 hours", "### Run 3 · 2 to 3 hours", `## ${DOC.result}`, "## Run history", `## ${DOC.received}`,
  ]);
  inOrder(markdown, [
    study.goal,
    "61 sources in 12 searches", ...review.ideas.map((idea) => idea.name), DOC.careful,
    ...study.example.map((row) => row.sum),
    study.plan!, ...study.methods.map((m) => m.name), ...study.constant, ...study.checks.map((c) => c.target), DOC.launch,
    ...study.runs.flatMap((run) => [run.step.saw, run.step.changed, run.step.because].filter((line): line is string => line !== null)),
    study.result.number, study.result.measure, study.result.target, study.result.word,
    "One launch, three runs, 19 to 20 hours of compute. No new prompts, no manual restarts.",
    `${ORIGIN}/?example=encrypted-math`,
  ]);
  for (const idea of review.ideas) assert.ok(markdown.includes(idea.hypothesis), `${idea.id} keeps its claim`);
  for (const lesson of review.lessons) assert.ok(markdown.includes(lesson), "a lesson the lab learned");
  for (const criterion of review.criteria) assert.ok(markdown.includes(criterion.question), `${criterion.id} says what it asks`);
});

test("the result that fell short gets the same report, with only what its record holds", () => {
  const study = TRAILS, markdown = studyMarkdown(study);
  assert.deepEqual(headings(markdown), [`# ${study.goal}`, `## ${DOC.goal}`, `## ${DOC.review}`, `## ${DOC.experiment}`, `## ${DOC.result}`, `## ${DOC.received}`]);
  inOrder(markdown, [
    study.goal, "26 sources", "Two Read Echo", "5,500 questions",
    study.result.number, study.result.measure, study.result.target, study.result.word,
    ...study.checks.map((c) => `${c.name}: ${c.said}`), study.next!,
    `${ORIGIN}/?example=scent-trails`,
  ]);
  for (const absent of ["Round 1", "Run 1", "Run history", "searches", "hours"]) assert.ok(!markdown.includes(absent), `"${absent}" is not on record for this study`);
});

test("a report never hedges and never states a number its record does not hold", () => {
  for (const study of STUDIES) {
    const markdown = studyMarkdown(study), held = record(study);
    assert.doesNotMatch(markdown, HEDGE, study.slug);
    const numbers = markdown.match(/\d+(?:[.,]\d+)*/g) ?? [];
    assert.ok(numbers.length > 0);
    for (const number of numbers) assert.ok(held.includes(number), `${study.slug}: ${number} is not in the record`);
  }
  for (const path of ["src/home/StudyReport.tsx", "src/home/study-markdown.ts", "src/home/study.ts"]) assert.doesNotMatch(read(path), HEDGE, path);
});

test("the page and the Markdown copy share their words", () => {
  const page = read("src/home/StudyReport.tsx");
  for (const key of ["goal", "review", "question", "experiment", "runs", "result", "received"]) assert.ok(page.includes(`title: DOC.${key},`), `the page titles a part with DOC.${key}`);
  assert.match(page, /studyMarkdown\(study\)/, "the download is the same document");
  assert.equal(ORIGIN, "https://rabbitholelabs.dev");
});
