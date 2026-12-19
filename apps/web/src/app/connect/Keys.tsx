// The visitor's Rabbithole keys: create one (shown once), test it against the hosted MCP server, list and revoke.
// Ported from the old src/Connect.tsx with its words and its recovery path unchanged.
import { type FormEvent, useEffect, useRef, useState } from "react";
import { MCP_TOOLS } from "../../../../../packages/contracts/src/index.ts";
import { checkAgentConnection, type ConnectionResult } from "../../api/agentConnection";
import { api, API_BASE, type ApiKey, ApiFailure, type NewApiKey } from "../../api/client";
import { supabase } from "../../api/supabase";
import { CopyButton } from "../CopyButton";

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
  return (
    <div className="key-check">
      <button type="button" className="btn-quiet" onClick={check} disabled={checking}>Test connection</button>
      <p className="muted" role="status">{message}</p>
    </div>
  );
}

type KeySetup = { fresh: NewApiKey | null; recovery: string };

export function Keys() {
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
  const create = async (e: FormEvent) => {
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
    <div className="keys stack-4">
      <h4 className="minor">Your Rabbithole key</h4>
      <form className="key-form" onSubmit={create}>
        <label htmlFor="key-name">Key name</label>
        <input ref={nameInput} id="key-name" className="field" value={name} maxLength={60} autoComplete="off" enterKeyHint="go" onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={busy}>{busy ? "Creating" : "Create key"}</button>
      </form>
      {recovery && <div className="key-check">
        <p className="muted" role="status">{recovery} Create a key and update the credential in your agent.</p>
        <button type="button" ref={replacementButton} className="btn-quiet" onClick={() => { nameInput.current?.focus(); nameInput.current?.select(); }}>Set up a replacement</button>
      </div>}
      {fresh && (
        <div className="fresh stack-3" key={fresh.id}>
          <p><b>Copy this key now.</b> It is shown once. After you leave this page only its prefix is visible, and nobody can recover it.</p>
          <div className="secret"><code className="mono">{fresh.key}</code><CopyButton text={fresh.key} label="Copy the API key" /></div>
          <ConnectionCheck apiKey={fresh.key} onDenied={() => retireDisplayedKey(fresh.id, "The server rejected this key.")} />
        </div>
      )}
      {keys.length > 0 && (
        <ul className="key-list" aria-label="Your API keys">
          {keys.map((k) => (
            <li key={k.id}>
              <div className="stack-1">
                <p>{k.name} <code className="mono muted">{k.prefix}…</code></p>
                <p className="muted small">Created {new Date(k.created_at).toLocaleDateString()}{k.last_used_at ? `, last used ${new Date(k.last_used_at).toLocaleDateString()}` : ""}</p>
              </div>
              {revoking === k.id
                ? <span className="key-confirm"><span>Revoke it? Agents using it stop working.</span><button type="button" className="btn-quiet danger" onClick={() => revoke(k.id)}>Revoke</button><button type="button" className="btn-quiet" onClick={() => setRevoking(null)}>Keep</button></span>
                : <button type="button" className="btn-quiet" onClick={() => setRevoking(k.id)}>Revoke</button>}
            </li>
          ))}
        </ul>
      )}
      <p role="status">{note}</p>
      <p className="muted small">Keys belong to this browser's guest account. If you clear this site's data you lose the account, so revoke keys you no longer use.</p>
    </div>
  );
}
