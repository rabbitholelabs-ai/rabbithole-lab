// The goal box. Before any script arrives it is a plain form: the browser opens the guided start with the goal in the
// address (/start?goal=…), and checks the three-character minimum itself. Once the page is live it does the same
// without a reload, and says so in words when the goal is too short.
// The top bar's button points at /#goal: arriving there, or pressing it again, puts the cursor in the box (nav.tsx's
// toAnchor focuses the form itself; the form hands the focus on to its box).
import { type FormEvent, type MouseEvent, useEffect, useId, useRef, useState } from "react";
import { FEATURED, HOME } from "../content/copy.home";
import { A, go } from "../nav";

const C = HOME.ask;
/** The box's id, the same in the page the build draws and the live one, so typing carries across (main.tsx). */
export const GOAL_BOX = "topic";
const MIN = 3;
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

  const direct = (e: MouseEvent<HTMLAnchorElement>) => {
    const question = text.trim();
    if (!question || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    // In the history entry, never the address: typed text stays out of host logs and the browser's history list.
    go("/start/request", { state: { question } });
  };

  return (
    <div className="ask">
      <form id="goal" ref={form} className="ask-form" action="/start" method="get" onSubmit={submit}
        onFocus={(e) => { if (e.target === e.currentTarget) box.current?.focus({ preventScroll: true }); }}>
        <label className="ask-label" htmlFor={GOAL_BOX}>{C.label}</label>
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
            placeholder={FEATURED.goal}
            aria-invalid={note ? true : undefined}
            aria-describedby={note ? noteId : undefined}
            value={text}
            onChange={(e) => { setText(e.target.value); setNote(""); }}
          />
          <button type="submit" className="btn ask-go" aria-label={C.submit}>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>
      {/* Always in the page, so a message never moves what is under it. */}
      <p id={noteId} className="ask-note" role="status">{note}</p>
      {/* A plain link without script; with it, what is typed in the box goes along in the history entry, to start the request card. */}
      <A className="ask-direct" href="/start/request" onClick={direct}>{C.direct}</A>
    </div>
  );
}
