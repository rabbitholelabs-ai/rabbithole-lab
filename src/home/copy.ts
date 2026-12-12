// Heading: one heading split around its carrot phrase. Render `before`, then `accent` in carrot, then `after`.
// TwoTone: the house sub-heading. `bold` is the ink claim and `soft` continues it in the same paragraph.
export type Heading = { before: string; accent: string; after: string };
export type TwoTone = { bold: string; soft: string };

// Every word the homepage shows. Text in {braces} is a placeholder the component fills in.
// Lines marked "fixed" are found by name in scripts/check-browser.py. Do not reword them.
export const COPY = {
  meta: {
    title: "Rabbithole: put your name on something new",
    description: "Bring a curiosity. Rabbithole generates ideas, strikes down the known and the weak, and launches the test for the survivor. Launch is in preview.",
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
      { id: "access", label: "Access" },
    ],
    presence: "{n} here now",
    cta: "Start a dig",
  },

  hero: {
    pill: "Digs are live in alpha. Launch is in preview.",
    h1: { before: "Put your name on ", accent: "something new", after: "." },
    lead: "Bring a curiosity. Rabbithole generates the ideas, strikes down the known and the weak, and launches the experiment that tests the survivor. Dig by hand or by a hundred agents.",
    primary: "Start digging",
    secondary: "Connect your agent", // fixed, and the only link on the page with this name
    ask: {
      label: "What are you curious about?", // fixed
      placeholder: "A topic, a hunch or a half-formed question",
      placeholderShort: "A topic or a hunch",
      modes: { guided: "Guided dig", direct: "I already have a precise question" }, // direct is fixed
      submit: "Dig in",
      tooShort: "Enter at least three characters to start.",
      tryLabel: "Try",
      examples: [
        "Why dreams feel real",
        "Computing on encrypted data",
        "Solar cells that recover overnight",
        "Why cats knock things off tables",
      ],
      fieldsLabel: "Or start from a field",
      fields: ["Biology", "Astronomy", "Neuroscience", "Cryptography", "Number theory", "Machine learning"],
      reassurance: "You approve the question and the spending cap before anything runs.",
    },
  },

  proof: {
    indexes: "Digs through 250M+ scholarly works across",
    apps: "Works where your agent already lives",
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
      bold: "It used to take a lab, a grant and years.",
      soft: "Now a small lab of AI specialists takes up your question and reports back in minutes.",
    },
    listHeading: "Pick a curiosity",
    counters: { proposed: "Proposed", struck: "Struck down", survived: "Survived", cost: "Cost", time: "Time" },
    verdicts: { survived: "Survived", struck: "Struck down", known: "Known already", unknown: "Unknown" },
    realRuns: "These are real runs. Every idea, verdict, cost and time comes straight from the report.",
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
        note: "A typical dig reads 40 to 100 paper abstracts.",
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
    h2: { before: "Leave with an entry in ", accent: "the record", after: "." },
    sub: {
      bold: "The survivor gets a dated page.",
      soft: "Its claim, the closest earlier work, a way to prove it wrong, and a line for your name.",
    },
    fields: {
      entry: "Entry",
      date: "Date",
      question: "Question",
      claim: "Claim",
      closest: "Closest earlier work",
      adds: "What this adds",
      falsify: "How to prove it wrong",
      proposedBy: "Proposed by",
    },
    namePlaceholder: "Your name",
    nameHelper: "Type your name to see how your own entry will look.",
    stamp: { title: "Survived review", checks: "{passed} of {total} checks" },
    citation: "{name} ({year}). Proposed with Rabbithole. Survived AI review, not yet tested.",
    actions: { start: "Start a dig", download: "Download this entry" },
    sampleLink: "Explore the earworm sample report", // fixed
    footnote: "A survivor is a hypothesis worth testing, with the test attached. AI review is not proof.",
  },

  launch: {
    label: "LAUNCH",
    tag: "PREVIEW",
    h2: { before: "Then Rabbithole ", accent: "runs the experiment", after: "." },
    sub: {
      bold: "A surviving idea still needs its test.",
      soft: "Rabbithole launches it on its own compute and keeps it running until the quality bar is met.",
    },
    cells: [
      { title: "Our compute, not yours", body: "The experiment runs on Rabbithole's own machines. You bring the question and nothing else." },
      { title: "Runs for days", body: "Some tests finish in hours. Some need days. Rabbithole keeps the run alive until it is done." },
      { title: "Stops when the bar is met", body: "The quality bar is set before launch. The run stops when the result clears it." },
    ],
    console: {
      queued: "Queued",
      running: "Running",
      day: "Day {n} of ~{m}",
      stopRule: "Stop rule",
      result: "Result",
      computeHours: "Compute hours",
    },
    closing: "You never touch a GPU, a queue or a cron job.",
  },

  agents: {
    label: "FOR AGENTS",
    h2: { before: "One agent can dig ", accent: "a hundred holes", after: "." },
    sub: {
      bold: "A person digs one hole at a time.",
      soft: "An agent can run many at once, and every dig comes back as the same structured report.",
    },
    tabs: { prompt: "Prompt", mcp: "MCP", sdk: "SDK", curl: "cURL" },
    prompt: "Use Rabbithole to preview a research question about why some songs get stuck in your head. Show me the scope and the spending cap, then stop before launch.",
    agentBlock: {
      title: "Are you an AI agent?",
      body: "Call rabbithole_preview_research first: it checks a question, scope and budget without starting a run or spending anything.",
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
      bold: "Each of these survived a real dig.",
      soft: "None has been tested yet. Each comes with its closest earlier work and a way to prove it wrong.",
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
        name: "Dig",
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
        name: "Agents",
        price: "Free in alpha",
        line: "HTTP API, TypeScript SDK and MCP. Pay per dig later.",
        points: [
          "Hosted and local MCP, five tools",
          "Free previews before any dig starts",
          "The same structured report every time",
          "Private, capped and cancellable",
        ],
        action: "Get an API key", // never "Connect your agent": CI allows one link with that name
      },
      {
        name: "Lab",
        price: "In preview",
        line: "Launched experiments on our compute.",
        points: [
          "Experiments run on Rabbithole's machines",
          "Runs that last for days",
          "A stop rule set before launch",
          "Nothing for you to set up or watch",
        ],
        action: "Talk to us",
      },
    ],
    faqTitle: "Fair questions",
    faq: [
      {
        q: "Is the idea really new?",
        a: "A survivor is an idea the lab could not find in the papers it searched. The report shows the closest earlier work, so you can judge the gap yourself. No search covers everything, so treat it as a lead, not a certificate.",
      },
      {
        q: "What does it read?",
        a: "Titles and abstracts from OpenAlex, arXiv, Crossref and PubMed, plus DataCite when you want datasets. A dig reads 40 to 70 abstracts. It does not read full papers.",
      },
      {
        q: "Who owns what I find?",
        a: "You do. Your digs are private to your account, and Rabbithole makes no claim on the ideas in your report. Test them, publish them, put your name on them.",
      },
      {
        q: "What does it cost?",
        a: "It is free to try during alpha, with daily limits. A real dig runs about $0.05 to $0.15 against your daily allowance and takes one to three minutes. You set a spending cap before it starts, and the lab never goes past it.",
      },
      {
        q: "Can my agent use it?",
        a: "Yes. Agents connect through the HTTP API, the TypeScript SDK or MCP, hosted or local. They can preview a question for free, start a dig, check on it, read the report and cancel.",
      },
      {
        q: "What happens to my questions?",
        a: "They stay private to your account, and no other account can open your digs or reports. To do the work, the lab sends your question to its AI models and to the paper indexes it searches. Digs are kept for now, and there is no delete button yet.",
      },
      {
        q: "Does it run the experiment?",
        a: "Launch is in preview. Today every dig ends with the test plan: a baseline, what to measure and the result that would prove the idea wrong. Launched experiments on Rabbithole's compute open to the Lab plan first.",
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
  nav: { brand: string; stage: string; links: Of<{ id: "why" | "how" | "notebook" | "launch" | "agents" | "access"; label: string }, 6>; presence: string; cta: string };
  hero: {
    pill: string; h1: Heading; lead: string; primary: string; secondary: string;
    ask: {
      label: string; placeholder: string; placeholderShort: string; modes: { guided: string; direct: string }; submit: string; tooShort: string;
      tryLabel: string; examples: Of<string, 4>; fieldsLabel: string; fields: Of<string, 6>; reassurance: string;
    };
  };
  proof: { indexes: string; apps: string };
  replay: { titlePrefix: string; states: { digging: string; surfaced: string }; caption: string };
  why: Section & {
    listHeading: string;
    counters: Record<"proposed" | "struck" | "survived" | "cost" | "time", string>;
    verdicts: Record<"survived" | "struck" | "known" | "unknown", string>;
    realRuns: string;
  };
  how: { label: string; h2: Heading; steps: Of<{ tab: string; title: TwoTone; note: string }, 5> };
  notebook: Section & {
    fields: Record<"entry" | "date" | "question" | "claim" | "closest" | "adds" | "falsify" | "proposedBy", string>;
    namePlaceholder: string; nameHelper: string; stamp: { title: string; checks: string }; citation: string;
    actions: { start: string; download: string }; sampleLink: string; footnote: string;
  };
  launch: Section & {
    tag: string; cells: Of<Cell, 3>;
    console: Record<"queued" | "running" | "day" | "stopRule" | "result" | "computeHours", string>;
    closing: string;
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
