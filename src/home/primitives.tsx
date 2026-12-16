// Shared building blocks for the homepage. Sections compose these and never restyle them.
// Nothing here touches `window` while rendering, so the page can be rendered to HTML at build time.
import { type ReactNode, type RefObject, useEffect, useId, useRef, useState } from "react";
import type { Heading, TwoTone } from "./copy";
import "./primitives.css";

export type { Heading, TwoTone };

const two = (n: number) => String(n).padStart(2, "0");

/** `[ −03 M ] · THE RECORD`: the monospace label that counts depth. */
export function DepthLabel({ depth, children }: { depth: number; children: ReactNode }) {
  return <p className="depth-label"><span>[ <b>−{two(depth)}</b> M ]</span><i aria-hidden="true">·</i><span>{children}</span></p>;
}

/** One framed band of the page. `soil` turns it into a dark underground band. */
export function Section({ id, depth, label, soil, className = "", children }: { id: string; depth?: number; label?: string; soil?: boolean; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={`sec ${soil ? "soil" : ""} ${className}`} data-depth={depth} aria-label={label}>
      <div className="in">
        {depth !== undefined && label && <DepthLabel depth={depth}>{label}</DepthLabel>}
        {children}
      </div>
    </section>
  );
}

/** A title's carrot phrase reads as one unit: a short phrase never breaks across lines, and a long one never leaves
 *  its article alone at the end of a line. */
const keep = (phrase: string) => (phrase.length <= 20 ? phrase.replace(/ /g, " ") : phrase.replace(/^(a|an|the) /i, "$1 "));

export function Title({ text, as: As = "h2", id, className = "" }: { text: Heading; as?: "h1" | "h2" | "h3"; id?: string; className?: string }) {
  return <As id={id} className={`title ${className}`}>{text.before}<em>{keep(text.accent)}</em>{text.after}</As>;
}

/** A two-tone line: the sentence that leads, then the rest. A phone shows a section's leading sentence alone. */
export const Lede = ({ text, className = "" }: { text: TwoTone; className?: string }) => <p className={`two-tone ${className}`}><b>{text.bold}</b> <span className="two-tone-rest">{text.soft}</span></p>;

/** Heading block for a section: title and two-tone line. `split` puts the line beside the title on wide screens. */
export function Head({ title, lede, id, align = "left", children }: { title: Heading; lede?: TwoTone; id?: string; align?: "center" | "left" | "split"; children?: ReactNode }) {
  return (
    <div className={`head ${align}`}>
      <Title text={title} id={id} />
      {lede && <Lede text={lede} />}
      {children}
    </div>
  );
}

/** A row of cells divided by hairlines. Bleeds to the rails. */
export const Cells = ({ cols = 3, className = "", children }: { cols?: number; className?: string; children: ReactNode }) => <div className={`cells-grid ${className}`} style={{ ["--cols" as string]: cols }}>{children}</div>;
export const Cell = ({ title, children }: { title: string; children: ReactNode }) => <div className="cell"><h3>{title}</h3><p>{children}</p></div>;

export const More = ({ href, onClick, children }: { href?: string; onClick?: () => void; children: ReactNode }) =>
  href ? <a className="more" href={href}>{children}<i aria-hidden="true">›</i></a> : <button type="button" className="more" onClick={onClick}>{children}<i aria-hidden="true">›</i></button>;

/** A framed window with three lights, a title and a state. Product interface lives in these. */
export function Window({ title, state, className = "", children }: { title: ReactNode; state?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={`window ui ${className}`}>
      <p className="window-bar"><span className="lights" aria-hidden="true"><i /><i /><i /></span><span className="window-title">{title}</span>{state && <span className="window-state">{state}</span>}</p>
      {children}
    </div>
  );
}

