// The agent's side of the story. The result arrives in the agent's own chat, one agent keeps several investigations
// going, and the same section connects an app. Every row and number comes from study.ts and specimens.ts.
import { type KeyboardEvent, useEffect, useState } from "react";
import { MCP_TOOLS, validateRequest } from "../../packages/contracts/src/index.ts";
import { API_BASE, DOCS_API_BASE } from "../api";
import { Icon } from "../brand/icons";
import { Connect, connectionFromHash, PICKER } from "../Connect";
import { EARWORM_EXAMPLE_URL } from "../example-route";
import { COPY } from "./copy";
import { Ground } from "./Ground";
import { fill, History, historyLine, ResultCard, Say } from "./parts";
import { type CodeTab, CodeTabs, Head, Section, useMedia, Window } from "./primitives";
import { SPECIMENS } from "./specimens";
import { ENCRYPTED, studyUrl, totalHours, TRAILS } from "./study";
import "./agents.css";

const C = COPY.agents, P = COPY.parts;

// ---- The investigations one agent keeps going: the two recorded studies and two recorded digs. Nothing else is listed,
// and a time the record does not give stays empty.
type Row = { id: string; name: string; field: string; state: keyof typeof C.states; step: string; time: string | null; href: string | null };
const digRow = (slug: string, href: string | null): Row[] => SPECIMENS.filter((s) => s.slug === slug).map((s) => (
  { id: s.slug, name: s.curiosity, field: s.field, state: "ready", step: C.steps.review, time: fill(C.times.seconds, { seconds: s.seconds }), href }
));
const ROWS: Row[] = [
  { id: ENCRYPTED.slug, name: ENCRYPTED.name, field: ENCRYPTED.field, state: "result", step: fill(C.steps.runs, { n: ENCRYPTED.runs.length }), time: fill(C.times.hours, { hours: totalHours(ENCRYPTED) }), href: studyUrl(ENCRYPTED) },
  { id: TRAILS.slug, name: TRAILS.name, field: TRAILS.field, state: "result", step: fill(C.steps.experiment, { name: TRAILS.experiment ?? "", sample: TRAILS.sample ?? "" }), time: null, href: studyUrl(TRAILS) },
  ...digRow("earworms", EARWORM_EXAMPLE_URL),
  ...digRow("exoplanets", null),
];

// ---- Four ways to make the same free check. Each one sends the featured goal, word for word.
const ASKED = ENCRYPTED.goal;
const AUTH = `"Authorization: Bearer $RABBITHOLE_API_KEY"`;
// The SDK already points at the hosted service and reads the key from the shell. Any other deployment names its address.
const HOSTED = DOCS_API_BASE !== API_BASE;
const TAB_IDS = ["prompt", "mcp", "sdk", "curl"] as const;
type TabId = (typeof TAB_IDS)[number];
const CODE: Record<TabId, string> = {
  prompt: C.prompt,
  mcp: [`claude mcp add --transport http rabbithole \\`, `  ${DOCS_API_BASE}/mcp \\`, `  --header ${AUTH}`].join("\n"),
  sdk: [
    `import { Rabbithole } from "@rabbithole/sdk";`,
    ``,
    HOSTED ? `const rh = new Rabbithole();` : `const rh = new Rabbithole({ baseUrl: "${DOCS_API_BASE}" });`,
    `const check = await rh.runs.preview({`,
    `  question: "${ASKED}",`,
    `  budget: { max_cost_usd: "0.50" },`,
    `});`,
  ].join("\n"),
  curl: [
    `curl --fail-with-body -sS \\`,
    `  ${DOCS_API_BASE}/v1/runs/preview \\`,
    `  -H ${AUTH} \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{"question": "${ASKED}"}'`,
  ].join("\n"),
};
// ---- What each one answers with, built from the contract so it cannot drift from the service. The check answers with
// the request as the contract fills it in; adding the server answers with the tools the agent can now call.
const checked = validateRequest({ question: ASKED });
const CHECKED = checked.ok ? [
  `{ "mode": "preview", "request": {`,
  `  "question": ${JSON.stringify(checked.request.question)},`,
  `  "constraints": { "evidence_access": "${checked.request.constraints.evidence_access}", … },`,
  `  "budget": { "max_cost_usd": "${checked.request.budget.max_cost_usd}", "max_cycles": ${checked.request.budget.max_cycles}, … }`,
  `} }`,
].join("\n") : "";
const ANSWER: Record<TabId, string> = { prompt: CHECKED, mcp: MCP_TOOLS.map((tool) => tool.name).join("\n"), sdk: CHECKED, curl: CHECKED };
const TABS: CodeTab<TabId>[] = TAB_IDS.map((id) => ({
  id, label: C.tabs[id], code: CODE[id], copy: C.copy[id], note: C.notes[id],
  answer: { title: C.answers[id].title, state: fill(C.answers[id].state, { n: MCP_TOOLS.length }), code: ANSWER[id] },
}));

