// For agents: start in one copy-paste, see what comes back, and see the scale. Then the working connect flow.
import { Fragment, memo, useEffect, useRef, useState } from "react";
import { MCP_TOOLS, validateRequest } from "../../packages/contracts/src/index.ts";
import { DEFAULT_BASE_URL } from "../../packages/sdk-typescript/src/index.ts";
import { DOCS_API_BASE } from "../api";
import { Icon, type IconName } from "../brand/icons";
import { Connect, connectionFromHash, PICKER } from "../Connect";
import { Rabbit } from "../Rabbit";
import { COPY } from "./copy";
import { Cell, Cells, type CodeTab, CodeTabs, CopyButton, Head, Section, Strata, useInView, usePrefersReducedMotion, Window } from "./primitives";
import { SPECIMENS } from "./specimens";
import "./agents.css";

const C = COPY.agents;
// Lines the copy file does not have yet. Listed in the engineer's report.
const LOCAL_COPY = {
  tabsLabel: "Ways to call Rabbithole",
  // The copy file's prompt asks about earworms, which the page already tells several times. This one takes a real question.
  prompt: "Use Rabbithole to preview this research question: {question} Show me the scope and the spending cap, then stop before launch.",
  promptNote: "Paste this into your agent.",
  mcpNote: "For Claude Code. Set RABBITHOLE_API_KEY in your shell first.",
  sdkNote: "The SDK ships with the repository during alpha. The preview is free; create starts a capped dig.",
  curlNote: "A free preview. It starts nothing and spends nothing.",
  // One result per tab, each the real shape that tab produces.
  results: {
    prompt: { title: "Your agent gets back", state: "TOOL RESULT" },
    mcp: { title: "Your agent can now call", state: "{n} TOOLS" },
    sdk: { title: "What create returns", state: "202 ACCEPTED" },
    curl: { title: "What comes back", state: "200 OK" },
  },
  struck: "Digs struck down", // the copy file says "Ideas struck down" and "Survivors"; the three counters now share one unit
  survived: "Digs survived",
  illustration: "ILLUSTRATION",
  field: "An illustration of scale: a field of a hundred burrows being dug at once. Most digs end struck down. About one in six survives.",
  openapi: "OPENAPI 3.1",
  openapiCopy: "Copy the command that fetches the API description",
  connect: "Connect your agent",
  choose: "Choose your app",
  interfaces: "MCP · HTTP API · SDK",
};

/* ---------- The examples. One draft, sent four ways, and the preview the contract returns for it. ---------- */

// The question is a real one from the specimens: the cryptography dig.
const ASKED = (SPECIMENS.find((s) => s.slug === "ckks") ?? SPECIMENS[0]).question;
const DRAFT = { question: ASKED, budget: { max_cost_usd: "0.50" } };
// A long question is written as two joined strings, so the TypeScript stays inside the pane.
const cut = ASKED.length > 60 ? ASKED.lastIndexOf(" ", Math.ceil(ASKED.length * .6)) : -1;
const QUESTION_TS = cut > 0 ? [`const question =`, `  "${ASKED.slice(0, cut + 1)}" +`, `  "${ASKED.slice(cut + 1)}";`] : [`const question = "${ASKED}";`];
const PROMPT = LOCAL_COPY.prompt.replace("{question}", ASKED);
const AUTH = `"Authorization: Bearer $RABBITHOLE_API_KEY"`;
const EXAMPLES = {
  mcp: [`claude mcp add --transport http rabbithole \\`, `  ${DOCS_API_BASE}/mcp \\`, `  --header ${AUTH}`].join("\n"),
  sdk: [
    `import { Rabbithole } from "@rabbithole/sdk";`,
    ``,
    // The SDK already points at the live API. Any other deployment needs its address spelled out.
    ...(DOCS_API_BASE === DEFAULT_BASE_URL
      ? [`const rh = new Rabbithole({ apiKey: process.env.RABBITHOLE_API_KEY });`]
      : [`const rh = new Rabbithole({`, `  apiKey: process.env.RABBITHOLE_API_KEY,`, `  baseUrl: "${DOCS_API_BASE}",`, `});`]),
    ...QUESTION_TS,
    `const draft = { question, budget: { max_cost_usd: "${DRAFT.budget.max_cost_usd}" } };`,
    ``,
    `const preview = await rh.runs.preview(draft); // free, starts nothing`,
    `const run = await rh.runs.create(draft); // starts the dig`,
    `const { report } = await rh.runs.waitForResult(run.run_id);`,
  ].join("\n"),
  curl: [
    `export RH=${DOCS_API_BASE}`,
    ``,
    `curl --fail-with-body -sS "$RH/v1/runs/preview" \\`,
    `  -H ${AUTH} \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{"question": "${DRAFT.question}",`,
    `       "budget": {"max_cost_usd": "${DRAFT.budget.max_cost_usd}"}}'`,
  ].join("\n"),
};