export function CopyButton({ text, label, className = "copy-btn" }: { text: string; label: string; className?: string }) {
  const [status, setStatus] = useState<"Copied" | "Failed" | null>(null);
  const attempt = useRef(0);
  useEffect(() => {
    setStatus(null);
    return () => { attempt.current++; };
  }, [text]);
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(null), status === "Copied" ? 2000 : 5000);
    return () => clearTimeout(timer);
  }, [status]);
  const copy = async () => {
    const id = ++attempt.current;
    setStatus(null);
    try {
      await navigator.clipboard.writeText(text);
      if (id === attempt.current) setStatus("Copied");
    } catch {
      if (id === attempt.current) setStatus("Failed");
    }
  };
  const message = status === "Failed" ? "Copy failed. Select the text and copy it manually." : status;
  return <>
    <button type="button" className={className} data-done={status === "Copied"} onClick={copy} aria-label={label} title={message ?? label}>{status ?? "Copy"}</button>
    <span className="sr" role="status">{message}</span>
  </>;
}

// Colour comments and strings only. Anything cleverer misleads on mixed shell, JSON and TypeScript.
function tint(code: string) {
  return code.split("\n").map((line, i) => {
    const parts: ReactNode[] = [];
    const re = /(#.*$|\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g;
    let last = 0, m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      if (m[1] && m.index > 0 && !/\s/.test(line[m.index - 1])) continue; // a # or // inside a URL is not a comment
      parts.push(line.slice(last, m.index), <span key={m.index} className={m[1] ? "tok-note" : "tok-str"}>{m[0]}</span>);
      last = m.index + m[0].length;
    }
    parts.push(line.slice(last));
    return <span key={i} className={line.trim() ? "code-line" : "code-line code-gap"}>{parts}{"\n"}</span>;
  });
}