const OPENAPI = `${DOCS_API_BASE}/openapi.json`;
const CHECK_TOOL = MCP_TOOLS[0].name;
const [beforeTool, afterTool = ""] = C.agentBlock.body.split(CHECK_TOOL);

// ---- On a narrow screen the chat, the list and the connection panel share one frame, and this picks which one shows.
const VIEWS = ["chat", "list", "connect"] as const;
type View = (typeof VIEWS)[number];
const PANE: Record<View, string> = { chat: "agents-chat", list: "agents-list", connect: "connect" };

/** The result arriving in the agent's own chat: the check-back, the result card, the run history and the report. */
function Chat() {
  return (
    <Window className="ag-chat" title={C.chatTitle} state={ENCRYPTED.name}>
      <div className="ag-chat-body">
        <p className="ag-wait"><Icon name="clock" /><span>{fill(P.waiting, { hours: totalHours(ENCRYPTED) })}</span></p>
        <Say who="agent">
          <div className="ag-result">
            <ResultCard study={ENCRYPTED} checks={false} />
            <History study={ENCRYPTED} line={false} />
          </div>
          <p>{historyLine(ENCRYPTED)}</p>
          <a className="more" href={studyUrl(ENCRYPTED)}>{P.report}<i aria-hidden="true">›</i></a>
        </Say>
      </div>
    </Window>
  );
}

/** One agent, several investigations: where each one stands and how long it took. A row opens its report where there is one. */
function Investigations() {
  return (
    <Window className="ag-list" title={C.listTitle}>
      <div className="ag-list-body">
        <p className="ag-list-lead">{C.listLead}</p>
        <div className="ag-table" role="table" aria-label={C.listTitle}>
          <div className="ag-row ag-row-head" role="row">
            {(["name", "state", "step"] as const).map((column) => <span key={column} role="columnheader">{C.columns[column]}</span>)}
          </div>
          {ROWS.map((row) => (
            <div className="ag-row" role="row" key={row.id} data-linked={row.href ? true : undefined}>
              <span className="ag-name" role="cell">
                {row.href ? <a href={row.href}>{row.name}</a> : <b>{row.name}</b>}
                <span className="ag-kind">{row.field}</span>
              </span>
              <span className="ag-state" role="cell" data-state={row.state}>{C.states[row.state]}</span>
              <span className="ag-step" role="cell">{row.step}{row.time && <span className="ag-time">{row.time}</span>}</span>
              {row.href && <i className="ag-open" aria-hidden="true">›</i>}
            </div>
          ))}
        </div>
      </div>
    </Window>
  );
}

