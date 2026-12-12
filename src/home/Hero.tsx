// The top bar and the hero: the promise, two ways in, and the question box over the living background.
import { useEffect, useState } from "react";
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

export function Bar({ here }: { here: number }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(scrollY > 160);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  // The phone menu: closes on Escape, on choosing a link, and when the screen grows past phone width.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const wide = matchMedia("(min-width: 981px)"), grow = () => { if (wide.matches) setOpen(false); };
    addEventListener("keydown", key); wide.addEventListener("change", grow);
    const was = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden"; // the page does not scroll under the open menu
    return () => { removeEventListener("keydown", key); wide.removeEventListener("change", grow); document.documentElement.style.overflow = was; };
  }, [open]);
  const N = COPY.nav;
  // Mark the section in view: the one whose top has most recently passed the upper third of the screen.
  const [here2, setHere] = useState<string | null>(null);
  useEffect(() => {
    const ids = N.links.map((l) => l.id);
    const spy = () => {
      let now: string | null = null;
      for (const id of ids) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < innerHeight * .34) now = id; }
      const last = document.getElementById(ids.at(-1)!);
      setHere(last && last.getBoundingClientRect().bottom < innerHeight * .34 ? null : now);
    };
    spy();
    addEventListener("scroll", spy, { passive: true }); addEventListener("resize", spy);
    return () => { removeEventListener("scroll", spy); removeEventListener("resize", spy); };
  }, [N.links]);
  const links = N.links.map((l) => <a key={l.id} href={`#${l.id}`} aria-current={here2 === l.id ? "location" : undefined} onClick={() => setOpen(false)}>{l.label}</a>);
  return (
    <div className="bar" data-scrolled={scrolled} data-open={open}>
      <header className="in">
        <a className="brand" href="#top" aria-label={`${N.brand} ${N.stage}, back to the top`}><Rabbit />{N.brand}<small>{N.stage}</small></a>
        <nav aria-label="Sections">{links}</nav>
        <span className="bar-end">
          {here > 1 && <span className="here">{N.presence.replace("{n}", String(here))}</span>}
          <a className="bar-cta" href="#topic" onClick={(e) => { e.preventDefault(); setOpen(false); focusAsk(); }}>{N.cta}</a>
          <button type="button" className="bar-menu" aria-expanded={open} aria-controls="bar-sheet" aria-label={open ? "Close the menu" : "Open the menu"} onClick={() => setOpen(!open)}><i /><i /></button>
        </span>
      </header>
      <nav id="bar-sheet" className="bar-sheet" aria-label="Sections, phone menu" hidden={!open}>
        {links}
        <a className="btn" href="#topic" onClick={(e) => { e.preventDefault(); setOpen(false); focusAsk(); }}>{N.cta}</a>
      </nav>
      {open && <button type="button" className="bar-scrim" aria-label="Close the menu" tabIndex={-1} onClick={() => setOpen(false)} />}
    </div>
  );
}

export function Hero({ typed, onStart, onDirect }: { typed: Typed; onStart: (topic: string) => void; onDirect: (question: string) => void }) {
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
            <a className="more" href="#agents"><span className="stack" aria-hidden="true">{[claudeIcon, cursorIcon, mcpIcon].map((src) => <img key={src} src={src} alt="" width="14" height="14" />)}</span>{H.secondary}<i aria-hidden="true">›</i></a>
          } />
          <p className="launch-note">{H.ask.reassurance}</p>
        </div>
      </div>
    </section>
  );
}
