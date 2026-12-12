// The faint backdrop behind a section heading: soil specks in loose clusters, falling a row at a time like dust settling.
// Also home to the small tools every ambient layer shares: when to run, how often, noise, and a sheet of characters.
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import "./motion.css";

/** The soil ramp, light to heavy. The same characters as `Strata` in primitives. */
export const SPECKS = " .·.:·°:;o+*x%#";
/** One character cell in CSS pixels: Geist Mono 11px on a 13px line. */
export const CW = 9, CH = 13;

export type Box = { x: number; y: number; w: number; h: number };

/** True while the element is on screen, the tab is visible and the visitor has not asked for less motion. */
export function useLive<T extends Element>(ref: RefObject<T | null>, margin = "0px") {
  const [seen, setSeen] = useState(false);
  const [awake, setAwake] = useState(() => typeof document === "undefined" || !document.hidden);
  const [reduced, setReduced] = useState(() => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const el = ref.current, calm = matchMedia("(prefers-reduced-motion: reduce)");
    const onWake = () => setAwake(!document.hidden), onCalm = () => setReduced(calm.matches);
    document.addEventListener("visibilitychange", onWake);
    calm.addEventListener("change", onCalm);
    const io = el && typeof IntersectionObserver === "function" ? new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: margin }) : null;
    if (io && el) io.observe(el); else setSeen(true);
    return () => { document.removeEventListener("visibilitychange", onWake); calm.removeEventListener("change", onCalm); io?.disconnect(); };
  }, [ref, margin]);
  return { live: seen && awake && !reduced, reduced };
}

/** Calls `frame(ms since the last call)` at most `fps` times a second. Returns the function that stops it. */
export function every(fps: number, frame: (dt: number) => void) {
  const gap = 1000 / fps - 3; // a little slack, so a 60 Hz screen lands on a steady every-nth frame
  let id = 0, last = 0;
  const tick = (now: number) => {
    id = requestAnimationFrame(tick);
    if (now - last < gap) return;
    const dt = last ? Math.min(now - last, 250) : 1000 / fps;
    last = now;
    frame(dt);
  };
  id = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(id);
}

/** Repeatable noise in 0..1: `hash` is white, `noise` is smooth. */
export function hash(x: number, y: number) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
/** 0 below `a`, 1 above `b`, a soft step between. */
export const ease = (a: number, b: number, n: number) => { const t = clamp01((n - a) / (b - a)); return t * t * (3 - 2 * t); };

/** A colour token as "r,g,b", ready for rgba(). */
export function rgb(el: Element, token: string) {
  const n = parseInt(getComputedStyle(el).getPropertyValue(token).trim().slice(1, 7), 16) || 0;
  return `${n >> 16},${(n >> 8) & 255},${n & 255}`;
}
export const monoFont = (el: Element) => `400 11px ${getComputedStyle(el).getPropertyValue("--mono") || "monospace"}`;

/** Where the words and controls inside `host` sit, relative to `self`: one box per line of text, link, button and field. */
export function wordBoxes(host: Element, self: Element): Box[] {
  const o = self.getBoundingClientRect(), out: Box[] = [], range = document.createRange();
  const add = (r: DOMRect) => { if (r.width > 2 && r.height > 2) out.push({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }); };
  const walk = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.nodeValue?.trim() || self.contains(n)) continue;
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) add(r);
  }
  for (const el of host.querySelectorAll("a,button,input,textarea,form,img")) if (!self.contains(el)) add(el.getBoundingClientRect());
  return out;
}
/** What a heading's backdrop must keep clear of: the heading's own words, and anything beside the heading that reaches
 *  into the backdrop's box (a heading can share its row with a figure). Decoration marked `aria-hidden` does not count. */
