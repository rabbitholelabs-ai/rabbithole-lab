// /connect: connect an agent. The app picker and each app's steps, keys and the connection test, the four code
// examples, a note for AI agents, and the questions people ask first. `/connect#<app>` opens that app's steps with the
// keyboard on its heading; `/connect#example-<tab>` opens that example; `#connect` returns to the picker.
import { useEffect, useRef, useState } from "react";
import { MCP_TOOLS } from "../../../../packages/contracts/src/index.ts";
import { AGENT_ACCESS, DOCS_API_BASE } from "../api/client";
import { ALPHA_LIMITS } from "../api/runlogic";
import { Examples, TAB_IDS, type TabId } from "../app/connect/Examples";
import { Keys } from "../app/connect/Keys";
import { APPS, type Client, SetupInstructions } from "../app/connect/Setup";
import { moveFocus } from "../lib/focus";
import { A } from "../nav";
import { AGENTS, FAQ } from "../content/copy.app";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../app/app.css";
import "../styles/connect.css";

const TOOL_SAYS: Record<string, string> = {
  rabbithole_preview_research: "Check a request for free",
  rabbithole_start_research: "Start a dig",
  rabbithole_get_run: "Check progress, limits and spend",
  rabbithole_get_result: "Get the report and its sources",
  rabbithole_cancel_run: "Stop a dig",
};

type View = { client: Client; opened: boolean };
const PICKER: View = { client: "claude", opened: false };
type Landing = { id: string; panel: boolean } | null;

/** What a hash asks for. Anything else leaves the page as it is. */
function fromHash(hash: string): { view?: View; tab?: TabId } | null {
  const tab = TAB_IDS.find((id) => hash === `#example-${id}`);
  if (tab) return { tab };
  if (hash === "#connect" || hash === "#agents") return { view: PICKER };
  const app = APPS.find(({ id }) => hash === `#${id}` || hash === `#connect-${id}`);
  return app ? { view: { client: app.id, opened: true } } : null;
}

const OPENAPI = `${DOCS_API_BASE}/openapi.json`;
const CHECK_TOOL = MCP_TOOLS[0].name;
const [beforeTool, afterTool = ""] = AGENTS.agentBlock.body.split(CHECK_TOOL);

