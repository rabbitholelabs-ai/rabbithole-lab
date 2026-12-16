import { Fragment, useEffect, useRef, useState } from "react";
import claudeIcon from "./assets/clients/claude-color.svg";
import chatgptIcon from "./assets/clients/openai.svg";
import cursorIcon from "./assets/clients/cursor.svg";
import geminiIcon from "./assets/clients/gemini-color.svg";
import copilotIcon from "./assets/clients/githubcopilot.svg";
import mcpIcon from "./assets/clients/mcp.svg";
import { MCP_TOOLS } from "../packages/contracts/src/index.ts";
import { AGENT_ACCESS, api, API_BASE, DOCS_API_BASE, type ApiKey, ApiFailure, type NewApiKey } from "./api";
import { Icon } from "./brand/icons";
import { COPY } from "./home/copy";
import { CopyButton } from "./home/primitives";
import { supabase } from "./data";
import { ALPHA_LIMITS, snippets } from "./runlogic";
import { checkAgentConnection, type ConnectionResult } from "./agentConnection";

const TOOL_SAYS: Record<string, string> = {
  rabbithole_preview_research: "Check a request for free",
  rabbithole_start_research: "Start a dig",
  rabbithole_get_run: "Check progress, limits and spend",
  rabbithole_get_result: "Get the report and its sources",
  rabbithole_cancel_run: "Stop a dig",
};

const APPS = [
  { id: "claude", label: "Claude", icon: claudeIcon },
  { id: "cursor", label: "Cursor", icon: cursorIcon },
  { id: "copilot", label: "GitHub Copilot", icon: copilotIcon },
  { id: "gemini", label: "Gemini CLI", icon: geminiIcon },
  { id: "chatgpt", label: "ChatGPT", icon: chatgptIcon },
  { id: "other", label: "Any MCP app", icon: mcpIcon },
] as const;
type Client = (typeof APPS)[number]["id"] | "developer";
export type ConnectionView = { client: Client; opened: boolean };
export const PICKER: ConnectionView = { client: "claude", opened: false };

// Navigation only selects instructions. The key form and its one-time secret stay mounted.
export function connectionFromHash(hash: string): ConnectionView | null {
  if (hash === "#connect" || hash === "#agents") return PICKER;
  const app = APPS.find(({ id }) => hash === `#connect-${id}`);
  return app ? { client: app.id, opened: true } : null;
}

// The first thing to paste once the app is connected: a free check that starts nothing.
// The same first prompt as the homepage, built on the featured goal.
const FIRST_PROMPT = COPY.agents.prompt;

function CopyBlock({ text, label }: { text: string; label: string }) {
  // Long addresses may break after a slash, never inside a word.
  const parts = text.split(/(?<=\/)/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>);
  return <div className="ag-code"><pre tabIndex={0}><code>{parts}</code></pre><CopyButton className="ag-copy" text={text} label={label} /></div>;
}