export function obstacles(host: Element, self: Element): Box[] {
  const o = self.getBoundingClientRect(), out = wordBoxes(host, self);
  for (let el: Element | null = host; el?.parentElement && !el.matches(".in"); el = el.parentElement) for (const beside of el.parentElement.children) {
    const r = beside.getBoundingClientRect();
    if (beside !== el && beside.getAttribute("aria-hidden") !== "true" && r.width > 2 && r.height > 2 && r.left < o.right && r.right > o.left && r.top < o.bottom - 8 && r.bottom > o.top + 8) out.push({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height });
  }
  return out;
}
/** Distance from a point to a box, 0 inside it. */
export const gapTo = (b: Box, x: number, y: number) => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h));
export const nearest = (boxes: Box[], x: number, y: number) => { let d = Infinity; for (const b of boxes) d = Math.min(d, gapTo(b, x, y)); return d; };

/** A sheet of monospace characters that repaints only the cells that change. */
export class Sheet {
  cols = 0; rows = 0;
  private cells = new Uint16Array(0); // level and alpha packed, so one compare catches either change
  private ctx: CanvasRenderingContext2D;
  constructor(readonly canvas: HTMLCanvasElement, private ink: string, private font: string) { this.ctx = canvas.getContext("2d")!; }
  fit(w: number, h: number, dpr: number) {
    this.cols = Math.ceil(w / CW); this.rows = Math.ceil(h / CH);
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr); // also clears it
    this.cells = new Uint16Array(this.cols * this.rows);
    const c = this.ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.font = this.font; c.textAlign = "center"; c.fillStyle = `rgb(${this.ink})`;
  }
  /** Sets one cell to a character of the ramp (0 is empty) at an alpha of 0..1. */
  put(col: number, row: number, level: number, alpha: number) {
    const i = row * this.cols + col, a = level ? Math.max(1, Math.round(alpha * 63)) : 0, next = level * 64 + a;
    if (this.cells[i] === next) return;
    this.cells[i] = next;
    const c = this.ctx, x = col * CW, y = row * CH;
    c.clearRect(x, y, CW, CH);
    if (level) { c.globalAlpha = a / 63; c.fillText(SPECKS[level], x + CW / 2, y + 10); }
  }
}

export const pixelRatio = () => Math.min(typeof devicePixelRatio === "number" ? devicePixelRatio : 1, 2);

/** The grid pitch, in the hero and behind headings. */
export const CELL = 101;

