// The question box. The same component opens and closes the page.
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Rabbit } from "../Rabbit";
import { COPY } from "./copy";

const C = COPY.hero.ask;
export type Typed = { text: string; note: string };

/** `big` is the first box on the page: it owns the `topic` id and the visible label. `extra` adds a second quiet link under it. */
export function Ask({ typed, onStart, onDirect, big, label, extra }: { typed: Typed; onStart: (topic: string) => void; onDirect: (question: string) => void; big?: boolean; label?: string; extra?: ReactNode }) {
  const [text, setText] = useState(typed.text), [note, setNote] = useState(typed.note);
  const input = useRef<HTMLTextAreaElement>(null);
  const noteId = useId();
  const [compact, setCompact] = useState(() => matchMedia("(max-width: 600px)").matches);
  useEffect(() => {
    const media = matchMedia("(max-width: 600px)");
    const update = () => setCompact(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  // Modern browsers size the field to its content. The CSS height limit also applies on older engines.
  useLayoutEffect(() => {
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
      <form className="ask-card" onSubmit={submit}>
        <Rabbit />
        <textarea rows={1} enterKeyHint="go"
          ref={input} id={big ? "topic" : undefined} name="topic" autoComplete="off" maxLength={120}
          aria-label={big ? undefined : label} placeholder={compact ? C.placeholderShort : C.placeholder}
          aria-invalid={note ? true : undefined} aria-describedby={note ? noteId : undefined}
          onKeyDown={e => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          value={text} onChange={(e) => { setText(e.target.value); setNote(""); }}
        />
        <button type="submit" className="go-dig" data-ready={ready} aria-label={C.submit}><span aria-hidden="true">{C.submit}</span><i aria-hidden="true">→</i></button>
      </form>
      <p id={noteId} className="note" role="status">{note}</p>
      <p className="ask-ways">
        <button type="button" className="more" onClick={() => onDirect(text.trim())}>{C.modes.direct}<i aria-hidden="true">›</i></button>
        {extra}
      </p>
    </div>
  );
}

/** Scrolls to the first question box and puts the cursor in it. */
export function focusAsk() {
  const el = document.getElementById("topic");
  el?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  el?.focus({ preventScroll: true });
}
