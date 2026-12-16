// The last section and the footer. The page closes the way it opens, with the goal box. Under it sit the visitor's own digs.
import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { DOCS_API_BASE } from "../api";
import { Icon } from "../brand/icons";
import { EARWORM_EXAMPLE_URL } from "../example-route";
import { Rabbit } from "../Rabbit";
import { Ask } from "./Ask";
import { COPY } from "./copy";
import { DepthLabel, Section, strata, Title, useAwake, useInView, usePrefersReducedMotion } from "./primitives";
import { ENCRYPTED, studyUrl, TRAILS } from "./study";
import "./closing.css";

const C = COPY.closing, F = COPY.footer;
const OPENAPI = `${DOCS_API_BASE}/openapi.json`;
const out = { target: "_blank", rel: "noreferrer" };
const NewTab = () => <><span className="sr">{F.newTab}</span><Icon name="external" /></>;

export function Closing({ labs, onStart, onDirect }: { labs: ReactNode; onStart: (topic: string) => void; onDirect: (question: string) => void }) {
  return (
    <Section id="start" depth={7} label={C.label} className="closing">
      <div className="closing-grid">
        <div className="closing-say">
          <Title text={C.h2} />
          <p className="closing-line">{C.line}</p>
        </div>
        <Ask typed={{ text: "", note: "" }} onStart={onStart} onDirect={onDirect} label={C.askLabel}
          extra={<span className="closing-agent">{C.agentLine} <a className="more" href={OPENAPI} {...out}>{C.agentLink}<NewTab /></a></span>} />
      </div>
      {/* The visitor's own digs. The list is empty until there is one, and the line beside it speaks only until then. */}
      <div className="closing-runs" id="digs">
        <div className="closing-runs-head">
          <h3>{C.runs.title}</h3>
          <p>{C.runs.note}</p>
        </div>
        <div className="closing-runs-body">
          <div className="closing-runs-list">{labs}</div>
          <p className="closing-runs-empty">{C.runs.empty}</p>
        </div>
      </div>
    </Section>
  );
}

// Where each footer link goes. The names are the copy's, so a link that loses its target fails the build.
type FooterLink = (typeof F.columns)[number]["links"][number];
const TARGETS: Record<FooterLink, { href: string; out?: boolean }> = {
  "The question": { href: "#question" },
  "The experiment": { href: "#experiment" },
  "Scent Trails": { href: "#trails" },
  "The record": { href: "#record" },
  "Agent setup": { href: "#connect" },
  "MCP": { href: "#example-mcp" },
  "TypeScript SDK": { href: "#example-sdk" },
  "API reference": { href: OPENAPI, out: true },
  "Encrypted-math report": { href: studyUrl(ENCRYPTED) },
  "Scent Trails report": { href: studyUrl(TRAILS) },
  "Earworm sample report": { href: EARWORM_EXAMPLE_URL },
  "Your digs": { href: "#digs" },
};

// Bedrock's ground: soil drawn as type, in the ramp and pattern of the soil bands (`strata`), packed tightest on the page's
// last lines, under the wordmark. It is drawn on a canvas, so the page's HTML does not carry it.
const RAMP = " .·.:·°:;o+*x%#"; // the ramp `strata` draws with, light to heavy
const GRAIN = 11, LINE = 13, TRACK = .2; // Geist Mono 11px on a 13px line, tracked .2em: the brand kit's soil
const ROWS = 70, FROM = .3, TO = .7; // light specks above, packed ground on the last row

/** A few grains shift every so often and settle back, so the ground seems to settle. Still under reduced motion, off
 *  screen and in a hidden tab; redrawn whole when its box, the pixel ratio or the font changes. */