// What each tab really produces. The preview is built by the same contract code the API runs, then trimmed to the
// lines that matter. The prompt and the cURL call both end in it: the MCP preview tool returns the same object.
const checked = validateRequest(DRAFT), R = checked.ok ? checked.request : null;
const PREVIEW = R ? [
  `{`,
  `  "mode": "preview",`,
  `  "request": {`,
  `    "question": ${JSON.stringify(R.question)},`,
  `    "constraints": {`,
  `      "allowed_sources": [${R.constraints.allowed_sources.map((s) => JSON.stringify(s)).join(", ")}],`,
  `      "evidence_access": ${JSON.stringify(R.constraints.evidence_access)}`,
  `    },`,
  `    "budget": { "max_cost_usd": ${JSON.stringify(R.budget.max_cost_usd)}, "max_cycles": ${R.budget.max_cycles} }`,
  `  }`,
  `}`,
] : [];
// Adding the server gives the agent these tools: the answer to the MCP tools/list call, names only.
const TOOLS = [`{`, `  "tools": [`, ...MCP_TOOLS.map((t, i) => `    { "name": "${t.name}" }${i < MCP_TOOLS.length - 1 ? "," : ""}`), `  ]`, `}`];
// The SDK example ends by starting a dig. This is the 202 the API answers with; the id and links differ per run.
const ACCEPTED = [
  `{`,
  `  "schema_version": "run.v1",`,
  `  "run_id": "…",`,
  `  "status": "queued",`,
  `  "phase": "planning",`,
  `  "visibility": "private",`,
  `  "created": true,`,
  `  "poll_after_seconds": 3,`,
  `  "links": { … }`,
  `}`,
];
const TAB_IDS = ["prompt", "mcp", "sdk", "curl"] as const;
type TabId = (typeof TAB_IDS)[number];
const RESULTS: Record<TabId, string[]> = { prompt: PREVIEW, mcp: TOOLS, sdk: ACCEPTED, curl: PREVIEW };

// Values take the accent, keys stay ink.
const jsonLine = (line: string) => line.split(/("(?:[^"\\]|\\.)*")/).map((part, i, all) => i % 2 && !/^\s*:/.test(all[i + 1]) ? <span key={i} className="tok-str">{part}</span> : part);

// Long addresses may break after a slash, never inside a word.
const breakable = (text: string) => text.split(/(?<=\/)/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>);

function Examples({ id, onSelect }: { id: TabId; onSelect: (next: TabId) => void }) {
  const says = LOCAL_COPY.results[id];
  const tabs: CodeTab<TabId>[] = [
    { id: "prompt", label: C.tabs.prompt, code: PROMPT, note: LOCAL_COPY.promptNote },
    { id: "mcp", label: C.tabs.mcp, code: EXAMPLES.mcp, note: LOCAL_COPY.mcpNote },
    { id: "sdk", label: C.tabs.sdk, code: EXAMPLES.sdk, note: LOCAL_COPY.sdkNote },
    { id: "curl", label: C.tabs.curl, code: EXAMPLES.curl, note: LOCAL_COPY.curlNote },
  ];
  return (
    <div className="ag-examples"><div className="ag-pair" data-tab={id}>
      {/* Every example is laid out unseen in the same cell as the open one, so the pane keeps the height of the longest. */}
      <div className="ag-stack">
        <CodeTabs idPrefix="example" label={LOCAL_COPY.tabsLabel} tabs={tabs} selected={id} onSelect={onSelect} />
        {tabs.map((t) => <div key={t.id} className="ag-sizer" data-tab={t.id} aria-hidden="true"><p className="code-note">{t.note}</p><pre><code>{t.code}</code></pre></div>)}
      </div>
      <Window className="ag-result" title={says.title} state={says.state.replace("{n}", String(MCP_TOOLS.length))}>
        <div className="ag-results">
          {TAB_IDS.map((t) => <pre key={t} data-on={t === id} aria-hidden={t !== id}><code>{RESULTS[t].map((line, i) => <span key={i} className="ag-line">{jsonLine(line)}</span>)}</code></pre>)}
        </div>
      </Window>
    </div></div>
  );
}

