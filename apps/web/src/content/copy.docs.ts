// Every word the document screens show that the Markdown copy does not: the investigation's seven steps, the reports
// index and the report page's own lines. Words the page shares with the Markdown copy come from study-markdown.ts
// (DOC, PARTS), so the two never say one thing in two ways. Facts come from study.ts and specimens.ts, never from here.
// Text in {braces} is a placeholder the page fills in; counts ({runs}) come from the study, never typed here. Plain TypeScript, so node can read it in a test.

/** The investigation: the featured study told in seven steps, in the words of the old replay at rest. */
export const STAGE = {
  title: "One investigation, start to finish",
  kicker: "{name} · {field}",
  rest: "One goal, one launch, {runs} on Rabbithole’s own hardware, and the result back in the agent’s chat.",
  steps: [
    { id: "goal", name: "The goal", place: "Your agent’s chat", caption: "A person tells their own agent what they want. The agent calls Rabbithole." },
    { id: "dig", name: "The dig", place: "Rabbithole’s lab", caption: "Rabbithole reviews the field: {searches} searches, {sources} sources. An idea that may already be known is struck down." },
    { id: "question", name: "The question", place: "Your agent’s chat", caption: "The surviving idea becomes a question worth testing, with its checks fixed in advance." },
    { id: "launch", name: "Launch", place: null, caption: "The person sets a budget and compute hours, then launches. That approval is all Rabbithole asks." },
    { id: "methods", name: "Two methods", place: "Rabbithole’s own hardware", caption: "One encrypted input, two methods. Everything else is held the same." },
    { id: "runs", name: "{Runs}", place: null, caption: "The experiment runs for hours on Rabbithole’s own hardware. Each result shapes the next test." },
    { id: "return", name: "The return", place: "Your agent’s chat", caption: "The result and the full run history come back to the agent’s chat." },
  ],
  stepsLabel: "Steps of the investigation",
  report: "Open the full report",
  connect: "Connect your agent",
} as const;

/** The lines of the old chat, the launch and the run view, said plainly. */
export const SAYS = {
  you: "You",
  agent: "Your agent",
  theirAgent: "Their agent",
  calls: "Calls Rabbithole with the goal.",
  getsFrom: "{agent} receives the result from Rabbithole.",
  reviewed: "Reviewed {sources} sources in {searches} searches.",
  reviewedSources: "Reviewed {sources} sources.",
  lesson: "Lesson",
  questionLabel: "Question",
  budget: "Budget",
  hours: "Compute hours",
  approved: "Approved",
  launch: "Launch",
  launched: "Launched",
  oneClick: "One click. Nothing else is asked.",
  input: "One encrypted input",
  stops: "The lab stops.",
  resultLabel: "Result",
} as const;

/** The reports index. */
export const REPORTS = {
  title: "Technical Library",
  lead: "One recorded study, from the goal to the result.",
  // The reports the site lists and links, in order. The owner took the scent-trails study and the earworm sample off
  // the list (2026-12-20): their addresses still open, but nothing on the site, the sitemap or llms.txt points at them.
  order: ["encrypted-math"],
  sample: "Sample report",
  listLabel: "The reports",
  /** The one way in to /investigation, under the lead. */
  investigation: "One investigation, start to finish",
} as const;

/** Words only the report page has. */
export const PAGE = {
  contents: "In this report",
  more: "More from the record",
  download: "Download Markdown",
  started: "Download started",
  failed: "Couldn’t start the download. Try again.",
  earworm: "Earworm sample report | Rabbithole",
  opening: "Opening the sample report.",
  newTab: " (opens in a new tab)",
} as const;
