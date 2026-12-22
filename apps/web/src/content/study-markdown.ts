// The Markdown copy of a recorded study's report. It holds the same record as the report page, in the same order:
// the goal, the review, the question, the experiment, each run, the result, the run history and what went back to
// the agent. Nothing here imports CSS or TSX, so node can build it in a test.
// Every fact comes from study.ts and the study's recorded review (specimens.ts). A block the record does not hold is left out.
import type { Idea, Specimen } from "./specimens.ts";
import { recordedUrl, reviewOf, runHoursLong, type Study, totalHours } from "./study.ts";

/** Fill the {placeholders} in a line of copy. */
export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));

const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
/** A small number as a word: "three runs". */
export const word = (n: number) => COUNT[n] ?? String(n);

/** The words the report shares with the run view: labels for the test, the runs and the result. */
export const PARTS = {
  proposed: "Proposed test",
  struck: "Struck down",
  survived: "Survived",
  checksLabel: "Checks fixed in advance",
  methodsLabel: "Two methods",
  constantLabel: "Held the same",
  exampleLabel: "In small numbers",
  run: "Run {n}",
  saw: "Saw",
  changed: "Changed",
  because: "Because",
  history: "Run history",
  historyLine: "One launch, {runs} runs, {hours} of compute. No new prompts, no manual restarts.",
  next: "A sharper question",
} as const;
const P = PARTS;
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Where the reports live. The Markdown copy and the page both name this address. */
export const ORIGIN = "https://rabbitholelabs.dev";

/** The headings and sentences of the document. The report page reads the same ones,
    so the two never say one thing in two ways. */
export const DOC = {
  kind: "Recorded study",
  brand: "Rabbithole",
  status: "Result back",
  counts: { sources: "Sources reviewed", searches: "Searches", runs: "Runs", compute: "Compute", sample: "Tested across" },
  goal: "The goal",
  asks: "{who} asks their own agent:",
  calls: "Their agent calls Rabbithole with the goal.",
  review: "The review",
  reviews: "Rabbithole reviews {sources} sources in {searches} searches.",
  reviewsSources: "Rabbithole reviews {sources} sources.",
  same: "Every idea faces the same {checks} review checks, fixed before the first idea exists.",
  round: "Round {n}",
  team: "Team",
  idea: { survived: P.survived, struck: P.struck, unreviewed: "Not reviewed" },
  checkHead: "| Review check | Verdict |\n| --- | --- |",
  verdict: { pass: "Pass", fail: "Fail", unknown: "Unknown" },
  why: "Why it was struck down",
  lessons: "What the lab learned",
  closest: "Closest earlier work",
  adds: "What this adds",
  careful: "A survivor is a hypothesis that cleared AI review. That is not proof. The review reads titles and abstracts, not full texts, and “no match in our search” does not certify that an idea is new.",
  asksOf: "What each review check asks",
  question: "The question",
  labWords: "The goal, in the lab’s words",
  experiment: "The experiment",
  named: "Rabbithole proposes an experiment called {name}.",
  across: "It runs {name} across {sample}.",
  launch: "The person sets a budget and compute hours and launches the test once. That approval is the only thing asked of them.",
  labTest: "The proposed test, in the lab’s words",
  baseline: "Compared against",
  falsify: "How to prove it wrong",
  runs: "The runs",
  result: "The result",
  verdictLabel: "Verdict",
  received: "What the agent received",
  got: { result: "The result", checks: "The checks", history: "The run history", report: "The full report" },
} as const;

