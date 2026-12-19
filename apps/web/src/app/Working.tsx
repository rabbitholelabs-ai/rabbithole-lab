// One line that says the lab is working: a small terracotta dot that breathes, and a few words.
// The dot holds still for a visitor who asked for less motion (base.css stops every animation then).
// As a paragraph it is a status region. As a screen's heading it keeps its heading role, and with `announce` a
// screen-reader status beside it says the same words, so the wait is announced as well as titled.
import type { ReactNode } from "react";

export function Working({ children, as: Tag = "p", announce = false }: { children: ReactNode; as?: "p" | "h1"; announce?: boolean }) {
  const line = (
    <Tag className={Tag === "h1" ? "working title" : "working"} role={Tag === "p" ? "status" : undefined}>
      <span className="working-dot" aria-hidden="true" />
      <span>{children}</span>
    </Tag>
  );
  if (Tag === "p" || !announce) return line;
  return <>{line}<p className="sr" role="status">{children}</p></>;
}
