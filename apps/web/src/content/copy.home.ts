// The homepage's words. The homepage states no measurement and names no study: the recorded studies live in Reports
// and on /investigation (tests/web/home-copy.test.ts).
// The head of index.html carries `meta` word for word (tests/web/delivery.test.ts).
import { ENCRYPTED } from "./study.ts";

export const HOME = {
  meta: {
    title: "Rabbithole: give your agent a research lab",
    description: "Tell your AI agent a goal. Rabbithole derives a question worth testing, runs the experiments on its own hardware and brings the results and run history back to your agent.",
  },
  hero: {
    title: "Give your agent a research lab.",
    lead: "A goal goes in. A question gets tested. Results come back.",
  },
  ask: {
    label: "What is your goal?",
    submit: "Dig in",
    tooShort: "Enter at least three characters to start.",
    direct: "I already have a precise question",
  },
  lab: {
    // The heading's two sentences, each on its own line from the wide width up.
    heading: ["A team of agents.", "Every result sends them deeper."],
    statements: [
      { title: "Specialists propose rival ideas.", text: "Reviewers try to strike each one down, against checks fixed before any idea existed." },
      { title: "Failure rebuilds the team.", text: "When every idea falls, the checks stay. The lab writes itself new rules and replaces the specialists who did not earn a place." },
      { title: "Then the experiment runs, for hours.", text: "On Rabbithole’s own hardware. Each result picks the next test, and all of it, failures included, comes back to your agent." },
    ],
    figure: "A team of agents circles one question, level after level down a shaft; ideas are struck out, the team changes, and one orange thread of evidence spirals deeper and returns to your agent.",
  },
  clients: {
    heading: "Plugs into the agent you already use.",
    label: "Agent connections",
    connect: "Connect your agent",
    // The agents Rabbithole plugs into. Each opens its own setup or status on /connect, under the same id as the
    // connect page's picker (tests/web/home-copy.test.ts). We invent no logos.
    apps: [
      { id: "claude", name: "Claude" },
      { id: "chatgpt", name: "ChatGPT" },
      { id: "cursor", name: "Cursor" },
      { id: "gemini", name: "Gemini CLI" },
      { id: "other", name: "Any MCP app" },
    ],
  },
  end: {
    line: "Accelerating scientific discovery.",
  },
} as const;

/** The recorded study whose goal the goal box shows as its example. */
export const FEATURED = ENCRYPTED;
