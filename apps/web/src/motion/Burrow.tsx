// The living background of the hero, on one canvas: a cell grid where small pixel drawings build and clear, thin tunnels
// dig down like roots, dust drifts, and soil lies along the bottom: banked up either side of the question box and
// dipping low beneath it. Under the hero's edge the ground is mirrored and fades out, handing over to what follows. It never crosses the words:
// everything is kept to where the grid shows and away from every line of text and every control.
// On the dark page it is drawn in the film's construction-line greys, faint enough to sit behind the type: the grid in
// the faintest hairline, the drawings in the next, the tunnels, dust and soil in the text colour at a low alpha. Its one
// orange is the goal box's own: while the box is under the pointer or holds the caret, one thin orange line slips out
// from under the middle of the box, runs along its underside both ways and curls up its two ends, fading out before
// the top corners; the soil beneath brightens a little as it passes. It retreats the way it came.
import { useEffect, useLayoutEffect, useRef } from "react";
import { useAwake, useInView, usePrefersReducedMotion } from "../lib/hooks";
import { type Box, CELL, CH, CW, type Drawing, Sheet, clamp01, ease, every, hash, monoFont, nearest, noise, paintDrawing, pixelRatio, rgb, seeded, sketch, tend, wordBoxes } from "./Drift";
import "./motion.css";

const HALF = CELL / 2;              // tunnels turn on the grid lines and half way between them
const BEND = 12;                   // radius of a tunnel's corner
const AIR = 24;                    // a tunnel keeps this far from any word
const FPS = 24;                    // drawing; specks and soil step at 12
const PHONE = "(max-width: 639px)"; // the site's narrow width: the grid keeps to the top edge

/** The ground mirrored under the hero's edge: how strong the reflection starts, and where (0..1 down the strip) it is
    mostly gone, and by how much. */
const MIRROR = { alpha: .8, at: .8, gone: .8 }; // was { .55, .75, .9 } before the owner asked for a little more
const HUG = 4;                     // how far outside the goal box's row its orange line runs
/** The site's easing, cubic-bezier(.2, .7, .2, 1) (tokens.css --ease), as a function of 0..1. */
const SETTLE = (u: number) => {
  if (u <= 0 || u >= 1) return clamp01(u);
  const at = (t: number, p1: number, p2: number) => 3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t;
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const t = (lo + hi) / 2; if (at(t, .2, .2) < u) lo = t; else hi = t; }
  return at((lo + hi) / 2, .7, 1);
};

const DUST = [".", ".", "·", "·", ":", "°"];

type Part = { len: number; x0: number; y0: number; x1: number; y1: number; turn?: { cx: number; cy: number; from: number; to: number } };
type Tunnel = { parts: Part[]; len: number; dug: number; speed: number; alpha: number; fade: number; nodes: number[]; cells: number[]; start: number };
type Home = { id: number; x: number; y: number; show: number };
type Glyph = Drawing & { home: Home };
type Field = { x: number; y: number; cols: number; rows: number; seed: number; sheet: Sheet; open: Float32Array };
type Mote = { x: number; y: number; ch: string; alpha: number; fall: number; phase: number; show: number };