export function Agents() {
  const [tab, setTab] = useState<TabId>("prompt");
  const [connection, setConnection] = useState(PICKER);
  const [view, setView] = useState<View>("chat");
  const [landing, setLanding] = useState<{ id: string; panel: boolean } | null>(null);
  // The frame is drawn by the stylesheet alone. This only puts the panel where a keyboard meets it: after the list on a
  // narrow screen, where they share the frame, and after the examples on a wide one, where it sits to their right.
  const narrow = useMedia("(max-width: 1080px)");
  // Where the switch shows, each pane is the tab panel of the tab that names it.
  const pane = (v: View) => (narrow ? { role: "tabpanel", "aria-labelledby": `agents-view-${v}` } : {});

  // A shared URL, history navigation and a second click on the same fragment all
  // select the same view. The hero and saved #agents links both open the setup panel.
  useEffect(() => {
    function navigate(hash: string) {
      const next = TAB_IDS.find((id) => hash === `#example-${id}`);
      if (next) { setTab(next); setLanding({ id: `example-${next}`, panel: false }); return; }
      const opened = connectionFromHash(hash);
      if (!opened) return;
      setConnection(opened);
      setView("connect");
      setLanding({ id: opened.opened ? "agent-client" : "connect", panel: true });
    }
    const followHash = () => navigate(location.hash);
    function followLink(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      if (!link || link.target === "_blank") return;
      if (link.hash === location.hash) followHash(); // same fragment fires no hashchange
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
      // The app's steps scroll inside the panel: a link to an app always lands on their first line.
      if (landing.panel) document.getElementById("agent-setup")?.scrollTo(0, 0);
      (document.getElementById(landing.id) ?? section)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [landing]);

  function moveView(e: KeyboardEvent) {
    const at = VIEWS.indexOf(view);
    const to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? VIEWS.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = VIEWS[(to + VIEWS.length) % VIEWS.length];
    setView(next);
    document.getElementById(`agents-view-${next}`)?.focus();
  }

  const how = (
    <div className="ag-how" key="how">
      <div className="ag-how-head">
        <h3>{C.howTitle}</h3>
        <a className="more" href="#connect">{C.choose}<i aria-hidden="true">›</i></a>
      </div>
      <CodeTabs idPrefix="example" label={C.examplesLabel} tabs={TABS} selected={tab} onSelect={setTab} />
      <div className="ag-self">
        <h3><Icon name="agent" />{C.agentBlock.title}</h3>
        <p>{beforeTool}<code>{CHECK_TOOL}</code>{afterTool}</p>
        <a className="more" href={OPENAPI} target="_blank" rel="noreferrer">{C.agentBlock.action}<span className="sr">{COPY.footer.newTab}</span><Icon name="external" /></a>
      </div>
    </div>
  );
  const connect = (
    <div className="ag-pane ag-connect" key="connect" id="connect" tabIndex={-1} {...(narrow ? pane("connect") : { role: "region", "aria-label": "Connect your agent" })}>
      <Window className="ag-terminal" title={C.interfaces} state={COPY.nav.stage}>
        <Ground rows={48} from={.35} to={.8} grains={[2, 5]} />
        <Connect view={connection} onChange={setConnection} />
      </Window>
    </div>
  );

  return (
    <Section id="agents" depth={3} label={C.label} className="ag">
      <Head title={C.h2} lede={C.sub} align="split" />
      <div className="ag-board" data-view={view}>
        <div className="ag-switch" role="tablist" aria-label={C.viewsLabel} onKeyDown={moveView}>
          {VIEWS.map((v) => (
            <button key={v} type="button" role="tab" id={`agents-view-${v}`} aria-selected={v === view} aria-controls={PANE[v]} tabIndex={v === view ? 0 : -1} onClick={() => setView(v)}>{C.views[v]}</button>
          ))}
        </div>
        <div className="ag-pane ag-pane-chat" id={PANE.chat} {...pane("chat")}><Chat /></div>
        <div className="ag-pane ag-pane-list" id={PANE.list} {...pane("list")}><Investigations /></div>
        {narrow ? [connect, how] : [how, connect]}
      </div>
    </Section>
  );
}
