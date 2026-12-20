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

/** The screen that asks for alpha access (routes/SignIn.tsx, at /sign-in), in the owner's words. Designed ahead of
    accounts: see docs/placeholders.md. The bar's button, the footer's link and 404.html say "Request lab access".
    `mark` is the small alpha sign set beside the title. */
export const SIGN_IN = {
  title: "Join the lab",
  mark: "α",
  lead: "Get early access to Rabbithole and take your research wherever you go.",
  email: "Email",
  send: "Send me an access link",
  newHere: "Your first link creates your account. Every link after brings you back.",
} as const;

/** /about (routes/About.tsx). A template until the company's own words are written: see docs/placeholders.md.
    "What we do" is the founder's definition (AGENTS.md), lightly edited; where company facts will go, nothing is said. */
export const ABOUT = {
  title: "About Rabbithole",
  lead: "A research lab for the AI agent you already use.",
  // The film under the lead (public/film.mp4 and its poster). The label is what a screen reader hears for the player.
  // `watch` is the small label in the poster's corner: the whole poster is its button, and pressing it starts the film.
  film: { label: "The Rabbithole film: 26 seconds, with sound.", watch: "Watch the film", src: "/film.mp4", poster: "/film-poster.jpg" },
  what: {
    title: "What we do",
    lines: [
      "Rabbithole is an autonomous, recursive research laboratory that gives AI agents the ability to conduct original scientific research.",
      "It generates technically rigorous research questions, designs and runs long experiments on its own computational infrastructure, and uses what it finds to guide the investigations that follow.",
      "Through MCP, a single agent can start and manage several investigations and receive the evidence and the experimental history in the environment it already works in.",
    ],
  },
  how: {
    title: "How it works",
    lines: [
      "You give your own agent a goal.",
      "Rabbithole reviews the field and derives a question worth testing.",
      "You approve the test with a budget and compute hours, and launch it once.",
      "The experiment runs on Rabbithole’s own hardware, each result shaping the next test, and the results and the run history come back to your agent.",
    ],
    more: "See one investigation, start to finish",
  },
  talk: {
    title: "Talk to us",
    line: "Questions about the lab, or a goal you would like it to take on.",
    link: "Talk to us",
  },
} as const;

/** /talk (routes/Talk.tsx). Its address is a placeholder (content/placeholders.ts, docs/placeholders.md). */
export const TALK = {
  title: "Talk to us",
  line: "Write to us about the lab, a goal you would like it to take on, or anything else.",
} as const;
