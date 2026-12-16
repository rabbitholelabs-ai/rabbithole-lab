// The last section and the footer. The page closes the way it opens, with the goal box. Under it sit the visitor's own digs.
import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { DOCS_API_BASE } from "../api";
import { Icon } from "../brand/icons";
import { EARWORM_EXAMPLE_URL } from "../example-route";
import { Rabbit } from "../Rabbit";
import { Ask } from "./Ask";
import { COPY } from "./copy";
import { Ground } from "./Ground";
import { DepthLabel, Section, Title } from "./primitives";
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
      {/* Bedrock's ground, packed tightest on the page's last lines, under the wordmark. Script alone draws it, so the page's HTML does not carry it. */}
      <Ground rows={70} from={.3} to={.7} at="bottom" size={11} text={false} className="footer-ground" />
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
