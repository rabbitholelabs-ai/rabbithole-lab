// The lab figure: from your agent a search grows; most branches end, one finds the answer and it returns to your agent
// (lab/scene.ts draws it; reviews/figure-spec/fractal is its spec). The build draws one fixed run's hold (STILL_RUN:
// Delta, curated seed 4, at run.tStill) as inline SVG, so the figure is whole before any script runs; reduced motion
// keeps that still. On the client a canvas draws the same primitives at the figure's real size and takes the still's
// place. With motion allowed it plays on from the still's moment, then a new form after each clear: the six forms
// come in a shuffled order, never the same twice running, each with a curated seed that changes from visit to visit;
// the next run is planned while the current one plays, once, from its known accepted attempt (planCurated). It runs
// only while on screen and the tab is in front, and resumes where it stopped. `onBeat` reports which statement the run is acting out (explore, narrow, return); null
// under reduced motion. Nothing a visitor can reach shows a control, a form name, a seed or a timer: the review hooks
// (`window.__lab`, the `data-form` attribute) exist in development builds only.
import { useEffect, useRef, useState } from "react";
import { every, rgb } from "../motion/Drift";
import { useAwake, useInView, usePrefersReducedMotion } from "../lib/hooks";
import { drawPrims, type Palette } from "./lab/render";
import { CURATED, FORMS, H, STILL_RUN, W, planCurated, sceneAt, type Prim, type Run } from "./lab/scene";

type Beat = 0 | 1 | 2 | null;
const r1 = (n: number) => Math.round(n * 10) / 10;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

let stillRun: Run | null = null;
/** The fixed run the still is drawn from, planned once (on the server at build time, and once in the browser). */
function theStillRun(): Run {
  return (stillRun ??= planCurated(STILL_RUN.form, STILL_RUN.seed) as Run);
}

/** The next form from a shuffled bag of all six, never the one just shown. */
function makeBag(rand: () => number) {
  let bag: number[] = [];
  return (last: number) => {
    if (!bag.length) {
      bag = FORMS.map((_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag[0] === last) bag.push(bag.shift()!);
    }
    return bag.shift()!;
  };
}

/** This visit's number (it moves every form to another of its curated seeds from one visit to the next). */
function visitNumber() {
  try {
    const n = (Number(localStorage.getItem("rh-lab-visit")) || 0) + 1;
    localStorage.setItem("rh-lab-visit", String(n));
    return n;
  } catch {
    return Math.floor(Math.random() * 12);
  }
}

const idle = (fn: () => void) => {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 2000 }); else setTimeout(fn, 0);
};