// Pixel drawings from our world, 9 by 9. `#` is a square, `c` a carrot square.
const GLYPHS = [
  ["..#...#..", "..##.##..", "..##.##..", "..##.##..", ".#######.", ".#.###.#.", ".#######.", ".###c###.", "..#####.."], // rabbit
  [".#..#..#.", "..#.#.#..", "...###...", ".#######.", "..#####..", "..##c##..", "...###...", "...#c#...", "....#...."], // carrot
  [".........", "...###...", ".#######.", ".##...##.", "##.....##", "##.....##", "##..c..##", "##.....##", "#########"], // burrow mouth
  [".........", ".##...##.", ".###.###.", "..##.##..", "...#c#...", "....#....", "....#....", "..#####..", ".#######."], // sprout
  [".........", "........#", ".......##", "......##.", "#....##..", "##..##...", ".####....", "..c#.....", "........."], // tick
  [".........", ".#.....#.", "..#...#..", "...#.#...", "....c....", "...#.#...", "..#...#..", ".#.....#.", "........."], // cross
  ["..###....", ".#...#...", "#.....#..", "#.....#..", "#.....#..", ".#...#...", "..###.c..", ".......#.", "........#"], // magnifier
  [".#####...", ".#....#..", ".#.....#.", ".#.##..#.", ".#.....#.", ".#.###.#.", ".#.....#.", ".#.c#..#.", ".#######."], // page
];
/** One pixel drawing in a cell: it builds in a few steps, flashes once as it lands, rests, then clears. */
export type Drawing = { art: string[]; squares: number[][]; steps: number[]; step: number; next: number; lit: number; end: number };
/** Starts a drawing that is not already showing among `others`. `done` gives it finished. */
export function sketch(clock: number, rnd: () => number, others: Drawing[], done = false): Drawing {
  const free = GLYPHS.filter((a) => !others.some((d) => d.art === a)), art = free[Math.floor(rnd() * free.length)] ?? GLYPHS[0];
  const order = [(_: number, y: number) => -y, (x: number, y: number) => Math.hypot(x - 4, y - 4), (x: number, y: number) => x + y][Math.floor(rnd() * 3)]; // from the ground up, from the middle out, or corner to corner
  const squares = art.flatMap((row, y) => [...row].map((ch, x) => [x, y, ch === "c" ? 1 : 0, order(x, y) + rnd() * 1.5, ch === "." ? 0 : 1])).filter((q) => q[4]).sort((p, q) => p[3] - q[3]);
  const count = 4 + Math.floor(rnd() * 5), steps = Array.from({ length: count }, (_, i) => Math.ceil(squares.length * (i + 1) / count));
  const life = Math.max(2500, Math.min(9500, (count - 1) * 500 + 600 + rnd() * 6400));
  return { art, squares, steps, step: done ? count - 1 : 0, next: done ? Infinity : clock + 400 + rnd() * 200, lit: done ? -1e4 : Infinity, end: clock + life }; // a finished drawing landed long ago: no flash
}
/** Moves a drawing on by one step when its time has come. */
export function tend(d: Drawing, clock: number, rnd: () => number) {
  if (clock < d.next) return;
  d.step++;
  if (d.step < d.steps.length - 1) d.next = clock + 400 + rnd() * 200; else { d.next = Infinity; d.lit = clock; }
}
/** Paints a drawing centred on x, y. `show` is how strongly the grid shows there, 0..1. Colours are "r,g,b". */
export function paintDrawing(ctx: CanvasRenderingContext2D, d: Drawing, clock: number, x: number, y: number, show: number, strong: string, ink: string, carrot: string) {
  const landing = clock >= d.lit && clock < d.lit + 130, alpha = show * (clock >= d.end ? .4 : 1), shown = d.steps[Math.min(d.step, d.steps.length - 1)];
  for (let i = 0; i < shown; i++) {
    const [qx, qy, accent] = d.squares[i];
    ctx.fillStyle = accent ? `rgba(${carrot},${(alpha * .5).toFixed(3)})` : landing ? `rgba(${ink},${(alpha * .3).toFixed(3)})` : `rgba(${strong},${(alpha * .74).toFixed(3)})`;
    ctx.fillRect(x - 22 + qx * 5, y - 22 + qy * 5, 4, 4);
  }
}

type Backdrop = { fit(calm: boolean): void; step(dt: number): void };

// On soil: sparse specks in loose clusters, each column falling a row at a time, like dust settling.
function specks(canvas: HTMLCanvasElement, host: HTMLElement): Backdrop {
  const sheet = new Sheet(canvas, rgb(canvas, "--cream"), monoFont(canvas));
  const seed = Math.round(hash(host.textContent?.length ?? 0, 3) * 900); // each heading gets its own sky, the same on every visit
  let veil = new Float32Array(0), t = 0, lean = 0, ratio = 0; // lean: with little open room, the clusters spread to fill what there is
  const paint = () => {
    const { cols, rows } = sheet;
    for (let c = 0; c < cols; c++) {
      // Each column falls a whole row at a time, at its own pace, so a speck can be followed down.
      const fallen = Math.floor(t * (.4 + .5 * hash(c, seed)) + hash(c, seed + 1) * 64);
      for (let r = 0; r < rows; r++) {
        const v = veil[r * cols + c];
        if (v < .04) continue;
        const cloud = ease(.4 - lean, .8 - lean, noise(c * CW / 170 + seed, (r * CH - t * 5) / 140)); // loose clusters, sinking slowly
        const grain = hash(c + seed, r - fallen), kind = hash(c - seed, r - fallen);
        sheet.put(c, r, grain < cloud * .62 ? 1 + Math.floor(kind * (2.5 + cloud * 8.5)) : 0, (.1 + .06 * kind) * v);
      }
    }
  };
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    sheet.fit(w, h, ratio = pixelRatio());
    const words = obstacles(host, canvas);
    veil = new Float32Array(sheet.cols * sheet.rows);
    for (let r = 0; r < sheet.rows; r++) for (let c = 0; c < sheet.cols; c++) {
      const x = c * CW + CW / 2, y = r * CH + CH / 2;
      // Clear around the words (or the centre, when there are none) and fade out at the edges.
      // Words want more air above and below than beside them, so a pixel of height counts for less than half.
      const open = words.length ? ease(20, 130, Math.min(...words.map((b) => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), .45 * Math.max(b.y - y, 0, y - b.y - b.h))))) : ease(.45, 1, Math.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2)));
      veil[r * sheet.cols + c] = open * ease(0, 30, Math.min(x, w - x)) * ease(0, 40, Math.min(y, h - y));
    }
    lean = Math.max(0, Math.min(.3, (.3 - veil.reduce((sum, v) => sum + v, 0) / veil.length) * 1.4));
    paint();
  };
  return { fit, step() { t += 1 / 12; if (pixelRatio() !== ratio) fit(); else paint(); } }; // a zoom changes the pixel ratio without resizing the box
}

