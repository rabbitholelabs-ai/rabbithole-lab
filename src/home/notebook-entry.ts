// The notebook page and its Markdown copy. The page belongs to the study the whole site follows: the hypothesis
// that survived its review, and the result of the experiment that tested it. The research text comes from the
// saved review (specimens.ts) and the result from the recorded study (study.ts). Nothing else is stated.
import { STANDARD_LIMITATIONS } from "../../packages/contracts/src/report.ts";
import { COPY } from "./copy.ts";
import type { Specimen } from "./specimens.ts";
import { labWords } from "./study-markdown.ts";
import { ENCRYPTED, reviewOf, runHoursLong, type Study, studyUrl, totalHours } from "./study.ts";
import { count, fill } from "./words.ts";

const C = COPY.record, F = C.fields, P = COPY.parts;
// The review's limitations hold for the hypothesis on this page. The contract's line that no experiment was run
// is true of a review on its own and false here, where the result is on the page, so it is left out.
export const REVIEW_LIMITATIONS = STANDARD_LIMITATIONS.filter((line) => !/^No experiment was run/.test(line));

export type Page = { study: Study; entry: Specimen };
const featured = reviewOf(ENCRYPTED);
if (!featured) throw new Error("The featured study has no recorded review.");
/** The one page the site shows. */
export const PAGE: Page = { study: ENCRYPTED, entry: featured };

export function reviewTally(entry: Specimen) {
  const checks = entry.ideas.find((idea) => idea.id === entry.survivor.id)?.checks ?? [];
  return { passed: checks.filter((c) => c.result === "pass").length, total: checks.length };
}

// Names are private input. Keep them on one line as literal text, even in Markdown readers
// that support raw HTML, remote images, and automatic links.
function signature(name: string) {
  const text = name.trim().replace(/\s+/g, " ");
  if (!text) return "Unsigned";
  if (/^[\p{L}\p{M} '’-]+$/u.test(text)) return text;
  const fence = "`".repeat(1 + Math.max(0, ...Array.from(text.matchAll(/`+/g), ([ticks]) => ticks.length)));
  return `${fence} ${text} ${fence}`;
}

/** A personal copy of the page: the question, the hypothesis and its review, the test, and how the experiment came out.
    `origin` is where the full report lives, for the link under the result. */
export function notebookMarkdown({ study, entry }: Page, name: string, origin = "https://rabbitholelabs.dev") {
  const s = entry.survivor, prior = s.closest, r = study.result, runs = study.runs;
  const parts = [
    `# Rabbithole notebook · ${s.name}`,
    [
      `- **Sample signature** — ${signature(name)}`,
      `- **Candidate** — ${s.id} · ${entry.field}`,
      `- **${F.ran}** — ${entry.ranOn}`,
    ].join("\n"),
    "> A signature personalizes this sample only. It confers no authorship or discovery credit.",
    `## ${F.question}`,
    ...(study.question ? [study.question, labWords(entry)] : [entry.question]),
    `## ${F.hypothesis}`,
    `**${C.stamp.title}** (${fill(C.stamp.passed, reviewTally(entry))})`,
    s.claim,
  ];
  if (prior) {
    const title = prior.url ? `[${prior.title}](${prior.url})` : prior.title;
    parts.push(`## ${F.closest}`, title + (prior.year ? ` (${prior.year})` : ""));
    if (s.shows) parts.push(s.shows);
  }
  if (s.adds) parts.push(`## ${F.adds}`, s.adds);
  if (s.test) parts.push(`## ${P.proposed}`, s.test);
  if (s.baseline) parts.push(`### ${F.baseline}`, s.baseline);
  if (s.proveWrong) parts.push(`### ${F.falsify}`, s.proveWrong);
  parts.push(
    `## ${F.result}`,
    `**${r.number}** · ${r.measure}`,
    r.target,
    `${F.verdict}: ${r.word}`,
    study.checks.map((c) => `- ${c.name}: ${c.said}`).join("\n"),
  );
  if (runs.length) {
    parts.push(
      `### ${P.history}`,
      runs.map((run) => `- ${fill(P.run, { n: run.n })}: ${runHoursLong(run)}`).join("\n"),
      fill(P.historyLine, { runs: count(runs.length), hours: totalHours(study) }),
    );
  }
  parts.push(`${F.report}: ${origin}${studyUrl(study)}`);
  parts.push(`## ${F.limitations}`, REVIEW_LIMITATIONS.map((line) => `- ${line}`).join("\n"));
  return parts.join("\n\n") + "\n";
}
