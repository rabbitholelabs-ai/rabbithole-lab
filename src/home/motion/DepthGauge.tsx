// The depth gauge: ticks on the outside of the left rail, one per section, and a rabbit that rides to the one in view.
// Desktop only (1280 px and wider). It also tells the section in view that it is in view, so its frame marks can light.
import { useEffect, useRef, useState } from "react";
import { Rabbit } from "../../Rabbit";
import "./motion.css";

const LOCAL_COPY = { name: "Depth gauge", surface: "the surface", go: "Go to {section}" };
const PITCH = 30; // pixels between ticks; motion.css uses the same number

type Stop = { el: HTMLElement; depth: number; label: string };
const two = (n: number) => String(n).padStart(2, "0");
const plain = (label: string) => label.charAt(0) + label.slice(1).toLowerCase(); // "THE DIG" reads better aloud as "The dig"

export function DepthGauge() {
  const box = useRef<HTMLDivElement>(null);
  const [stops, setStops] = useState<Stop[]>([]);
  const [at, setAt] = useState(0);
  const [soil, setSoil] = useState(0);    // one bit per tick: is the ground behind it soil?
  const [tight, setTight] = useState(false); // no room outside the rail (a wide scrollbar at exactly 1280)

  useEffect(() => {
    const page = box.current?.closest(".cross");
    if (!page) return;
    const top = page.querySelector<HTMLElement>("#top");
    const deeper = [...page.querySelectorAll<HTMLElement>("[data-depth]")].map((el) => ({ el, depth: Number(el.dataset.depth), label: plain(el.getAttribute("aria-label") ?? `depth ${el.dataset.depth}`) }));
    setStops([...(top ? [{ el: top, depth: 0, label: LOCAL_COPY.surface }] : []), ...deeper]);
  }, []);

  useEffect(() => {
    const el = box.current, page = el?.closest(".cross");
    if (!el || !page || !stops.length) return;
    const wide = matchMedia("(min-width:1280px)"), soils = [...page.querySelectorAll<HTMLElement>(".sec.soil")]; // the bands that run dark to the screen edge
    let frame = 0;
    const read = () => {
      frame = 0;
      const me = el.getBoundingClientRect(), line = innerHeight * .4, dark = soils.map((b) => b.getBoundingClientRect());
      // The section in view is the last one whose top has passed two fifths of the way down the screen.
      let now = 0;
      stops.forEach((s, i) => { if (s.el.getBoundingClientRect().top <= line) now = i; });
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) now = stops.length - 1;
      let bits = 0;
      stops.forEach((_, i) => { const y = me.top + (i + .5) * PITCH; if (dark.some((r) => r.top <= y && y < r.bottom)) bits |= 1 << i; });
      setAt(now); setSoil(bits); setTight(me.left < 0);
    };
    const ask = () => { if (!frame && wide.matches) frame = requestAnimationFrame(read); };
    ask();
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); wide.addEventListener("change", ask);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", ask); removeEventListener("resize", ask); wide.removeEventListener("change", ask); };
  }, [stops]);

  // Mark the section in view, for the frame marks in motion.css.
  useEffect(() => {
    const here = stops[at]?.el;
    here?.setAttribute("data-mo-here", "");
    return () => here?.removeAttribute("data-mo-here");
  }, [stops, at]);

  const go = (s: Stop) => {
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    if (s.depth === 0) scrollTo({ top: 0, behavior }); else s.el.scrollIntoView({ block: "start", behavior });
  };
  // One tab stop for the whole gauge; the arrow keys walk the ticks.
  const walk = (e: React.KeyboardEvent) => {
    const ticks = [...(box.current?.querySelectorAll("button") ?? [])], i = ticks.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? ticks.length - 1 : -1;
    if (i < 0 || next < 0 || next >= ticks.length) return;
    e.preventDefault();
    ticks[next].focus();
  };
  const onSoil = (i: number) => Boolean(soil & (1 << i));

  return (
    <div className="mo-gauge" ref={box} role="toolbar" aria-orientation="vertical" aria-label={LOCAL_COPY.name} data-tight={tight} onKeyDown={walk} style={{ ["--mo-stops" as string]: stops.length }}>
      <ol>
        {stops.map((s, i) => (
          <li key={s.el.id || s.depth} data-soil={onSoil(i)}>
            <button type="button" tabIndex={i === at ? 0 : -1} aria-current={i === at ? "location" : undefined} aria-label={LOCAL_COPY.go.replace("{section}", s.label)} title={s.label.charAt(0).toUpperCase() + s.label.slice(1)} onClick={() => go(s)} />
          </li>
        ))}
      </ol>
      {stops.length > 0 && (
        <span className="mo-gauge-at" data-soil={onSoil(at)} style={{ transform: `translateY(${at * PITCH}px)` }} aria-hidden="true">
          <b>{stops[at].depth ? `−${two(stops[at].depth)} M` : "00 M"}</b><Rabbit />
        </span>
      )}
    </div>
  );
}
