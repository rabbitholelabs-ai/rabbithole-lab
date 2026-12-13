// The proof strip under the replay. We have no customer logos and invent none: it shows what the lab digs through
// and the apps it works in. Two hairline rows that share one set of columns.
import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import claudeIcon from "../assets/clients/claude-color.svg";
import cursorIcon from "../assets/clients/cursor.svg";
import mcpIcon from "../assets/clients/mcp.svg";
import chatgptIcon from "../assets/clients/openai.svg";
import { Icon } from "../brand/icons";
import { TOOLS } from "../tools";
import { COPY } from "./copy";
import { Instrument } from "./Instrument";
import { useLive } from "./motion/Drift";
import { sourceStep, type Direction } from "./source-step";
import "./proof.css";

// Lines the shared copy file does not have yet.
const LOCAL_COPY = {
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

// Only fade an edge while there are more tiles in that direction. The app rail becomes a grid on desktop.
function useRail(focusable = false) {
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useLayoutEffect(() => {
    const rail = ref.current;
    if (!rail) return;
    const measure = () => {
      const end = rail.scrollWidth - rail.clientWidth, position = Math.round(rail.scrollLeft);
      const scrollable = end > 0 && getComputedStyle(rail).overflowX === "auto";
      const left = scrollable && position > 1, right = scrollable && position < end - 1;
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

// Scroll only this list. Reading its current position at each step also handles resizing and native swipes.
function move(rail: HTMLUListElement, direction: Direction, reduced: boolean, auto = false) {
  const width = rail.firstElementChild!.getBoundingClientRect().width;
  const step = sourceStep(rail.scrollLeft, rail.scrollWidth - rail.clientWidth, width, direction, auto);
  rail.scrollTo({ left: step.left, behavior: reduced ? "instant" : "smooth" });
  return step.direction;
}

function SourceCarousel() {
  const C = COPY.proof, id = useId(), rail = useRail(true), { ref } = rail;
  const { live, reduced } = useLive(ref);
  const [paused, setPaused] = useState(false), [hovering, setHovering] = useState(false), [touching, setTouching] = useState(false);
  const direction = useRef<Direction>(1);
  const scrollable = rail.tabIndex === 0;
  const playing = scrollable && live && !paused && !hovering && !touching;
  useEffect(() => {
    const list = ref.current;
    if (!playing || !list) return;
    const timer = window.setInterval(() => {
      direction.current = move(list, direction.current, false, true);
    }, 3500);
    return () => clearInterval(timer);
  }, [playing, ref]);

  const step = (by: Direction) => {
    setPaused(true);
    if (ref.current) direction.current = move(ref.current, by, reduced);
  };
  const navigate = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.metaKey || e.altKey || e.ctrlKey) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      step(e.key === "ArrowLeft" ? -1 : 1);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setPaused(true);
      e.currentTarget.scrollLeft = e.key === "Home" ? 0 : e.currentTarget.scrollWidth;
    }
  };
  const toggle = paused ? C.resume : C.pause;
  return (
    <div className="proof-row proof-sources" role="group" aria-roledescription="carousel" aria-label={C.sources}
      onPointerEnter={e => { if (e.pointerType === "mouse") setHovering(true); }}
      onPointerLeave={() => setHovering(false)}
      onFocus={e => { if (e.target.matches(":focus-visible")) setPaused(true); }}>
      <div className="proof-intro">
        <Lead text={C.indexes} />
        {scrollable && <div className="proof-controls">
          {!reduced && <button type="button" aria-label={toggle} title={toggle} aria-controls={id} onClick={() => setPaused(p => !p)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paused ? "M7 5l11 7-11 7z" : "M8 6v12M16 6v12"} /></svg>
          </button>}
          <button type="button" aria-label={C.previous} title={C.previous} aria-controls={id} aria-disabled={!rail["data-left"]}
            onClick={() => rail["data-left"] && step(-1)}><Icon name="arrow" className="proof-back" flat /></button>
          <button type="button" aria-label={C.next} title={C.next} aria-controls={id} aria-disabled={!rail["data-right"]}
            onClick={() => rail["data-right"] && step(1)}><Icon name="arrow" flat /></button>
        </div>}
      </div>
      <ul {...rail} id={id} className="proof-tiles" role="list" aria-label={C.sources}
        onFocus={() => setPaused(true)} onKeyDown={navigate} onWheel={e => { if (e.deltaX) setPaused(true); }}
        onTouchStart={() => setTouching(true)} onTouchEnd={() => setTouching(false)} onTouchCancel={() => setTouching(false)}
        onScroll={() => { if (touching) setPaused(true); }}>
        {TOOLS.map(t => (
          <li key={t.id} className="proof-tile">
            <span className="proof-name"><Instrument id={t.id} /><b>{t.name}</b></span>
            <small className="proof-does">{t.does}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Proof() {
  const C = COPY.proof, apps = useRail();
  return (
    <div className="in proof">
      <SourceCarousel />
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
