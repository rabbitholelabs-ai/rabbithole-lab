// Plugs into your agent: the agents Rabbithole plugs into, each opening its own setup or status on /connect, and one
// link to the whole page. The marks are drawn in the text colour (assets/clients, MIT, LobeHub).
import claude from "../assets/clients/claude.svg?raw";
import cursor from "../assets/clients/cursor.svg?raw";
import gemini from "../assets/clients/gemini.svg?raw";
import mcp from "../assets/clients/mcp.svg?raw";
import chatgpt from "../assets/clients/openai.svg?raw";
import { HOME } from "../content/copy.home";
import { A } from "../nav";
import { AGENTS } from "./Ask";

const W = HOME.clients;
const MARKS: Record<(typeof W.apps)[number]["id"], string> = { claude, chatgpt, cursor, gemini, other: mcp };

export function Clients() {
  return (
    <section id={AGENTS} className="home-band clients" aria-labelledby="clients-title">
      <div className="home-col">
        <h2 id="clients-title" className="statement">{W.heading}</h2>
        <ul className="clients-row" aria-label={W.label}>
          {W.apps.map((app) => (
            <li key={app.id}>
              <A className="client" href={`/connect#${app.id}`}>
                <span className="client-mark" dangerouslySetInnerHTML={{ __html: MARKS[app.id] }} />
                {app.name}
              </A>
            </li>
          ))}
        </ul>
        <A className="link clients-connect" href="/connect">{W.connect}</A>
      </div>
    </section>
  );
}
