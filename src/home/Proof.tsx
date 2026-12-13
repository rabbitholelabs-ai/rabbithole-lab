// The proof strip under the replay. We have no customer logos and invent none: it shows what the lab digs through
// and the apps it works in. Two hairline rows, each a ticker that rolls by itself, both the same way.
import { type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import claudeIcon from "../assets/clients/claude-color.svg";
import cursorIcon from "../assets/clients/cursor.svg";
import geminiIcon from "../assets/clients/gemini-color.svg";
import copilotIcon from "../assets/clients/githubcopilot.svg";
import mcpIcon from "../assets/clients/mcp.svg";
import chatgptIcon from "../assets/clients/openai.svg";
import { TOOLS } from "../tools";
import { COPY } from "./copy";
import { Instrument } from "./Instrument";
import { useLive } from "./motion/Drift";
import { columnsFor, glide, GLIDE_MS, timeFor, wholePixel, wrap } from "./ticker";
import "./proof.css";

// Lines the shared copy file does not have yet.
const LOCAL_COPY = {
  appsLabel: "Agent connections",
  go: "Set up",
  soon: "OAuth coming soon",
};

// Every app here opens a setup recipe in the connection panel (src/Connect.tsx). Add one there first.
const APPS = [
  { name: "Claude", href: "#connect-claude", icon: claudeIcon },
  { name: "Cursor", href: "#connect-cursor", icon: cursorIcon },
  { name: "GitHub Copilot", href: "#connect-copilot", icon: copilotIcon },
  { name: "Gemini CLI", href: "#connect-gemini", icon: geminiIcon },
  { name: "ChatGPT", href: "#connect-chatgpt", icon: chatgptIcon, soon: true },
  { name: "Any MCP app", href: "#connect-other", icon: mcpIcon },
];

// The first figure in a lead sentence ("250M+") is set in the accent ink. With no figure the sentence is left alone.
function Lead({ text }: { text: string }) {
  const m = /\d[\d.,]*[A-Za-z]?\+?/.exec(text);
  return <p className="proof-lead"><span>{m ? <>{text.slice(0, m.index)}<b>{m[0]}</b>{text.slice(m.index + m[0].length)}</> : text}</span></p>;
}

// Runs `frame(ms since it began)` on every animation frame for one glide. Returns the function that stops it early.
function during(frame: (elapsed: number) => void, done?: () => void) {
  const began = performance.now();
  let id = requestAnimationFrame(function tick(now) {
    const elapsed = now - began;
    frame(elapsed);
    if (elapsed < GLIDE_MS) id = requestAnimationFrame(tick); else done?.();
  });
  return () => cancelAnimationFrame(id);
}

// The roll is a CSS animation on the track, so the browser moves it without our help. Under reduced motion there is none.
const rollOf = (rail: HTMLElement | null) => rail?.firstElementChild?.getAnimations?.()[0];
const spanOf = (roll: Animation) => Number(roll.effect?.getComputedTiming().duration) || 0;
// One list's width: how far the track travels in a lap. To the fraction of a pixel, or two rows would drift apart.
const lapOf = (rail: HTMLElement) => rail.firstElementChild?.firstElementChild?.getBoundingClientRect().width ?? 0;

// Steer the roll's speed instead of freezing it: it glides to rest while `run` is false and picks up again after.
// At rest the animation is paused outright, on a whole pixel so the text stays sharp.
// `reduced` is here because lifting it brings a new animation, which starts rolling whether or not it should.
function useGlide(rail: RefObject<HTMLElement | null>, run: boolean, reverse: boolean, reduced: boolean) {
  useEffect(() => {
    const el = rail.current, roll = rollOf(el);
    if (!el || !roll) return;
    if (!run && document.hidden) return roll.pause(); // no frames arrive in a hidden tab
    const from = roll.playState === "paused" ? 0 : roll.playbackRate, to = run ? 1 : 0;
    if (run) { roll.playbackRate = from; roll.play(); }
    return during((elapsed) => { roll.playbackRate = glide(from, to, elapsed); }, () => {
      if (run) return;
      roll.pause();
      roll.currentTime = wholePixel(Number(roll.currentTime) || 0, spanOf(roll), lapOf(el), reverse);
    });
  }, [rail, run, reverse, reduced]);
}

// True while a reduced-motion row is wider than its rail, which is when it needs a keyboard stop of its own to scroll.
function useOverflows(rail: RefObject<HTMLElement | null>) {
  const [overflows, setOverflows] = useState(false);
  useLayoutEffect(() => {
    const el = rail.current;
    if (!el) return;
    const measure = () => setOverflows(el.scrollWidth > el.clientWidth + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [rail]);
  return overflows;
}

// Two things the stylesheet cannot work out by itself, set whenever the row changes size.
// --lap: every row moves at the same pixels a second whatever its panes add up to (one --pane every --pace), so two rows
//   that start together stay in step even when a fallback font or a long name widens a pane.
// --cols: under reduced motion with room, every pane is laid out in as few rows as the width allows, filled evenly.
function useFit(rail: RefObject<HTMLElement | null>, count: number) {
  useLayoutEffect(() => {
    const el = rail.current, list = el?.firstElementChild?.firstElementChild as HTMLElement | null;
    if (!el || !list) return;
    const fit = () => {
      const style = getComputedStyle(el), px = (name: string) => parseFloat(style.getPropertyValue(name));
      const speed = px("--pane") / px("--pace");
      const lap = lapOf(el);
      if (speed > 0 && lap) el.style.setProperty("--lap", `${(lap / speed).toFixed(6)}s`);
      el.style.setProperty("--cols", String(columnsFor(count, el.clientWidth, px("--cell") || 190)));
    };
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    observer.observe(list);
    fit();
    return () => observer.disconnect();
  }, [rail, count]);
}

// A row that rolls by itself like a ticker: the real list, then a copy of it, so it never runs out.
// It always runs. A mouse or a finger on it does not stop it, and there are no buttons. It rests only off screen,
// in a hidden tab and while the keyboard is on it, which is the one way to stop it without a pointer.
// Under reduced motion nothing moves: the copy is hidden and every pane is laid out, or scrolls sideways on a phone.
// `selfStop` makes the rail a keyboard stop, for a row whose panes are not links. `reverse` rolls it rightwards.
// `live` and `reduced` come from the strip as a whole, so its rows start and rest together and stay in step.
function Ticker({ label, count, live, reduced, reverse = false, selfStop = false, panes }: {
  label: string; count: number; live: boolean; reduced: boolean; reverse?: boolean; selfStop?: boolean; panes: (copy: boolean) => ReactNode;
}) {
  const rail = useRef<HTMLDivElement>(null), overflows = useOverflows(rail);
  const [keys, setKeys] = useState(false);
  useFit(rail, count);
  useGlide(rail, live && !keys, reverse, reduced);

  const stopStep = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stopStep.current?.(), []);

  // The keyboard reached the row. Stop at once, and if it landed on a link bring that pane to the front edge.
  const arrive = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.target.matches(":focus-visible")) return;
    setKeys(true);
    const el = e.currentTarget, roll = rollOf(el), pane = e.target === el ? null : e.target.closest("li");
    if (!roll || !pane) return;
    roll.pause();
    const first = el.firstElementChild!.firstElementChild!;
    const offset = pane.getBoundingClientRect().left - first.getBoundingClientRect().left;
    roll.currentTime = timeFor(offset, lapOf(el), spanOf(roll), reverse);
  };
  // With the keyboard on the rail itself, the arrow keys bring the next or the previous pane into view.
  const step = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || e.metaKey || e.altKey || e.ctrlKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    const roll = rollOf(e.currentTarget), span = roll ? spanOf(roll) : 0;
    if (!roll || !span) return; // reduced motion: the browser scrolls the row
    e.preventDefault();
    setKeys(true); // a click put focus here without stopping the roll; the keyboard has now taken over
    const from = Number(roll.currentTime) || 0, by = (e.key === "ArrowRight" ? 1 : -1) * (reverse ? -1 : 1) * span / count;
    stopStep.current?.();
    stopStep.current = during((elapsed) => { roll.currentTime = wrap(glide(from, from + by, elapsed), span); });
  };

  return (
    <div ref={rail} className="proof-rail" role="group" aria-label={label} data-reverse={reverse || undefined}
      tabIndex={selfStop && (!reduced || overflows) ? 0 : undefined}
      onFocus={arrive} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setKeys(false); }} onKeyDown={step}
      // Focusing a link can scroll even a clipped box. The roll owns the position, so put it back.
      onScroll={e => { if (rollOf(e.currentTarget)) e.currentTarget.scrollLeft = 0; }}>
      <div className="proof-track" style={{ "--n": count } as CSSProperties}>
        <ul className="proof-panes" role="list">{panes(false)}</ul>
        <ul className="proof-panes" aria-hidden="true">{panes(true)}</ul>
      </div>
    </div>
  );
}

