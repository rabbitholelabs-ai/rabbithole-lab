// /about: what Rabbithole is and how it works, in the document style. A TEMPLATE until the company's own words exist
// (a placeholder: docs/placeholders.md): it states only the founder's definition and the product's sequence, nothing about the
// company, its team, funding, dates or place.
import { useRef, useState } from "react";
import { ABOUT } from "../content/copy.app";
import { A } from "../nav";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../styles/docs.css";

/** The film. Until it is started the poster stands clean: no player controls (so no browser draws a play button over the
    artwork), only a small label in the lower-left corner, and the whole poster is the button. Pressing it starts the film
    and hands over to the browser's own controls. It never plays by itself, and fetches only its poster until then. */
function Film() {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const start = () => {
    setStarted(true);
    const film = video.current;
    if (!film) return;
    // Inside the press, so browsers allow it with sound. If it is refused, the controls are there to press play.
    void film.play().catch(() => {});
    film.focus();
  };
  return (
    <div className="about-film">
      <video ref={video} className="about-film-video" controls={started} playsInline preload="none" poster={ABOUT.film.poster} width={1920} height={1080} aria-label={ABOUT.film.label} tabIndex={started ? 0 : -1}>
        <source src={ABOUT.film.src} type="video/mp4" />
      </video>
      {!started && (
        <button type="button" className="about-film-start" onClick={start}>
          <span className="about-film-watch">
            <svg viewBox="0 0 10 12" width="10" height="12" aria-hidden="true" focusable="false"><path d="M0 0 10 6 0 12Z" fill="currentColor" /></svg>
            {ABOUT.film.watch}
          </span>
        </button>
      )}
    </div>
  );
}

export function About() {
  return (
    <>
      <TopBar />
      <main id="main" className="page read doc">
        <header className="doc-head">
          <h1 className="display">{ABOUT.title}</h1>
          <p className="lead">{ABOUT.lead}</p>
          <Film />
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
