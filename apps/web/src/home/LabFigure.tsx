// The lab figure: a shaft of time down to its vanishing point (lab-scene.ts draws it; reviews/figure-spec is its
// spec). The build draws the still `scene(STILL)` as inline SVG, so the figure is whole before any script runs. On the
// client a canvas draws the same primitives at the figure's real size and takes the still's place: once under reduced
// motion, and at 30 frames a second otherwise, while the figure is on screen and the tab is in front, starting from
// the still's moment so nothing jumps. `onBeat` reports which statement the figure is acting out; it stays null under
// reduced motion and until the first boundary after the clock starts.
import { useEffect, useRef, useState } from "react";
import { every, rgb } from "../motion/Drift";
import { useAwake, useInView, usePrefersReducedMotion } from "../lib/hooks";
import { STILL, VIEW_H, VIEW_W, phaseOf, scene, type Ink, type Prim } from "./lab-scene";

type Beat = 0 | 1 | 2 | null;
const r1 = (n: number) => Math.round(n * 10) / 10;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

export function LabFigure({ label, onBeat }: { label: string; onBeat?: (beat: Beat) => void }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const awake = useAwake();
  const reduced = usePrefersReducedMotion();
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const clock = useRef(STILL);
  const [drawn, setDrawn] = useState(false);
  const live = seen && awake && !reduced;
  const beatRef = useRef<Beat>(null);
  const started = useRef(false);
  const frozen = useRef(false);
  const report = useRef(onBeat);
  report.current = onBeat;

  useEffect(() => {
    const host = ref.current, el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!host || !el || !ctx) return;
    const ink: Record<Ink | "muted", string> = { bg: rgb(host, "--bg"), text: rgb(host, "--text"), accent: rgb(host, "--accent"), muted: rgb(host, "--muted") };
    const mono = getComputedStyle(host).getPropertyValue("--font-mono").trim();
    let width = 0, dpr = 1;

    const fit = () => {
      width = host.clientWidth;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.round(width * dpr);
      el.height = Math.round(((width * VIEW_H) / VIEW_W) * dpr);
    };
    const draw = () => {
      if (!width) return;
      const scale = width / VIEW_W, frame = scene(clock.current, scale);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgb(${ink.bg})`;
      ctx.fillRect(0, 0, el.width, el.height);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      paint(ctx, frame.prims, ink, scale, mono);
      // The page lights a statement only once the running figure has crossed its first boundary.
      let beat: Beat = null;
      if (!reduced) {
        if (frame.phase !== phaseOf(STILL)) started.current = true;
        beat = started.current ? frame.phase : null;
      }
      if (beat !== beatRef.current) { beatRef.current = beat; report.current?.(beat); }
    };

    fit();
    draw();
    setDrawn(true);
    // Development only (stripped from the build): reviews pause the figure at a chosen moment to capture it.
    if (import.meta.env.DEV) (window as unknown as { __labAt?: (t: number) => void }).__labAt = (t: number) => { frozen.current = true; clock.current = t; draw(); };
    const resize = new ResizeObserver(() => { if (host.clientWidth !== width) { fit(); draw(); } });
    resize.observe(host);
    // The label's face may arrive after the first frame; draw again when it has.
    document.fonts?.ready.then(draw);
    const stop = live ? every(30, (dt) => { if (frozen.current) return; clock.current += dt / 1000; draw(); }) : undefined;
    return () => { stop?.(); resize.disconnect(); };
  }, [live, reduced, ref]);

  useEffect(() => { if (reduced && beatRef.current !== null) { beatRef.current = null; report.current?.(null); } }, [reduced]);

  return (
    <div ref={ref} className="lab-fig" role="img" aria-label={label} data-live={live} data-drawn={drawn || undefined}>
      <svg className="lab-still" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} aria-hidden="true" focusable="false">
        {scene(STILL).prims.map(svgPrim)}
      </svg>
      <canvas ref={canvas} className="lab-canvas" aria-hidden="true" />
    </div>
  );
}

/** Draws the primitives on a canvas already scaled to figure units; strokes are css px, as in the SVG. */
function paint(ctx: CanvasRenderingContext2D, prims: Prim[], ink: Record<Ink | "muted", string>, scale: number, mono: string) {
  const css = (w: number) => w / scale;
  const colour = (i: Ink, a = 1) => `rgba(${ink[i]},${a})`;
  for (const p of prims) {
    if (p.k === "ring") {
      ctx.beginPath();
      ctx.ellipse(p.cx, p.cy, p.rx, p.ry, 0, p.front ? 0 : Math.PI, p.front ? Math.PI : 2 * Math.PI);
      ctx.strokeStyle = colour("text", p.o); ctx.lineWidth = css(p.w); ctx.lineCap = "butt";
      ctx.stroke();
    } else if (p.k === "line") {
      ctx.beginPath(); ctx.moveTo(p.x1, p.y1); ctx.lineTo(p.x2, p.y2);
      ctx.strokeStyle = colour("text", p.o); ctx.lineWidth = css(p.w); ctx.lineCap = "butt";
      ctx.stroke();
    } else if (p.k === "poly") {
      ctx.beginPath(); ctx.moveTo(p.pts[0], p.pts[1]);
      for (let i = 2; i < p.pts.length; i += 2) ctx.lineTo(p.pts[i], p.pts[i + 1]);
      ctx.strokeStyle = colour(p.ink, p.o); ctx.lineWidth = css(p.w);
      ctx.lineCap = p.round ? "round" : "butt"; ctx.lineJoin = p.round ? "round" : "miter";
      ctx.stroke();
    } else if (p.k === "dot") {
      ctx.beginPath(); ctx.arc(p.cx, p.cy, p.r, 0, 2 * Math.PI);
      const stroke = () => { if (p.stroke && p.w) { ctx.strokeStyle = colour(p.stroke, p.so ?? 1); ctx.lineWidth = css(p.w); ctx.stroke(); } };
      if (p.under) stroke();
      if (p.fill) { ctx.fillStyle = colour(p.fill, p.fo ?? 1); ctx.fill(); }
      if (!p.under) stroke();
    } else if (mono) {
      ctx.font = `400 13px ${mono}`; ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
      ctx.fillStyle = `rgb(${ink.muted})`; ctx.fillText(p.text, p.x, p.y);
    }
  }
}

const FILL: Record<Ink, string> = { bg: "lf-fb", text: "lf-ft", accent: "lf-fa" };
const STROKE: Record<Ink, string> = { bg: "lf-sb", text: "lf-st", accent: "lf-sa" };

/** One primitive as SVG, for the still the build draws (strokes stay css px: non-scaling, in home.css). */
function svgPrim(p: Prim, i: number) {
  switch (p.k) {
    case "ring":
      return <path key={i} className="lf-st" d={`M${r1(p.cx - p.rx)} ${r1(p.cy)}A${r1(p.rx)} ${r1(p.ry)} 0 0 ${p.front ? 0 : 1} ${r1(p.cx + p.rx)} ${r1(p.cy)}`} strokeOpacity={r3(p.o)} strokeWidth={r3(p.w)} />;
    case "line":
      return <line key={i} className="lf-st" x1={r1(p.x1)} y1={r1(p.y1)} x2={r1(p.x2)} y2={r1(p.y2)} strokeOpacity={r3(p.o)} strokeWidth={r3(p.w)} />;
    case "poly": {
      let d = `M${r1(p.pts[0])} ${r1(p.pts[1])}`;
      for (let j = 2; j < p.pts.length; j += 2) d += `L${r1(p.pts[j])} ${r1(p.pts[j + 1])}`;
      return <path key={i} className={`${STROKE[p.ink]}${p.round ? " lf-round" : ""}`} d={d} strokeOpacity={r3(p.o)} strokeWidth={r3(p.w)} />;
    }
    case "dot":
      return (
        <circle key={i} className={`${p.fill ? FILL[p.fill] : "lf-fn"}${p.stroke ? ` ${STROKE[p.stroke]}` : ""}`} cx={r1(p.cx)} cy={r1(p.cy)} r={Math.round(p.r * 100) / 100}
          fillOpacity={p.fill && p.fo !== undefined && p.fo < 1 ? r3(p.fo) : undefined} strokeOpacity={p.stroke && (p.so ?? 1) < 1 ? r3(p.so ?? 1) : undefined}
          strokeWidth={p.stroke && p.w ? r3(p.w) : undefined} paintOrder={p.under ? "stroke" : undefined} />
      );
    case "label":
      return <text key={i} className="lab-you-label" x={p.x} y={p.y} textAnchor="end">{p.text}</text>;
  }
}
