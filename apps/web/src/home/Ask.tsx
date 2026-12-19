// The goal box. Before any script arrives it is a plain form: the browser opens the guided start with the goal in the
// address (/start?goal=…), and checks the three-character minimum itself. Once the page is live it does the same
// without a reload, and says so in words when the goal is too short.
// The box stands blank, with no label or placeholder on show: a drawn caret blinks at its start while it is empty and
// not focused (CSS only, styles/home.css), so it looks ready to type in. Its name is the label, given to screen readers.
// `/#goal` (the sign-in screen's way on, older links) puts the cursor in the box: nav.tsx's toAnchor focuses the form
// itself, and the form hands the focus on to its box.
// Under it, "Connect your agent" goes down the page to the agents the lab plugs into (#your-agent): a plain anchor
// without script; with it, a smooth scroll where motion is allowed, and the keyboard on that section's heading.
import { type FormEvent, type MouseEvent, useEffect, useId, useRef, useState } from "react";
import { HOME } from "../content/copy.home";
import { moveFocus } from "../lib/focus";
import { go } from "../nav";

const C = HOME.ask;
/** The box's id, the same in the page the build draws and the live one, so typing carries across (main.tsx). */
export const GOAL_BOX = "topic";
const MIN = 3;
/** The agents section's id (home/Clients.tsx). Not one of the old hashes legacy() moves elsewhere (route.ts). */
export const AGENTS = "your-agent";
/** Without script the browser checks this too: three characters that are not spaces, anywhere in the goal. */
const THREE = "\\s*\\S\\s*\\S\\s*\\S[\\s\\S]*";

export function Ask() {
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const box = useRef<HTMLInputElement>(null);
  const noteId = useId();

  // The live page checks the goal itself, so the browser's own bubble never shows.
  useEffect(() => {
    if (form.current) form.current.noValidate = true;
  }, []);

  // `/#goal` means "start here": the address on arrival, a change of hash, or the link pressed while already there.
  useEffect(() => {
    const focus = () => box.current?.focus({ preventScroll: true });
    if (location.hash === "#goal") focus();
    const changed = () => { if (location.hash === "#goal") focus(); };
    const pressed = (e: globalThis.MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (link instanceof HTMLAnchorElement && link.pathname === location.pathname && link.hash === "#goal") requestAnimationFrame(focus);
    };
    addEventListener("hashchange", changed);
    document.addEventListener("click", pressed);
    return () => {
      removeEventListener("hashchange", changed);
      document.removeEventListener("click", pressed);
    };
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const goal = text.trim();
    if (goal.length < MIN) {
      setNote(C.tooShort);
      box.current?.focus();
      return;
    }
    go(`/start?goal=${encodeURIComponent(goal)}`);
  };

  const toAgents = (e: MouseEvent<HTMLAnchorElement>) => {
    const section = document.getElementById(AGENTS);
    if (!section || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash !== `#${AGENTS}`) history.pushState(history.state, "", `#${AGENTS}`);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    section.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    const heading = section.querySelector<HTMLElement>("h2") ?? section;
    if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
    moveFocus(heading);
  };

  return (
    <div className="ask">
      <form id="goal" ref={form} className="ask-form" action="/start" method="get" onSubmit={submit}
        onFocus={(e) => { if (e.target === e.currentTarget) box.current?.focus({ preventScroll: true }); }}>
        <div className="ask-row">
          <input
            ref={box}
            id={GOAL_BOX}
            className="field ask-box"
            name="goal"
            type="text"
            minLength={MIN}
            maxLength={120}
            required
            pattern={THREE}
            title={C.tooShort}
            autoComplete="off"
            enterKeyHint="go"
            placeholder=" "
            aria-label={C.label}
            aria-invalid={note ? true : undefined}
            aria-describedby={note ? noteId : undefined}
            value={text}
            onChange={(e) => { setText(e.target.value); setNote(""); }}
          />
          {/* Drawn while the box is empty and not focused (the placeholder is one space, so :placeholder-shown can tell). */}
          <span className="ask-caret" aria-hidden="true" />
          <button type="submit" className="btn ask-go" aria-label={C.submit}>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>
      {/* Always in the page, so a message never moves what is under it. */}
      <p id={noteId} className="ask-note" role="status">{note}</p>
      <a className="ask-agents" href={`#${AGENTS}`} onClick={toAgents}>{C.toAgents}</a>
    </div>
  );
}
