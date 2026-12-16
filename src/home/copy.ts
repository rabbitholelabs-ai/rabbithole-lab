// Heading: one heading split around its carrot phrase. Render `before`, then `accent` in carrot, then `after`.
// TwoTone: the house sub-heading. `bold` is the ink claim and `soft` continues it in the same paragraph.
export type Heading = { before: string; accent: string; after: string };
export type TwoTone = { bold: string; soft: string };

// Every word the homepage shows, in one voice. The page follows one investigation: a goal, a question worth testing,
// a launch, the experiment, and the results back in the agent's chat. Facts about the two studies live in study.ts.
// Text in {braces} is a placeholder the component fills in.
// Lines marked "fixed" are found by name in scripts/check-browser.py. Change them together with the check.
export const COPY = {
  meta: {
    title: "Rabbithole: give your agent a research lab",
    description: "Tell your AI agent a goal. Rabbithole derives a question worth testing, runs the experiments on its own hardware and brings the results and run history back to your agent.",
    tagline: "Give your agent a research lab.",
  },

  nav: {
    brand: "Rabbithole",
    stage: "Alpha",
    label: "Sections",
    links: [
      { id: "question", label: "The question" },
      { id: "experiment", label: "The experiment" },
      { id: "agents", label: "Your agent" },
      { id: "record", label: "The record" },
      { id: "faq", label: "FAQ" },
    ],
    cta: "Start a dig",
    menu: { title: "Menu", open: "Open the menu", close: "Close the menu", setup: "Agent setup", skip: "Skip to the goal box", top: "Back to the top" },
  },

  hero: {
    h1: { before: "Give your agent ", accent: "a research lab", after: "." },
    lead: "Tell your AI agent a goal. Rabbithole derives a question worth testing, runs the experiments on its own hardware and brings the results back to your agent.",
    watch: "Watch one investigation",
    secondary: "Connect your agent", // fixed, and the only link on the page with this name
    ask: {
      label: "What is your goal?", // fixed
      modes: { guided: "Guided dig", direct: "I already have a precise question" }, // direct is fixed
      submit: "Dig in",
      tooShort: "Enter at least three characters to start.",
    },
  },

  // The replay under the hero. Seven beats, one caption each, the same study from the goal to the result.
  stage: {
    label: "One investigation, start to finish",
    window: "One investigation · {name}",
    rest: "One goal, one launch, three runs on Rabbithole’s own hardware, and the result back in the agent’s chat.",
    play: "Play the replay",
    playShort: "Play",
    pause: "Pause",
    again: "Replay",
    next: "Next step",
    nextShort: "Next",
    beatsLabel: "Steps of the investigation",
    beat: "Step {n}: {name}",
    step: "Step {n} of {of} · {name}",
    whole: "The whole investigation",
    surface: "Your agent’s chat",
    soil: "Rabbithole’s lab",
    deep: "Rabbithole’s own hardware",
    beats: [
      { id: "goal", name: "The goal", caption: "A person tells their own agent what they want. The agent calls Rabbithole." },
      { id: "dig", name: "The dig", caption: "Rabbithole reviews the field: {searches} searches, {sources} sources. An idea that may already be known is struck down." },
      { id: "question", name: "The question", caption: "The surviving idea becomes a question worth testing, with its checks fixed in advance." },
      { id: "launch", name: "Launch", caption: "The person sets a budget and compute hours, then launches. That approval is all Rabbithole asks." },
      { id: "methods", name: "Two methods", caption: "One encrypted input, two methods. Everything else is held the same." },
      { id: "runs", name: "Three runs", caption: "The experiment runs for hours on Rabbithole’s own hardware. Each result shapes the next test." },
      { id: "return", name: "The return", caption: "The result and the full run history come back to the agent’s chat." },
    ],
  },

  // The chat, the cards and the run view. The same parts draw the replay, the launch step, the agent's side and the reports.
  parts: {
    you: "You",
    agent: "Your agent",
    lab: "Rabbithole",
    anyAgent: "Any MCP agent",
    calls: "Calls Rabbithole with the goal.",
    sends: { goal: "goal", question: "question", launch: "launch", result: "result" },
    sendsTo: "sends the {what} to", // read aloud around the word on the wire: "Your agent sends the goal to Rabbithole"
    getsFrom: "receives the {what} from",
    proposed: "Proposed test",
    struck: "Struck down",
    survived: "Survived",
    lesson: "Lesson",
    reviewed: "Reviewed {sources} sources in {searches} searches.",
    reviewedSources: "Reviewed {sources} sources.",
    derived: "Rabbithole derived a question worth testing.",
    questionLabel: "Question",
    checksLabel: "Checks fixed in advance",
    methodsLabel: "Two methods",
    constantLabel: "Held the same",
    exampleLabel: "In small numbers",
    budget: "Budget",
    hours: "Compute hours",
    approved: "Approved",
    launch: "Launch",
    launched: "Launched",
    running: "Running",
    oneClick: "One click. Nothing else is asked.",
    waiting: "{hours} later, the agent checks back.",
    run: "Run {n}",
    hoursEach: "{hours} of compute",
    saw: "Saw",
    changed: "Changed",
    because: "Because",
    resultLabel: "Result",
    history: "Run history",
    historyLine: "One launch, {runs} runs, {hours} of compute. No new prompts, no manual restarts.",
    verdict: { pass: "Passes", fail: "Fell short", unclear: "Unclear" },
    report: "Open the full report",
    hardware: "Rabbithole’s own hardware",
    input: "One encrypted input",
    stops: "The lab stops.",
    next: "A sharper question",
  },

  proof: {
    indexes: "Reads papers and datasets from",
    sources: "Paper and dataset sources",
    apps: "Works in your agent",
    connections: "Agent connections",
  },

  question: {
    label: "THE QUESTION",
    h2: { before: "First it digs for ", accent: "a question worth testing", after: "." },
    sub: {
      bold: "You bring a goal. The lab brings the question.",
      soft: "Specialists propose rival ideas and strike down the weak ones.",
    },
    from: "The goal, in the person’s words",
    to: "The question Rabbithole derived",
    lab: "The goal, in the lab’s words",
    listHeading: "Recorded digs",
    ideasLabel: "Ideas in this dig",
    meta: { ran: "Ran {date}", searches: "{n} searches", sources: "{n} sources", round: "1 round", rounds: "{n} rounds" },
    counters: { proposed: "Proposed", struck: "Struck down", survived: "Survived", cost: "Est. cost", time: "Time" },
    verdicts: { survived: "Survived", struck: "Struck down", known: "Known already", unknown: "Unknown" },
    checkWords: { pass: "Passed", fail: "Failed", unknown: "Unknown" },
    closest: "Closest earlier work",
    adds: "What this adds",
    realRuns: "Every idea and verdict comes from a recorded dig. A survivor cleared AI review; that is not proof.",
  },

  experiment: {
    label: "THE EXPERIMENT",
    h2: { before: "Then it ", accent: "runs the experiment", after: "." },
    sub: {
      bold: "You approve a budget and compute hours. That is all Rabbithole asks.",
      soft: "The experiment runs for hours on Rabbithole’s own hardware, and each result shapes the next test until the evidence says stop.",
    },
    budgetLabel: "Budget",
    budgetUnit: "in US dollars",
    budgetHint: "The most this experiment may spend.",
    hoursLabel: "Compute hours",
    hoursUnit: "hours",
    hoursHint: "This study used {hours}.",
    launch: "Launch the experiment",
    relaunch: "Launch again",
    needBudget: "Set a budget before you launch.",
    budgetNumber: "Enter the budget as a number of dollars.",
    budgetAbove: "Set a budget above $0.",
    budgetCents: "Enter the budget in dollars and cents.",
    needHours: "This study needs at least {n} compute hours.",
    hoursWhole: "Enter the compute hours as a whole number.",
    viewsLabel: "The launch step",
    planTab: "Proposed test",
    runTab: "The run",
    planWindow: "Proposed test",
    runWindow: "The run",
    idle: "Recorded run",
    live: "Running",
    done: "Finished",
    elapsed: "{hours} elapsed",
    hoursShort: "{n} h",
    caps: "Your caps: ${budget} · {hours} compute hours",
    skip: "Skip to the result",
  },

  agents: {
    label: "YOUR AGENT",
    h2: { before: "All of it comes back to ", accent: "your agent’s chat", after: "." },
    sub: {
      bold: "Your agent calls Rabbithole through MCP.",
      soft: "It starts investigations, checks on them and returns with the evidence and the run history.",
    },
    chatTitle: "Your agent · chat",
    listTitle: "Investigations",
    listLead: "One agent, several investigations.",
    columns: { name: "Investigation", state: "State", step: "Step" },
    states: { result: "Result back", ready: "Question ready" },
    steps: { runs: "Run {n} of {n}", experiment: "{name} · {sample}", review: "Review finished" },
    times: { hours: "{hours} of compute", seconds: "{seconds} seconds of review" },
    viewsLabel: "Choose a view",
    views: { chat: "Chat", list: "Investigations", connect: "Connect" },
    howTitle: "How to connect",
    choose: "Choose your app", // fixed, in scripts/browser_connector.py
    interfaces: "MCP · HTTP API · SDK",
    tabs: { prompt: "Prompt", mcp: "MCP", sdk: "SDK", curl: "cURL" }, // fixed, in scripts/browser_connector.py
    copy: { prompt: "Copy the prompt", mcp: "Copy the MCP example", sdk: "Copy the SDK example", curl: "Copy the cURL example" },
    examplesLabel: "Ways to call Rabbithole",
    notes: {
      prompt: "Paste this into your agent once it is connected.",
      mcp: "For Claude Code. Set RABBITHOLE_API_KEY in your shell first.",
      sdk: "Build the SDK from the repository. The check is free.",
      curl: "A free check. It starts nothing and spends nothing.",
    },
    prompt: "Use Rabbithole on this goal: find a way to make encrypted calculations more accurate. Show me the scope and the spending cap, then stop before you start.",
    // What each example answers with. The answers themselves are built from the contract, in Agents.tsx.
    answers: {
      prompt: { title: "Your agent gets back", state: "Tool result" },
      mcp: { title: "Your agent can now call", state: "{n} tools" },
      sdk: { title: "What the check returns", state: "200 OK" },
      curl: { title: "What comes back", state: "200 OK" },
    },
    agentBlock: {
      title: "Are you an AI agent?",
      body: "Call rabbithole_preview_research to check the question, scope and budget for free before starting a dig.",
      action: "Open the API reference",
    },
  },

  trails: {
    label: "SCENT TRAILS",
    h2: { before: "A result that falls short gets ", accent: "the same care", after: "." },
    sub: {
      bold: "Not every experiment meets its target.",
      soft: "Rabbithole reports that just as plainly, with the sharper question the evidence points to.",
    },
    steps: { review: "The review", experiment: "The experiment" },
    reviewLine: "Rabbithole reviews {sources} sources and proposes an experiment.",
    experimentLine: "It runs {name} across {sample}.",
    report: "Open the Scent Trails report",
  },

  record: {
    label: "THE RECORD",
    h2: { before: "Keep ", accent: "the whole record", after: "." },
    sub: {
      bold: "Every investigation leaves a report and a notebook page.",
      soft: "The report holds the review, the experiment history and the result. The notebook page carries your name.",
    },
    reportTitle: "The report",
    reportBody: "The goal, the derived question, every idea and verdict, each run and what changed after it, and the result.",
    reports: {
      featured: "Open the encrypted-math report",
      sample: "Explore the earworm sample report", // fixed
    },
    // The notebook page. The same words head the sections of its Markdown copy (notebook-entry.ts).
    page: "Notebook page",
    fields: {
      entry: "Entry",
      field: "Field",
      ran: "Run date",
      question: "Question",
      hypothesis: "Hypothesis",
      closest: "Closest earlier work",
      adds: "What this adds",
      baseline: "Compared against",
      falsify: "How to prove it wrong",
      result: "Experiment result",
      verdict: "Verdict",
      report: "Full report",
      limitations: "Limitations",
    },
    stamp: { title: "Survived AI review", checks: "{passed} of {total} checks", passed: "{passed} of {total} checks passed" },
    sign: "Sign this page",
    namePlaceholder: "Your name",
    nameHelper: "Your name stays in this browser. Signing this sample gives no authorship credit.",
    actions: { download: "Download Markdown", started: "Download started", failed: "Couldn’t start the download. Try again." },
  },

  faq: {
    label: "FAQ",
    h2: { before: "Questions, ", accent: "answered plainly", after: "." },
    listLabel: "Questions",
    items: [
      {
        q: "Who comes up with the question?",
        short: "The question",
        a: "Rabbithole does. You give your agent a goal in your own words. The lab reviews the field, strikes down weak ideas and derives a question worth testing, with its checks fixed in advance.",
      },
      {
        q: "Where do the experiments run?",
        short: "Where it runs",
        a: "On Rabbithole’s own hardware. You approve a budget and compute hours, and the lab does the rest. Nothing runs on your machine.",
      },
      {
        q: "What do I have to do?",
        short: "Your part",
        a: "Approve the launch. You see the proposed test, set a budget and compute hours, and launch. Between runs the lab adapts on its own: no new prompts, no manual restarts.",
      },
      {
        q: "What comes back?",
        short: "What comes back",
        a: "The finding and its uncertainty, the failed attempts and the full run history, in your agent’s chat. The same record is kept as a report you can download in Markdown or JSON.",
      },
      {
        q: "Is the idea really new?",
        short: "Is it new?",
        a: "A survivor cleared AI review against the evidence the lab inspected: paper titles and abstracts, not full texts. A search can miss relevant papers, so the report shows the closest earlier work and you can judge the gap yourself.",
      },
      {
        q: "What happens to my questions?",
        short: "Your privacy",
        a: "They stay private to your account, and no other account can open your digs or reports. To do the work, the lab sends your question to its AI models and to the paper indexes it searches. Digs are kept, and there is no delete button.",
      },
    ],
  },

  closing: {
    label: "YOUR TURN",
    h2: { before: "Go down. Come back with ", accent: "something new", after: "." },
    line: "Give the lab a goal and see what comes back up.",
    askLabel: "Name your goal", // must differ from hero.ask.label, which the browser checks find by label
    agentLine: "Are you an AI agent?",
    agentLink: "Open the API reference",
    runs: {
      title: "Your digs",
      empty: "No digs yet. Your first one will show up here.",
      note: "Private to this browser’s guest account, including digs your agent started with one of its keys.",
    },
  },

  footer: {
    label: "Bedrock",
    nav: "Footer",
    columns: [
      { title: "The investigation", links: ["The question", "The experiment", "Scent Trails", "The record"] },
      { title: "For agents", links: ["Agent setup", "MCP", "TypeScript SDK", "API reference"] },
      { title: "Reports", links: ["Encrypted-math report", "Scent Trails report", "Earworm sample report", "Your digs"] },
    ],
    backToTop: "Back to the surface",
    newTab: " (opens in a new tab)",
    status: "API v1 · alpha",
    smallPrint: "Rabbithole is in alpha. The lab reads titles and abstracts, not full papers, and AI review is not proof.",
  },
} as const satisfies Shape;

