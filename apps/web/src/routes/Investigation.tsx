// /investigation: the featured study told in seven steps, one quiet page read from the top down. It says what the old
// replay showed at rest, step by step: who acts, what they say, and what comes back. Every fact comes from the
// recorded study (content/study.ts) and its review (content/specimens.ts); the words from content/copy.docs.ts.
import type { ReactNode } from "react";
import { SAYS, STAGE } from "../content/copy.docs";
import { capital, DOC, fill, PARTS, runsWord } from "../content/study-markdown";
import { ENCRYPTED, reviewOf, studyUrl } from "../content/study";
import { Checks, Example, History, historyLine, Label, Methods, Result, Runs } from "../docs/parts";
import { A } from "../nav";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../styles/docs.css";

const study = ENCRYPTED, review = reviewOf(study);
/** The counts the step words leave open: "three runs", "Three runs". */
const COUNTS = { runs: runsWord(study), Runs: capital(runsWord(study)), searches: study.searches ?? "", sources: study.sources };
type StepId = (typeof STAGE.steps)[number]["id"];

/** The dig: what the lab read, each idea and its fate, and the lesson it kept after the first one fell. */
function Dig() {
  return (
    <>
      <p>{study.searches === null ? fill(SAYS.reviewedSources, { sources: study.sources }) : fill(SAYS.reviewed, { sources: study.sources, searches: study.searches })}</p>
      {review && (
        <ul className="doc-tally">
          {review.ideas.map((idea, k) => [
            <li key={idea.id}>
              <span>{idea.name}</span>
              <span className="doc-status" data-status={idea.status}>{DOC.idea[idea.status]}</span>
            </li>,
            k === 0 && review.lessons[0] && <li key="lesson" className="doc-tally-note"><span className="muted">{SAYS.lesson}: </span>{review.lessons[0]}</li>,
          ])}
        </ul>
      )}
    </>
  );
}

const BODY: Record<StepId, ReactNode> = {
  goal: (
    <dl className="rows">
      <div><dt>{SAYS.you}</dt><dd>{study.goal}</dd></div>
      <div><dt>{SAYS.agent}</dt><dd>{SAYS.calls}</dd></div>
    </dl>
  ),
  dig: <Dig />,
  question: (
    <>
      <div className="doc-group">
        <Label>{SAYS.questionLabel}</Label>
        <blockquote className="doc-quote">{study.question}</blockquote>
      </div>
      <Example study={study} />
      <Checks study={study} />
    </>
  ),
  launch: (
    <>
      {study.plan && <p><span className="doc-em">{PARTS.proposed}.</span> {study.plan}</p>}
      <dl className="rows">
        <div><dt>{SAYS.budget}</dt><dd>{SAYS.approved}</dd></div>
        <div><dt>{SAYS.hours}</dt><dd>{SAYS.approved}</dd></div>
        <div><dt>{SAYS.launch}</dt><dd>{SAYS.launched}</dd></div>
      </dl>
      <p>{SAYS.oneClick}</p>
    </>
  ),
  methods: <Methods study={study} input />,
  runs: (
    <>
      <Runs study={study} />
      <p className="muted">{historyLine(study)}</p>
    </>
  ),
  return: (
    <>
      <Result study={study} />
      <History study={study} line={false} />
    </>
  ),
};

export function Investigation() {
  return (
    <>
      <TopBar />
      <main id="main" className="page read doc">
        <header className="doc-head">
          <p className="doc-kicker">{fill(STAGE.kicker, { name: study.name, field: study.field })}</p>
          <h1 className="display">{STAGE.title}</h1>
          <p className="lead">{fill(STAGE.rest, COUNTS)}</p>
        </header>

        <ol className="doc-steps" aria-label={STAGE.stepsLabel}>
          {STAGE.steps.map((step, i) => (
            <li key={step.id} id={step.id} className="doc-section" aria-labelledby={`${step.id}-title`}>
              <div className="doc-heading">
                <h2 id={`${step.id}-title`} className="doc-h2"><span className="doc-num" aria-hidden="true">{i + 1}</span> {fill(step.name, COUNTS)}</h2>
                {step.place && <p className="doc-place">{step.place}</p>}
              </div>
              <div className="doc-body">
                <p>{fill(step.caption, COUNTS)}</p>
                {BODY[step.id]}
              </div>
            </li>
          ))}
        </ol>

        <p className="doc-ways">
          <A className="link" href={studyUrl(study)}>{STAGE.report}</A>
          <A className="link" href="/connect">{STAGE.connect}</A>
        </p>
      </main>
      <Footer />
    </>
  );
}
