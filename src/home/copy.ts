import { TOOLS } from "../tools.ts";

const sourceList = (kind: "paper" | "dataset") =>
  new Intl.ListFormat("en-GB").format(TOOLS.filter(s => s.kind === kind).map(s => s.name));

// Heading: one heading split around its carrot phrase. Render `before`, then `accent` in carrot, then `after`.
// TwoTone: the house sub-heading. `bold` is the ink claim and `soft` continues it in the same paragraph.
export type Heading = { before: string; accent: string; after: string };
export type TwoTone = { bold: string; soft: string };

// Every word the homepage shows. Text in {braces} is a placeholder the component fills in.
// Lines marked "fixed" are found by name in scripts/check-browser.py. Do not reword them.
export const COPY = {
  meta: {
    title: "Rabbithole: put your name on something new",
    description: "Give your AI lab a research question. Explore competing hypotheses, see what the literature rules out and take home a test plan. Experiment launch is in preview.",
  },

  nav: {
    brand: "Rabbithole",
    stage: "Alpha",
    links: [
      { id: "why", label: "Why now" },
      { id: "how", label: "The dig" },
      { id: "notebook", label: "Notebook" },
      { id: "launch", label: "Launch" },
      { id: "agents", label: "Agents" },
      { id: "specimens", label: "Specimens" },
      { id: "access", label: "Access" },
    ],
    presence: "{n} here now",
    cta: "Start a dig",
  },

  hero: {
    pill: "Digs are live. Experiment launch is in preview.",
    h1: { before: "Put your name on ", accent: "something new", after: "." },
    lead: "Ask a question. RabbitHole autonomously reviews the evidence, designs and runs computational experiments, then analyzes the results.",
    primary: "Watch a real dig",
    secondary: "Connect your agent", // fixed, and the only link on the page with this name
    ask: {
      label: "What are you curious about?", // fixed
      placeholder: "A topic or a question…",
      placeholderShort: "A topic or a hunch…",
      modes: { guided: "Guided dig", direct: "I already have a precise question" }, // direct is fixed
      submit: "Dig in",
      tooShort: "Enter at least 3 characters.",
      examples: [
        "Why dreams feel real",
        "Computing on encrypted data",
        "Solar cells that recover overnight",
        "Why cats knock things off tables",
      ],
      fieldsLabel: "Or start from a field",
      fields: ["Biology", "Astronomy", "Neuroscience", "Cryptography", "Number theory", "Machine learning"],
      reassurance: "You review the question and spending cap before the dig starts.",
    },
  },

  proof: {
    indexes: "Searches for papers and datasets across",
    sources: "Paper and dataset sources",
    previous: "Previous source",
    next: "Next source",
    pause: "Pause source rotation",
    resume: "Resume source rotation",
    apps: "Connect your research tools",
  },

  replay: {
    titlePrefix: "Replay of a real run:",
    states: { digging: "DIGGING", surfaced: "SURFACED" },
    caption: "Six ideas proposed. Five struck down. One survived, after the lab revised its strategy.",
  },

  why: {
    label: "WHY NOW",
    h2: { before: "All you need now is ", accent: "a question", after: "." },
    sub: {
      bold: "Start with a question you can test.",
      soft: "Watch AI specialists search the literature, challenge each idea and explain their verdicts.",
    },
    listHeading: "Pick a curiosity",
    counters: { proposed: "Proposed", struck: "Struck down", survived: "Survived", cost: "Est. cost", time: "Time" },
    verdicts: { survived: "Survived", struck: "Struck down", known: "Known already", unknown: "Unknown" },
    realRuns: "These ideas and AI reviews come from recorded digs. Costs are estimates.",
  },

  how: {
    label: "THE DIG",
    h2: { before: "Follow one question ", accent: "all the way down", after: "." },
    steps: [
      {
        tab: "Build the lab",
        title: {
          bold: "A lab forms around your question.",
          soft: "It picks the specialists, the paper indexes and the checks every idea must pass.",
        },
        note: "The checks are locked before the first idea exists. The lab can never loosen them.",
      },
      {
        tab: "Search",
        title: {
          bold: "The specialists read what is already published.",
          soft: "Each one searches a paper index and reports what is known and what is still open.",
        },
        note: "The lab compares titles and abstracts. Several indexes can return the same paper.",
      },
      {
        tab: "Strike down",
        title: {
          bold: "Most ideas die here.",
          soft: "The lab proposes rival ideas, then holds each one up against published work and the locked checks.",
        },
        note: "A check marked unknown never counts as a pass.",
      },
      {
        tab: "Revise",
        title: {
          bold: "If nothing survives, the lab changes its plan.",
          soft: "It writes down what failed, swaps specialists and digs again, inside your spending cap.",
        },
        note: "It can rewrite its strategy. It can never rewrite the checks.",
      },
      {
        tab: "Surface",
        title: {
          bold: "One idea comes up alive.",
          soft: "It surfaces with its closest earlier work, its sources and a test that could prove it wrong.",
        },
        note: "Every struck-down idea stays in the report, with the reason it fell.",
      },
    ],
  },

  notebook: {
    label: "THE NOTEBOOK",
    h2: { before: "Keep a page of ", accent: "your own", after: "." },
    sub: {
      bold: "Sign a sample entry.",
      soft: "Choose a hypothesis from a real dig and take its source and proposed test with you.",
    },
    fields: {
      entry: "Entry",
      date: "Date",
      question: "Question",
      claim: "Claim",
      closest: "Closest earlier work",
      adds: "What this adds",
      falsify: "How to prove it wrong",
    },
    namePlaceholder: "Your name",
    nameHelper: "Your name stays in this browser. Signing this sample gives no authorship credit.",
    stamp: { title: "Survived AI review", checks: "{passed} of {total} checks" },
    actions: { start: "Start a dig", download: "Download Markdown" },
    sampleLink: "Explore the earworm sample report", // fixed
    footnote: "A survivor is a hypothesis worth testing, with the test attached. AI review is not proof.",
  },

  launch: {
    label: "LAUNCH",
    tag: "PREVIEW",
    h2: { before: "Then Rabbithole ", accent: "runs the experiment", after: "." },
    sub: {
      bold: "A surviving idea still needs its test.",
      soft: "Preview how a test would run on Rabbithole’s machines, from the first job in the queue to the final measurement.",
    },
    cells: [
      { title: "Managed compute", body: "Choose the test and its baseline. Rabbithole would handle the machines and the queue." },
      { title: "Runs for days", body: "Follow each stage of a longer experiment, even after you close the tab." },
      { title: "A stop rule up front", body: "Decide in advance when to stop measuring, even if the hypothesis fails." },
    ],
    console: {
      queued: "Queued",
      running: "Running",
      day: "Day {n} of ~{m}",
      stopRule: "Stop rule",
      result: "Result",
      computeHours: "Compute hours",
    },
    caption: "The test plans come from recorded digs. The queue and timings are simulated. No experiments are running.",
  },

  agents: {
    label: "FOR AGENTS",
    h2: { before: "One agent can dig ", accent: "a hundred holes", after: "." },
    sub: {
      bold: "Give your agent a research lab.",
      soft: "Preview a question, start a capped dig and retrieve the evidence in a consistent format. Alpha limits apply.",
    },
    tabs: { prompt: "Prompt", mcp: "MCP", sdk: "SDK", curl: "cURL" },
    prompt: "Use Rabbithole to preview a research question about why some songs get stuck in your head. Show me the scope and the spending cap, then stop before launch.",
    agentBlock: {
      title: "Are you an AI agent?",
      body: "Call rabbithole_preview_research to check the question, scope and budget for free before starting a run.",
      action: "Open the API reference",
    },
    scale: { running: "Digs running", struck: "Ideas struck down", survivors: "Survivors" },
    cells: [
      { title: "Private by default", body: "A dig belongs to the account that started it. No other account can open it." },
      { title: "Capped by your budget", body: "You set a spending cap on every dig. The lab stops there, and you can cancel any time." },
      { title: "The same report every time", body: "One structured format: every idea, its verdicts, its sources and the proposed test." },
    ],
  },

  specimens: {
    label: "SPECIMENS",
    h2: { before: "Ideas that ", accent: "made it out alive", after: "." },
    sub: {
      bold: "Six hypotheses survived AI review.",
      soft: "Open each proposed test to see what would rule it out.",
    },
    card: {
      field: "Field",
      survived: "Survived",
      struck: "Struck down",
      closest: "Closest earlier work",
      falsify: "Prove it wrong",
      cost: "Cost",
      time: "Time",
    },
    died: "{n} died so this one could live",
    diedNone: "No rival ideas in this dig", // for a dig where the survivor was the only idea proposed
  },

  access: {
    label: "ACCESS",
    h2: { before: "Pick your ", accent: "way down", after: "." },
    sub: {
      bold: "Digging is free while Rabbithole is in alpha.",
      soft: "Daily limits apply, and every dig is capped by a budget you set.",
    },
    plans: [
      {
        name: "Dig by hand",
        price: "Free in alpha",
        line: "For people, on the website.",
        points: [
          "Start from a topic or a precise question",
          "Every idea, verdict and source in one report",
          "A spending cap you approve first",
          "Daily limits while in alpha",
        ],
        action: "Start a dig",
      },
      {
        name: "Dig by agent",
        price: "Free in alpha",
        line: "HTTP API, TypeScript SDK and MCP.",
        points: [
          "Hosted and local MCP, five tools",
          "Free previews before any dig starts",
          "The same structured report every time",
          "Private, capped and cancellable",
        ],
        action: "Get an API key", // never "Connect your agent": CI allows one link with that name
      },
      {
        name: "Launch",
        price: "In preview",
        line: "Launched experiments on our compute.",
        points: [
          "Experiments run on Rabbithole's machines",
          "Runs that last for days",
          "A stop rule set before launch",
          "Nothing for you to set up or watch",
        ],
        action: "See launch preview",
      },
    ],
    faqTitle: "Fair questions",
    faq: [
      {
        q: "Is the idea really new?",
        a: "A survivor passed the lab’s checks against the evidence it inspected. A search can miss relevant papers. The report shows the closest work so you can judge the gap yourself.",
      },
      {
        q: "What does it read?",
        a: `The lab can read paper titles and abstracts from ${sourceList("paper")}. It can also look for datasets on ${sourceList("dataset")}. Coverage varies by question and the sources you choose.`,
      },
      {
        q: "What can I keep?",
        a: "Download the report in Markdown or JSON to keep the hypotheses, sources and proposed tests. You can also sign and save a sample notebook entry on this page.",
      },
      {
        q: "What does it cost?",
        a: "Digs are free during alpha, subject to daily limits. Set a spending cap before you start. The report estimates how much of your allowance the dig used.",
      },
      {
        q: "Can my agent use it?",
        a: "Yes. Agents connect through the HTTP API, the TypeScript SDK or MCP, hosted or local. They can preview a question for free, start a dig, check on it, read the report and cancel.",
      },
      {
        q: "What happens to my questions?",
        a: "They stay private to your account, and no other account can open your digs or reports. To do the work, the lab sends your question to its AI models and search terms to the paper and dataset indexes it searches. Digs are kept for now, and there is no delete button yet.",
      },
      {
        q: "Does it run the experiment?",
        a: "Yes. You choose what to test and what to compare it against. RabbitHole runs the experiment on its own hardware, analyzes the results, and records them in your lab notebook. The launch preview shows a simulated run.",
      },
    ],
  },

  closing: {
    label: "YOUR TURN",
    h2: { before: "Go down. Come back with ", accent: "something new", after: "." },
    line: "Pick a small corner of a small field and see what survives.",
    askLabel: "Name your curiosity", // must differ from hero.ask.label, which CI finds by label
    runs: {
      title: "Your digs",
      empty: "No digs yet. Your first one will show up here.",
      note: "Private to this browser's guest account, including digs your agent started with one of its keys.",
    },
  },

  footer: {
    tagline: "The lab notebook that goes underground.",
    columns: [
      { title: "Product", links: ["How a dig works", "The notebook", "Launch preview", "Access"] },
      { title: "For agents", links: ["Get an API key", "MCP setup", "TypeScript SDK", "API reference"] },
      { title: "Notebook", links: ["Earworm sample report", "Specimens", "FAQ", "Your digs"] },
    ],
    backToTop: "Back to the surface",
    smallPrint: "Rabbithole is in alpha. The lab reads titles and abstracts, not full papers, and AI review is not proof.",
  },
} as const satisfies Shape;

