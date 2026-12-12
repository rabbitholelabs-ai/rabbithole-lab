// Prepare the inline replay once, when Vite loads the saved run. Full paper
// records and candidate descriptions stay in the source for the report fixtures.
import saved from "../src/featured.json" with { type: "json" };
import type { Node, Run } from "../src/data.ts";

const { run, nodes } = saved as unknown as { run: Run; nodes: Node[] };
if (!run.lab || !run.finding) throw new Error("The featured replay needs a completed lab and finding.");
const { name, mission, checks } = run.lab;
const finding = run.finding;

export const recording = {
  run: {
    question: run.question,
    lab: { name, mission, checks },
    finding: {
      name: finding.name, cycle: finding.cycle, tried: finding.tried, claim: finding.claim,
      checks: finding.checks, closest: finding.closest,
    },
  },
  nodes: nodes.map(({ id, parent_id, title, round, role, status, created_at, finished_at, brief, output }) => ({
    id, parent_id, title, round, role, status, created_at, finished_at,
    brief: role === "tool" || role === "skeptic" ? brief : null,
    output: output && {
      checks: output.checks, lessons: output.lessons, candidateCount: output.candidates?.length,
      papers: output.papers?.map(({ url }) => ({ url })),
    },
  })),
};