function Ground() {
  const ref = useRef<HTMLCanvasElement>(null), ground = useRef<{ fit(): void; settle(): void } | null>(null);
  const seen = useInView(ref), awake = useAwake(), reduced = usePrefersReducedMotion();
  const live = seen && awake && !reduced;
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const css = getComputedStyle(canvas), font = `400 ${GRAIN}px ${css.fontFamily}`;
    let h = 0, ratio = 0, cell = 0, base = 0, cols = 0, top = 0, first = 0, rows: string[] = [], shown: string[][] = [], gone = false;
    const put = (r: number, c: number) => { if (shown[r][c] !== " ") ctx.fillText(shown[r][c], c * cell, top + r * LINE + base); };
    const fit = () => {
      const w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (gone || !w || !h) return;
      ratio = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); // also clears it
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.font = font; ctx.fillStyle = css.color;
      const m = ctx.measureText("0"), ascent = m.fontBoundingBoxAscent ?? GRAIN * .93, descent = m.fontBoundingBoxDescent ?? GRAIN * .24;
      cell = m.width + GRAIN * TRACK; base = (LINE - ascent - descent) / 2 + ascent; // where a line of text would set it
      cols = Math.ceil(w / cell);
      rows = strata(ROWS, cols, FROM, TO).split("\n");
      shown = rows.map((row) => [...row]);
      top = h - ROWS * LINE; // the last row rests on the bottom edge; rows above the top edge are not drawn
      first = Math.max(0, Math.floor(-top / LINE));
      for (let r = first; r < ROWS; r++) for (let c = 0; c < cols; c++) put(r, c);
    };
    // Up to twelve grains a turn. Each steps to a neighbour on the ramp, or back to what it was.
    const settle = () => {
      if (Math.min(2, devicePixelRatio || 1) !== ratio) return fit(); // a zoom changes the pixel ratio without resizing the box
      for (let i = 0, n = 6 + Math.floor(Math.random() * 7); i < n && cols; i++) {
        const r = first + Math.floor(Math.random() * (ROWS - first)), c = Math.floor(Math.random() * cols), was = rows[r][c];
        shown[r][c] = shown[r][c] !== was ? was : RAMP[Math.max(0, Math.min(RAMP.length - 1, RAMP.indexOf(was) + (Math.random() < .5 ? 1 : -1)))];
        ctx.clearRect(c * cell, top + r * LINE, cell, LINE);
        put(r, c);
      }
    };
    ground.current = { fit, settle };
    const sizes = new ResizeObserver(fit); // also draws it the first time
    sizes.observe(canvas);
    // The specks are set and measured in the mono face: ask for it, and draw again whenever fonts arrive.
    document.fonts?.load(font).then(fit, () => {});
    document.fonts?.addEventListener?.("loadingdone", fit);
    return () => { gone = true; sizes.disconnect(); document.fonts?.removeEventListener?.("loadingdone", fit); ground.current = null; };
  }, []);
  useEffect(() => { if (reduced) ground.current?.fit(); }, [reduced]); // back to the still ground
  useEffect(() => {
    if (!live) return;
    let timer = 0;
    const turn = () => { ground.current?.settle(); timer = window.setTimeout(turn, 300 + Math.random() * 200); };
    timer = window.setTimeout(turn, 300);
    return () => clearTimeout(timer);
  }, [live]);
  return <canvas ref={ref} className="footer-ground" aria-hidden="true" />;
}

/** The name, very large and faint, from rail to rail, with the ground showing through its letters. In ems of the letters,
 *  which are 21% of the width: tracked −.03, the baseline .728 down, and the box cut at .755, just under them, so the page
 *  ends there. Until its width is measured it is drawn 1000 wide, the same shape; then in its own pixels, so the letters
 *  take the optical size of their real size. */
function Wordmark() {
  const ref = useRef<HTMLDivElement>(null), [wide, setWide] = useState(1000);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const sizes = new ResizeObserver(() => { const w = box.getBoundingClientRect().width; if (w) setWide(w); });
    sizes.observe(box);
    return () => sizes.disconnect();
  }, []);
  const em = wide * .21;
  return (
    <div ref={ref} className="footer-giant bleed" aria-hidden="true">
      <svg viewBox={`0 0 ${wide} ${em * .755}`}><text x={wide / 2} y={em * .728} textAnchor="middle" fontSize={em} letterSpacing={em * -.03}>{COPY.nav.brand}</text></svg>
    </div>
  );
}

export function Footer() {
  // Back to the top of the page, with the address cleaned and the keyboard back on the brand.
  const toSurface = (e: MouseEvent) => {
    e.preventDefault();
    scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    history.replaceState(null, "", location.pathname + location.search);
    document.querySelector<HTMLElement>(".cross .bar .brand")?.focus({ preventScroll: true });
  };
  return (
    <footer className="sec soil footer" data-depth={8} aria-label={F.label}>
      <Ground />
      <div className="in">
        <DepthLabel depth={8}>{F.label}</DepthLabel>
        <div className="footer-grid">
          <div className="footer-brand">
            <p className="footer-mark"><Rabbit />{COPY.nav.brand}</p>
            <p className="footer-tagline">{COPY.meta.tagline}</p>
            <p className="footer-status"><i aria-hidden="true" />{F.status}</p>
          </div>
          <nav className="footer-links" aria-label={F.nav}>
            {F.columns.map((column) => (
              <div key={column.title} className="footer-col">
                <h3>{column.title}</h3>
                <ul>{column.links.map((name) => {
                  const to = TARGETS[name];
                  return <li key={name}><a href={to.href} {...(to.out ? out : {})}>{name}{to.out && <NewTab />}</a></li>;
                })}</ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="footer-legal">
          <p>{F.smallPrint}</p>
          <a className="footer-up" href="#top" onClick={toSurface}>{F.backToTop}<i aria-hidden="true">↑</i></a>
        </div>
        <Wordmark />
      </div>
    </footer>
  );
}