function SetupInstructions({ client }: { client: Exclude<Client, "chatgpt"> }) {
  const s = snippets(DOCS_API_BASE);
  const [mode, setMode] = useState("default");
  if (client === "developer") return <div className="ag-snip">
    <div className="ag-format"><label htmlFor="api-interface">Interface</label><select id="api-interface" value={mode} onChange={e => setMode(e.target.value)}>
      <option value="default">HTTP API</option><option value="sdk">TypeScript SDK</option>
    </select></div>
    <p>Set RABBITHOLE_API_KEY in your shell. {mode === "sdk" ? "Build the SDK from the repository, then check a request for free." : "List one run from your workspace. An empty list is a successful response."}</p>
    <CopyBlock text={mode === "sdk" ? s.sdk : s.curl} label="Copy the client example" />
    {mode === "default" && <details className="ag-start"><summary>Start a research run</summary>
      <p>This request starts a run with a spending cap. Use the same idempotency key when retrying.</p>
      <CopyBlock text={s.startRun} label="Copy the start request" /></details>}
    <a className="more ag-ref" href={`${DOCS_API_BASE}/openapi.json`} target="_blank" rel="noreferrer">Open the API reference<i aria-hidden="true">›</i></a>
  </div>;
  return <div className="ag-snip">
    {client === "claude" && <div className="ag-format"><label htmlFor="claude-format">Use with</label><select id="claude-format" value={mode} onChange={e => setMode(e.target.value)}>
      <option value="default">Claude chat</option><option value="code">Claude Code</option>
    </select></div>}
    {client === "claude" && mode === "default" ? <>
      <p>In Claude, open Customize → Connectors and add a custom web connector. Paste this server URL.</p>
      <CopyBlock text={`${DOCS_API_BASE}/mcp`} label="Copy the Claude connector URL" />
      <p>Choose API key, select Authorization: Bearer, then paste your Rabbithole key. Your workspace admin may need to enable custom connectors.</p>
    </> : client === "claude" ? <>
      <p>Set RABBITHOLE_API_KEY in your shell, run this command, then open /mcp in Claude Code.</p>
      <CopyBlock text={s.claude} label="Copy the Claude Code command" />
    </> : client === "gemini" ? <>
      <p>Set RABBITHOLE_API_KEY in your shell, run this command, then open /mcp in Gemini CLI.</p>
      <CopyBlock text={s.gemini} label="Copy the Gemini CLI command" />
    </> : client === "copilot" ? <>
      <p>Set RABBITHOLE_API_KEY in the environment Copilot runs in. Then add this entry under mcpServers in ~/.copilot/mcp-config.json, the file Copilot in VS Code and Copilot CLI both read. Keep any other servers you already use.</p>
      <CopyBlock text={s.copilot} label="Copy the Copilot configuration" />
    </> : <>
      <p>{client === "cursor" ? "In Cursor’s MCP settings, open your user MCP configuration and add this entry under mcpServers. Keep any other servers you already use." : "Add this server to the private configuration of an MCP app that supports HTTP and bearer keys."} Replace YOUR_API_KEY with your Rabbithole key.</p>
      <CopyBlock text={s.json} label="Copy the MCP configuration" />
    </>}
    <p className="ag-try">Try a goal for free in your app</p>
    <CopyBlock text={FIRST_PROMPT} label="Copy the prompt" />
  </div>;
}

const RESULT_MESSAGE: Record<Exclude<ConnectionResult, "denied">, string> = {
  verified: `Key accepted. The hosted MCP server returned all ${MCP_TOOLS.length} research tools. Finish setup in your app.`,
  unreachable: "Could not reach the hosted MCP server. Check your connection and try again.",
  unexpected: "The server returned an unexpected tool list. Try again before configuring your client.",
};

function ConnectionCheck({ apiKey, onDenied }: { apiKey: string; onDenied: () => void }) {
  const [message, setMessage] = useState("List the hosted MCP tools with this key. Checking is free.");
  const [checking, setChecking] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); pending.current = null; }, []);
  async function check() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setChecking(true);
    setMessage("Checking the hosted MCP server…");
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const result = await checkAgentConnection(API_BASE, apiKey, controller.signal);
      if (pending.current !== controller) return;
      if (result === "denied") onDenied();
      else setMessage(RESULT_MESSAGE[result]);
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller) { pending.current = null; setChecking(false); }
    }
  }
  return <div className="ag-check">
    <button type="button" className="btn quiet" onClick={check} disabled={checking}>Test connection</button>
    <p className="ag-fine" role="status">{message}</p>
  </div>;
}

type KeySetup = { fresh: NewApiKey | null; recovery: string };

