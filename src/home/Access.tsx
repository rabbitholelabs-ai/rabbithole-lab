// Section 7: three ways in, then the questions people ask before they start.
import { Icon, type IconName } from "../brand/icons";
import { focusAsk } from "./Ask";
import { COPY } from "./copy";
import { Cell, Cells, Chip, Head, Section } from "./primitives";
import "./access.css";

// Lines the shared copy file does not have yet. `titles`, `prices` and `lines` stand in for the plans' own, by position:
// each tier is titled by what it is, two plans shared one price line, and the second plan's line repeated its price.
const LOCAL_COPY = {
  soon: "Opening soon",
  titles: ["Dig by hand", "Dig by agent", "Launch"],
  prices: ["Free while in alpha", "Free in alpha, pay per dig later", null] as (string | null)[],
  lines: [null, "HTTP API, TypeScript SDK and MCP.", null] as (string | null)[],
};

// One drawing per plan: an idea rising, an agent's burrow, a launch.
const MARKS: IconName[] = ["idea", "agent", "launch"];
const FEATURED = 1, UNOPENED = 2;

export function Access() {
  const C = COPY.access;
  return (
    <Section id="access" depth={7} label={C.label} className="access">
      <Head title={C.h2} lede={C.sub} />
      <Cells cols={3} className="access-plans">
        {C.plans.map((p, i) => (
          <Cell key={p.name} className={i === FEATURED ? "access-plan featured" : "access-plan"}>
            <p className="access-tag">
              <span aria-hidden="true">[ <b>{String(i + 1).padStart(2, "0")}</b> ]</span>
              {i === UNOPENED && <Chip kind="plain">[ {LOCAL_COPY.soon} ]</Chip>}
              <Icon name={MARKS[i]} />
            </p>
            <h3 className="access-name">{LOCAL_COPY.titles[i] ?? p.name}</h3>
            <p className="access-price">{LOCAL_COPY.prices[i] ?? p.price}</p>
            <p className="access-line">{LOCAL_COPY.lines[i] ?? p.line}</p>
            <ul className="access-points">{p.points.map((x) => <li key={x}><Icon name="check" /><span>{x}</span></li>)}</ul>
            <div className="access-action">
              {i === 0 ? <button type="button" className="btn quiet" onClick={focusAsk}>{p.action}<Icon name="arrow" /></button>
                : i === FEATURED ? <a className="btn" href="#connect">{p.action}<Icon name="arrow" flat /></a>
                // There is nowhere to send people yet, so this is words on the buttons' line, not a control.
                // It borrows the shared button's box and type so its words sit on exactly the same line as the two labels beside it.
                : <p className="btn access-soon">{p.action}</p>}
            </div>
          </Cell>
        ))}
      </Cells>

      <div className="access-faq" id="faq">
        <div className="access-faq-head"><h3 className="access-faq-title">{C.faqTitle}</h3></div>
        <div className="access-faq-list">
          {C.faq.map((f, i) => (
            <details key={f.q} className="access-q" open={i === 0 || undefined}>
              <summary><span>{f.q}</span><i aria-hidden="true" /></summary>
              <div className="access-a"><p>{f.a}</p></div>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}
