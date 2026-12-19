// The lab figure's canvas renderer: a port of the art director's render.js. The only place a colour token becomes a
// colour; the colours themselves are read from the CSS tokens at run time (see LabFigure.tsx), never written here.
import { H, W, type Ink, type Prim } from "./scene.ts";

/** Each ink as "r,g,b", read from its token. */
export type Palette = Record<Ink, string>;

/** Draws a frame. `ctx` is already scaled so one unit is one css px of the 560-wide figure. `mono` is the label's
    font family (the mono token); empty, the label is not drawn. */
export function drawPrims(ctx: CanvasRenderingContext2D, prims: Prim[], pal: Palette, mono: string) {
  const col = (c: Ink, a: number) => `rgba(${pal[c]},${Math.max(0, Math.min(1, a))})`;
  ctx.fillStyle = `rgb(${pal.bg})`; ctx.fillRect(0, 0, W, H);
  ctx.lineJoin = "round";
  for (const p of prims) {
    if (p.k === "line") {
      if (p.a <= 0.003 || p.pts.length < 2) continue;
      ctx.beginPath(); ctx.moveTo(p.pts[0][0], p.pts[0][1]);
      for (let i = 1; i < p.pts.length; i++) ctx.lineTo(p.pts[i][0], p.pts[i][1]);
      if (p.knock > 0) { ctx.lineCap = "butt"; ctx.strokeStyle = `rgb(${pal.bg})`; ctx.lineWidth = p.w + p.knock; ctx.stroke(); }
      ctx.lineCap = "round"; ctx.strokeStyle = col(p.c, p.a); ctx.lineWidth = p.w; ctx.stroke();
    } else if (p.k === "dot") {
      if (p.a <= 0.003) continue;
      if (p.knock > 0) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r + p.knock, 0, Math.PI * 2); ctx.fillStyle = col("bg", p.a); ctx.fill(); }
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fillStyle = col(p.c, p.a); ctx.fill();
    } else if (p.k === "ring") {
      if (p.a <= 0.003) continue;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      if (p.fill === "bg") { ctx.fillStyle = `rgb(${pal.bg})`; ctx.fill(); }
      ctx.strokeStyle = col(p.c, p.a); ctx.lineWidth = p.w; ctx.stroke();
    } else if (p.k === "text" && mono) {
      ctx.font = `${p.s}px ${mono}`;
      ctx.fillStyle = col(p.c, p.a); ctx.textAlign = p.align || "left"; ctx.textBaseline = "alphabetic";
      ctx.fillText(p.str, p.x, p.y);
    }
  }
}