function Keys() {
  const [{ fresh, recovery }, setSetup] = useState<KeySetup>({ fresh: null, recovery: "" });
  const nameInput = useRef<HTMLInputElement>(null);
  const replacementButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Removing the tested or revoked key can leave keyboard focus on the document.
    if (recovery && document.activeElement === document.body) replacementButton.current?.focus();
  }, [recovery]);
  const retireDisplayedKey = (id: string, reason: string) => {
    setSetup((shown) => shown.fresh?.id === id ? { fresh: null, recovery: reason } : shown);
  };
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState("My agent");
  const [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const [revoking, setRevoking] = useState<string | null>(null);
  const revoked = useRef(new Set<string>());
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data } = await supabase.auth.getSession();
        if (!data.session || !active) return;
        const rows = await api.listKeys();
        if (active) setKeys((current) => [...current, ...rows.filter((row) => !revoked.current.has(row.id) && !current.some((key) => key.id === row.id))]);
      } catch { /* The key form can still be used when the list is unavailable. */ }
    }
    void load();
    return () => { active = false; };
  }, []);
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setNote("");
    try {
      const k = await api.createKey(name.trim() || "My agent");
      setSetup({ fresh: k, recovery: "" });
      setKeys((ks) => [{ id: k.id, prefix: k.prefix, name: k.name, created_at: k.created_at, last_used_at: null, revoked_at: null }, ...ks.filter((x) => x.id !== k.id)]);
    }
    catch (err) { setNote(err instanceof ApiFailure ? err.message : "Could not create a key. Try again."); }
    finally { setBusy(false); }
  };
  const revoke = async (id: string) => {
    setNote("");
    try {
      await api.revokeKey(id);
      revoked.current.add(id);
      retireDisplayedKey(id, "This key was revoked.");
      setKeys((ks) => ks.filter((k) => k.id !== id));
      setRevoking(null);
      setNote("Key revoked. Agents using it lose access now.");
    }
    catch (err) { setNote(err instanceof ApiFailure ? err.message : "Could not revoke the key. Try again."); }
  };
  return (
    <div className="ag-keys">
      <h4>Your Rabbithole key</h4>
      <form className="ag-key-form" onSubmit={create}>
        <label htmlFor="key-name">Key name</label>
        <input ref={nameInput} id="key-name" value={name} maxLength={60} autoComplete="off" enterKeyHint="go" onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={busy}>{busy ? "Creating" : "Create key"}</button>
      </form>
      {recovery && <div className="ag-check ag-recover">
        <p className="ag-fine" role="status">{recovery} Create a key and update the credential in your agent.</p>
        <button type="button" ref={replacementButton} className="btn quiet" onClick={() => { nameInput.current?.focus(); nameInput.current?.select(); }}>Set up a replacement</button>
      </div>}
      {fresh && (
        <div className="ag-fresh" key={fresh.id}>
          <p className="ag-warn"><b>Copy this key now.</b> It is shown once. After you leave this page only its prefix is visible, and nobody can recover it.</p>
          <div className="ag-secret"><code>{fresh.key}</code><CopyButton className="ag-copy" text={fresh.key} label="Copy the API key" /></div>
          <ConnectionCheck apiKey={fresh.key} onDenied={() => retireDisplayedKey(fresh.id, "The server rejected this key.")} />
        </div>
      )}
      {keys.length > 0 && (
        <ul className="ag-key-list" aria-label="Your API keys">
          {keys.map((k) => (
            <li key={k.id}>
              <div><b>{k.name}</b><code>{k.prefix}…</code><span>Created {new Date(k.created_at).toLocaleDateString()}{k.last_used_at ? `, last used ${new Date(k.last_used_at).toLocaleDateString()}` : ""}</span></div>
              {revoking === k.id
                ? <span className="ag-confirm"><span>Revoke it? Agents using it stop working.</span><button type="button" className="btn quiet ag-sure" onClick={() => revoke(k.id)}>Revoke</button><button type="button" className="btn quiet" onClick={() => setRevoking(null)}>Keep</button></span>
                : <button type="button" className="btn quiet" onClick={() => setRevoking(k.id)}>Revoke</button>}
            </li>
          ))}
        </ul>
      )}
      <p className="ag-note" role="status">{note}</p>
      <p className="ag-fine">Keys belong to this browser's guest account. If you clear this site's data you lose the account, so revoke keys you no longer use.</p>
    </div>
  );
}

