// The product screens' longer words: connecting an agent, the code examples, the questions people ask first, and
// "Your digs". Carried over word for word from the old homepage copy (src/home/copy.ts) and its lab view.
// Words that belong to one control stay beside it in its screen.

export const AGENTS = {
  title: "Connect your agent",
  lead: "Your agent calls Rabbithole through MCP. It starts investigations, checks on them and returns with the evidence and the run history.",
  where: "Where will you use Rabbithole?",
  // The first thing to paste once the app is connected: a free check that starts nothing, built on the featured goal.
  prompt: "Use Rabbithole on this goal: find a way to make encrypted calculations more accurate. Show me the scope and the spending cap, then stop before you start.",
  howTitle: "How to connect",
  choose: "Choose your app", // fixed, in scripts/browser_connector.py
  examplesLabel: "Ways to call Rabbithole",
  tabs: { prompt: "Prompt", mcp: "MCP", sdk: "SDK", curl: "cURL" }, // fixed, in scripts/browser_connector.py
  copy: { prompt: "Copy the prompt", mcp: "Copy the MCP example", sdk: "Copy the SDK example", curl: "Copy the cURL example" },
  notes: {
    prompt: "Paste this into your agent once it is connected.",
    mcp: "For Claude Code. Set RABBITHOLE_API_KEY in your shell first.",
    sdk: "Build the SDK from the repository. The check is free.",
    curl: "A free check. It starts nothing and spends nothing.",
  },
  // What each example answers with. The answers themselves are built from the contract, in app/connect/Examples.tsx.
  answers: {
    prompt: "Your agent gets back",
    mcp: "Your agent can now call",
    sdk: "What the check returns",
    curl: "What comes back",
  },
  agentBlock: {
    title: "Are you an AI agent?",
    body: "Call rabbithole_preview_research to check the question, scope and budget for free before starting a dig.",
    action: "Open the API reference",
    llms: "Read /llms.txt",
  },
  newTab: " (opens in a new tab)",
} as const;

/** Four of the questions people ask first, the ones that matter to someone connecting an agent. */
export const FAQ = {
  title: "Questions, answered plainly.",
  items: [
    {
      q: "Where do the experiments run?",
      a: "On Rabbithole’s own hardware. You approve a budget and compute hours, and the lab does the rest. Nothing runs on your machine.",
    },
    {
      q: "What comes back?",
      a: "The finding and its uncertainty, the failed attempts and the full run history, in your agent’s chat. The same record is kept as a report you can download in Markdown or JSON.",
    },
    {
      q: "Is the idea really new?",
      a: "A survivor cleared AI review against the evidence the lab inspected: paper titles and abstracts, not full texts. A search can miss relevant papers, so the report shows the closest earlier work and you can judge the gap yourself.",
    },
    {
      q: "What happens to my questions?",
      a: "They stay private to your account, and no other account can open your digs or reports. To do the work, the lab sends your question to its AI models and to the paper indexes it searches. Digs are kept, and there is no delete button.",
    },
  ],
} as const;

export const DIGS = {
  title: "Your digs",
  empty: "No digs yet. Your first one will show up here.",
  note: "Private to this browser’s guest account, including digs your agent started with one of its keys.",
  start: "Start a dig",
  earlier: "Your earlier digs",
  earlierNote: "Saved to this browser. Anyone with a dig's link can view these digs.",
  opening: "Opening your digs",
};

/** An earlier lab's state, in words. A running lab says which cycle it is on. */
export const LAB_STATUS = { draft: "Spec ready", survived: "Idea passed lab review", exhausted: "No idea passed lab review", failed: "Stopped" } as const;
export const labStatus = (r: { status: "draft" | "running" | "survived" | "exhausted" | "failed"; version: number }) =>
  r.status === "running" ? `Cycle ${r.version} running` : LAB_STATUS[r.status];

export const LAB = {
  opening: "Opening the lab",
  down: "Could not open the lab",
  downWhy: "The lab did not answer. Check your connection and try again.",
  again: "Try again",
  home: "Back to the homepage",
};

/** The screen that asks for alpha access (routes/SignIn.tsx, at /sign-in): the title and lead are the owner's words.
    It adds an email to the access list and promises nothing more: there are no accounts and no email is sent yet
    (docs/placeholders.md). The bar's button, the footer's link and 404.html say "Request lab access". `mark` is the
    small alpha sign set beside the title. */
export const SIGN_IN = {
  title: "Join the lab",
  mark: "α",
  lead: "Get early access to Rabbithole and take your research wherever you go.",
  email: "Email",
  send: "Request access",
  sending: "Sending",
  saved: "You’re on the list. We’ll write to you when there’s a place.",
  invalid: "Check the address and try again.",
  failed: "That did not go through. Check your connection and try again.",
} as const;

/** /about (routes/About.tsx). A template until the company's own words are written: see docs/placeholders.md.
    "What we do" and the "Talk to us" line are the owner's own words (2026-12-21); the leads carry no full stop, at the owner's request. */
export const ABOUT = {
  title: "About Rabbithole",
  lead: "A research lab for the AI agent you already use",
  // The film under the lead (public/film.mp4 and its poster). The label is what a screen reader hears for the player.
  // `watch` is the small label in the poster's corner: the whole poster is its button, and pressing it starts the film.
  film: { label: "The Rabbithole film: 26 seconds, with sound.", watch: "Watch the film", length: "0:26", src: "/film.mp4", poster: "/film-poster.jpg" },
  what: {
    title: "What we do",
    lines: [
      "Rabbithole is an autonomous, recursive research and engineering laboratory that conducts original scientific research, develops reproducible technical artifacts, and partners with companies on research and development.",
      "Its AI agents formulate technically rigorous research questions, design and execute long-running experiments on dedicated computational infrastructure, and use their findings to guide subsequent investigations. Each investigation produces evidence and reproducible artifacts that researchers and engineering teams can independently verify, extend, and build upon.",
      "Through MCP, a single agent can launch and manage multiple investigations in parallel, access their experimental histories, and integrate the resulting evidence and artifacts directly into its existing workflow.",
    ],
  },
  talk: {
    title: "Talk to us",
    line: "Ask us about the lab, propose a research or engineering challenge, or explore an R&D partnership.",
    link: "Talk to us",
  },
} as const;

/** /talk (routes/Talk.tsx). Its address is a placeholder (content/placeholders.ts, docs/placeholders.md). */
export const TALK = {
  title: "Talk to us",
  line: "Write to us about the lab, a goal you would like it to take on, or anything else.",
} as const;