export type CodeTab<Id extends string = string> = { id: Id; label: string; code: string; copy?: string; note?: string; answer?: { title: string; state?: string; code: string } };
/** Tabbed code with a copy button, each example paired with what it answers with. Arrow keys move between tabs. The box keeps one height, so a tab never moves the page. */
export function CodeTabs<Id extends string>({ tabs, label, selected, onSelect, idPrefix }: {
  tabs: CodeTab<Id>[]; label: string; selected: Id; onSelect: (id: Id) => void; idPrefix?: string;
}) {
  const generated = useId(), uid = idPrefix ?? generated;
  const tab = tabs.find((t) => t.id === selected) ?? tabs[0];
  // The open example keeps the plain `-panel` id, so a link or a check that names it finds only what is on show.
  const panelId = (t: CodeTab<Id>) => (t.id === tab.id ? `${uid}-panel` : `${uid}-panel-${t.id}`);
  const move = (e: React.KeyboardEvent) => {
    const at = tabs.indexOf(tab);
    const to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    onSelect(next.id);
    document.getElementById(`${uid}-${next.id}`)?.focus();
  };
  return (
    <div className="code-tabs ui">
      <div className="code-bar">
        <div role="tablist" aria-label={label} onKeyDown={move}>
          {tabs.map((t) => <button key={t.id} id={`${uid}-${t.id}`} role="tab" type="button" aria-selected={t.id === tab.id} aria-controls={panelId(t)} tabIndex={t.id === tab.id ? 0 : -1} onClick={() => onSelect(t.id)}>{t.label}</button>)}
        </div>
        <CopyButton text={tab.code} label={tab.copy ?? `Copy the ${tab.label} example`} />
      </div>
      {/* Every example is laid out in the same cell, so the box keeps the height of the longest. */}
      <div className="panes">
        {tabs.map((t) => {
          const on = t.id === tab.id;
          return (
            <div key={t.id} id={panelId(t)} className="code-panel" data-tab={t.id} role="tabpanel" aria-labelledby={`${uid}-${t.id}`} aria-hidden={on ? undefined : true} inert={!on}>
              <div className="code-ask">
                {t.note && <p className="code-note">{t.note}</p>}
                <pre tabIndex={on ? 0 : -1}><code>{tint(t.code)}</code></pre>
              </div>
              {t.answer && (
                <div className="code-answer">
                  <p className="code-answer-head"><span>{t.answer.title}</span>{t.answer.state && <span>{t.answer.state}</span>}</p>
                  <pre><code>{tint(t.answer.code)}</code></pre>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Tabs over panes that share one cell: the page never changes height when another is chosen. */
export function Panes<Id extends string>({ items, selected, onSelect, label, idPrefix, className = "" }: {
  items: readonly { id: Id; label: ReactNode; pane: ReactNode }[]; selected: Id; onSelect: (id: Id) => void; label: string; idPrefix: string; className?: string;
}) {
  const at = Math.max(0, items.findIndex((item) => item.id === selected));
  const move = (e: React.KeyboardEvent) => {
    const to = e.key === "ArrowDown" || e.key === "ArrowRight" ? at + 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = items[(to + items.length) % items.length];
    onSelect(next.id);
    document.getElementById(`${idPrefix}-tab-${next.id}`)?.focus();
  };
  return (
    <div className={`paned ${className}`}>
      <div role="tablist" aria-label={label} className="paned-tabs" onKeyDown={move}>
        {items.map((item, i) => <button key={item.id} id={`${idPrefix}-tab-${item.id}`} role="tab" type="button" aria-selected={i === at} aria-controls={`${idPrefix}-pane-${item.id}`} tabIndex={i === at ? 0 : -1} onClick={() => onSelect(item.id)}>{item.label}</button>)}
      </div>
      <div className="panes">
        {items.map((item, i) => <div key={item.id} id={`${idPrefix}-pane-${item.id}`} role="tabpanel" aria-labelledby={`${idPrefix}-tab-${item.id}`} aria-hidden={i === at ? undefined : true} inert={i !== at}>{item.pane}</div>)}
      </div>
    </div>
  );
}

/** Small verdict chip: passes, fell short, unknown. */
export const Chip = ({ kind, children }: { kind: "pass" | "fail" | "unknown" | "plain"; children: ReactNode }) => <span className={`chip ${kind}`}>{children}</span>;

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)"), on = () => setReduced(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** True while a media query matches. False on the server and on the first render, so both draw the same thing. */
export function useMedia(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const q = matchMedia(query), on = () => setMatches(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, [query]);
  return matches;
}

/** True while the element is on screen (or forever after the first time, with `once`). */
export function useInView<T extends Element>(ref: RefObject<T | null>, { once = false, margin = "0px" }: { once?: boolean; margin?: string } = {}) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== "function") { setSeen(true); return; }
    const io = new IntersectionObserver(([e]) => { setSeen(e.isIntersecting); if (e.isIntersecting && once) io.disconnect(); }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, once, margin]);
  return seen;
}

/** True while the tab is in front. Timed motion waits while it is hidden. */
export function useAwake() {
  const [awake, setAwake] = useState(true);
  useEffect(() => {
    const on = () => setAwake(!document.hidden);
    on();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  return awake;
}

// Soil as type: sparse specks near the surface, packed ground further down. Fixed, so it never shifts between renders.
const SPECKS = " .·.:·°:;o+*x%#";
export function strata(rows: number, cols: number, from = 0, to = 1) {
  return Array.from({ length: rows }, (_, r) => {
    const depth = from + (to - from) * (r / Math.max(1, rows - 1));
    return Array.from({ length: cols }, (_, c) => {
      const noise = Math.abs(Math.sin(r * 127.1 + c * 311.7) * 43758.5453) % 1, vein = Math.sin(c / 9 + r / 2.3) * .12;
      const level = noise < .34 - depth * .26 ? 0 : (noise * .55 + depth * .7 + vein) * SPECKS.length;
      return SPECKS[Math.max(0, Math.min(SPECKS.length - 1, Math.floor(level)))];
    }).join("");
  }).join("\n");
}