export function LabFigure({ label, onBeat }: { label: string; onBeat?: (beat: Beat) => void }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const awake = useAwake();
  const reduced = usePrefersReducedMotion();
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [drawn, setDrawn] = useState(false);
  const [formName, setFormName] = useState<string | undefined>(undefined);
  const live = seen && awake && !reduced;
  // The run playing and its clock survive pauses: the figure resumes where it stopped.
  const play = useRef<{ run: Run; t: number; next: Run | null; pick: ((last: number) => number) | null; shown: number[]; visit: number; frozen: boolean } | null>(null);
  const beatRef = useRef<Beat>(null);
  const report = useRef(onBeat);
  report.current = onBeat;

  useEffect(() => {
    const host = ref.current, el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!host || !el || !ctx) return;
    const pal: Palette = { bg: rgb(host, "--bg"), text: rgb(host, "--text"), muted: rgb(host, "--muted"), accent: rgb(host, "--accent"), "line-1": rgb(host, "--line-1") };
    const mono = getComputedStyle(host).getPropertyValue("--font-mono").trim();
    if (!play.current) { const run = theStillRun(); play.current = { run, t: run.tStill, next: null, pick: null, shown: [], visit: 0, frozen: false }; }
    const st = play.current;
    let width = 0, dpr = 1;

    const fit = () => {
      width = host.clientWidth;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.round(width * dpr);
      el.height = Math.round(((width * H) / W) * dpr);
    };
    const draw = () => {
      if (!width) return;
      const scale = width / W, frame = sceneAt(st.run, st.t, { w: width });
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      drawPrims(ctx, frame.prims, pal, mono);
      const beat: Beat = reduced ? null : frame.phase;
      if (beat !== beatRef.current) { beatRef.current = beat; report.current?.(beat); }
    };
    // The next run: the next form from the bag, with a curated seed for this visit; planned when the page is idle.
    const seedFor = (fi: number) => { const c = CURATED[fi], times = st.shown.filter((f) => f === fi).length; return c[(st.visit * 7 + fi * 3 + times) % c.length]; };
    const planNext = () => {
      if (st.next || !st.pick) return;
      const fi = st.pick(st.run.form);
      st.next = planCurated(fi, seedFor(fi));
    };
    const advance = () => {
      if (!st.pick) { st.visit = visitNumber(); st.pick = makeBag(Math.random); }
      planNext();
      st.run = st.next ?? theStillRun(); st.next = null; st.t = 0; st.shown.push(st.run.form);
      setFormName(st.run.name);
      idle(planNext);
    };

    fit();
    draw();
    setDrawn(true);
    setFormName(st.run.name);
    const resize = new ResizeObserver(() => { if (host.clientWidth !== width) { fit(); draw(); } });
    resize.observe(host);
    document.fonts?.ready.then(draw);
    if (live && !st.pick) idle(() => { if (!st.pick) { st.visit = visitNumber(); st.pick = makeBag(Math.random); planNext(); } });
    // Development only (stripped from the build): reviews hold a chosen form, seed and moment to capture it.
    if (import.meta.env.DEV) {
      (window as unknown as { __lab?: object }).__lab = {
        set(form: number, seed: number) { const run = planCurated(form, seed); if (run) { st.run = run; st.t = 0; st.next = null; setFormName(run.name); draw(); } return run; },
        seek(t: number) { st.frozen = true; st.t = t; draw(); return st.run; },
        play() { st.frozen = false; },
        get run() { return st.run; },
        get t() { return st.t; },
      };
    }
    const stop = live ? every(60, (dt) => {
      if (st.frozen) return;
      st.t += dt / 1000;
      if (st.t >= st.run.runLen) advance();
      draw();
    }) : undefined;
    return () => { stop?.(); resize.disconnect(); };
  }, [live, reduced, ref]);

  useEffect(() => { if (reduced && beatRef.current !== null) { beatRef.current = null; report.current?.(null); } }, [reduced]);

  const still = theStillRun();
  // In development only: the form on show, for review. The build drops the whole object, key and all.
  const review = import.meta.env.DEV ? { "data-form": formName ?? still.name } : null;
  return (
    <div ref={ref} className="lab-fig" role="img" aria-label={label} data-live={live} data-drawn={drawn || undefined} {...review}>
      <svg className="lab-still" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
        {sceneAt(still, still.tStill, { w: W }).prims.map(svgPrim)}
      </svg>
      <canvas ref={canvas} className="lab-canvas" aria-hidden="true" />
    </div>
  );
}

const FILL: Record<string, string> = { bg: "lf-fb", text: "lf-ft", accent: "lf-fa", muted: "lf-fm", "line-1": "lf-f1" };
const STROKE: Record<string, string> = { bg: "lf-sb", text: "lf-st", accent: "lf-sa", muted: "lf-sm", "line-1": "lf-s1" };
const pathOf = (pts: number[][]) => pts.map((p, i) => `${i ? "L" : "M"}${r1(p[0])} ${r1(p[1])}`).join("");

/** One primitive as SVG, drawn by the same rules as the canvas renderer (lab/render.ts). */
function svgPrim(p: Prim, i: number) {
  if (p.k === "line") {
    if (p.a <= 0.003 || p.pts.length < 2) return null;
    const d = pathOf(p.pts);
    return (
      <g key={i}>
        {p.knock > 0 && <path className="lf-sb lf-knock" d={d} strokeWidth={r3(p.w + p.knock)} />}
        <path className={`${STROKE[p.c]} lf-line`} d={d} strokeWidth={r3(p.w)} strokeOpacity={p.a < 1 ? r3(p.a) : undefined} />
      </g>
    );
  }
  if (p.k === "dot") {
    if (p.a <= 0.003) return null;
    return (
      <g key={i}>
        {p.knock > 0 && <circle className="lf-fb" cx={r1(p.x)} cy={r1(p.y)} r={r3(p.r + p.knock)} fillOpacity={p.a < 1 ? r3(p.a) : undefined} />}
        <circle className={FILL[p.c]} cx={r1(p.x)} cy={r1(p.y)} r={r3(p.r)} fillOpacity={p.a < 1 ? r3(p.a) : undefined} />
      </g>
    );
  }
  if (p.k === "ring") {
    if (p.a <= 0.003) return null;
    return <circle key={i} className={`${p.fill === "bg" ? "lf-fb" : "lf-fn"} ${STROKE[p.c]}`} cx={r1(p.x)} cy={r1(p.y)} r={r3(p.r)} strokeWidth={r3(p.w)} strokeOpacity={p.a < 1 ? r3(p.a) : undefined} />;
  }
  return <text key={i} className="lab-you-label" x={p.x} y={p.y} textAnchor="end">{p.str}</text>;
}
