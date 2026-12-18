// The homepage's words, and the facts of the featured investigation as the page states them.
// Facts are never typed here: each line is made from the recorded study (study.ts) and its review record
// (specimens.ts), in the words the report already uses for them (study-markdown.ts), so the page cannot say a number
// the record does not hold (tests/web/home-facts.test.ts).
// The head of index.html carries `meta` word for word (tests/web/delivery.test.ts).
import { DOC, historyGot, ideaTally } from "./study-markdown.ts";
import { ENCRYPTED, reviewOf, type Study } from "./study.ts";

export const HOME = {
  meta: {
    title: "Rabbithole: give your agent a research lab",
    description: "Tell your AI agent a goal. Rabbithole derives a question worth testing, runs the experiments on its own hardware and brings the results and run history back to your agent.",
  },
  hero: {
    title: "Give your agent a research lab.",
    lead: "Tell your AI agent a goal. Rabbithole derives a question worth testing, runs the experiments on its own hardware and brings the results back to your agent.",
  },
  ask: {
    label: "What is your goal?",
    submit: "Dig in",
    tooShort: "Enter at least three characters to start.",
    direct: "I already have a precise question",
  },
  investigation: {
    heading: "One investigation",
    whole: "See the whole investigation",
    report: "Open the report",
  },
  clients: {
    heading: "Works in your agent.",
    label: "Agent connections",
    connect: "Connect your agent",
    // Only apps that connect today, each with its setup on /connect under the same id. We invent no logos.
    apps: [
      { id: "claude", name: "Claude" },
      { id: "cursor", name: "Cursor" },
      { id: "copilot", name: "GitHub Copilot" },
      { id: "gemini", name: "Gemini CLI" },
      { id: "other", name: "Any MCP app" },
    ],
  },
  end: {
    line: "Accelerating scientific discovery.",
  },
} as const;

/** The featured investigation. */
export const FEATURED = ENCRYPTED;

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What the homepage says about a recorded study: its question, three plain lines of fact (worded as the report words
    them), the one result, and the same facts in words for the figure beside them. A fact the record does not hold
    leaves its line out. */
export function investigationFacts(study: Study) {
  const review = reviewOf(study);
  const ideas = review ? review.ideas.length : null;
  const survivors = review ? review.ideas.filter((idea) => idea.status === "survived").length : null;
  const struck = review ? review.ideas.filter((idea) => idea.status === "struck").length : null;
  const runs = study.runs.length;
  const lines = [
    `${study.sources} ${DOC.counts.sources.toLowerCase()}.`,
    review && review.ideas.length ? ideaTally(review) : null,
    runs ? historyGot(study) : null,
  ].filter((line): line is string => line !== null);
  const figure = [
    `${count(study.sources, "source", "sources")} around the question.`,
    ideas !== null && survivors !== null && struck !== null
      ? `Of ${count(ideas, "idea", "ideas")}, ${struck} ${struck === 1 ? "was" : "were"} struck down in review and ${survivors} survived it.`
      : null,
  ].filter(Boolean).join(" ");
  return {
    question: study.question ?? study.goal,
    sources: study.sources,
    ideas,
    survivors,
    struck,
    runs,
    lines,
    result: { number: study.result.number, measure: study.result.measure },
    figure,
  };
}