function scene(root: HTMLElement, canvas: HTMLCanvasElement) {
  const host = root.parentElement!, ctx = canvas.getContext("2d")!, font = monoFont(root);
  const ink = rgb(root, "--text"), hair = rgb(root, "--line-1"), strong = rgb(root, "--line-2"), lift = rgb(root, "--lift"), accent = rgb(root, "--accent");
  let W = 0, H = 0, dpr = 1, phone = false, rnd = Math.random;
  let T = 0;                 // the strip under the hero's edge where the ground is mirrored (styles/home.css gives the canvas the room)
  let boxL = 0, boxR = 0;    // the question box's sides, with a little air: the soil banks up outside them and dips between
  // The goal box's row (field and button) and the line that answers it: half its outline, from the middle of its
  // underside round one end and up, a few pixels outside it; the other half is this mirrored about the middle.
  let row: (Box & { r: number }) | null = null, hug: number[][] = [], turnAt = 0; // turnAt: the point where the line rounds the end
  const glow = { on: false, u: 0 }; // u: 0..1 along the line's growth (in 700 ms) and retreat (in 400 ms)
  let words: Box[] = [], lines: { x: number; y: number; w: number; h: number; fill: CanvasGradient }[] = [], dots: number[][] = [];
  let homes: Home[] = [], fields: Field[] = [], tunnels: Tunnel[] = [], glyphs: Glyph[] = [], motes: Mote[] = [];
  let clock = 0, beat = 0, soilClock = 0, nextDig = 300, nextGlyph = 700, wantGlyphs = 4, laid = "", nextLook = 1500;
  const point = { x: 0, y: 0, tx: 0, ty: 0, on: false, heat: 0 };
  let taken = new Set<number>(); // lattice nodes already under a tunnel: a new one may share a stretch, like roots off one trunk, but must then go its own way

  // A clearing: nothing shows in the middle of the hero, where the words are. A phone shows the grid along the top only.
  const mask = (x: number, y: number) => phone ? clamp01(1 - y / 120) : clamp01((Math.hypot((x - W * .5) / (W * .46), (y - H * .46) / (H * .62)) - .72) / .28);
  const touches = (b: Box, x: number, y: number, w: number, h: number, pad: number) => b.x < x + w + pad && b.x + b.w > x - pad && b.y < y + h + pad && b.y + b.h > y - pad;
  // Is this box too near a word (within `pad`)?
  const hits = (x: number, y: number, w: number, h: number, pad: number) => words.some((b) => touches(b, x, y, w, h, pad));
  // Dust may fall anywhere that is clear of words. On a phone that is all the room there is, so the mask does not apply to it.
  const veil = (x: number, y: number) => (phone ? 1 : mask(x, y)) * ease(8, 44, nearest(words, x, y));
  const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)];

  // ── Soil along the bottom: a bank either side of the question box, a low dip beneath it ──
  const bank = (near: number) => .42 + .58 * ease(.1, .72, near) * (1 - .4 * ease(.82, 1, near)); // a mound that leans towards the box
  const crest = (f: Field, c: number) => { // how high the soil stands in a column, 0..1
    const x = f.x + (c + .5) * CW, inner = bank(1);
    let shape: number;
    if (x < boxL) shape = bank(x / boxL);
    else if (x > boxR) shape = bank(1 - (x - boxR) / Math.max(1, W - boxR));
    else { // between the banks the ground falls away and sags towards the middle
      const d = Math.min(x - boxL, boxR - x), half = Math.max(1, (boxR - boxL) / 2);
      shape = inner + (.3 - inner) * ease(0, 130, d) - .13 * ease(90, half, d);
    }
    return shape * (.8 + .4 * noise(c * .14 + f.seed, soilClock * .05));
  };
  const soilTop = (x: number) => { // the highest the soil can reach at x, so nothing else is drawn into it
    for (const f of fields) if (x >= f.x && x < f.x + f.cols * CW) return f.y + f.rows * CH * (1 - Math.min(1, crest(f, Math.floor((x - f.x) / CW)) * 1.15)) - 8;
    return H + 8;
  };
  function soil() {
    for (const f of fields) for (let c = 0; c < f.cols; c++) {
      const top = crest(f, c), risen = Math.floor(soilClock * (.3 + .5 * hash(c, f.seed)) + hash(c, f.seed + 1) * 64); // each column rises a row at a time, at its own pace
      for (let r = 0; r < f.rows; r++) {
        const depth = 1 - (f.rows - r - .5) / f.rows / top, open = f.open[r * f.cols + c];
        if (depth <= 0 || !open) { f.sheet.put(c, r, 0, 0); continue; }
        // Packed at the bottom, thinning to single specks at the crest; heavier characters the deeper they sit.
        const grain = hash(c + f.seed, r + risen), kind = hash(c - f.seed, r + risen), packed = ease(0, .6, depth);
        const level = grain < (.07 + .85 * packed) * open ? Math.max(1, Math.min(14, 1 + Math.floor((depth * .8 + kind * .3) * 13))) : 0;
        f.sheet.put(c, r, level, .07 + .08 * packed);
      }
    }
  }

  // ── Tunnels: paths on the half-pitch lattice, always downwards, never through words, glyphs or each other ──
  const key = (a: number, b: number) => b * 1000 + a;
  const at = (a: number, b: number) => [a * HALF + .5, Math.min(b * HALF + .5, H)];
  const nodeFree = (a: number, b: number) => { const [x, y] = at(a, b); return a > 0 && x < W - 8 && mask(x, y) >= .38 && !hits(x, y, 0, 0, AIR); };
  // A step off the grid lines runs through the middle of a cell. It may not if a drawing lives there.
  const cellOf = (a: number, b: number, a1: number, b1: number) => a === a1 ? (a % 2 ? Math.floor(b / 2) * 100 + (a - 1) / 2 : -1) : (b % 2 ? ((b - 1) / 2) * 100 + Math.floor(Math.min(a, a1) / 2) : -1);
  const stepFree = (a: number, b: number, a1: number, b1: number) => {
    const [x, y] = at(a, b), [x1, y1] = at(a1, b1);
    return nodeFree(a1, b1) && !hits(Math.min(x, x1), Math.min(y, y1), Math.abs(x1 - x), Math.abs(y1 - y), AIR) && !glyphs.some((g) => g.home.id === cellOf(a, b, a1, b1));
  };
  function walk(a: number) {
    const path = [[a, 0]];
    let b = 0, side = 0, run = 0, straight = 0;
    while (path.length < 64 && b * HALF < H) {
      const down = stepFree(a, b, a, b + 1);
      let go: number | null = null; // 0 is down, ±1 sideways
      if (run) go = down && (run > 1 || rnd() < .55 || !stepFree(a, b, a + side, b)) ? 0 : stepFree(a, b, a + side, b) && run < 3 ? side : down ? 0 : null;
      else {
        // Long straight runs with the odd turn read as roots; quick turns back and forth read as a circuit board.
        const sides = b > 0 && (straight > 2 || !down) && b * HALF < H - 64 ? [-1, 1].filter((d) => stepFree(a, b, a + d, b)) : [];
        const fresh = sides.filter((d) => !taken.has(key(a + d, b))), shared = taken.has(key(a, b + 1)); // on another tunnel's path, be keener to leave it
        const onward = (fresh.length ? fresh : sides).filter((d) => d !== -side || rnd() < .3); // seldom straight back the way it last came
        go = onward.length && rnd() < (!down ? 1 : shared && fresh.length ? .5 : a % 2 ? .3 : .14) ? pick(onward) : down ? 0 : null;
      }
      if (go === null) break;
      if (go) { a += go; side = go; run++; straight = 0; } else { b++; run = 0; straight++; }
      path.push([a, b]);
    }
    return path;
  }
  function shape(path: number[][]) { // lattice path → straight runs joined by quarter turns
    const corners = path.filter((p, i) => i === 0 || i === path.length - 1 || (path[i - 1][0] === p[0]) !== (path[i + 1][0] === p[0])).map(([a, b]) => at(a, b));
    corners[0][1] = 0;
    const parts: Part[] = [];
    let [x, y] = corners[0], len = 0;
    for (let i = 1; i < corners.length; i++) {
      const [cx, cy] = corners[i], dx = Math.sign(cx - x), dy = Math.sign(cy - y), last = i === corners.length - 1, cut = last ? 0 : BEND;
      const part: Part = { x0: x, y0: y, x1: cx - dx * cut, y1: cy - dy * cut, len: 0 };
      part.len = Math.abs(part.x1 - x) + Math.abs(part.y1 - y);
      if (!last) {
        const ox = Math.sign(corners[i + 1][0] - cx), oy = Math.sign(corners[i + 1][1] - cy), mx = part.x1 + ox * BEND, my = part.y1 + oy * BEND;
        const from = Math.atan2(part.y1 - my, part.x1 - mx), cross = dx * oy - dy * ox;
        part.turn = { cx: mx, cy: my, from, to: from + Math.sign(cross) * Math.PI / 2 };
        part.len += BEND * Math.PI / 2;
        x = cx + ox * BEND; y = cy + oy * BEND;
      }
      len += part.len;
      parts.push(part);
    }
    return { parts, len };
  }
  function dig(deep = 0): Tunnel | null { // `deep`: how far down the hero it must get, 0..1
    const starts: number[] = [];
    // Not from a mouth another tunnel has only just left; and lines are twice as likely as cell centres.
    for (let a = 1; a * HALF < W - 8; a++) if (nodeFree(a, 0) && stepFree(a, 0, a, 1) && !tunnels.some((t) => Math.abs(t.start - a) < 2 && t.dug < 320)) starts.push(a, ...(a % 2 ? [] : [a]));
    if (!starts.length) return null;
    // Keep the two sides in balance: start on the side with fewer tunnels when it has a way in.
    const left = (a: number) => a * HALF < W / 2, lean = tunnels.filter((t) => left(t.start)).length * 2 - tunnels.length;
    const from = lean ? starts.filter((a) => left(a) === lean < 0) : [], mouths = from.length ? from : starts;
    // Of a few tries, keep the one that goes deepest on the most ground of its own.
    let best: number[][] = [], bestScore = 0;
    for (let i = 0; i < 10; i++) {
      const p = walk(pick(mouths)), own = p.filter(([a, b]) => !taken.has(key(a, b))).length, score = p[p.length - 1][1] + own + rnd() * 3;
      if (p.length >= 4 && p[p.length - 1][1] * HALF >= deep * H && own >= Math.max(4, p.length * .45) && score > bestScore) { best = p; bestScore = score; }
    }
    if (!best.length) return null;
    const cells = best.slice(1).map((p, i) => cellOf(best[i][0], best[i][1], p[0], p[1])).filter((c) => c >= 0);
    for (const [a, b] of best) taken.add(key(a, b));
    return { ...shape(best), dug: 0, speed: 74 + rnd() * 44, alpha: .07 + rnd() * .04, fade: 0, nodes: best.map(([a, b]) => key(a, b)), cells, start: best[0][0] };
  }
  function trace(t: Tunnel) { // strokes the tunnel as far as it is dug and returns where its head is
    let left = t.dug, hx = 0, hy = 0;
    ctx.beginPath();
    ctx.moveTo(t.parts[0].x0, t.parts[0].y0);
    for (const p of t.parts) {
      const straight = p.len - (p.turn ? BEND * Math.PI / 2 : 0), f = Math.min(1, left / straight);
      hx = p.x0 + (p.x1 - p.x0) * f; hy = p.y0 + (p.y1 - p.y0) * f;
      ctx.lineTo(hx, hy);
      if ((left -= straight) <= 0) break;
      if (p.turn) {
        const g = Math.min(1, left / (BEND * Math.PI / 2)), angle = p.turn.from + (p.turn.to - p.turn.from) * g;
        ctx.arc(p.turn.cx, p.turn.cy, BEND, p.turn.from, angle, p.turn.to < p.turn.from);
        hx = p.turn.cx + BEND * Math.cos(angle); hy = p.turn.cy + BEND * Math.sin(angle);
        if ((left -= BEND * Math.PI / 2) <= 0) break;
      }
    }
    ctx.stroke();
    return [hx, hy];
  }

  // ── Glyphs: a drawing builds in a few steps, flashes once as it lands, rests, then clears ──
  const grow = (home: Home, done = false): Glyph => ({ home, ...sketch(clock, rnd, glyphs, done) });
  const homeFree = (h: Home) => !glyphs.some((g) => Math.abs(g.home.x - h.x) <= CELL && Math.abs(g.home.y - h.y) <= CELL) && !tunnels.some((t) => t.cells.includes(h.id));

  // Where the words are, as one string: if a late font or a new line moves them, the scene is laid out again.
  const layout = () => { const o = root.getBoundingClientRect(); return [...host.querySelectorAll("h1,p,a,button,label,form")].map((el) => { const r = el.getBoundingClientRect(); return `${Math.round(r.left - o.left)},${Math.round(r.top - o.top)},${Math.round(r.width)}`; }).join(" "); };
  function fit() {
    const w = root.clientWidth, full = root.clientHeight, h = Math.min(full, host.clientHeight || full);
    if (!w || !h) return false;
    if (w !== W) { tunnels = []; glyphs = []; motes = []; taken.clear(); } // a new width moves everything; a new height only adds room
    W = w; H = h; T = Math.max(0, full - h); dpr = pixelRatio(); phone = matchMedia(PHONE).matches;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round((H + T) * dpr);
    const o = root.getBoundingClientRect();
    words = wordBoxes(host, root);
    laid = layout();

    const faded = (x0: number, y0: number, x1: number, y1: number) => { // a hairline whose strength follows the mask along its length
      const g = ctx.createLinearGradient(x0, y0, x1, y1), n = Math.ceil((x1 - x0 + y1 - y0) / 20);
      for (let i = 0; i <= n; i++) g.addColorStop(i / n, `rgba(${hair},${mask(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n).toFixed(3)})`);
      return g;
    };
    lines = []; dots = [];
    // No hairline runs through a word: each line is drawn in pieces that stop 5 px short of any word it would cross.
    const pieces = (at: number, length: number, upright: boolean) => {
      const cuts = words.filter((b) => upright ? b.x - 5 <= at && at <= b.x + b.w + 5 : b.y - 5 <= at && at <= b.y + b.h + 5).map((b) => upright ? [b.y - 5, b.y + b.h + 5] : [b.x - 5, b.x + b.w + 5]).sort((p, q) => p[0] - q[0]);
      const fill = upright ? faded(at, 0, at, length) : faded(0, at, length, at);
      let from = 0;
      for (const [a, b] of [...cuts, [length, length]]) { if (a > from) lines.push(upright ? { x: at, y: from, w: 1, h: a - from, fill } : { x: from, y: at, w: a - from, h: 1, fill }); from = Math.max(from, b); }
    };
    for (let x = CELL; x < W; x += CELL) pieces(x, H, true); // none at 0: the rail is already there
    for (let y = 0; y < H; y += CELL) pieces(y, W, false);
    for (let x = CELL; x < W; x += CELL) for (let y = CELL; y < H; y += CELL) if (mask(x, y) > .02 && !hits(x, y, 1, 1, 5)) dots.push([x + .5, y + .5, mask(x, y)]);

    fields = [];
    const form = host.querySelector("form"), ask = (form?.parentElement ?? form)?.getBoundingClientRect();
    const bar = host.querySelector<HTMLElement>(".ask-row"), field = host.querySelector<HTMLElement>(".ask-box"), b = bar?.getBoundingClientRect();
    row = b ? { x: b.left - o.left, y: b.top - o.top, w: b.width, h: b.height, r: field ? parseFloat(getComputedStyle(field).borderTopLeftRadius) || 0 : 0 } : null;
    hug = row ? outline(row) : [];
    if (ask && !phone && font) { // no mono face in the tokens: no soil
      const rows = Math.round(Math.min(338, Math.max(182, H * .38)) / CH), cols = Math.floor(W / CW);
      boxL = ask.left - o.left - 22; boxR = ask.right - o.left + 22;
      if (cols >= 10) {
        const f: Field = { x: Math.floor((W - cols * CW) / 2), y: H - rows * CH, cols, rows, seed: 11, sheet: new Sheet(document.createElement("canvas"), ink, font), open: new Float32Array(cols * rows) };
        f.sheet.fit(cols * CW, rows * CH, dpr);
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) f.open[r * cols + c] = hits(f.x + c * CW, f.y + r * CH, CW, CH, 7) ? 0 : 1; // a clean plate around every word and marker
        fields.push(f);
      }
    }
    soil();

    homes = [];
    for (let cx = 0; (cx + 1) * CELL <= W + 1; cx++) for (let cy = 0; (cy + 1) * CELL <= H + 1; cy++) {
      const x = cx * CELL + 51, y = cy * CELL + 51, show = mask(x, y);
      if (show >= .42 && !hits(x - 26, y - 26, 52, 52, 12) && y + 34 < Math.min(soilTop(x - 26), soilTop(x + 26))) homes.push({ id: cy * 100 + cx, x, y, show });
    }
    glyphs = glyphs.filter((g) => homes.some((h) => h.id === g.home.id));
    wantGlyphs = Math.max(1, Math.min(4, Math.round(homes.length / 4)));
    return true;
  }

  /** Half the row's outline, HUG px outside it, as points about 1.5 px apart: from the middle of the underside along to
      the right end, round its corner (the row's own radius, widened by HUG) and up the end to where the top corner starts. */
  function outline(b: Box & { r: number }) {
    const R = b.r + HUG, right = b.x + b.w + HUG, bottom = b.y + b.h + HUG, top = b.y - HUG, mid = b.x + b.w / 2, out: number[][] = [];
    const along = (x0: number, y0: number, x1: number, y1: number) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.5)); for (let i = 0; i < n; i++) out.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]); };
    along(mid, bottom, right - R, bottom);
    turnAt = out.length;
    const turn = Math.max(2, Math.round(R * Math.PI / 2 / 1.5));
    for (let i = 0; i < turn; i++) { const a = Math.PI / 2 - (Math.PI / 2) * i / turn; out.push([right - R + R * Math.cos(a), bottom - R + R * Math.sin(a)]); }
    along(right, bottom - R, right, top + R);
    out.push([right, top + R]);
    return out;
  }

  function dust(fill: boolean) {
    const want = Math.min(42, Math.round(W * H / 26000));
    while (motes.length < want) {
      const m: Mote = { x: 0, y: 0, ch: pick(DUST), alpha: .09 + rnd() * .08, fall: 3 + rnd() * 5, phase: rnd() * 6.3, show: 0 };
      for (let i = 0; i < 16; i++) { m.x = rnd() * W; m.y = fill ? rnd() * H : -4; if ((phone || mask(m.x, Math.max(m.y, 24)) > .3) && m.y < soilTop(m.x)) break; }
      motes.push(m);
    }
    for (const m of motes) {
      m.y += m.fall / 12; m.x += Math.sin(m.phase + soilClock * .5) * .14;
      m.show = veil(m.x, m.y) * ease(soilTop(m.x), soilTop(m.x) - 26, m.y);
    }
    motes = motes.filter((m) => m.y < H + 6 && m.y < soilTop(m.x));
  }

  function step(dt: number) {
    clock += dt;
    if (clock >= nextLook) { nextLook = clock + 1500; if (layout() !== laid || pixelRatio() !== dpr) fit(); }
    for (const t of tunnels) if (t.dug < t.len) t.dug = Math.min(t.len, t.dug + t.speed * dt / 1000); else t.fade += dt / 1000;
    if (tunnels.some((t) => t.fade >= 1)) { tunnels = tunnels.filter((t) => t.fade < 1); taken = new Set(tunnels.flatMap((t) => t.nodes)); }
    if (clock >= nextDig && tunnels.length < (phone ? 1 : W < 900 ? 2 : 3)) { const t = dig(); if (t) tunnels.push(t); nextDig = clock + 800 + rnd() * 1800; }
    for (const g of glyphs) tend(g, clock, rnd);
    glyphs = glyphs.filter((g) => clock < g.end + 120);
    if (clock >= nextGlyph && glyphs.length < wantGlyphs) {
      const free = homes.filter(homeFree);
      if (free.length) glyphs.push(grow(pick(free)));
      wantGlyphs = Math.max(1, Math.min(5, Math.round(homes.length / 4) + Math.floor(rnd() * 2)));
      nextGlyph = clock + 500 + rnd() * 1500;
    }
    for (beat += dt; beat >= 1000 / 12; beat -= 1000 / 12) { soilClock += 1 / 12; soil(); dust(false); }
    point.heat += ((point.on ? 1 : 0) - point.heat) * Math.min(1, dt / 180);
    if (point.heat < .02 && point.on) { point.x = point.tx; point.y = point.ty; }
    point.x += (point.tx - point.x) * Math.min(1, dt / 110); point.y += (point.ty - point.y) * Math.min(1, dt / 110);
    glow.u = clamp01(glow.u + (glow.on ? dt / 700 : -dt / 400));
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H + T);
    // Cells near the pointer lift a little: a lighter face and firmer edges.
    const near: number[][] = [];
    if (point.heat > .02) for (let x = Math.floor((point.x - 200) / CELL) * CELL; x < point.x + 200; x += CELL) for (let y = Math.floor((point.y - 200) / CELL) * CELL; y < point.y + 200; y += CELL) {
      const lift = point.heat * ease(200, 50, Math.hypot(x + 51 - point.x, y + 51 - point.y)) * mask(x + 51, y + 51);
      if (lift > .02) near.push([x, y, lift]);
    }
    for (const [x, y, up] of near) { ctx.fillStyle = `rgba(${lift},${(up * .9).toFixed(3)})`; ctx.fillRect(x + 1, y + 1, CELL - 1, CELL - 1); }
    for (const l of lines) { ctx.fillStyle = l.fill; ctx.fillRect(l.x, l.y, l.w, l.h); }
    ctx.lineWidth = 1;
    for (const [x, y, up] of near) { ctx.strokeStyle = `rgba(${strong},${(up * .6).toFixed(3)})`; ctx.strokeRect(x + .5, y + .5, CELL, CELL); }
    ctx.fillStyle = `rgb(${strong})`;
    for (const [x, y, show] of dots) { ctx.globalAlpha = show; ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;

    ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const t of tunnels) {
      const left = 1 - t.fade;
      ctx.strokeStyle = `rgba(${ink},${(t.alpha * left).toFixed(3)})`;
      const [hx, hy] = trace(t);
      ctx.fillStyle = `rgba(${ink},${(.5 * left * Math.max(.35, mask(hx, hy))).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(hx, hy, 1.6, 0, 7); ctx.fill();
    }

    for (const g of glyphs) paintDrawing(ctx, g, clock, g.home.x, g.home.y, g.home.show, strong, ink);

    for (const f of fields) ctx.drawImage(f.sheet.canvas, f.x, f.y, f.cols * CW, f.rows * CH);
    // The goal box's answer: one thin orange line out from under the middle of the row, along its underside both ways
    // and up its two ends, strongest at the middle and gone by the top corners. The soil straight beneath the row
    // brightens a little as far as the line has run.
    const grown = SETTLE(glow.u);
    if (row && hug.length > 1 && grown > .002) {
      const mid = row.x + row.w / 2, n = Math.max(2, Math.round(grown * hug.length)), spread = Math.min(1, grown * hug.length * 1.5 / (row.w / 2)) * (row.w / 2 + HUG);
      for (const f of fields) {
        const x0 = Math.max(f.x, mid - spread), x1 = Math.min(f.x + f.cols * CW, mid + spread);
        if (x1 <= x0) continue;
        ctx.globalAlpha = .5 * grown;
        ctx.drawImage(f.sheet.canvas, (x0 - f.x) * dpr, 0, (x1 - x0) * dpr, f.sheet.canvas.height, x0, f.y, x1 - x0, f.rows * CH);
      }
      ctx.globalAlpha = 1; ctx.lineWidth = 1.5; ctx.lineCap = "butt";
      for (const side of [1, -1]) for (let i = 1; i < n; i++) {
        // Full under the middle, a little over half by the end it rounds, then to nothing up the end; soft at the growing tip.
        const fade = (i < turnAt ? 1 - .45 * i / turnAt : .55 * Math.pow(1 - (i - turnAt) / (hug.length - turnAt), 1.3)) * Math.min(1, (n - i) / 14);
        if (fade < .01) continue;
        ctx.strokeStyle = `rgba(${accent},${(.85 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(mid + side * (hug[i - 1][0] - mid), hug[i - 1][1]);
        ctx.lineTo(mid + side * (hug[i][0] - mid), hug[i][1]);
        ctx.stroke();
      }
    }
    ctx.font = font; ctx.textAlign = "center"; ctx.fillStyle = `rgb(${ink})`;
    if (font) for (const m of motes) if (m.show > .03) { ctx.globalAlpha = m.alpha * m.show; ctx.fillText(m.ch, Math.round(m.x), Math.round(m.y)); }
    ctx.globalAlpha = 1;

    // Under the hero's edge the ground is mirrored, like a bank in still water, and fades out as it goes down.
    if (T > 0) {
      ctx.save();
      ctx.globalAlpha = MIRROR.alpha;
      ctx.translate(0, 2 * H); ctx.scale(1, -1);
      ctx.drawImage(canvas, 0, Math.round((H - T) * dpr), canvas.width, Math.round(T * dpr), 0, H - T, W, T);
      ctx.restore();
      const fade = ctx.createLinearGradient(0, H, 0, H + T);
      fade.addColorStop(0, `rgba(${ink},0)`); fade.addColorStop(MIRROR.at, `rgba(${ink},${MIRROR.gone})`); fade.addColorStop(1, `rgba(${ink},1)`);
      ctx.globalCompositeOperation = "destination-out"; ctx.fillStyle = fade; ctx.fillRect(0, H, W, T);
      ctx.globalCompositeOperation = "source-over";
    }
  }

  return {
    fit, step, draw,
    /** Where the pointer is, in the canvas's own pixels, or nothing once it leaves. */
    aim(x?: number, y?: number) { point.on = x !== undefined; if (x !== undefined && y !== undefined) { point.tx = x; point.ty = y; } },
    /** Whether the goal box is under the pointer or holds the caret. `now`: no growth, the line is simply there or not. */
    glow(on: boolean, now = false) { glow.on = on; if (now) glow.u = on ? 1 : 0; },
    /** The first living frame: one tunnel part dug and one drawing up, so the page is never bare while it warms. */
    warm() {
      if (tunnels.length || glyphs.length) return;
      const t = dig(); if (t) { t.dug = t.len * (.25 + rnd() * .3); tunnels.push(t); }
      const free = homes.filter(homeFree); if (free.length) glyphs.push(grow(pick(free), true));
      dust(true);
    },
    /** One finished frame for visitors who asked for no motion: the same on every visit. */
    still() {
      rnd = seeded(7); tunnels = []; glyphs = []; motes = []; taken.clear(); clock = 0; soilClock = 0;
      nextDig = 300; nextGlyph = 700; nextLook = 1500; // the clock starts again, so do the waits counted on it
      for (let i = 0; i < 3; i++) { const t = dig(.5); if (t) { t.dug = t.len; tunnels.push(t); } } // only tunnels that got somewhere: a stub looks unfinished when nothing moves
      for (let i = 0; i < 3; i++) { const free = homes.filter(homeFree); if (free.length) glyphs.push(grow(pick(free), true)); }
      soil(); dust(true); draw();
      rnd = Math.random;
    },
  };
}

