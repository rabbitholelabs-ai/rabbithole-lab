// The top bar of every screen past the homepage: the homepage bar's brand, metrics and tokens,
// with the links that fit the screen. On a phone the first link stays in the bar and the rest fold into a menu.
import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Rabbit } from "../Rabbit";
import "./shell.css";

const WORDS = { brand: "Rabbithole", stage: "Alpha", home: "Rabbithole home", nav: "Pages", sheet: "Pages, phone menu", open: "Open the menu", close: "Close the menu" };

export type BarLink = { label: string; href: string; onClick?: (e: MouseEvent<HTMLAnchorElement>) => void };

/** Runs a handler for a plain click and lets the browser handle new-tab clicks through the href. */
export const inPage = (run: () => void) => (e: MouseEvent<HTMLAnchorElement>) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault(); run();
};

export function TopBar({ onHome, links = [], action, end }: { onHome?: () => void; links?: BarLink[]; action?: BarLink; end?: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(scrollY > 160);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  // The phone menu: closes on Escape, on choosing a link, on a tap outside the bar, and when the screen grows past phone
  // width. While it is open the page behind it does not scroll, as with the homepage's menu. Escape from inside it hands
  // focus back to the menu button, as the homepage's menu does, rather than dropping it with the hidden link.
  const [open, setOpen] = useState(false);
  const face = useRef<HTMLDivElement>(null), menu = useRef<HTMLButtonElement>(null), sheet = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (sheet.current?.contains(document.activeElement)) menu.current?.focus();
      setOpen(false);
    };
    const away = (e: PointerEvent) => { if (!face.current?.contains(e.target as Node)) setOpen(false); };
    const wide = matchMedia("(min-width: 1081px)"), grow = () => { if (wide.matches) setOpen(false); };
    const page = document.documentElement, was = page.style.overflow;
    page.style.overflow = "hidden";
    addEventListener("keydown", key); addEventListener("pointerdown", away); wide.addEventListener("change", grow);
    return () => { page.style.overflow = was; removeEventListener("keydown", key); removeEventListener("pointerdown", away); wide.removeEventListener("change", grow); };
  }, [open]);
  const link = (l: BarLink, className?: string) => <a key={l.label} className={className} href={l.href} onClick={(e) => { setOpen(false); l.onClick?.(e); }}>{l.label}</a>;
  const folded = [...links.slice(1), ...(action ? [action] : [])];
  return (
    <div className="shell-bar" data-scrolled={scrolled} data-open={open}>
      <div className="shell-bar-face" ref={face}>
        <header className="shell-in">
          <a className="shell-brand" href="/" title={WORDS.home} onClick={onHome && inPage(onHome)}><Rabbit />{WORDS.brand} <small>{WORDS.stage}</small></a>
          <nav aria-label={WORDS.nav}>{links.map((l) => link(l))}</nav>
          <span className="shell-bar-end">
            {end}
            {action && link(action, "shell-bar-cta")}
            {folded.length > 0 && <button ref={menu} type="button" className="shell-bar-menu" aria-expanded={open} aria-controls="shell-sheet" aria-label={open ? WORDS.close : WORDS.open} onClick={() => setOpen(!open)}><i /><i /></button>}
          </span>
        </header>
        {folded.length > 0 && <nav ref={sheet} id="shell-sheet" className="shell-bar-sheet" aria-label={WORDS.sheet} hidden={!open}>{folded.map((l) => link(l))}</nav>}
      </div>
    </div>
  );
}

/** One line that says the lab is working: the digging rabbit and a few words. */
export function Working({ children, as: Tag = "p" }: { children: ReactNode; as?: "p" | "h1" }) {
  return <Tag className="shell-working" role={Tag === "p" ? "status" : undefined}><Rabbit pose="digging" /><span>{children}</span></Tag>;
}