// On paper: the hero's hairline cell grid on one side of the heading, with a drawing or two coming and going in its cells.
// Specks belong to soil. The side alternates from section to section wherever the words leave room on both.
function cells(canvas: HTMLCanvasElement, host: HTMLElement): Backdrop {
  const ctx = canvas.getContext("2d")!, hair = rgb(canvas, "--hair"), strong = rgb(canvas, "--hair-strong"), ink = rgb(canvas, "--ink"), carrot = rgb(canvas, "--carrot");
  const depth = Number(canvas.closest<HTMLElement>("[data-depth]")?.dataset.depth ?? 0);
  type Home = { x: number; y: number; show: number };
  let W = 0, H = 0, ratio = 0, clock = 0, next = 500, want = 0, rnd = Math.random;
  let lines: { x: number; y: number; w: number; h: number; fill: CanvasGradient }[] = [], dots: number[][] = [], homes: Home[] = [], live: (Drawing & { home: Home })[] = [];
  const draw = () => {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (const l of lines) { ctx.fillStyle = l.fill; ctx.fillRect(l.x, l.y, l.w, l.h); }
    ctx.fillStyle = `rgb(${strong})`;
    for (const [x, y, show] of dots) { ctx.globalAlpha = show; ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (const d of live) paintDrawing(ctx, d, clock, d.home.x, d.home.y, d.home.show, strong, ink, carrot);
  };
  const room = (h: Home) => !live.some((d) => Math.abs(d.home.x - h.x) <= CELL && Math.abs(d.home.y - h.y) <= CELL);
  const add = (done: boolean) => { const free = homes.filter(room); if (free.length) live.push({ home: free[Math.floor(rnd() * free.length)], ...sketch(clock, rnd, live, done) }); };
  const fit = (calm: boolean) => {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    ratio = pixelRatio();
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    const words = obstacles(host, canvas), from = Math.min(W, ...words.map((b) => b.x)), to = Math.max(0, ...words.map((b) => b.x + b.w));
    // Even sections would like the left, odd ones the right; a side needs two cells of room clear of the words to be chosen.
    const left = from > 2 * CELL && (depth % 2 === 0 || W - to < 2 * CELL), reach = Math.min((left ? from : W - to) - 24, CELL * (3.4 + (depth % 3) * .5));
    // The grid is firmest at its rail and gone by `reach`; it fades at the top and bottom, and around every word.
    const lean = depth % 3 === 1 ? (y: number) => ease(H, H * .35, y) : depth % 3 === 2 ? (y: number) => ease(0, H * .65, y) : () => 1; // top-heavy, bottom-heavy or even, so no two in a row match
    const mask = (x: number, y: number) => ease(reach, reach * .3, left ? x : W - x) * ease(0, 44, Math.min(y, H - y)) * lean(y) * ease(14, 60, nearest(words, x, y));
    const faded = (x0: number, y0: number, x1: number, y1: number) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1), n = Math.ceil((x1 - x0 + y1 - y0) / 12);
      for (let i = 0; i <= n; i++) g.addColorStop(i / n, `rgba(${hair},${mask(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n).toFixed(3)})`);
      return g;
    };
    const top = Math.round((H % CELL) / 2) - CELL; // rows centred in the block, columns on the hero's lines
    lines = []; dots = []; homes = [];
    if (reach > CELL * .8) {
      for (let x = CELL; x < W; x += CELL) if ((left ? x : W - x) < reach) lines.push({ x, y: 0, w: 1, h: H, fill: faded(x, 0, x, H) });
      for (let y = top; y < H; y += CELL) if (y > 0) lines.push({ x: left ? 0 : W - reach, y, w: reach, h: 1, fill: faded(left ? 0 : W - reach, y, left ? reach : W, y) });
      for (let x = CELL; x < W; x += CELL) for (let y = top; y < H; y += CELL) if (y > 0 && mask(x, y) > .03) dots.push([x + .5, y + .5, mask(x, y)]);
      for (let x = 51; x + 50 <= W; x += CELL) for (let y = top + 51; y + 50 <= H; y += CELL) if (y > 50 && mask(x, y) >= .5 && nearest(words, x, y) > 44) homes.push({ x, y, show: mask(x, y) });
    }
    want = Math.min(2, Math.ceil(homes.length / 3));
    live = live.filter((d) => homes.some((h) => h.x === d.home.x && h.y === d.home.y));
    if (calm) { rnd = seeded(depth + 3); clock = 0; live = []; for (let i = 0; i < want; i++) add(true); rnd = Math.random; } // one finished frame, the same on every visit
    draw();
  };
  return {
    fit,
    step(dt) {
      if (pixelRatio() !== ratio) return fit(false);
      clock += dt;
      for (const d of live) tend(d, clock, rnd);
      live = live.filter((d) => clock < d.end + 120);
      if (clock >= next && live.length < want) { add(false); next = clock + 900 + rnd() * 2200; }
      draw();
    },
  };
}

