// Scent Trails: the second recorded study, whose result fell short of its target. It gets the same result card, at the
// same size, as the study that met its target, and it ends on the sharper question the evidence points to.
import { COPY } from "./copy";
import { fill, ResultCard, Say } from "./parts";
import { Head, More, Section } from "./primitives";
import { studyUrl, TRAILS } from "./study";
import "./trails.css";

const C = COPY.trails, P = COPY.parts;

export function Trails() {
  const study = TRAILS;
  return (
    <Section id="trails" depth={4} label={C.label} soil className="tr">
      <Head title={C.h2} lede={C.sub} align="split" />
      <div className="tr-grid">
        <ol className="tr-steps">
          <li><Say who="you" name={study.who}><p>{study.goal}</p></Say></li>
          <li>
            <p className="tag">{C.steps.review}</p>
            <p>{fill(C.reviewLine, { sources: study.sources })}</p>
          </li>
          {study.experiment && study.sample && (
            <li>
              <p className="tag">{C.steps.experiment}</p>
              <p>{fill(C.experimentLine, { name: study.experiment, sample: study.sample })}</p>
            </li>
          )}
        </ol>
        <div className="tr-out">
          <div className="tr-card on-paper"><ResultCard study={study} wide /></div>
          <div className="tr-foot">
            {study.next && (
              <div className="tr-next">
                <p className="tag">{P.next}</p>
                <p className="tr-q">{study.next}</p>
              </div>
            )}
            <More href={studyUrl(study)}>{C.report}</More>
          </div>
        </div>
      </div>
    </Section>
  );
}
