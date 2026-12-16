// The goal box. The same component opens and closes the page.
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Rabbit } from "../Rabbit";
import { COPY } from "./copy";
import { ENCRYPTED } from "./study";

const C = COPY.hero.ask;
export type Typed = { text: string; note: string };

/** `big` is the first box on the page: it owns the `topic` id and the visible label. `extra` adds quiet links under it. */
export function Ask({ typed, onStart, onDirect, big, label, extra }: { typed: Typed; onStart: (topic: string) => void; onDirect: (question: string) => void; big?: boolean; label?: string; extra?: ReactNode }) {
  const [text, setText] = useState(typed.text), [note, setNote] = useState(typed.note);
  const input = useRef<HTMLTextAreaElement>(null);
  const noteId = useId();
  // Modern browsers size the field to its content. Older engines get the height set by hand, under the same CSS limit.
  useEffect(() => {
    const el = input.current;
    if (!el || CSS.supports("field-sizing", "content")) return;
    const resize = () => {
      el.style.height = "auto";
      el.style.height = el.scrollHeight + "px";
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [text]);
  const ready = text.trim().length >= 3;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) { setNote(C.tooShort); input.current?.focus(); return; }
    onStart(text.trim());
  };
  return (
    <div className={big ? "asker big" : "asker"}>
      {big && <label className="topic-label" htmlFor="topic">{C.label}</label>}
      {/* Before the script arrives the form still works: the browser opens the guided start with the goal in the address. */}
      <form className="ask-card" action="/" onSubmit={submit}>
        <Rabbit />
        {/* The placeholder is the goal the page follows: the same sentence opens the replay below. */}
        <textarea rows={1} enterKeyHint="go"
          ref={input} id={big ? "topic" : undefined} name="start" autoComplete="off" maxLength={120}
          aria-label={big ? undefined : label} placeholder={ENCRYPTED.goal}
          aria-invalid={note ? true : undefined} aria-describedby={note ? noteId : undefined}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          value={text} onChange={(e) => { setText(e.target.value); setNote(""); }}
        />
        <button type="submit" className="go-dig" data-ready={ready} aria-label={C.submit}><span aria-hidden="true">{C.submit}</span><i aria-hidden="true">→</i></button>
      </form>
      {/* The note keeps its line whether or not it has anything to say, so an error never moves the page. */}
      <p id={noteId} className="note" role="status">{note}</p>
      <p className="ask-ways">
        <button type="button" className="more" onClick={() => onDirect(text.trim())}>{C.modes.direct}<i aria-hidden="true">›</i></button>
        {extra}
      </p>
    </div>
  );
}

/** Puts the cursor in a goal box: the one on screen, brought fully into view, or else the first, scrolled to. */
export function focusAsk() {
  const top = document.querySelector(".cross .bar")?.getBoundingClientRect().bottom ?? 0;
  const onScreen = [...document.querySelectorAll<HTMLTextAreaElement>(".cross textarea[name=start]")]
    .find((box) => { const r = box.getBoundingClientRect(); return r.height > 0 && r.bottom > top && r.top < innerHeight; });
  const el = onScreen ?? document.getElementById("topic");
  el?.scrollIntoView({ block: onScreen ? "nearest" : "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  el?.focus({ preventScroll: true });
}
