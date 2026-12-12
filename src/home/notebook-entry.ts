import { STANDARD_LIMITATIONS } from "../../packages/contracts/src/report.ts";
import { SPECIMENS, type Specimen } from "./specimens.ts";

export const ENTRIES = ["ckks", "perovskite", "earworms"].flatMap((slug) => SPECIMENS.filter((s) => s.slug === slug));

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

/** A personal copy of the selected hypothesis. All research text comes from the saved run. */
export function notebookMarkdown(entry: Specimen, name: string) {
  const s = entry.survivor, prior = s.closest;
  const { passed, total } = reviewTally(entry);
  const parts = [
    `# Rabbithole notebook · ${s.name}`,
    [
      `- **Sample signature** — ${signature(name)}`,
      `- **Candidate** — ${s.id} · ${entry.field}`,
      `- **Run date** — ${entry.ranOn}`,
    ].join("\n"),
    "> A signature personalizes this sample only. It confers no authorship or discovery credit.",
    "## Question",
    entry.question,
    "## Hypothesis",
    `**Survived AI review** (${passed} of ${total} checks passed) · **Test not run**`,
    s.claim,
  ];
  if (prior) {
    const title = prior.url ? `[${prior.title}](${prior.url})` : prior.title;
    parts.push("## Closest earlier work", title + (prior.year ? ` (${prior.year})` : ""));
    if (s.shows) parts.push(s.shows);
  }
  if (s.adds) parts.push("## What this adds", s.adds);
  if (s.test) parts.push("## Proposed test (not run)", s.test);
  if (s.baseline) parts.push("### Baseline", s.baseline);
  if (s.proveWrong) parts.push("### How to prove it wrong", s.proveWrong);
  parts.push("## Limitations", STANDARD_LIMITATIONS.map((line) => `- ${line}`).join("\n"));
  return parts.join("\n\n") + "\n";
}