/** The hero's living background. It fills its parent, which must be positioned and hold the words it keeps clear of.
 *  Draws nothing until the page is live (the build's drawing has an empty canvas), then moves only on screen, in a
 *  visible tab and when motion is allowed; under reduced motion it draws one still frame, the same on every visit. */
export function Burrow() {
  const canvas = useRef<HTMLCanvasElement>(null), made = useRef<ReturnType<typeof scene> | null>(null);
  const [root, seen] = useInView<HTMLDivElement>();
  const reduced = usePrefersReducedMotion(), awake = useAwake();
  const live = seen && awake && !reduced;
  useLayoutEffect(() => {
    // The setting is read here as well as through the hook, so a visitor who asked for no motion never sees a frame of it.
    const s = made.current = scene(root.current!, canvas.current!), calm = matchMedia("(prefers-reduced-motion: reduce)");
    const fit = () => { if (s.fit()) calm.matches ? s.still() : s.draw(); };
    const sizes = new ResizeObserver(fit); // also runs once now, before the first paint
    sizes.observe(root.current!);
    document.fonts?.addEventListener?.("loadingdone", fit); // the words move when the fonts arrive
    return () => { sizes.disconnect(); document.fonts?.removeEventListener?.("loadingdone", fit); };
  }, []);
  useEffect(() => { if (reduced && made.current?.fit()) made.current.still(); }, [reduced]);
  // Under reduced motion the line does not grow: while the box holds the caret it is simply there, in the still frame.
  useEffect(() => {
    const s = made.current;
    if (!reduced || !s) return;
    const host = root.current!.parentElement!, form = host.querySelector("form");
    const focus = () => { s.glow(!!form && form.contains(document.activeElement), true); if (s.fit()) s.still(); };
    host.addEventListener("focusin", focus); host.addEventListener("focusout", focus);
    return () => { host.removeEventListener("focusin", focus); host.removeEventListener("focusout", focus); };
  }, [reduced]);
  useEffect(() => {
    const s = made.current;
    if (!live || !s) return;
    s.warm();
    const stop = every(FPS, (dt) => { s.step(dt); s.draw(); });
    // The pointer only matters where there is one: no listeners on touch screens.
    const host = root.current!.parentElement!, fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
    // The goal box answers the pointer and the caret: one thin orange line slips out from under it.
    const form = host.querySelector("form");
    let over = false, held = !!form && form.contains(document.activeElement);
    const lit = () => s.glow(over || held);
    const move = (e: PointerEvent) => { const o = root.current!.getBoundingClientRect(); s.aim(e.clientX - o.left, e.clientY - o.top); over = !!form && e.target instanceof Node && form.contains(e.target); lit(); };
    const leave = () => { s.aim(); over = false; lit(); };
    const focus = () => { held = !!form && form.contains(document.activeElement); lit(); };
    lit();
    if (fine) { host.addEventListener("pointermove", move, { passive: true }); host.addEventListener("pointerleave", leave); }
    host.addEventListener("focusin", focus); host.addEventListener("focusout", focus);
    return () => { stop(); s.glow(false); host.removeEventListener("pointermove", move); host.removeEventListener("pointerleave", leave); host.removeEventListener("focusin", focus); host.removeEventListener("focusout", focus); };
  }, [live]);
  return <div className="mo-burrow" ref={root} data-live={live} aria-hidden="true"><canvas ref={canvas} /></div>;
}