export type Round = { n: number; team: readonly string[]; ideas: Idea[] };
/** The review's ideas, grouped by the round that proposed them, with that round's team. */
export function roundsOf(review: Specimen): Round[] {
  const cycles = [...new Set(review.ideas.map((idea) => idea.cycle))].sort((a, b) => a - b);
  return cycles.map((n) => ({ n, team: review.team[n - 1] ?? [], ideas: review.ideas.filter((idea) => idea.cycle === n) }));
}
/** The round the lessons follow: the first one that struck an idea down. The next round starts from them. */
export const lessonRound = (review: Specimen) => (review.lessons.length ? roundsOf(review).find((round) => round.ideas.some((idea) => idea.status === "struck"))?.n : undefined);
/** "Two ideas proposed. One struck down. One survived." Only what the record holds is counted. */
export function ideaTally(review: Specimen) {
  const all = review.ideas.length, struck = review.ideas.filter((i) => i.status === "struck").length, survived = review.ideas.filter((i) => i.status === "survived").length;
  return [`${capital(word(all))} ${all === 1 ? "idea" : "ideas"} proposed.`, struck && `${capital(word(struck))} struck down.`, survived && `${capital(word(survived))} survived.`].filter(Boolean).join(" ");
}
/** The lab's own, more exact wording of the question the page states in plain words. */
export const labWords = (review: Specimen) => `${DOC.labWords}: ${review.question}`;
/** "three runs": the number of runs in words. */
export const runsWord = (study: Study) => `${word(study.runs.length)} ${study.runs.length === 1 ? "run" : "runs"}`;
/** The headline of the result in one line: "Median precision gain: ≥ 0.5 bit. Target met." */
export const resultLine = (study: Study) => `${study.result.measure}: ${study.result.number}. ${study.result.word}.`;
/** Every check and how it came out, in one line. */
export const checksLine = (study: Study) => study.checks.map((c) => `${c.name}: ${c.said}.`).join(" ");
/** What the run history holds, in one line: "Three runs, 19 to 20 hours of compute." */
export const historyGot = (study: Study) => `${capital(runsWord(study))}, ${totalHours(study)} of compute.`;

function ideaBlock(idea: Idea, review: Specimen): string[] {
  const s = review.survivor;
  const out = [
    `**${idea.name}** · ${DOC.idea[idea.status]}`,
    idea.hypothesis,
    [DOC.checkHead, ...idea.checks.map((c) => `| ${c.name} | ${DOC.verdict[c.result]} |`)].join("\n"),
  ];
  if (idea.why) out.push(`**${DOC.why}:** ${idea.why.check}: ${DOC.verdict[idea.why.result].toLowerCase()}. ${idea.why.note}`);
  if (idea.status === "survived" && idea.id === s.id) {
    if (s.closest) out.push(`**${DOC.closest}:** ${s.closest.url ? `[${s.closest.title}](${s.closest.url})` : s.closest.title}${s.closest.year ? ` (${s.closest.year})` : ""}${s.shows ? `. ${s.shows}` : ""}`);
    if (s.adds) out.push(`**${DOC.adds}:** ${s.adds}`);
  }
  return out;
}

