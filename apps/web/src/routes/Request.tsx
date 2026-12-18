// /start/request: the request card. Its draft rides in the history entry (the guided start puts it there), so Back
// and a reload land on the same card. With no draft it is the "write the request myself" form, empty or with the
// question the homepage sent along, also in the history entry (`{ question }`), never in the address.
import { useState } from "react";
import { newCard } from "../api/runlogic";
import { RequestCard } from "../app/request/RequestCard";
import { go } from "../nav";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import type { Composing } from "./Start";
import "../app/app.css";
import "../styles/start.css";

/** What the homepage's "I already have a precise question" puts in the history entry: what the visitor had typed. */
type Asked = { question: string };

function saved(): Composing {
  const entry = (history.state ?? {}) as Partial<Composing & Asked>;
  if (entry.card) return { card: entry.card, labName: entry.labName };
  const question = typeof entry.question === "string" ? entry.question.trim().slice(0, 400) : "";
  return { card: newCard({ question }) };
}

export function Request() {
  // Read once: the card owns its edits from here. A new entry (another draft) mounts a new screen.
  const [{ card, labName }] = useState(saved);
  return (
    <>
      <TopBar />
      <main id="main" className="page">
        <div className="compose">
          <section className="compose-intro stack-4">
            <h1 className="title">{labName ? "Check your request" : "Ask it precisely"}</h1>
            <p className="lead">{labName ? "Edit the question, scope, sources and limits before you start the dig." : "Write your question, choose what to include or leave out, then set your spending cap."}</p>
            <RequestHelp />
          </section>
          <RequestCard initial={card} labName={labName} onStarted={(id) => go(`/run/${encodeURIComponent(id)}`)} />
        </div>
      </main>
      <Footer />
    </>
  );
}

// On phones, keep the question in reach and let the visitor open the explanation.
function RequestHelp() {
  const [open, setOpen] = useState(false);
  return (
    <div className="request-help stack-3">
      <button type="button" className="textbtn how-toggle" aria-controls="request-how" aria-expanded={open} onClick={() => setOpen(!open)}>How the lab works</button>
      <ul className="how" id="request-how" data-open={open || undefined}>
        <li>The lab proposes competing hypotheses and tries to knock each one down against fixed review criteria.</li>
        <li>If none survive, it can revise its strategy and run another cycle within your cap.</li>
        <li>Your private report shows the review results, sources and any proposed tests.</li>
      </ul>
      <button type="button" className="textbtn muted" onClick={() => go("/")}>Start over</button>
    </div>
  );
}
