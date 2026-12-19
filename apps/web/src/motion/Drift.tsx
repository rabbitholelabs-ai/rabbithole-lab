// The small tools the hero's living background (Burrow.tsx) is drawn with: how often to draw, repeatable noise, where the
// words are, a sheet of monospace characters, and the pixel drawings that come and go in the grid's cells.
// Nothing here runs on import, so the homepage can still be drawn to HTML when the site is built.

/** The soil ramp, light to heavy. The same characters as `strata()` in Ground.tsx. */
export const SPECKS = " .·.:·°:;o+*x%#";
/** One character cell in CSS pixels: the mono face at 11px on a 13px line. */
export const CW = 9, CH = 13;

export type Box = { x: number; y: number; w: number; h: number };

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

/** A colour token (a hex in tokens.css) as "r,g,b", ready for rgba(). The production build's CSS minifier writes a
    token whose pairs repeat in three digits (the page colour's six digits become three), so the short form is expanded
    first. */
export function rgb(el: Element, token: string) {
  let hex = getComputedStyle(el).getPropertyValue(token).trim().slice(1);
  if (hex.length === 3 || hex.length === 4) hex = hex.slice(0, 3).split("").map((c) => c + c).join("");
  const n = parseInt(hex.slice(0, 6), 16) || 0;
  return `${n >> 16},${(n >> 8) & 255},${n & 255}`;
}
/** The mono face at 11px, read from the tokens. Empty when the token is missing: then no grain is drawn. */
export const monoFont = (el: Element) => { const face = getComputedStyle(el).getPropertyValue("--font-mono").trim(); return face ? `400 11px ${face}` : ""; };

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

/** The pitch of the hero's cell grid. */
export const CELL = 101;

// Pixel drawings from our world, 9 by 9. `#` is a square, `c` a brighter one (the carrot square of the old page).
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
/** Paints a drawing centred on x, y. `show` is how strongly the grid shows there, 0..1. Colours are "r,g,b":
 *  `strong` for its squares, `ink` for the flash as it lands and for its one brighter square. */
export function paintDrawing(ctx: CanvasRenderingContext2D, d: Drawing, clock: number, x: number, y: number, show: number, strong: string, ink: string) {
  const landing = clock >= d.lit && clock < d.lit + 130, alpha = show * (clock >= d.end ? .4 : 1), shown = d.steps[Math.min(d.step, d.steps.length - 1)];
  for (let i = 0; i < shown; i++) {
    const [qx, qy, accent] = d.squares[i];
    ctx.fillStyle = accent ? `rgba(${ink},${(alpha * .34).toFixed(3)})` : landing ? `rgba(${ink},${(alpha * .26).toFixed(3)})` : `rgba(${strong},${(alpha * .74).toFixed(3)})`;
    ctx.fillRect(x - 22 + qx * 5, y - 22 + qy * 5, 4, 4);
  }
}

/** Repeatable random numbers (mulberry32): a still frame must be the same on every visit. */
export function seeded(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
