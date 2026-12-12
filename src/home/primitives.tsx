// Shared building blocks for the homepage. Sections compose these and never restyle them.
import { type ReactNode, type RefObject, useEffect, useId, useRef, useState } from "react";
import { Rabbit } from "../Rabbit";
import { Drift } from "./motion/Drift";
import "./primitives.css";

/** A heading with exactly one carrot phrase. */
export type Heading = { before: string; accent: string; after: string };
/** A short bold claim followed by a softer continuation. */
export type TwoTone = { bold: string; soft: string };

const two = (n: number) => String(n).padStart(2, "0");

/** `[ −03 M ] · THE NOTEBOOK`, with an optional second bracket such as PREVIEW. */
export function DepthLabel({ depth, tag, children }: { depth: number; tag?: string; children: ReactNode }) {
  return (
    <p className="depth-label">
      <span>[ <b>−{two(depth)}</b> M ]</span><i aria-hidden="true">·</i><span>{children}</span>
      {tag && <span className="depth-tag">[ {tag} ]</span>}
    </p>
  );
}

/** One framed band of the page. `soil` turns it into a dark underground band. */
export function Section({ id, depth, label, tag, soil, className = "", children }: { id: string; depth?: number; label?: string; tag?: string; soil?: boolean; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={`sec ${soil ? "soil" : ""} ${className}`} data-depth={depth} aria-label={label}>
      <div className="in">
        {depth !== undefined && label && <DepthLabel depth={depth} tag={tag}>{label}</DepthLabel>}
        {children}
      </div>
    </section>
  );
}

/** The small `// rabbit Label \\` line that sits above a centred heading. */
export const Kicker = ({ children }: { children: ReactNode }) => <p className="kicker"><i aria-hidden="true">//</i><Rabbit />{children}<i aria-hidden="true">\\</i></p>;

export function Title({ text, as: As = "h2", id, className = "" }: { text: Heading; as?: "h1" | "h2" | "h3"; id?: string; className?: string }) {
  return <As id={id} className={`title ${className}`}>{text.before}<em>{text.accent}</em>{text.after}</As>;
}

export const Lede = ({ text, className = "" }: { text: TwoTone; className?: string }) => <p className={`two-tone ${className}`}><b>{text.bold}</b> {text.soft}</p>;

/** Heading block for a section: kicker, title and two-tone line, centred or left. */
export function Head({ kicker, title, lede, id, align = "center", children }: { kicker?: ReactNode; title: Heading; lede?: TwoTone; id?: string; align?: "center" | "left" | "split"; children?: ReactNode }) {
  return (
    <div className={`head ${align}`}>
      <Drift />
      {kicker && <Kicker>{kicker}</Kicker>}
      <Title text={title} id={id} />
      {lede && <Lede text={lede} />}
      {children}
    </div>
  );
}

/** A grid of cells divided by hairlines. Bleeds to the rails. */
export const Cells = ({ cols = 3, className = "", children }: { cols?: number; className?: string; children: ReactNode }) => <div className={`cells-grid ${className}`} style={{ ["--cols" as string]: cols }}>{children}</div>;
export const Cell = ({ className = "", children }: { className?: string; children: ReactNode }) => <div className={`cell ${className}`}>{children}</div>;

export const More = ({ href, onClick, children }: { href?: string; onClick?: () => void; children: ReactNode }) =>
  href ? <a className="more" href={href}>{children}<i aria-hidden="true">›</i></a> : <button type="button" className="more" onClick={onClick}>{children}<i aria-hidden="true">›</i></button>;

/** A framed window with three lights, a title and a bracketed state. */
export function Window({ title, state, className = "", children }: { title: ReactNode; state?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`window ${className}`}>
      <p className="window-bar"><span className="lights" aria-hidden="true"><i /><i /><i /></span><span className="window-title">{title}</span>{state && <span className="window-state">[ {state} ]</span>}</p>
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
    return <span key={i} className="code-line">{parts}{"\n"}</span>;
  });
}

export type CodeTab<Id extends string = string> = { id: Id; label: string; code: string; note?: string };
/** Tabbed code with a copy button. Arrow keys move between tabs. */
export function CodeTabs<Id extends string>({ tabs, label, selected, onSelect, idPrefix }: {
  tabs: CodeTab<Id>[]; label: string; selected: Id; onSelect: (id: Id) => void; idPrefix?: string;
}) {
  const generated = useId(), uid = idPrefix ?? generated;
  const tab = tabs.find((t) => t.id === selected) ?? tabs[0];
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
    <div className="code-tabs">
      <div className="code-bar">
        <div role="tablist" aria-label={label} onKeyDown={move}>
          {tabs.map((t) => <button key={t.id} id={`${uid}-${t.id}`} role="tab" type="button" aria-selected={t.id === tab.id} aria-controls={`${uid}-panel`} tabIndex={t.id === tab.id ? 0 : -1} onClick={() => onSelect(t.id)}>{t.label}</button>)}
        </div>
        <CopyButton text={tab.code} label={`Copy the ${tab.label} example`} />
      </div>
      <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-${tab.id}`}>
        {tab.note && <p className="code-note">{tab.note}</p>}
        <pre tabIndex={0}><code>{tint(tab.code)}</code></pre>
      </div>
    </div>
  );
}

/** Small verdict chip: survived, struck down, unknown. */
export const Chip = ({ kind, children }: { kind: "pass" | "fail" | "unknown" | "plain"; children: ReactNode }) => <span className={`chip ${kind}`}>{children}</span>;

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)"), on = () => setReduced(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return reduced;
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

/** Counts up to a number the first time it scrolls into view. Shows the final value at once under reduced motion. */
export function CountUp({ to, decimals = 0, prefix = "", suffix = "", ms = 900 }: { to: number; decimals?: number; prefix?: string; suffix?: string; ms?: number }) {
  const ref = useRef<HTMLSpanElement>(null), seen = useInView(ref, { once: true }), reduced = usePrefersReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!seen) return;
    if (reduced) { setN(to); return; }
    const began = performance.now();
    let frame = 0;
    const tick = (now: number) => { const t = Math.min(1, (now - began) / ms); setN(to * (1 - Math.pow(1 - t, 3))); if (t < 1) frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [seen, reduced, to, ms]);
  return <span ref={ref} className="count-up">{prefix}{n.toFixed(decimals)}{suffix}</span>;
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
export const Strata = ({ rows, from, to, className = "" }: { rows: number; from?: number; to?: number; className?: string }) => <pre className={`strata ${className}`} aria-hidden="true">{strata(rows, 240, from, to)}</pre>;
