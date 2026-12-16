// The top bar and the first screen: what Rabbithole does, the goal box, and the two ways in, over the living ground.
import { useEffect, useRef, useState } from "react";
import claudeIcon from "../assets/clients/claude-color.svg";
import cursorIcon from "../assets/clients/cursor.svg";
import mcpIcon from "../assets/clients/mcp.svg";
import { Rabbit } from "../Rabbit";
import { Ask, focusAsk, type Typed } from "./Ask";
import { COPY } from "./copy";
import { Burrow } from "./motion/Burrow";
import { Title } from "./primitives";
import "./hero.css";

const N = COPY.nav, H = COPY.hero;
const brand = <><Rabbit />{N.brand} <small>{N.stage}</small></>;

/** The bar stays one height and always carries the start button. Below 1081px the section links move into a menu. */
export function Bar() {
  const sheet = useRef<HTMLDialogElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      setScrolled(scrollY > 160);
      const line = innerHeight * .34;
      let at: string | null = null;
      for (const { id } of N.links) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) at = id;
      }
      setCurrent(at);
    };
    const on = () => { frame ||= requestAnimationFrame(read); };
    read();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, []);
  // The menu belongs to narrow screens. It closes itself when the window grows past them.
  useEffect(() => {
    const wide = matchMedia("(min-width: 1081px)"), on = () => { if (wide.matches) sheet.current?.close(); };
    wide.addEventListener("change", on);
    return () => wide.removeEventListener("change", on);
  }, []);
  // While the menu is open the page behind it does not scroll.
  const lock = (on: boolean) => { document.documentElement.style.overflow = on ? "hidden" : ""; };
  useEffect(() => () => lock(false), []);
  const open = () => { sheet.current?.showModal(); lock(true); };
  const close = () => sheet.current?.close();
  const start = () => { close(); focusAsk(); };

  const links = N.links.map(({ id, label }) => <a key={id} href={`#${id}`} aria-current={current === id ? "location" : undefined} onClick={close}>{label}</a>);
  return (
    <div className="bar" data-scrolled={scrolled}>
      <a className="skip" href="#topic">{N.menu.skip}</a>
      <header className="in">
        <a className="brand" href="#top" title={N.menu.top}>{brand}</a>
        <nav aria-label={N.label}>{links}</nav>
        <span className="bar-end">
          <button type="button" className="bar-cta" onClick={start}>{N.cta}</button>
          <button type="button" className="bar-menu" aria-haspopup="dialog" aria-controls="bar-sheet" aria-label={N.menu.open} onClick={open}><i /><i /></button>
        </span>
      </header>
      <dialog id="bar-sheet" ref={sheet} className="bar-sheet" aria-label={N.menu.title} onClose={() => lock(false)} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
        <div className="menu-top">
          <a className="brand" href="#top" onClick={close}>{brand}</a>
          <button type="button" className="bar-menu" aria-label={N.menu.close} onClick={close}><i /><i /></button>
        </div>
        <nav aria-label={N.label}>{links}<a href="#connect" onClick={close}>{N.menu.setup}</a></nav>
        <button type="button" className="btn big" onClick={start}>{N.cta}<i aria-hidden="true">→</i></button>
      </dialog>
    </div>
  );
}

/** `onWatch` plays the replay under the hero from its first beat. */
export function Hero({ typed, onStart, onDirect, onWatch }: { typed: Typed; onStart: (topic: string) => void; onDirect: (question: string) => void; onWatch: () => void }) {
  return (
    <section className="sec hero" id="top" aria-labelledby="hero-title">
      <div className="in">
        <Burrow />
        <Title as="h1" id="hero-title" text={H.h1} />
        <p className="lead">{H.lead}</p>
        <Ask typed={typed} onStart={onStart} onDirect={onDirect} big />
        <p className="hero-ways">
          <a className="btn big ink" href="#agents"><span className="stack" aria-hidden="true">{[claudeIcon, cursorIcon, mcpIcon].map((src) => <img key={src} src={src} alt="" width="14" height="14" />)}</span>{H.secondary}</a>
          <a className="btn big quiet" href="#replay" onClick={(e) => { e.preventDefault(); onWatch(); }}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.500 13 8l-9 5.500z" /></svg>{H.watch}
          </a>
        </p>
      </div>
    </section>
  );
}
