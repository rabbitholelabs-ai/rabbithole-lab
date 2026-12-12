// Section 8 and the footer: the closing statement, the question box again, the visitor's digs, and the bottom of the burrow.
import { type ReactNode, type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { API_BASE as DOCS_API_BASE } from "../api";
import { Icon } from "../brand/icons";
import { EARWORM_EXAMPLE_URL } from "../example-route";
import { Rabbit } from "../Rabbit";
import { Ask } from "./Ask";
import { COPY } from "./copy";
import { LiveStrata } from "./motion/LiveStrata";
import { DepthLabel, Head, Section, useInView, usePrefersReducedMotion } from "./primitives";
import { SPECIMENS } from "./specimens";
import { count } from "./story";
import "./closing.css";

// Lines the shared copy file does not have yet.
const LOCAL_COPY = {
  agentLine: "Are you an agent?",
  agentLink: "Read the API description",
  newTab: " (opens in a new tab)",
  corners: ["Generate", "Strike down", "Launch", "Your name"], // the three verbs, in their fixed order, then what the visitor leaves with
  restOne: "{n} idea was struck down",
  restMany: "{n} ideas were struck down",
  restSoft: "in the digs on this page. They rest down here.",
  status: "API v1 · alpha",
  bedrock: "Bedrock",
  footerNav: "Footer",
};
const OPENAPI = `${DOCS_API_BASE}/openapi.json`;

// Require a destination at compile time for every link in the shared copy.
type FooterLink = (typeof COPY.footer.columns)[number]["links"][number];
const TARGETS: Record<FooterLink, { href: string; out?: boolean }> = {
  "How a dig works": { href: "#how" }, "The notebook": { href: "#notebook" }, "Launch preview": { href: "#launch" }, "Access": { href: "#access" },
  "Get an API key": { href: "#connect" }, "MCP setup": { href: "#example-mcp" }, "TypeScript SDK": { href: "#example-sdk" }, "API reference": { href: OPENAPI, out: true },
  "Earworm sample report": { href: EARWORM_EXAMPLE_URL }, "Specimens": { href: "#specimens" }, "FAQ": { href: "#faq" }, "Your digs": { href: "#digs" },
};

// Soil dust as type: the same specks the soil bands are drawn in, light to heavy.
const GLYPHS = ".·:°;o+*x%#";
const noise = (a: number, b: number, seed: number) => { const x = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453; return x - Math.floor(x); };

/** Dust rising from the floor of a side cell. Stepped at 12 frames a second, still when off screen, hidden or under reduced motion. */
function Specks({ seed }: { seed: number }) {
  const ref = useRef<HTMLCanvasElement>(null), tick = useRef(0);
  const seen = useInView(ref), reduced = usePrefersReducedMotion();
  useEffect(() => {
    const cv = ref.current, ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const css = getComputedStyle(cv), dust = css.getPropertyValue("--label").trim(), lit = css.getPropertyValue("--carrot").trim();
    const CW = 11, CH = 14;
    let w = 0, h = 0, keep: DOMRect[] = [];
    const draw = () => {
      const cols = Math.ceil(w / CW), rows = Math.ceil(h / CH), t = tick.current;
      ctx.clearRect(0, 0, w, h);
      ctx.font = `400 11px ${css.fontFamily}`;
      for (let c = 0; c < cols; c++) {
        // Each column climbs one row at its own pace, so only a few columns change on any frame.
        const pace = 5 + Math.floor(noise(c, 1, seed) * 8), risen = Math.floor((t + noise(c, 2, seed) * pace) / pace);
        // The plume is tallest near the middle of the cell and ragged at its edges.
        const mid = (c + .5) / cols, reach = rows * (.2 + .46 * Math.exp(-((mid - .5) ** 2) / .05) + .12 * noise(c, 3, seed));
        for (let r = 0; r < reach; r++) {
          const k = r - risen, fade = (1 - r / reach) ** 1.7; // r counts up from the floor: a speck thins as it climbs, then is gone
          if (noise(c, k, seed + 1) > .72 * fade) continue;
          const x = c * CW + 2, y = h - r * CH - 4;
          if (keep.some((b) => x + CW > b.left && x < b.right && y > b.top && y - CH < b.bottom)) continue; // no speck touches a corner label
          const hot = noise(c, k, seed + 3) < .12;
          ctx.globalAlpha = hot ? .72 : .42;
          ctx.fillStyle = hot ? lit : dust;
          ctx.fillText(GLYPHS[Math.min(GLYPHS.length - 1, Math.floor(noise(c, k, seed + 2) * fade * GLYPHS.length * 1.35))], x, y);
        }
      }
    };
    const size = () => {
      const box = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      w = box.width; h = box.height;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Where the labels sit, in the canvas's own coordinates, with a little air around them.
      keep = [...(cv.parentElement?.querySelectorAll(".closing-corner") ?? [])].map((el) => { const b = el.getBoundingClientRect(); return new DOMRect(b.left - box.left - 14, b.top - box.top - 12, b.width + 28, b.height + 24); });
      draw();
    };
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    document.fonts?.ready.then(size); // the labels change width when the mono face arrives, so measure them again
    const timer = seen && !reduced ? window.setInterval(() => { if (!document.hidden) { tick.current++; draw(); } }, 83) : 0;
    return () => { ro.disconnect(); clearInterval(timer); };
  }, [seen, reduced, seed]);
  return <canvas ref={ref} className="closing-specks" />;
}

// Cells stay close to square: the side picks how many columns and rows fit its own box.
function useCells(ref: RefObject<HTMLElement | null>) {
  const [cells, setCells] = useState({ cols: 3, rows: 7 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (!width || !height) return;
      const cols = Math.max(1, Math.round(width / 96)), rows = Math.max(1, Math.round(height / (width / cols)));
      setCells((c) => c.cols === cols && c.rows === rows ? c : { cols, rows });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [ref]);
  return cells;
}

/** A quiet column of grid cells beside the closing statement: a dot in each cell, dust rising, a label in each outer corner. */
function Side({ at, labels, seed }: { at: "left" | "right"; labels: string[]; seed: number }) {
  const ref = useRef<HTMLDivElement>(null), { cols, rows } = useCells(ref);
  return (
    <div ref={ref} className={`closing-side ${at}`} aria-hidden="true" style={{ ["--c" as string]: cols, ["--r" as string]: rows }}>
      <div className="closing-cells">{Array.from({ length: cols * rows }, (_, i) => <i key={i} />)}</div>
      <Specks seed={seed} />
      <span className="closing-corner a">[ {labels[0]} ]</span><span className="closing-corner b">[ {labels[1]} ]</span>
    </div>
  );
}

export function Closing({ labs, onStart, onDirect }: { labs: ReactNode; onStart: (topic: string) => void; onDirect: (question: string) => void }) {
  const C = COPY.closing, L = LOCAL_COPY.corners;
  return (
    <Section id="labs" depth={8} label={C.label} className="closing">
      <div className="closing-frame">
        <Side at="left" labels={[L[0], L[2]]} seed={11} />
        <div className="closing-centre">
          <Head title={C.h2}><p className="closing-line">{C.line}</p></Head>
          <Ask typed={{ text: "", note: "" }} onStart={onStart} onDirect={onDirect} label={C.askLabel} />
          <p className="closing-agent">{LOCAL_COPY.agentLine} <a className="more" href={OPENAPI} target="_blank" rel="noreferrer">
            {LOCAL_COPY.agentLink}<span className="sr">{LOCAL_COPY.newTab}</span><Icon name="external" />
          </a></p>
        </div>
        <Side at="right" labels={[L[1], L[3]]} seed={29} />
      </div>

      <div className="closing-runs" id="digs">
        <div className="closing-runs-head">
          <h2 className="closing-runs-title">{C.runs.title}</h2>
          <p className="closing-runs-note">{C.runs.note}</p>
        </div>
        <div className="closing-runs-body">
          {/* The page's own lists. When they render nothing, the empty line after them shows instead. */}
          <div className="closing-runs-list">{labs}</div>
          <p className="closing-runs-empty"><Rabbit />{C.runs.empty}</p>
        </div>
      </div>
    </Section>
  );
}

// "#top" is the hero, which starts under the top bar. The surface is the very top of the page, so go there and hand focus to the mark.
function toSurface(e: React.MouseEvent) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  if (location.hash) history.replaceState(null, "", location.pathname + location.search); // no stale section in the address
  document.querySelector<HTMLElement>(".cross .bar .brand")?.focus({ preventScroll: true });
}

export function Footer() {
  const F = COPY.footer, uid = useId();
  // Every struck-down idea in the real runs this page shows. They are what lies at the bottom of the burrow.
  const struck = SPECIMENS.reduce((n, s) => n + s.ideas.filter((i) => i.status === "struck").length, 0);
  return (
    // Named and numbered like a section, so the depth gauge can count it as the last stop.
    <footer className="sec soil footer" data-depth={9} aria-label={LOCAL_COPY.bedrock}>
      <LiveStrata rows={120} from={.3} to={1} />
      <div className="in">
        <DepthLabel depth={9}>{LOCAL_COPY.bedrock}</DepthLabel>
        <div className="footer-top">
          <div className="footer-brand">
            <p className="footer-mark"><Rabbit />{COPY.nav.brand}</p>
            <p className="footer-tagline">{F.tagline}</p>
          </div>
          {struck > 0 && (
            <div className="footer-rest">
              <span className="footer-den" aria-hidden="true"><Rabbit pose="asleep" /></span>
              <p><b>{(struck === 1 ? LOCAL_COPY.restOne : LOCAL_COPY.restMany).replace("{n}", count(struck))}</b> {LOCAL_COPY.restSoft}</p>
            </div>
          )}
        </div>

        <nav className="footer-links" aria-label={LOCAL_COPY.footerNav}>
          {F.columns.map((col, i) => (
            <div key={col.title} className="footer-col">
              <p className="footer-col-title" id={`${uid}-${i}`}>{col.title}</p>
              <ul aria-labelledby={`${uid}-${i}`}>
                {col.links.map((label) => {
                  const to = TARGETS[label];
                  return <li key={label}>
                    <a href={to.href} {...(to.out ? { target: "_blank", rel: "noreferrer" } : {})}>
                      {label}{to.out ? <><span className="sr">{LOCAL_COPY.newTab}</span><Icon name="external" /></> : <i aria-hidden="true">›</i>}
                    </a>
                  </li>;
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="footer-legal">
          <p>{F.smallPrint}</p>
          <a className="footer-up" href="#top" onClick={toSurface}>{F.backToTop}<i aria-hidden="true">↑</i></a>
        </div>
        <p className="footer-status"><i aria-hidden="true" />{LOCAL_COPY.status}</p>
        <p className="footer-giant" aria-hidden="true"><span>{COPY.nav.brand}</span></p>
      </div>
    </footer>
  );
}