export function Connect({ view: { client, opened }, onChange }: { view: ConnectionView; onChange: (next: ConnectionView) => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const setup = useRef<HTMLDivElement>(null);
  function selectClient(next: Client) {
    onChange({ client: next, opened: true });
  }
  useEffect(() => {
    // The panel keeps one height for every app, so each app's instructions scroll inside it, from the top.
    if (setup.current) setup.current.scrollTop = 0;
    if (opened && window.matchMedia("(max-width: 760px)").matches) heading.current?.focus();
  }, [client, opened]);
  function back() {
    onChange({ client, opened: false });
    requestAnimationFrame(() => picker.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus());
  }
  const tools = <ul className="ag-tools" aria-label="MCP tools">{MCP_TOOLS.map((t) => <li key={t.name}><code>{t.name}</code><span>{TOOL_SAYS[t.name] ?? t.title}</span></li>)}</ul>;

  if (AGENT_ACCESS !== "alpha") return (
    <div className="ag-panel ag-closed">
      <div>
        <h2>Connect your agent</h2>
        <p>Your agent sends a question, its scope and a budget. Rabbithole runs the whole investigation and returns one structured report: the competing hypotheses, what passed review and what failed, the papers behind each judgement, what is still uncertain, and what to test next.</p>
        <p className="ag-fine">This site does not issue agent keys. Ask the same question in the <a href="#hero-title">web app</a>.</p>
      </div>
      {tools}
    </div>
  );

  const currentApp = APPS.find(app => app.id === client);
  return (
    <div className="ag-panel ag-picker" data-open={opened}>
      <div className="ag-intro" ref={picker}>
        <h2>Connect your agent</h2>
        <p>Where will you use Rabbithole?</p>
        <div className="ag-apps" role="group" aria-label="Choose your app">
          {APPS.map(app => <button type="button" key={app.id} id={`connect-${app.id}`} aria-pressed={client === app.id} aria-controls="agent-setup" onClick={() => selectClient(app.id)}>
            <span className="ag-app-mark"><img src={app.icon} alt="" width="26" height="26" /></span>
            <span>{app.label}</span><span className="ag-app-arrow" aria-hidden="true">→</span>
          </button>)}
        </div>
        <button className="ag-dev" type="button" aria-pressed={client === "developer"} aria-controls="agent-setup" onClick={() => selectClient("developer")}>
          <span className="ag-app-mark" aria-hidden="true"><Icon name="key" /></span>
          <span>API &amp; SDK</span><span className="ag-app-arrow" aria-hidden="true">→</span>
        </button>
        {/* The open list scrolls inside the panel, so it takes keyboard focus to be scrolled with the arrow keys. */}
        <details className="ag-details"><summary>Tools and limits</summary>
          <div className="ag-more" tabIndex={0} role="group" aria-label="Tools and limits">
            {tools}
            <ul className="ag-limits" aria-label="Alpha limits">{ALPHA_LIMITS.map(l => <li key={l}>{l}</li>)}</ul>
          </div>
        </details>
      </div>
      {/* One fixed height per screen size: the chosen app's steps scroll inside this region instead of moving the page. */}
      <div className="ag-setup" id="agent-setup" ref={setup} role="region" aria-labelledby="agent-client" tabIndex={0}>
        <button type="button" className="ag-back" onClick={back}>← Choose another app</button>
        <h3 ref={heading} id="agent-client" tabIndex={-1}>{currentApp ? currentApp.label : "API & SDK"}</h3>
        {client === "chatgpt" && <p className="ag-later">ChatGPT connects through OAuth sign-in, which Rabbithole does not offer. Ask the same question in the <a href="#hero-title">web app</a>.</p>}
        <div hidden={client === "chatgpt"}><Keys /></div>
        {client !== "chatgpt" && <SetupInstructions key={client} client={client} />}
      </div>
    </div>
  );
}
