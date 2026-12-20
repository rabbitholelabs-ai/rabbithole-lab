// /about: what Rabbithole is and how it works, in the document style. A TEMPLATE until the company's own words exist
// (a placeholder: docs/placeholders.md): it states only the founder's definition and the product's sequence, nothing about the
// company, its team, funding, dates or place.
import { ABOUT } from "../content/copy.app";
import { A } from "../nav";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../styles/docs.css";

export function About() {
  return (
    <>
      <TopBar />
      <main id="main" className="page read doc">
        <header className="doc-head">
          <h1 className="display">{ABOUT.title}</h1>
          <p className="lead">{ABOUT.lead}</p>
          {/* Plays only when asked, and fetches nothing but its poster until then. */}
          <video className="about-film" controls playsInline preload="none" poster={ABOUT.film.poster} width={1920} height={1080} aria-label={ABOUT.film.label}>
            <source src={ABOUT.film.src} type="video/mp4" />
          </video>
        </header>
        <section className="doc-section" aria-labelledby="about-what">
          <h2 id="about-what" className="doc-h2">{ABOUT.what.title}</h2>
          <div className="doc-body">{ABOUT.what.lines.map((line) => <p key={line}>{line}</p>)}</div>
        </section>
        <section className="doc-section" aria-labelledby="about-how">
          <h2 id="about-how" className="doc-h2">{ABOUT.how.title}</h2>
          <div className="doc-body">
            <ol className="about-steps">{ABOUT.how.lines.map((line) => <li key={line}>{line}</li>)}</ol>
            <p><A className="link" href="/investigation">{ABOUT.how.more}</A></p>
          </div>
        </section>
        <section className="doc-section" aria-labelledby="about-talk">
          <h2 id="about-talk" className="doc-h2">{ABOUT.talk.title}</h2>
          <div className="doc-body">
            <p>{ABOUT.talk.line}</p>
            <p><A className="link" href="/talk">{ABOUT.talk.link}</A></p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
