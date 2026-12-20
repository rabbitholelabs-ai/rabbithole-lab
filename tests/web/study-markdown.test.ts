import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DOC, ORIGIN, studyMarkdown } from "../../apps/web/src/content/study-markdown.ts";
import { ENCRYPTED, reviewOf, STUDIES, type Study, totalHours, TRAILS } from "../../apps/web/src/content/study.ts";

// The Markdown copy of each recorded report, and the page that shows the same record.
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
/** The files that state the reports and the investigation. */
const PAGES = [
  "apps/web/src/docs/StudyReport.tsx",
  "apps/web/src/docs/parts.tsx",
  "apps/web/src/docs/Download.tsx",
  "apps/web/src/docs/Counts.tsx",
  "apps/web/src/content/library.ts",
  "apps/web/src/routes/Investigation.tsx",
  "apps/web/src/routes/Reports.tsx",
  "apps/web/src/routes/Report.tsx",
  "apps/web/src/content/copy.docs.ts",
  "apps/web/src/content/study-markdown.ts",
  "apps/web/src/content/study.ts",
];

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
    `${ORIGIN}/reports/encrypted-math`,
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
    `${ORIGIN}/reports/scent-trails`,
  ]);
  for (const absent of ["Round 1", "Run 1", "Run history", "searches", "hours"]) assert.ok(!markdown.includes(absent), `"${absent}" is not on record for this study`);
});

test("the careful review wording survives word for word", () => {
  assert.equal(DOC.careful, "A survivor is a hypothesis that cleared AI review. That is not proof. The review reads titles and abstracts, not full texts, and “no match in our search” does not certify that an idea is new.");
  assert.equal(DOC.launch, "The person sets a budget and compute hours and launches the test once. That approval is the only thing asked of them.");
  const markdown = studyMarkdown(ENCRYPTED);
  assert.ok(markdown.endsWith("\n") && !markdown.endsWith("\n\n"), "one newline at the end");
  assert.ok(markdown.includes("Two ideas proposed. One struck down. One survived. Every idea faces the same four review checks, fixed before the first idea exists."));
});

test("a report never hedges and never states a number its record does not hold", () => {
  for (const study of STUDIES) {
    const markdown = studyMarkdown(study), held = record(study);
    assert.doesNotMatch(markdown, HEDGE, study.slug);
    const numbers = markdown.match(/\d+(?:[.,]\d+)*/g) ?? [];
    assert.ok(numbers.length > 0);
    for (const number of numbers) assert.ok(held.includes(number), `${study.slug}: ${number} is not in the record`);
  }
  for (const path of PAGES) assert.doesNotMatch(read(path), HEDGE, path);
});

test("the page and the Markdown copy share their words", () => {
  const page = read("apps/web/src/docs/StudyReport.tsx");
  for (const key of ["goal", "review", "question", "experiment", "runs", "result", "received"]) assert.ok(page.includes(`title: DOC.${key},`), `the page titles a part with DOC.${key}`);
  assert.match(page, /<Download study=\{study\} \/>/, "the report offers its Markdown copy");
  // A post's parts are titled without numbers, and its Markdown copy is offered at the end, with what else can be checked.
  assert.doesNotMatch(page, /doc-num" aria-hidden/, "no part numbers in the headings");
  assert.ok(page.indexOf("<CheckIt study={study} />") > page.indexOf("{parts.map((part) => (\n        <section"), "the download comes after the parts");
  const download = read("apps/web/src/docs/Download.tsx");
  assert.match(download, /studyMarkdown\(study\)/, "the download is the same document");
  assert.match(download, /`rabbithole-\$\{study\.slug\}\.md`/, "the file keeps its old name");
  assert.doesNotMatch(download, /className="btn"/, "the download is a quiet button, not the primary");
  assert.equal(ORIGIN, "https://rabbitholelabs.dev");
});

// The download is the old site's download, byte for byte, except for the report's own address, which moved from
// /?example=<slug> to /reports/<slug>. The old module is a git-ignored reference copy (reviews/old-src), so this
// check runs where that copy exists and is skipped elsewhere.
const OLD = new URL("../../reviews/old-src/home/study-markdown.ts", import.meta.url);
test("the download matches the old site's, except for the new report addresses", { skip: !existsSync(OLD) && "no reference copy of the old site" }, async () => {
  const old = await import(OLD.href);
  const oldStudy = await import(new URL("../../reviews/old-src/home/study.ts", import.meta.url).href);
  const moved = (text: string) => text.replace(/\/\?example=([a-z-]+)/g, "/reports/$1");
  for (const study of STUDIES) {
    const before = old.studyMarkdown(oldStudy.STUDIES.find((s: Study) => s.slug === study.slug));
    const now = studyMarkdown(study);
    assert.ok(before.includes(`/?example=${study.slug}`), "the old download named the old address");
    assert.ok(!now.includes("?example="), "the new download names only new addresses");
    assert.equal(now, moved(before), `${study.slug}: identical except for the address`);
  }
});

// The downloads, pinned: the Markdown each report hands out is committed (tests/web/golden/<slug>.md), so any change to
// a download shows up in review. They were checked once against the old site's module above (identical except for the
// addresses) while its reference copy was at hand; regenerate them only when a change to a download is intended.
test("each report's download is exactly its golden copy, and names only new addresses", () => {
  for (const study of STUDIES) {
    const golden = read(`tests/web/golden/${study.slug}.md`);
    assert.ok(!golden.includes("?example="), `${study.slug}: the golden copy names an old address`);
    assert.equal(studyMarkdown(study), golden, `${study.slug}: the download changed`);
  }
});