export function Proof() {
  const C = COPY.proof, strip = useRef<HTMLDivElement>(null), motion = useLive(strip);
  return (
    <div className="in proof" ref={strip} style={{ "--least": Math.min(TOOLS.length, APPS.length) } as CSSProperties}>
      <div className="proof-row proof-sources">
        <Lead text={C.indexes} />
        <Ticker label={C.sources} count={TOOLS.length} {...motion} selfStop panes={() => TOOLS.map(t => (
          // Not a control: what each source covers is always on show.
          <li key={t.id} className="proof-tile">
            <span className="proof-name"><Instrument id={t.id} /><b>{t.name}</b></span>
            <small className="proof-does">{t.does}</small>
          </li>
        ))} />
      </div>
      <div className="proof-row apps">
        <Lead text={C.apps} />
        {/* The copy's links work for a mouse but are not keyboard stops, so each app is reached once. */}
        <Ticker label={LOCAL_COPY.appsLabel} count={APPS.length} {...motion} panes={(copy) => APPS.map(a => (
          <li key={a.name}>
            <a className="proof-tile proof-app" href={a.href} tabIndex={copy ? -1 : undefined}>
              <span className="proof-name"><img src={a.icon} alt="" width="22" height="22" /><b>{a.name}</b></span>
              {a.soon ? <small className="proof-does">{LOCAL_COPY.soon}</small>
                : <span className="proof-go">{LOCAL_COPY.go}<svg aria-hidden="true" viewBox="0 0 10 10"><path d="M2 2l6 6M8 3v5H3" /></svg></span>}
            </a>
          </li>
        ))} />
      </div>
    </div>
  );
}
