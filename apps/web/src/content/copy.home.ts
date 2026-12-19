// The homepage's words. The homepage states no measurement and names no study: the recorded studies live in Reports
// and on /investigation (tests/web/home-copy.test.ts).
// The head of index.html carries `meta` word for word (tests/web/delivery.test.ts).
export const HOME = {
  meta: {
    title: "Rabbithole: give your agent a research lab",
    description: "Tell your AI agent a goal. Rabbithole derives a question worth testing, runs the experiments on its own hardware and brings the results and run history back to your agent.",
  },
  hero: {
    title: "Give your agent a research lab.",
    // The owner's wording, and the one place the site says "breakthrough" (AGENTS.md): the visitor's own, never a result.
    lead: "Give your AI the freedom to experiment and discover your next breakthrough.",
  },
  ask: {
    // The box's accessible name. It is not shown: the box stands blank, with a drawn caret, ready to type in.
    label: "What is your goal?",
    submit: "Dig in",
    tooShort: "Enter at least three characters to start.",
    // Under the box: down the page to the agents it plugs into (HOME.clients, id `your-agent`).
    toAgents: "Connect your agent",
  },
  lab: {
    // The heading's two sentences, each on its own line from the wide width up.
    heading: ["A team of agents.", "Every result sends them deeper."],
    statements: [
      { title: "Many questions. One worth pursuing.", text: "The agents draw up rival questions, weigh what each could teach, and pursue only the one with the most to gain." },
      { title: "The agents adapt while the lab sleeps.", text: "Between cycles, they reconfigure: specialties sharpen to what the last result showed, and the team wakes rebuilt for the next layer down." },
      { title: "Start it once. Get on with your day.", text: "It runs for hours on Rabbithole’s own hardware with no prompting, restarts or watching, and everything comes back to your agent." },
    ],
    figure: "A team of agents works around one question on level after level going down, with one thread of evidence running through.",
  },
  clients: {
    heading: "Plugs into the agent you already use.",
    label: "Agent connections",
    connect: "Connect your agent",
    // The agents Rabbithole plugs into. Each opens its own setup or status on /connect, under the same id as the
    // connect page's picker (tests/web/home-copy.test.ts). We invent no logos.
    apps: [
      { id: "claude", name: "Claude" },
      { id: "chatgpt", name: "ChatGPT" }, // a placeholder: it cannot connect yet (docs/placeholders.md)
      { id: "cursor", name: "Cursor" },
      { id: "gemini", name: "Gemini CLI" },
      { id: "other", name: "Any MCP app" },
    ],
  },
  end: {
    line: "Accelerating scientific discovery.",
  },
} as const;
