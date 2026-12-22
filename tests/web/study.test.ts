import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ENCRYPTED, recordedUrl, reviewOf, runHoursLong, STUDIES, studyUrl, totalHours, TRAILS } from "../../apps/web/src/content/study.ts";
import { countsLine, nextPost, POSTS } from "../../apps/web/src/content/library.ts";
import { REPORTS, STAGE } from "../../apps/web/src/content/copy.docs.ts";
import { capital, fill, historyGot, ideaTally, runsWord } from "../../apps/web/src/content/study-markdown.ts";
import { moved, parse, REPORT_SLUGS } from "../../apps/web/src/route.ts";

// The two recorded studies: every fact the site states about them, and where each one's report lives.
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("each recorded study is a post at its own address in the library, and the address its record names leads there", () => {
  assert.deepEqual(STUDIES.map((study) => study.slug), REPORT_SLUGS.filter((slug) => slug !== "earworms"));
  for (const study of STUDIES) {
    assert.equal(studyUrl(study), `/library/${study.slug}`);
    assert.deepEqual(parse(studyUrl(study), ""), { name: "report", slug: study.slug });
    // The record (what went back to the agent, the Markdown copy) keeps the address it was made with; it has moved.
    assert.equal(recordedUrl(study), `/reports/${study.slug}`);
    assert.equal(moved(recordedUrl(study)), studyUrl(study));
  }
  const route = read("apps/web/src/routes/Report.tsx");
  assert.match(route, /STUDIES\.find\(\(s\) => s\.slug === slug\)/);
  assert.match(route, /<StudyReport study=\{study\} \/>/);
  assert.match(route, /<NotFound what="report" \/>/, "a slug with no report is the not-found screen");
  assert.match(route, /screenCode\(import\("\.\/Run"\)\)/, "the sample's run page loads like any screen, with the standard failure");
});

test("the library lists one post; the two the owner took off the list keep their addresses", () => {
  assert.deepEqual(REPORTS.order, ["encrypted-math"]);
  assert.deepEqual(POSTS.map((post) => [post.slug, post.kind, post.href]), [["encrypted-math", "study", "/library/encrypted-math"]]);
  // The one post's outcome and counts are the record's; a post carries no date and no byline.
  assert.deepEqual(POSTS[0].outcome, { number: "≥ 0.5 bit", measure: "Median precision gain", word: "Target met" });
  assert.equal(countsLine(ENCRYPTED), "61 sources · 12 searches · 3 runs · 19 to 20 hours");
  assert.equal(countsLine(TRAILS), "26 sources · tested across 5,500 questions");
  for (const key of Object.keys(POSTS[0])) assert.doesNotMatch(key, /date|author|byline|published/i, key);
  // The next post: none after the only listed one; from an unlisted post, the newest listed one.
  assert.equal(nextPost("encrypted-math"), null);
  assert.equal(nextPost("scent-trails")?.slug, "encrypted-math");
  for (const slug of REPORTS.order) assert.ok((REPORT_SLUGS as readonly string[]).includes(slug), `${slug} is a report`);
  // Unlisted, not deleted: an old link to either still opens its report.
  for (const slug of ["scent-trails", "earworms"]) assert.ok((REPORT_SLUGS as readonly string[]).includes(slug), `${slug} still opens`);
  assert.doesNotMatch(REPORTS.lead, /earworm|sample|Two/);
  // The index has no way in to /investigation any more (the owner's decision, 2026-12-20); that page keeps its address.
  assert.doesNotMatch(read("apps/web/src/routes/Reports.tsx"), /investigation/);
  assert.ok(!("investigation" in REPORTS));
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

// Carried over from the homepage's old investigation section (now on /investigation and the report): the featured
// study's review and run history, in the report's own words.
test("the featured study's review and run history read as the record holds them", () => {
  const review = reviewOf(ENCRYPTED);
  assert.ok(review);
  assert.equal(review.ideas.length, 2);
  assert.deepEqual(["survived", "struck"].map((status) => review.ideas.filter((idea) => idea.status === status).length), [1, 1]);
  assert.equal(ideaTally(review), "Two ideas proposed. One struck down. One survived.");
  assert.equal(historyGot(ENCRYPTED), "Three runs, 19 to 20 hours of compute.");
  assert.doesNotMatch(`${ideaTally(review)} ${historyGot(ENCRYPTED)}`, /\bprove[dn]?\b|\bproof\b|breakthrough|\bnovel\b|discovery/i);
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

test("the investigation tells the featured study in seven steps, in the replay's words", () => {
  const counts = { runs: runsWord(ENCRYPTED), Runs: capital(runsWord(ENCRYPTED)) };
  assert.deepEqual(STAGE.steps.map((step) => fill(step.name, counts)), ["The goal", "The dig", "The question", "Launch", "Two methods", "Three runs", "The return"]);
  assert.deepEqual(STAGE.steps.map((step) => step.place), ["Your agent’s chat", "Rabbithole’s lab", "Your agent’s chat", null, "Rabbithole’s own hardware", null, "Your agent’s chat"]);
  assert.equal(fill(STAGE.rest, counts), "One goal, one launch, three runs on Rabbithole’s own hardware, and the result back in the agent’s chat.");
  const page = read("apps/web/src/routes/Investigation.tsx");
  assert.match(page, /const study = ENCRYPTED/, "every fact comes from the recorded study");
  assert.doesNotMatch(page, /\b\d{2,}\b/, "the page types no number of its own");
  assert.doesNotMatch(read("apps/web/src/content/copy.docs.ts"), /\b(three|Three) runs\b/, "the run count comes from the study");
});
