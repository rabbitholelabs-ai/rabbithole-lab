// The question: a person brings a goal and the lab brings the question. It follows the study the replay shows:
// the goal in the person's words, the question Rabbithole derived, then the same question in the lab's words at the
// head of the recorded dig that produced it, with every idea that dig proposed, struck down and kept.
import { COPY } from "./copy";
import { Example, Face } from "./parts";
import { Head, Section } from "./primitives";
import { ENCRYPTED } from "./study";
import { Why } from "./Why";
import "./question.css";

const C = COPY.question;

export function Question() {
  return (
    <Section id="question" depth={1} label={C.label} className="q">
      <Head title={C.h2} lede={C.sub} align="split" />
      <div className="q-body">
        <ol className="q-derive">
          <li className="q-step">
            <span className="q-who"><Face who="you" /></span>
            <div className="q-said">
              <p className="q-step-label">{C.from}</p>
              <p className="q-goal">{ENCRYPTED.goal}</p>
            </div>
          </li>
          <li className="q-step">
            <span className="q-who"><Face who="lab" /></span>
            <div className="q-said">
              <p className="q-step-label">{C.to}</p>
              <p className="q-asked">{ENCRYPTED.question}</p>
              <div className="q-eg ui"><Example study={ENCRYPTED} /></div>
            </div>
          </li>
        </ol>
        <Why />
        <p className="q-real">{C.realRuns}</p>
      </div>
    </Section>
  );
}
