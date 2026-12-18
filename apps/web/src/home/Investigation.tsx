// One investigation: the featured recorded study as a serif question, its three plain lines of fact and its one
// result under it, with the constellation beside them (below them on narrow screens), as in the film's frame.
// Every fact is made from the record (copy.home.ts).
import { FEATURED, HOME, investigationFacts } from "../content/copy.home";
import { studyUrl } from "../content/study";
import { A } from "../nav";
import { Constellation } from "./Constellation";

const W = HOME.investigation;

export function Investigation() {
  const facts = investigationFacts(FEATURED);
  return (
    <section id="investigation" className="home-band inv" aria-labelledby="inv-title">
      <div className="home-col inv-in">
        <div className="inv-head">
          <h2 id="inv-title" className="sr">{W.heading}</h2>
          <p className="statement inv-question">{facts.question}</p>
        </div>
        <div className="inv-text">
          <ul className="inv-facts">
            {facts.lines.map((line) => <li key={line}>{line}</li>)}
          </ul>
          <p className="inv-result">
            <span className="inv-number">{facts.result.number}</span>
            <span className="inv-measure">{facts.result.measure}</span>
          </p>
          <p className="inv-links">
            <A className="link" href="/investigation">{W.whole}</A>
            <A className="link" href={studyUrl(FEATURED)}>{W.report}</A>
          </p>
        </div>
        <div className="inv-figure">
          <Constellation count={facts.sources} label={facts.figure} />
        </div>
      </div>
    </section>
  );
}