export function Connect() {
  const [view, setView] = useState<View>(PICKER);
  const [tab, setTab] = useState<TabId>("prompt");
  const [landing, setLanding] = useState<Landing>(null);

  // A shared address, Back and Forward, and a second click on the same anchor all land in the same place.
  useEffect(() => {
    const follow = (hash: string) => {
      const asked = fromHash(hash);
      if (!asked) return;
      if (asked.tab) { setTab(asked.tab); setLanding({ id: `example-${asked.tab}`, panel: false }); return; }
      if (asked.view) { setView(asked.view); setLanding({ id: asked.view.opened ? "agent-client" : "connect", panel: true }); }
    };
    const followHash = () => follow(location.hash);
    // Two clicks fire no hashchange: one on the anchor already in the address, and one the site's own links handle
    // (they change the address by script, and mark the click as handled). Those are followed here; every other hash
    // change arrives as a hashchange.
    const followLink = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href*='#']") : null;
      if (!link || link.target === "_blank" || link.pathname !== location.pathname) return;
      if (link.hash === location.hash || e.defaultPrevented) setTimeout(() => follow(link.hash));
    };
    followHash();
    addEventListener("hashchange", followHash);
    document.addEventListener("click", followLink);
    return () => {
      removeEventListener("hashchange", followHash);
      document.removeEventListener("click", followLink);
    };
  }, []);

  // Wait until the chosen view is drawn and the browser's own jump is over.
  useEffect(() => {
    if (!landing) return;
    const frame = requestAnimationFrame(() => {
      const section = document.getElementById(landing.panel ? "connect" : landing.id);
      section?.scrollIntoView({ block: "start" });
      moveFocus(document.getElementById(landing.id) ?? section);
    });
    return () => cancelAnimationFrame(frame);
  }, [landing]);

  return (
    <>
      <TopBar />
      <main id="main" className="page connect">
        <div className="stack-6">
          <header className="read stack-3">
            <h1 className="title">{AGENTS.title}</h1>
            <p className="lead">{AGENTS.lead}</p>
          </header>
          {AGENT_ACCESS === "alpha" ? <Picker view={view} onChange={setView} /> : <Closed />}
          <section className="read stack-4" aria-labelledby="how-title">
            <div className="head-row">
              <h2 id="how-title" className="sub">{AGENTS.howTitle}</h2>
              <a className="link" href="#connect">{AGENTS.choose}</a>
            </div>
            <Examples selected={tab} onSelect={setTab} />
          </section>
          <section className="read stack-3" aria-labelledby="agent-title">
            <h2 id="agent-title" className="sub">{AGENTS.agentBlock.title}</h2>
            <p>{beforeTool}<code className="mono">{CHECK_TOOL}</code>{afterTool}</p>
            <p className="ways">
              <a className="link" href="/llms.txt">{AGENTS.agentBlock.llms}</a>
              <a className="link" href={OPENAPI} target="_blank" rel="noreferrer">{AGENTS.agentBlock.action}<span className="sr">{AGENTS.newTab}</span></a>
            </p>
          </section>
          <section className="read stack-4" aria-labelledby="faq-title">
            <h2 id="faq-title" className="sub">{FAQ.title}</h2>
            <dl className="faq">{FAQ.items.map((item) => <div key={item.q} className="stack-2"><dt>{item.q}</dt><dd>{item.a}</dd></div>)}</dl>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

const tools = <ul className="rows" aria-label="MCP tools">{MCP_TOOLS.map((t) => <li key={t.name}><code className="mono">{t.name}</code><span>{TOOL_SAYS[t.name] ?? t.title}</span></li>)}</ul>;

/** The keys are not offered: the section only describes the tools. */
function Closed() {
  return (
    <section className="read stack-4" id="connect" tabIndex={-1} aria-label="Connect your agent">
      <p>Your agent sends a question, its scope and a budget. Rabbithole runs the whole investigation and returns one structured report: the competing hypotheses, what passed review and what failed, the papers behind each judgement, what is still uncertain, and what to test next.</p>
      <p className="muted">This site does not issue agent keys. Ask the same question in the <A href="/#goal">web app</A>.</p>
      {tools}
    </section>
  );
}

function Picker({ view: { client, opened }, onChange }: { view: View; onChange: (next: View) => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const apps = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // On a phone the choices scroll sideways in one row: keep the chosen one in view.
    // Sideways only, so the page itself never moves (the row is the buttons' offset parent).
    const reveal = () => {
      const row = apps.current, chosen = row?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      if (!row || !chosen) return;
      // Keep it clear of the trailing fade (32px) as well as the edges.
      if (chosen.offsetLeft < row.scrollLeft) row.scrollLeft = chosen.offsetLeft;
      else if (chosen.offsetLeft + chosen.offsetWidth > row.scrollLeft + row.clientWidth - 32) row.scrollLeft = chosen.offsetLeft + chosen.offsetWidth - row.clientWidth + 32;
    };
    reveal();
    // The web fonts can arrive later and widen the labels: place it again once they have.
    void document.fonts?.ready.then(reveal);
    // On a phone the steps sit under the picker: the keyboard follows the choice there.
    if (opened && matchMedia("(max-width: 639px)").matches) moveFocus(heading.current, { scroll: true });
  }, [client, opened]);
  // The trailing fade shows only while the row can scroll further to the right.
  useEffect(() => {
    const row = apps.current;
    if (!row) return;
    const mark = () => { row.toggleAttribute("data-more", row.scrollLeft + row.clientWidth < row.scrollWidth - 1); };
    mark();
    row.addEventListener("scroll", mark, { passive: true });
    addEventListener("resize", mark);
    return () => { row.removeEventListener("scroll", mark); removeEventListener("resize", mark); };
  }, []);
  const current = APPS.find((app) => app.id === client);
  const choice = (id: Client, label: string) => (
    <button type="button" key={id} id={`connect-${id}`} aria-pressed={client === id} aria-controls="agent-setup" onClick={() => onChange({ client: id, opened: true })}>{label}</button>
  );
  return (
    <section className="read stack-5 picker" id="connect" tabIndex={-1} aria-label="Connect your agent">
      <div className="stack-3">
        <h2 className="sub">{AGENTS.where}</h2>
        <div className="apps" role="group" aria-label={AGENTS.choose} ref={apps}>
          {APPS.map((app) => choice(app.id, app.label))}
          {choice("developer", "API & SDK")}
        </div>
      </div>
      <div className="setup-region stack-4" id="agent-setup" role="region" aria-labelledby="agent-client">
        <h3 ref={heading} id="agent-client" className="serif app-name" tabIndex={-1}>{current ? current.label : "API & SDK"}</h3>
        {client === "chatgpt" && <p>ChatGPT connects through OAuth sign-in, which Rabbithole does not offer. Ask the same question in the <A href="/#goal">web app</A>.</p>}
        <div hidden={client === "chatgpt"}><Keys /></div>
        {client !== "chatgpt" && <SetupInstructions key={client} client={client} />}
      </div>
      <details className="more">
        <summary>Tools and limits</summary>
        <div className="stack-4" role="group" aria-label="Tools and limits">
          {tools}
          <ul className="plain" aria-label="Alpha limits">{ALPHA_LIMITS.map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
      </details>
    </section>
  );
}