// The shape the page is built against. It fails the build if a section loses a string or a list changes length.
type Of<T, N extends number, R extends readonly T[] = readonly []> = R["length"] extends N ? R : Of<T, N, readonly [...R, T]>;
type Section = { label: string; h2: Heading; sub: TwoTone };
type Cell = { title: string; body: string };
export type BeatId = "goal" | "dig" | "question" | "launch" | "methods" | "runs" | "return";
export type NavId = "question" | "experiment" | "agents" | "record" | "faq";
type Shape = {
  meta: { title: string; description: string; tagline: string };
  nav: { brand: string; stage: string; label: string; links: Of<{ id: NavId; label: string }, 5>; cta: string; menu: Record<"title" | "open" | "close" | "setup" | "skip" | "top", string> };
  hero: {
    h1: Heading; lead: string; watch: string; secondary: string;
    ask: { label: string; modes: { guided: string; direct: string }; submit: string; tooShort: string };
  };
  stage: {
    label: string; window: string; rest: string; play: string; playShort: string; pause: string; again: string; next: string; nextShort: string; beatsLabel: string; beat: string;
    step: string; whole: string; surface: string; soil: string; deep: string; beats: Of<{ id: BeatId; name: string; caption: string }, 7>;
  };
  parts: Record<
    | "you" | "agent" | "lab" | "anyAgent" | "calls" | "reviewed" | "reviewedSources" | "derived" | "questionLabel" | "checksLabel" | "methodsLabel" | "constantLabel" | "exampleLabel"
    | "budget" | "hours" | "approved" | "launch" | "launched" | "running" | "oneClick" | "waiting" | "run" | "hoursEach" | "saw" | "changed" | "because" | "resultLabel"
    | "history" | "historyLine" | "report" | "hardware" | "input" | "stops" | "next" | "sendsTo" | "getsFrom" | "proposed" | "struck" | "survived" | "lesson", string
  > & { sends: Record<"goal" | "question" | "launch" | "result", string>; verdict: Record<"pass" | "fail" | "unclear", string> };
  proof: Record<"indexes" | "sources" | "apps" | "connections", string>;
  question: Section & {
    from: string; to: string; lab: string; listHeading: string; ideasLabel: string;
    meta: Record<"ran" | "searches" | "sources" | "round" | "rounds", string>;
    counters: Record<"proposed" | "struck" | "survived" | "cost" | "time", string>;
    verdicts: Record<"survived" | "struck" | "known" | "unknown", string>;
    checkWords: Record<"pass" | "fail" | "unknown", string>;
    closest: string; adds: string; realRuns: string;
  };
  experiment: Section & Record<
    | "budgetLabel" | "budgetUnit" | "budgetHint" | "hoursLabel" | "hoursUnit" | "hoursHint" | "launch" | "relaunch"
    | "needBudget" | "budgetNumber" | "budgetAbove" | "budgetCents" | "needHours" | "hoursWhole"
    | "viewsLabel" | "planTab" | "runTab" | "planWindow" | "runWindow" | "idle" | "live" | "done" | "elapsed" | "hoursShort" | "caps" | "skip", string
  >;
  agents: Section & {
    chatTitle: string; listTitle: string; listLead: string;
    columns: Record<"name" | "state" | "step", string>;
    states: Record<"result" | "ready", string>; steps: Record<"runs" | "experiment" | "review", string>; times: Record<"hours" | "seconds", string>;
    viewsLabel: string; views: Record<"chat" | "list" | "connect", string>; howTitle: string; choose: string; interfaces: string;
    tabs: Record<"prompt" | "mcp" | "sdk" | "curl", string>; copy: Record<"prompt" | "mcp" | "sdk" | "curl", string>; examplesLabel: string; prompt: string; notes: Record<"prompt" | "mcp" | "sdk" | "curl", string>;
    answers: Record<"prompt" | "mcp" | "sdk" | "curl", { title: string; state: string }>;
    agentBlock: { title: string; body: string; action: string };
  };
  trails: Section & { steps: Record<"review" | "experiment", string>; reviewLine: string; experimentLine: string; report: string };
  record: Section & {
    reportTitle: string; reportBody: string; reports: Record<"featured" | "sample", string>; page: string;
    fields: Record<"entry" | "field" | "ran" | "question" | "hypothesis" | "closest" | "adds" | "baseline" | "falsify" | "result" | "verdict" | "report" | "limitations", string>;
    stamp: Record<"title" | "checks" | "passed", string>; sign: string; namePlaceholder: string; nameHelper: string;
    actions: Record<"download" | "started" | "failed", string>;
  };
  faq: { label: string; h2: Heading; listLabel: string; items: Of<{ q: string; short: string; a: string }, 6> };
  closing: { label: string; h2: Heading; line: string; askLabel: string; agentLine: string; agentLink: string; runs: { title: string; empty: string; note: string } };
  footer: { label: string; nav: string; columns: Of<{ title: string; links: readonly string[] }, 3>; backToTop: string; newTab: string; status: string; smallPrint: string };
};
