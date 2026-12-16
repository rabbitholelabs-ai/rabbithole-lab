// The strip under the replay. We have no customer logos and invent none: it names the five indexes the lab reads
// and the apps it works in. Nothing here moves or scrolls sideways; on a phone the lists wrap.
import claudeIcon from "../assets/clients/claude-color.svg";
import cursorIcon from "../assets/clients/cursor.svg";
import geminiIcon from "../assets/clients/gemini-color.svg";
import copilotIcon from "../assets/clients/githubcopilot.svg";
import mcpIcon from "../assets/clients/mcp.svg";
import chatgptIcon from "../assets/clients/openai.svg";
import { TOOLS } from "../tools";
import { COPY } from "./copy";
import { Instrument } from "./Instrument";
import "./proof.css";

const P = COPY.proof;

// Every app here opens its setup recipe in the connection panel (src/Connect.tsx). Add one there first.
const APPS = [
  { name: "Claude", href: "#connect-claude", icon: claudeIcon },
  { name: "Cursor", href: "#connect-cursor", icon: cursorIcon },
  { name: "GitHub Copilot", href: "#connect-copilot", icon: copilotIcon },
  { name: "Gemini CLI", href: "#connect-gemini", icon: geminiIcon },
  { name: "ChatGPT", href: "#connect-chatgpt", icon: chatgptIcon },
  { name: "Any MCP app", href: "#connect-other", icon: mcpIcon },
];

export function Proof() {
  return (
    <div className="proof">
      <div className="in">
        <div className="proof-row" role="group" aria-label={P.sources}>
          <p className="proof-lead">{P.indexes}</p>
          <ul className="proof-list">{TOOLS.map((tool) => <li key={tool.id}><span className="proof-name"><Instrument id={tool.id} /><b>{tool.name}</b></span></li>)}</ul>
        </div>
        <div className="proof-row apps" role="group" aria-label={P.connections}>
          <p className="proof-lead">{P.apps}</p>
          <ul className="proof-list">{APPS.map((app) => <li key={app.href}><a className="proof-name" href={app.href}><img src={app.icon} alt="" width="20" height="20" /><b>{app.name}</b></a></li>)}</ul>
        </div>
      </div>
    </div>
  );
}