/** The whole report as Markdown. `origin` is where the report lives, for the link at the end. */
export function studyMarkdown(study: Study, origin = ORIGIN): string {
  const review = reviewOf(study), r = study.result, runs = study.runs;
  const parts: string[] = [
    `# ${study.question ?? study.goal}`,
    `${DOC.kind} · ${study.field} · ${DOC.brand}`,
    `**${DOC.status}:** ${r.word}`,
    [
      `- ${DOC.counts.sources}: ${study.sources}`,
      study.searches !== null && `- ${DOC.counts.searches}: ${study.searches}`,
      runs.length > 0 && `- ${DOC.counts.runs}: ${runs.length}`,
      runs.length > 0 && `- ${DOC.counts.compute}: ${totalHours(study)}`,
      study.sample && `- ${DOC.counts.sample}: ${study.sample}`,
    ].filter(Boolean).join("\n"),

    `## ${DOC.goal}`,
    fill(DOC.asks, { who: study.who }),
    `> ${study.goal}`,
    DOC.calls,
    ...(review ? [labWords(review)] : []),

    `## ${DOC.review}`,
    study.searches === null ? fill(DOC.reviewsSources, { sources: study.sources }) : fill(DOC.reviews, { sources: study.sources, searches: study.searches }),
  ];

  if (review) {
    parts.push(`${ideaTally(review)} ${fill(DOC.same, { checks: word(review.criteria.length) })}`);
    const after = lessonRound(review);
    for (const round of roundsOf(review)) {
      parts.push(`### ${fill(DOC.round, { n: round.n })}`);
      if (round.team.length) parts.push(`${DOC.team}: ${round.team.join(", ")}`);
      for (const idea of round.ideas) parts.push(...ideaBlock(idea, review));
      if (round.n === after) parts.push(`**${DOC.lessons}**`, review.lessons.map((l) => `- ${l}`).join("\n"));
    }
    parts.push(DOC.careful, `**${DOC.asksOf}**`, review.criteria.map((c) => `- **${c.name}:** ${c.question}`).join("\n"));
  }

  if (study.question) {
    parts.push(`## ${DOC.question}`, study.question);
    if (study.example.length) parts.push(`${P.exampleLabel}:`, study.example.map((row) => `- ${row.label}: ${row.sum}`).join("\n"));
  }

  parts.push(`## ${DOC.experiment}`);
  if (study.experiment) parts.push(fill(DOC.named, { name: study.experiment }) + (study.sample ? ` ${fill(DOC.across, { name: study.experiment, sample: study.sample })}` : ""));
  if (study.plan) {
    // The checks belong to the proposed test, so they are listed only where the record describes one.
    parts.push(`**${P.proposed}:** ${study.plan}`);
    if (study.methods.length) parts.push(`${P.methodsLabel}:`, study.methods.map((m) => `- ${m.id}. ${m.name}: ${m.says}`).join("\n"));
    if (study.constant.length) parts.push(`${P.constantLabel}: ${study.constant.join("; ")}.`);
    if (study.checks.length) parts.push(`${P.checksLabel}:`, study.checks.map((c) => `- ${c.name}: ${c.target}`).join("\n"));
  }
  if (runs.length) parts.push(DOC.launch);
  if (review?.survivor.test) parts.push(`**${DOC.labTest}:** ${review.survivor.test}`);
  if (review?.survivor.baseline) parts.push(`**${DOC.baseline}:** ${review.survivor.baseline}`);
  if (review?.survivor.proveWrong) parts.push(`**${DOC.falsify}:** ${review.survivor.proveWrong}`);

  if (runs.length) {
    parts.push(`## ${DOC.runs}`);
    for (const run of runs) {
      parts.push(`### ${fill(P.run, { n: run.n })} · ${runHoursLong(run)}`, [
        run.step.saw && `- ${P.saw}: ${run.step.saw}`,
        `- ${P.changed}: ${run.step.changed}`,
        run.step.because && `- ${P.because}: ${run.step.because}`,
      ].filter(Boolean).join("\n"));
    }
  }

  parts.push(
    `## ${DOC.result}`,
    `**${r.number}** · ${r.measure}`,
    r.target,
    `${DOC.verdictLabel}: ${r.word}`,
    study.checks.map((c) => `- ${c.name}: ${c.said}`).join("\n"),
  );
  if (study.next) parts.push(`**${P.next}:** ${study.next}`);

  if (runs.length) parts.push(`## ${P.history}`, runs.map((run) => `- ${fill(P.run, { n: run.n })}: ${runHoursLong(run)}`).join("\n"), fill(P.historyLine, { runs: word(runs.length), hours: totalHours(study) }));

  parts.push(`## ${DOC.received}`, [
    `- ${DOC.got.result}: ${resultLine(study)}`,
    `- ${DOC.got.checks}: ${checksLine(study)}`,
    runs.length > 0 && `- ${DOC.got.history}: ${historyGot(study)}`,
    study.next && `- ${P.next}: ${study.next}`,
    `- ${DOC.got.report}: ${origin}${recordedUrl(study)}`,
  ].filter(Boolean).join("\n"));

  return parts.join("\n\n") + "\n";
}
