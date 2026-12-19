// /talk: one line and the address to write to. The address is a placeholder until the company has a mailbox: it lives
// in content/placeholders.ts and is listed in docs/placeholders.md.
import { TALK } from "../content/copy.app";
import { CONTACT_EMAIL } from "../content/placeholders";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../styles/docs.css";

export function Talk() {
  return (
    <>
      <TopBar />
      <main id="main" className="page read doc">
        <header className="doc-head">
          <h1 className="display">{TALK.title}</h1>
          <p className="lead">{TALK.line}</p>
          <p><a className="link talk-mail" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
        </header>
      </main>
      <Footer />
    </>
  );
}
