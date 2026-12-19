// One app's steps: where to paste the server, the command or the configuration, then a first prompt to try.
// Ported from the old src/Connect.tsx, word for word. The snippets show the public address, never the build's own.
import { Fragment, useState } from "react";
import { DOCS_API_BASE } from "../../api/client";
import { snippets } from "../../api/runlogic";
import { AGENTS } from "../../content/copy.app";
import { CopyButton } from "../CopyButton";

export const APPS = [
  { id: "claude", label: "Claude" },
  { id: "cursor", label: "Cursor" },
  { id: "copilot", label: "GitHub Copilot" },
  { id: "gemini", label: "Gemini CLI" },
  { id: "chatgpt", label: "ChatGPT" },
  { id: "other", label: "Any MCP app" },
] as const;
export type Client = (typeof APPS)[number]["id"] | "developer";

export function CopyBlock({ text, label }: { text: string; label: string }) {
  // Long addresses may break after a slash, never inside a word.
  const parts = text.split(/(?<=\/)/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>);
  return <div className="code"><pre tabIndex={0}><code>{parts}</code></pre><CopyButton text={text} label={label} /></div>;
}

export function SetupInstructions({ client }: { client: Exclude<Client, "chatgpt"> }) {
  const s = snippets(DOCS_API_BASE);
  const [mode, setMode] = useState("default");
  if (client === "developer") return (
    <div className="setup stack-3">
      <div className="format"><label htmlFor="api-interface">Interface</label><select id="api-interface" className="field" value={mode} onChange={(e) => setMode(e.target.value)}>
        <option value="default">HTTP API</option><option value="sdk">TypeScript SDK</option>
      </select></div>
      <p>Set RABBITHOLE_API_KEY in your shell. {mode === "sdk" ? "Build the SDK from the repository, then check a request for free." : "List one run from your workspace. An empty list is a successful response."}</p>
      <CopyBlock text={mode === "sdk" ? s.sdk : s.curl} label="Copy the client example" />
      {mode === "default" && <details className="more"><summary>Start a research run</summary>
        <div className="stack-3">
          <p>This request starts a run with a spending cap. Use the same idempotency key when retrying.</p>
          <CopyBlock text={s.startRun} label="Copy the start request" />
        </div>
      </details>}
      <p><a className="link" href={`${DOCS_API_BASE}/openapi.json`} target="_blank" rel="noreferrer">Open the API reference<span className="sr">{AGENTS.newTab}</span></a></p>
    </div>
  );
  return (
    <div className="setup stack-3">
      {client === "claude" && <div className="format"><label htmlFor="claude-format">Use with</label><select id="claude-format" className="field" value={mode} onChange={(e) => setMode(e.target.value)}>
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
      <p className="sub-label">Try a goal for free in your app</p>
      <CopyBlock text={AGENTS.prompt} label="Copy the prompt" />
    </div>
  );
}
