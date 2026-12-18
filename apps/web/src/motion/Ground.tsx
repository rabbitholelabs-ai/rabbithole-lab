// Soil drawn as type, with a few grains changing while it is on screen. On the homepage it lies behind the end card.
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { useAwake, useInView, usePrefersReducedMotion } from "../lib/hooks";
import { SPECKS as RAMP } from "./Drift";
import "./motion.css";

// Soil as type: sparse specks near the surface, packed ground further down. Fixed, so it never shifts between renders.
export function strata(rows: number, cols: number, from = 0, to = 1) {
  return Array.from({ length: rows }, (_, r) => {
    const depth = from + (to - from) * (r / Math.max(1, rows - 1));
    return Array.from({ length: cols }, (_, c) => {
      const noise = Math.abs(Math.sin(r * 127.1 + c * 311.7) * 43758.5453) % 1, vein = Math.sin(c / 9 + r / 2.3) * .12;
      const level = noise < .34 - depth * .26 ? 0 : (noise * .55 + depth * .7 + vein) * RAMP.length;
      return RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.floor(level)))];
    }).join("");
  }).join("\n");
}
const COLS = 240; // set as text, a row is this long: longer than any box it lies in
const TRACK = .2; // the grains sit .2em apart, as `.strata` tracks them
const quiet = () => () => {}; // nothing to listen to: where the page is drawn never changes
const unquote = (family: string) => family.trim().replace(/^["']|["']$/g, "");

/** The `strata` pattern, set the way `.strata` sets it (motion.css: face, size, line, colour; the place sets opacity), and
 *  drawn on a canvas so a few grains can change: each steps to a neighbour on the ramp, or back to what it was. Still
 *  under reduced motion, off screen and in a hidden tab; redrawn whole when its box, the pixel ratio or the font changes.
 *  - `rows`, `from`, `to`: how many rows, and how packed the first and the last are (0 bare, 1 packed).
 *  - `at`: the first row on the top edge, or the last row on the bottom edge. Rows past the other edge are not drawn.
 *  - `size`: the type size in pixels, when it is not the stylesheet's.
 *  - `grains`, `every`: how many grains change at a time, and how many milliseconds apart.
 *  - `text`: the page drawn at build time sets the pattern as text, so the first frame and a page without script show it.
 *    The canvas takes its place and is drawn before the live page is first painted, so the change does not show.
 *  - `className`: the place's own fade or opacity, from its stylesheet. */
export function Ground({ rows, from = 0, to = 1, at = "top", size, grains = [6, 12], every = [300, 500], text = true, className }: {
  rows: number; from?: number; to?: number; at?: "top" | "bottom"; size?: number;
  grains?: readonly [number, number]; every?: readonly [number, number]; text?: boolean; className?: string;
}) {
  const ground = useRef<{ fit(): void; settle(n: number): void } | null>(null);
  const browser = useSyncExternalStore(quiet, () => true, () => false); // false only while the page is drawn at build time
  const [ref, seen] = useInView<HTMLCanvasElement>();
  const awake = useAwake(), reduced = usePrefersReducedMotion();
  const live = seen && awake && !reduced;
  const [least, most] = grains, [soon, late] = every;
  // Set up as the live page goes in, so the first drawing lands in the frame that replaces the text.
  useLayoutEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const css = getComputedStyle(canvas), face = unquote(css.fontFamily.split(",")[0]);
    let ratio = 0, cell = 0, line = 0, base = 0, cols = 0, top = 0, first = 0, last = 0, was: string[] = [], shown: string[][] = [], gone = false;
    const font = () => `${css.fontWeight} ${size ?? parseFloat(css.fontSize)}px ${css.fontFamily}`;
    const put = (r: number, c: number) => { if (shown[r][c] !== " ") ctx.fillText(shown[r][c], c * cell, top + r * line + base); };
    const fit = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (gone || !w || !h) return;
      ratio = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); // also clears it
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.font = font(); ctx.fillStyle = css.color;
      const px = size ?? parseFloat(css.fontSize), m = ctx.measureText("0");
      const ascent = m.fontBoundingBoxAscent ?? px * .93, descent = m.fontBoundingBoxDescent ?? px * .24;
      line = parseFloat(css.lineHeight) || px * 1.2;
      cell = m.width + px * TRACK;
      base = (line - ascent - descent) / 2 + ascent; // where a line of text would set it
      cols = Math.ceil(w / cell);
      was = strata(rows, cols, from, to).split("\n");
      shown = was.map((row) => [...row]);
      top = at === "bottom" ? h - rows * line : 0;
      first = Math.max(0, Math.floor(-top / line));
      last = Math.min(rows, Math.ceil((h - top) / line));
      for (let r = first; r < last; r++) for (let c = 0; c < cols; c++) put(r, c);
    };
    const settle = (n: number) => {
      if (Math.min(2, devicePixelRatio || 1) !== ratio) return fit(); // a zoom changes the pixel ratio without resizing the box
      if (canvas.checkVisibility?.({ visibilityProperty: true, checkVisibilityCSS: true }) === false) return; // laid out but hidden, as behind a tab
      for (let i = 0; i < n && cols && last > first; i++) {
        const r = first + Math.floor(Math.random() * (last - first)), c = Math.floor(Math.random() * cols), still = was[r][c];
        shown[r][c] = shown[r][c] !== still ? still : RAMP[Math.max(0, Math.min(RAMP.length - 1, RAMP.indexOf(still) + (Math.random() < .5 ? 1 : -1)))];
        ctx.clearRect(c * cell, top + r * line, cell, line);
        put(r, c);
      }
    };
    ground.current = { fit, settle };
    const sizes = new ResizeObserver(fit); // also draws it the first time, after layout and before paint
    sizes.observe(canvas);
    // The grains are set and measured in the mono face: ask for it, and draw again when it arrives.
    const arrived = (e: Event) => { if ((e as FontFaceSetLoadEvent).fontfaces?.some((f) => unquote(f.family) === face) ?? true) fit(); };
    document.fonts?.load(font()).catch(() => {});
    document.fonts?.addEventListener?.("loadingdone", arrived);
    return () => { gone = true; sizes.disconnect(); document.fonts?.removeEventListener?.("loadingdone", arrived); ground.current = null; };
  }, [rows, from, to, at, size]);
  useEffect(() => { if (reduced) ground.current?.fit(); }, [reduced]); // back to the still ground
  useEffect(() => {
    if (!live) return;
    let timer = 0;
    const turn = () => {
      ground.current?.settle(least + Math.floor(Math.random() * (most - least + 1)));
      timer = window.setTimeout(turn, soon + Math.random() * (late - soon));
    };
    timer = window.setTimeout(turn, soon);
    return () => clearTimeout(timer);
  }, [live, least, most, soon, late]);
  const name = className ? `strata ${className}` : "strata";
  if (text && !browser) return <pre className={name} aria-hidden="true">{strata(rows, COLS, from, to)}</pre>;
  return <canvas ref={ref} className={name} aria-hidden="true" />;
}