// The shape the page is built against. It fails the build if a section loses a string or a list changes length.
type Of<T, N extends number, R extends readonly T[] = readonly []> = R["length"] extends N ? R : Of<T, N, readonly [...R, T]>;
type Section = { label: string; h2: Heading; sub: TwoTone };
type Cell = { title: string; body: string };
type Shape = {
  meta: { title: string; description: string };
  nav: { brand: string; stage: string; links: Of<{ id: "why" | "how" | "notebook" | "launch" | "agents" | "specimens" | "access"; label: string }, 7>; presence: string; cta: string };
  hero: {
    pill: string; h1: Heading; lead: string; primary: string; secondary: string;
    ask: {
      label: string; placeholder: string; placeholderShort: string; modes: { guided: string; direct: string }; submit: string; tooShort: string;
      examples: Of<string, 4>; fieldsLabel: string; fields: Of<string, 6>; reassurance: string;
    };
  };
  proof: Record<"indexes" | "sources" | "previous" | "next" | "pause" | "resume" | "apps", string>;
  replay: { titlePrefix: string; states: { digging: string; surfaced: string }; caption: string };
  why: Section & {
    listHeading: string;
    counters: Record<"proposed" | "struck" | "survived" | "cost" | "time", string>;
    verdicts: Record<"survived" | "struck" | "known" | "unknown", string>;
    realRuns: string;
  };
  how: { label: string; h2: Heading; steps: Of<{ tab: string; title: TwoTone; note: string }, 5> };
  notebook: Section & {
    fields: Record<"entry" | "date" | "question" | "claim" | "closest" | "adds" | "falsify", string>;
    namePlaceholder: string; nameHelper: string; stamp: { title: string; checks: string };
    actions: { start: string; download: string }; sampleLink: string; footnote: string;
  };
  launch: Section & {
    tag: string; cells: Of<Cell, 3>;
    console: Record<"queued" | "running" | "day" | "stopRule" | "result" | "computeHours", string>;
    caption: string;
  };
  agents: Section & {
    tabs: Record<"prompt" | "mcp" | "sdk" | "curl", string>; prompt: string;
    agentBlock: { title: string; body: string; action: string };
    scale: Record<"running" | "struck" | "survivors", string>; cells: Of<Cell, 3>;
  };
  specimens: Section & {
    card: Record<"field" | "survived" | "struck" | "closest" | "falsify" | "cost" | "time", string>;
    died: string; diedNone: string;
  };
  access: Section & {
    plans: Of<{ name: string; price: string; line: string; points: Of<string, 4>; action: string }, 3>;
    faqTitle: string; faq: Of<{ q: string; a: string }, 7>;
  };
  closing: { label: string; h2: Heading; line: string; askLabel: string; runs: { title: string; empty: string; note: string } };
  footer: { tagline: string; columns: Of<{ title: string; links: readonly string[] }, 3>; backToTop: string; smallPrint: string };
};
