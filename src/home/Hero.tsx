// The top bar and the hero: the promise, two ways in, and the question box over the living background.
import { useEffect, useRef, useState } from "react";
import claudeIcon from "../assets/clients/claude-color.svg";
import cursorIcon from "../assets/clients/cursor.svg";
import mcpIcon from "../assets/clients/mcp.svg";
import { Rabbit } from "../Rabbit";
import { TOOLS } from "../tools";
import { Ask, focusAsk, type Typed } from "./Ask";
import { COPY } from "./copy";
import { Burrow } from "./motion/Burrow";
import { Title } from "./primitives";
import "./hero.css";

const N = COPY.nav;
const brand = <><Rabbit />{N.brand}{" "}<small>{N.stage}</small></>;

export function Bar({ here }: { here: number }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [current, setCurrent] = useState<string>();
  useEffect(() => {
    const sections = N.links.map(({ id }) => document.getElementById(id));
    let frame = 0;
    const measure = () => {
      frame = 0;
      const line = innerHeight * .34;
      const section = sections.find(el => {
        const rect = el?.getBoundingClientRect();
        return rect && rect.top <= line && rect.bottom > line;
      });
      setScrolled(scrollY > 160);
      setCurrent(section?.id);
    };
    const update = () => { frame ||= requestAnimationFrame(measure); };
    const wide = matchMedia("(min-width: 1081px)");
    const closeOnResize = () => { if (wide.matches) sheet.current?.close(); };
    measure();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    wide.addEventListener("change", closeOnResize);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
      wide.removeEventListener("change", closeOnResize);
    };
  }, []);

  const jump = () => { sheet.current?.close(); focusAsk(); };
  const links = N.links.map(({ id, label }) => (
    <a key={id} href={id === "agents" ? "#agent-examples" : `#${id}`} aria-current={current === id ? "location" : undefined}
      onClick={() => sheet.current?.close()}>{label}</a>
  ));
  return (
    <div className="bar" data-scrolled={scrolled}>
      <a className="skip" href="#topic">Skip to the question</a>
      <header className="in">
        <a className="brand" href="#top" title="Back to the top">{brand}</a>
        <nav aria-label="Sections">{links}</nav>
        <span className="bar-end">
          {here > 1 && <span className="here">{N.presence.replace("{n}", String(here))}</span>}
          <button type="button" className="bar-cta" onClick={jump}>{N.cta}</button>
          <button type="button" className="bar-menu" aria-haspopup="dialog" aria-controls="bar-sheet" aria-label="Open the menu" onClick={() => sheet.current?.showModal()}><i /><i /></button>
        </span>
      </header>
      <dialog id="bar-sheet" ref={sheet} className="bar-sheet" aria-label="Explore Rabbithole"
        onClick={e => { if (e.target === e.currentTarget && e.clientY > e.currentTarget.getBoundingClientRect().bottom) e.currentTarget.close(); }}>
        <div className="menu-top">
          <span className="brand">{brand}</span>
          <button type="button" className="bar-menu" aria-label="Close the menu" onClick={() => sheet.current?.close()}><i /><i /></button>
        </div>
        <nav aria-label="Sections">
          {links}
          <a href="#connect" onClick={() => sheet.current?.close()}>Agent setup</a>
        </nav>
        <button type="button" className="btn" onClick={jump}>{N.cta} <i aria-hidden="true">→</i></button>
      </dialog>
    </div>
  );
}

export function Hero({ typed, onStart, onDirect, onWatch }: { typed: Typed; onWatch: () => void; onStart: (topic: string) => void; onDirect: (question: string) => void }) {
  const H = COPY.hero;
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="in">
        <Burrow />
        <div className="corner-labels" aria-hidden="true">
          <span className="c tl">[ {TOOLS.length} INDEXES ]</span><span className="c tr">[ REVIEW ]</span><span className="c bl">[ SURVIVED / STRUCK ]</span><span className="c br">[ ENTRY .MD ]</span>
        </div>
        <a className="pill" href="#launch">{H.pill}<i aria-hidden="true">→</i></a>
        <Title as="h1" id="hero-title" text={H.h1} />
        <p className="lead">{H.lead}</p>
        <div className="launch">
          <Ask typed={typed} onStart={onStart} onDirect={onDirect} big extra={
            <>
              <a className="more watch" href="#replay" onClick={e => {
                if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) onWatch();
              }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="8" stroke="currentColor" /><path d="M7 5.5 12.5 9 7 12.5Z" fill="currentColor"/></svg>
                {H.primary}
              </a>
              <a className="more" href="#agents"><span className="stack" aria-hidden="true">{[claudeIcon, cursorIcon, mcpIcon].map((src) => <img key={src} src={src} alt="" width="14" height="14" />)}</span>{H.secondary}<i aria-hidden="true">›</i></a>
            </>
          } />
          <p className="launch-note">{H.ask.reassurance}</p>
        </div>
      </div>
    </section>
  );
}