/* ---------- A hundred holes. Decorative: it shows scale, not data. ---------- */

const EMPTY = 0, DIGGING = 1, STRUCK = 2, SURVIVED = 3, HOLES = 100, TICK = 200, HOLD = 6500;
type Field = { epoch: number; t: number; cursor: number; due: number; rest: number; holes: number[]; ends: number[] };

// Each pass has its own fixed plan: the order holes are dug in, how long each takes, and which few survive.
const plans = new Map<number, { order: number[]; lasts: number[]; gaps: number[]; lucky: Set<number> }>();
function plan(epoch: number) {
  const made = plans.get(epoch);
  if (made) return made;
  let seed = (0x9e3779b9 ^ Math.imul(epoch + 1, 7919)) >>> 0;
  const rand = () => { seed = (seed + 0x6d2b79f5) >>> 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const shuffled = () => { const a = Array.from({ length: HOLES }, (_, i) => i); for (let i = HOLES - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const next = { order: shuffled(), lasts: Array.from({ length: HOLES }, () => 2600 + rand() * 3000), gaps: Array.from({ length: HOLES }, () => 300 + rand() * 320), lucky: new Set(shuffled().slice(0, 16 + (epoch % 2))) };
  plans.set(epoch, next);
  return next;
}
const fresh = (epoch: number): Field => ({ epoch, t: 0, cursor: 0, due: 500, rest: 0, holes: Array<number>(HOLES).fill(EMPTY), ends: Array<number>(HOLES).fill(0) });

function dig(f: Field, dt: number): Field {
  if (f.rest > 0) return f.rest > dt ? { ...f, rest: f.rest - dt } : fresh(f.epoch + 1); // hold the full field, then clear it and start over
  const p = plan(f.epoch), t = f.t + dt;
  let { cursor, due, holes, ends } = f;
  const set = (i: number, to: number) => { if (holes === f.holes) holes = [...holes]; holes[i] = to; };
  f.holes.forEach((h, i) => { if (h === DIGGING && ends[i] <= t) set(i, p.lucky.has(i) ? SURVIVED : STRUCK); });
  if (cursor < HOLES && t >= due) {
    const i = p.order[cursor];
    set(i, DIGGING); ends = [...ends]; ends[i] = t + p.lasts[cursor];
    due = t + p.gaps[cursor]; cursor++;
  }
  const rest = cursor === HOLES && !holes.includes(DIGGING) ? HOLD : 0;
  return { ...f, t, cursor, due, rest, holes, ends };
}
const until = (stop: (f: Field) => boolean) => { let f = fresh(0); while (!stop(f)) f = dig(f, TICK); return f; };
// The page opens on a field already under way. Under reduced motion it shows the settled field instead.
const UNDER_WAY = until((f) => f.holes.filter((h) => h > DIGGING).length >= 38), SETTLED = until((f) => f.rest > 0);

const Dots = memo(function Dots({ holes }: { holes: number[] }) {
  return <>{holes.map((h, i) => <i key={i} data-s={h}>{h === DIGGING ? <Rabbit /> : h === STRUCK ? <Rabbit pose="asleep" /> : h === SURVIVED ? <Rabbit pose="leaping" /> : null}</i>)}</>;
});

function Holes() {
  const box = useRef<HTMLDivElement>(null), seen = useInView(box), reduced = usePrefersReducedMotion();
  const [field, setField] = useState(UNDER_WAY);
  useEffect(() => {
    if (!seen || reduced) return;
    const timer = setInterval(() => { if (!document.hidden) setField((f) => dig(f, TICK)); }, TICK);
    return () => clearInterval(timer);
  }, [seen, reduced]);
  const holes = reduced ? SETTLED.holes : field.holes, count = (kind: number) => holes.filter((h) => h === kind).length;
  return (
    <div className="ag-holes" ref={box} data-live={seen && !reduced}>
      <p className="mono-label ag-holes-tag">[ {LOCAL_COPY.illustration} ]</p>
      <div className="ag-field" role="img" aria-label={LOCAL_COPY.field}><Dots holes={holes} /></div>
      <dl className="ag-scale">
        {([[DIGGING, C.scale.running], [STRUCK, LOCAL_COPY.struck], [SURVIVED, LOCAL_COPY.survived]] as const).map(([kind, label]) => (
          <div key={kind}><dt>{label}</dt><dd><i data-s={kind} aria-hidden="true" />{count(kind)}</dd></div>
        ))}
      </dl>
    </div>
  );
}

/* ---------- The section ---------- */

const CELL_ICONS: IconName[] = ["privacy", "coin", "repeat"];
const OPENAPI = `${DOCS_API_BASE}/openapi.json`, FETCH_SPEC = `curl -sS ${OPENAPI}`;
const PREVIEW_TOOL = MCP_TOOLS[0].name;

export function Agents() {
  const [tab, setTab] = useState<TabId>("prompt");
  const [connection, setConnection] = useState(PICKER);
  const [landing, setLanding] = useState<{ id: string; panel: boolean } | null>(null);
  // A shared URL, history navigation and a second click on the same fragment all
  // select the same view. Only the hero shortcut treats #agents as #connect.
  useEffect(() => {
    function navigate(hash: string) {
      const next = TAB_IDS.find((id) => hash === `#example-${id}`);
      if (next) {
        setTab(next);
        setLanding({ id: `example-${next}`, panel: false });
        return;
      }
      const view = connectionFromHash(hash);
      if (!view) return;
      setConnection(view);
      setLanding({ id: view.opened ? "agent-client" : "connect", panel: true });
    }
    const followHash = () => navigate(location.hash);
    function followLink(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      if (!link || link.target === "_blank") return;
      if (link.hash === "#agents" && !link.closest("nav")) navigate("#connect");
      else if (link.hash === location.hash) followHash(); // same fragment fires no hashchange
    }
    followHash();
    window.addEventListener("hashchange", followHash);
    document.addEventListener("click", followLink);
    return () => {
      window.removeEventListener("hashchange", followHash);
      document.removeEventListener("click", followLink);
    };
  }, []);
  // Wait until the selected view is committed and the browser's native jump has finished.
  useEffect(() => {
    if (!landing) return;
    const frame = requestAnimationFrame(() => {
      const section = document.getElementById(landing.panel ? "connect" : landing.id);
      section?.scrollIntoView({ block: "start" });
      (document.getElementById(landing.id) ?? section)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [landing]);
  const [before, after] = C.agentBlock.body.split(PREVIEW_TOOL);

  return (
    <Section id="agents" depth={5} label={C.label}>
      <Head title={C.h2} lede={C.sub} align="split">
        <a className="more ag-jump" href="#connect">{LOCAL_COPY.choose}<i aria-hidden="true">↓</i></a>
      </Head>
      <div className="ag-split bleed">
        <Examples id={tab} onSelect={setTab} />
        <Holes />
      </div>
      <div className="ag-ask">
        <div className="ag-ask-say">
          <h3><Icon name="agent" />{C.agentBlock.title}</h3>
          <p>{after === undefined ? before : <>{before}<code>{PREVIEW_TOOL}</code>{after}</>}</p>
          <a className="more" href={OPENAPI} target="_blank" rel="noreferrer">{C.agentBlock.action}<i aria-hidden="true">›</i></a>
        </div>
        <div className="ag-ask-code">
          <p><span className="lights" aria-hidden="true"><i /><i /><i /></span><span className="mono-label">[ {LOCAL_COPY.openapi} ]</span><CopyButton text={FETCH_SPEC} label={LOCAL_COPY.openapiCopy} /></p>
          <pre><code>{breakable(FETCH_SPEC)}</code></pre>
        </div>
      </div>
      <Cells className="ag-cells">
        {C.cells.map((c, i) => <Cell key={c.title}><Icon name={CELL_ICONS[i]} /><h3>{c.title}</h3><p>{c.body}</p></Cell>)}
      </Cells>
      <div id="connect" className="ag-connect" tabIndex={-1} role="region" aria-label={LOCAL_COPY.connect}>
        <Window className="ag-terminal" title={LOCAL_COPY.interfaces} state={COPY.nav.stage}><Strata rows={90} from={.35} to={.8} /><Connect view={connection} onChange={setConnection} /></Window>
      </div>
    </Section>
  );
}