/** Repeatable random numbers (mulberry32): a still frame must be the same on every visit. */
export function seeded(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** The faint backdrop behind a heading. On paper it is the hero's cell grid with a living cell or two; on soil, drifting
 *  specks. Fills its parent, which must be positioned and must isolate (`.head` gets both from motion.css), and keeps
 *  clear of the parent's words. Leave `tone` out and it reads the ground from the nearest `.soil` section. */
export function Drift({ tone }: { tone?: "paper" | "soil" }) {
  const ref = useRef<HTMLCanvasElement>(null), made = useRef<Backdrop | null>(null);
  const { live, reduced } = useLive(ref, "40px");
  const calm = useRef(reduced);
  calm.current = reduced;
  useLayoutEffect(() => {
    const canvas = ref.current!, host = canvas.parentElement!;
    const backdrop = made.current = (tone ? tone === "soil" : Boolean(canvas.closest(".soil"))) ? specks(canvas, host) : cells(canvas, host);
    const fit = () => backdrop.fit(calm.current);
    const sizes = new ResizeObserver(fit); // also runs once now, before the first paint
    sizes.observe(canvas);
    document.fonts?.addEventListener?.("loadingdone", fit); // the words move when the fonts arrive
    return () => { sizes.disconnect(); document.fonts?.removeEventListener?.("loadingdone", fit); };
  }, [tone]);
  useEffect(() => { if (reduced) made.current?.fit(true); }, [reduced]);
  useEffect(() => (live ? every(12, (dt) => made.current?.step(dt)) : undefined), [live]);
  return <canvas ref={ref} className="mo-drift" aria-hidden="true" />;
}
