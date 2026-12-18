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
    heading: "Your agent can read. A lab can test.",
    beats: [
      { title: "It works out what to test.", text: "Rival ideas are proposed and checked against earlier work. The weak ones are struck down." },
      { title: "It runs the experiment.", text: "On Rabbithole’s own hardware, inside the budget and compute hours you approve." },
      { title: "Each result shapes the next run.", text: "No new prompts and no restarts. The evidence and the run history come back to your agent." },
    ],
    more: "See one investigation, start to finish",
    figure: "An agent joined by one line to a lab, where a single point keeps travelling round a ring.",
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
