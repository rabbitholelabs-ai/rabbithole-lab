// Small hooks every moving part shares: whether the visitor asked for less motion, whether a part is on screen,
// whether the tab is in front, whether a media query matches, and a clock that ticks while something runs. Each one is false (or "awake") on the server and
// on the first render, so the drawing the build makes and the first live frame are the same.
import { type RefObject, useEffect, useRef, useState } from "react";

/** True when the visitor asked for less motion. Motion then draws one still frame. */
export function usePrefersReducedMotion(): boolean {
  return useMedia("(prefers-reduced-motion: reduce)");
}

/** True while a media query matches. False on the server and on the first render. */
export function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const q = matchMedia(query);
    const on = () => setMatches(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, [query]);
  return matches;
}

/** A ref to put on an element, and whether that element is on screen now (or ever, with `once`).
    Where the browser cannot tell, the element counts as on screen, so nothing waits forever. */
export function useInView<T extends Element>({ once = false, margin = "0px" }: { once?: boolean; margin?: string } = {}): [RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== "function") {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => {
      setSeen(entry.isIntersecting);
      if (entry.isIntersecting && once) io.disconnect();
    }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [once, margin]);
  return [ref, seen];
}

/** False while the tab is hidden. Timed motion waits until it is in front again. */
export function useAwake(): boolean {
  const [awake, setAwake] = useState(true);
  useEffect(() => {
    const on = () => setAwake(!document.hidden);
    on();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  return awake;
}

/** The time now, once a second while `live` and the tab is in front, so a running clock moves (a lab, a run). */
export function useNow(live: boolean): number {
  const awake = useAwake();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live || !awake) return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [live, awake]);
  return now;
}
