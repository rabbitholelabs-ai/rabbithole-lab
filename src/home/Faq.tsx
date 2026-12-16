// The questions people ask first. They are tabs over one answer area that is as tall as the longest answer,
// so choosing another question never changes the height of the page.
import { useState } from "react";
import { COPY } from "./copy";
import { Head, Panes, Section } from "./primitives";
import "./faq.css";

const C = COPY.faq;
const ITEMS = C.items.map((item, i) => ({ ...item, id: `q${i + 1}` }));
const two = (n: number) => String(n).padStart(2, "0");

export function Faq() {
  const [open, setOpen] = useState(ITEMS[0].id);
  // On a phone the answer sits under the list: bring it into view when it is not already there.
  const choose = (id: string) => {
    setOpen(id);
    document.getElementById(`faq-pane-${id}`)?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <Section id="faq" depth={6} label={C.label} className="faq">
      <Head title={C.h2} />
      <Panes className="faq-panes" label={C.listLabel} idPrefix="faq" selected={open} onSelect={choose}
        items={ITEMS.map((item, i) => ({
          id: item.id,
          // A phone shows the short name; the answer card under it carries the question in full.
          label: <><span className="faq-long">{item.q}</span><span className="faq-short">{item.short}</span><i aria-hidden="true">›</i></>,
          pane: <div className="faq-a"><h3>{item.q}</h3><p>{item.a}</p><p className="faq-n tag" aria-hidden="true">{two(i + 1)} / {two(ITEMS.length)}</p></div>,
        }))} />
    </Section>
  );
}
