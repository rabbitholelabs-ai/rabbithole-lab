// The proof strip under the replay. We have no customer logos and invent none: it shows what the lab digs through
// and the apps it works in. Two hairline rows that share one set of columns.
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import claudeIcon from "../assets/clients/claude-color.svg";
import cursorIcon from "../assets/clients/cursor.svg";
import mcpIcon from "../assets/clients/mcp.svg";
import chatgptIcon from "../assets/clients/openai.svg";
import { TOOLS } from "../tools";
import { COPY } from "./copy";
import { Instrument } from "./Instrument";
import { useInView, usePrefersReducedMotion } from "./primitives";
import "./proof.css";

// Lines the shared copy file does not have yet.
const LOCAL_COPY = {
  indexesLabel: "Paper indexes the lab searches",
  appsLabel: "Agent connections",
  go: "Set up",
  soon: "OAuth coming soon",
};

const APPS = [
  { name: "Claude", href: "#connect-claude", icon: claudeIcon },
  { name: "Cursor", href: "#connect-cursor", icon: cursorIcon },
  { name: "ChatGPT", href: "#connect-chatgpt", icon: chatgptIcon, soon: true },
  { name: "Any MCP app", href: "#connect-other", icon: mcpIcon },
];

// The first figure in a lead sentence ("250M+") is set in the accent ink. With no figure the sentence is left alone.
function Lead({ text }: { text: string }) {
  const m = /\d[\d.,]*[A-Za-z]?\+?/.exec(text);
  return <p className="proof-lead"><span>{m ? <>{text.slice(0, m.index)}<b>{m[0]}</b>{text.slice(m.index + m[0].length)}</> : text}</span></p>;
}

// Only fade an edge while there are more tiles in that direction. A resize can turn either rail back into a grid.
function useRail(focusable = false) {
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useLayoutEffect(() => {
    const rail = ref.current;
    if (!rail) return;
    const measure = () => {
      const end = rail.scrollWidth - rail.clientWidth, position = Math.round(rail.scrollLeft);
      const scrollable = end > 0 && getComputedStyle(rail).overflowX === "auto";
      const left = scrollable && position > 0, right = scrollable && position < end;
      setEdges(prev => prev.left === left && prev.right === right ? prev : { left, right });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    rail.addEventListener("scroll", measure);
    measure();
    return () => { observer.disconnect(); rail.removeEventListener("scroll", measure); };
  }, []);
  return {
    ref, "data-left": edges.left || undefined, "data-right": edges.right || undefined,
    tabIndex: focusable && (edges.left || edges.right) ? 0 : undefined,
  };
}

// The lab works through its indexes one at a time: every few seconds the next instrument lights and taps.
// Quiet on purpose. It rests off screen, in a hidden tab, on touch screens and under reduced motion, and stops for good once the pointer reaches the row.
function useScan(ref: RefObject<HTMLUListElement | null>, count: number) {
  const seen = useInView(ref), reduced = usePrefersReducedMotion();
  // Nothing advances by itself on a touch screen, so the scan never starts there.
  const [on, setOn] = useState(0), [stopped, setStopped] = useState(() => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches);
  const live = seen && !reduced && !stopped;
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => { if (!document.hidden) setOn((i) => (i + 1) % count); }, 2600);
    return () => clearInterval(timer);
  }, [live, count]);
  return { on: live ? on : -1, stop: () => setStopped(true) };
}

export function Proof() {
  // The app links are already keyboard stops. The index rail needs one of its own when it scrolls.
  const C = COPY.proof, indexes = useRail(true), apps = useRail(), scan = useScan(indexes.ref, TOOLS.length);
  return (
    <div className="in proof">
      <div className="proof-row">
        <Lead text={C.indexes} />
        <ul {...indexes} className="proof-tiles" aria-label={LOCAL_COPY.indexesLabel}
          data-scan={scan.on >= 0 || undefined} onPointerEnter={scan.stop} onFocus={scan.stop}>
          {TOOLS.map((t, i) => (
            // Not a control: what each index covers is always on show, so nothing here needs hover or focus.
            <li key={t.id} className="proof-tile" data-on={scan.on === i || undefined}>
              <span className="proof-name"><Instrument id={t.id} /><b>{t.name}</b></span>
              <small className="proof-does">{t.does}</small>
            </li>
          ))}
        </ul>
      </div>
      <div className="proof-row apps">
        <Lead text={C.apps} />
        <ul {...apps} className="proof-tiles" aria-label={LOCAL_COPY.appsLabel}>
          {APPS.map((a) => (
            <li key={a.name}>
              <a className="proof-tile proof-app" href={a.href}>
                <span className="proof-name"><img src={a.icon} alt="" width="22" height="22" /><b>{a.name}</b></span>
                {a.soon ? <small className="proof-does">{LOCAL_COPY.soon}</small>
                  : <span className="proof-go">{LOCAL_COPY.go}<svg aria-hidden="true" viewBox="0 0 10 10"><path d="M2 2l6 6M8 3v5H3" /></svg></span>}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
