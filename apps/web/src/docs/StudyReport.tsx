// The report of a recorded study, as a document. It holds the same record as the Markdown copy (study-markdown.ts), in
// the same order and the same words: the goal, the review, the question, the experiment, each run, the result, the run
// history and what went back to the agent. Every fact comes from study.ts and the study's recorded review
// (specimens.ts). A part the record does not hold is left out, so a shorter record makes a shorter report.
import { type MouseEvent, type ReactNode, useEffect } from "react";
import { PAGE, SAYS } from "../content/copy.docs";
import type { Idea, Specimen } from "../content/specimens";
import {
  checksLine, DOC, fill, historyGot, ideaTally, labWords, lessonRound, ORIGIN, PARTS, resultLine, roundsOf,
} from "../content/study-markdown";
import { reviewOf, type Study, studyUrl, totalHours } from "../content/study";
import { A, toAnchor } from "../nav";
import { Download } from "./Download";
import { Checks, Example, History, Label, Methods, Result, Runs } from "./parts";
import { ReportList } from "./ReportList";

const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const word = (n: number) => COUNT[n] ?? String(n);
const two = (n: number) => String(n).padStart(2, "0");

/** What the browser tab says. */
export const studyTitle = (study: Study) => `${study.name} · ${DOC.kind} | ${DOC.brand}`;

type Part = { id: string; title: string; body: ReactNode };

/** A link in the contents: the address takes the part's anchor (so Back returns), and the page moves to it with the
    keyboard on its heading. A modified click is left to the browser. */
function jump(e: MouseEvent<HTMLAnchorElement>) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const hash = e.currentTarget.hash;
  e.preventDefault();
  history.pushState(history.state, "", hash);
  toAnchor(hash);
}

function Goal({ study, review }: { study: Study; review: Specimen | undefined }) {
  return (
    <>
      <p>{fill(DOC.asks, { who: study.who })}</p>
      <blockquote className="doc-quote">{study.goal}</blockquote>
      <p>{DOC.calls}</p>
      {review && <p className="doc-small muted">{labWords(review)}</p>}
    </>
  );
}

function IdeaEntry({ idea, review }: { idea: Idea; review: Specimen }) {
  const s = review.survivor, won = idea.status === "survived" && idea.id === s.id;
  return (
    <article className="doc-idea">
      <h4 className="doc-idea-head">
        <span><span className="doc-num">{idea.id}</span> {idea.name}</span>
        <span className="doc-status" data-status={idea.status}>{DOC.idea[idea.status]}</span>
      </h4>
      <p>{idea.hypothesis}</p>
      <dl className="rows">
        {idea.checks.map((c) => <div key={c.id}><dt>{c.name}</dt><dd className="doc-verdict" data-verdict={c.result}>{DOC.verdict[c.result]}</dd></div>)}
      </dl>
      {idea.why && <p className="doc-small"><span className="doc-em">{DOC.why}.</span> {idea.why.check}: {DOC.verdict[idea.why.result].toLowerCase()}. {idea.why.note}</p>}
      {won && s.closest && (
        <p className="doc-small">
          <span className="doc-em">{DOC.closest}.</span>{" "}
          {s.closest.url ? <a className="doc-inline" href={s.closest.url} target="_blank" rel="noreferrer">{s.closest.title}<span className="sr">{PAGE.newTab}</span></a> : s.closest.title}
          {s.closest.year && ` (${s.closest.year})`}{s.shows && `. ${s.shows}`}
        </p>
      )}
      {won && s.adds && <p className="doc-small"><span className="doc-em">{DOC.adds}.</span> {s.adds}</p>}
    </article>
  );
}

function Review({ study, review }: { study: Study; review: Specimen | undefined }) {
  const lead = study.searches === null ? fill(DOC.reviewsSources, { sources: study.sources }) : fill(DOC.reviews, { sources: study.sources, searches: study.searches });
  if (!review) return <p>{lead}</p>;
  const after = lessonRound(review);
  return (
    <>
      <p>{lead} {ideaTally(review)} {fill(DOC.same, { checks: word(review.criteria.length) })}</p>
      {roundsOf(review).map((round) => (
        <div key={round.n} className="doc-round">
          <div className="doc-round-head">
            <h3 className="doc-h3">{fill(DOC.round, { n: round.n })}</h3>
            {round.team.length > 0 && <p className="doc-small muted">{DOC.team}: {round.team.join(", ")}</p>}
          </div>
          {round.ideas.map((idea) => <IdeaEntry key={idea.id} idea={idea} review={review} />)}
          {round.n === after && (
            <div className="doc-group">
              <Label>{DOC.lessons}</Label>
              <ul className="doc-list">{review.lessons.map((lesson) => <li key={lesson}>{lesson}</li>)}</ul>
            </div>
          )}
        </div>
      ))}
      <p className="doc-careful">{DOC.careful}</p>
      <div className="doc-group">
        <Label>{DOC.asksOf}</Label>
        <dl className="rows">{review.criteria.map((c) => <div key={c.id}><dt>{c.name}</dt><dd>{c.question}</dd></div>)}</dl>
      </div>
    </>
  );
}

function Question({ study }: { study: Study }) {
  return (
    <>
      <blockquote className="doc-quote">{study.question}</blockquote>
      <Example study={study} />
    </>
  );
}

function Experiment({ study, review }: { study: Study; review: Specimen | undefined }) {
  const s = review?.survivor;
  return (
    <>
      {study.experiment && <p>{fill(DOC.named, { name: study.experiment })}{study.sample && ` ${fill(DOC.across, { name: study.experiment, sample: study.sample })}`}</p>}
      {study.plan && (
        <>
          <p><span className="doc-em">{PARTS.proposed}.</span> {study.plan}</p>
          <Methods study={study} input />
          <Checks study={study} show="targets" />
        </>
      )}
      {study.runs.length > 0 && <p>{DOC.launch}</p>}
      {s && (s.test || s.baseline || s.proveWrong) && (
        <dl className="rows">
          {s.test && <div><dt>{DOC.labTest}</dt><dd>{s.test}</dd></div>}
          {s.baseline && <div><dt>{DOC.baseline}</dt><dd>{s.baseline}</dd></div>}
          {s.proveWrong && <div><dt>{DOC.falsify}</dt><dd>{s.proveWrong}</dd></div>}
        </dl>
      )}
    </>
  );
}

function Outcome({ study }: { study: Study }) {
  return (
    <>
      <Result study={study} checks />
      {study.next && <p><span className="muted">{PARTS.next}: </span><span className="serif doc-next">{study.next}</span></p>}
    </>
  );
}

function Received({ study }: { study: Study }) {
  return (
    <>
      <p>{fill(SAYS.getsFrom, { agent: SAYS.theirAgent, what: SAYS.sends.result })}</p>
      <dl className="rows">
        <div><dt>{DOC.got.result}</dt><dd>{resultLine(study)}</dd></div>
        <div><dt>{DOC.got.checks}</dt><dd>{checksLine(study)}</dd></div>
        {study.runs.length > 0 && <div><dt>{DOC.got.history}</dt><dd>{historyGot(study)}</dd></div>}
        {study.next && <div><dt>{PARTS.next}</dt><dd>{study.next}</dd></div>}
        <div><dt>{DOC.got.report}</dt><dd><A className="doc-inline" href={studyUrl(study)}>{ORIGIN.replace(/^https?:\/\//, "")}{studyUrl(study)}</A></dd></div>
      </dl>
    </>
  );
}

/** The parts of the report, in the order the record was made. Only the parts this study's record holds. */
function partsOf(study: Study): Part[] {
  const review = reviewOf(study), ran = study.runs.length > 0;
  const parts: (Part | false | null | "")[] = [
    { id: "goal", title: DOC.goal, body: <Goal study={study} review={review} /> },
    { id: "review", title: DOC.review, body: <Review study={study} review={review} /> },
    study.question && { id: "question", title: DOC.question, body: <Question study={study} /> },
    { id: "experiment", title: DOC.experiment, body: <Experiment study={study} review={review} /> },
    ran && { id: "runs", title: DOC.runs, body: <Runs study={study} /> },
    { id: "result", title: DOC.result, body: <Outcome study={study} /> },
    ran && { id: "history", title: PARTS.history, body: <History study={study} label={false} /> },
    { id: "received", title: DOC.received, body: <Received study={study} /> },
  ];
  return parts.filter((part): part is Part => Boolean(part));
}

function Counts({ study }: { study: Study }) {
  const ran = study.runs.length > 0;
  return (
    <dl className="rows">
      <div><dt>{DOC.counts.sources}</dt><dd className="mono">{study.sources}</dd></div>
      {study.searches !== null && <div><dt>{DOC.counts.searches}</dt><dd className="mono">{study.searches}</dd></div>}
      {ran && <div><dt>{DOC.counts.runs}</dt><dd className="mono">{study.runs.length}</dd></div>}
      {ran && <div><dt>{DOC.counts.compute}</dt><dd className="mono">{totalHours(study)}</dd></div>}
      {study.sample && <div><dt>{DOC.counts.sample}</dt><dd className="mono">{study.sample}</dd></div>}
    </dl>
  );
}

export function StudyReport({ study }: { study: Study }) {
  const parts = partsOf(study);
  useEffect(() => { document.title = studyTitle(study); }, [study]);
  return (
    <main className="page read doc">
      <header className="doc-head">
        <p className="doc-kicker">{DOC.kind} · {study.field}</p>
        <h1 className="title">{study.question ?? study.goal}</h1>
        <Result study={study} />
        <Counts study={study} />
        <Download study={study} />
      </header>

      <nav className="doc-toc" aria-labelledby="doc-toc-title">
        <p id="doc-toc-title" className="doc-label">{PAGE.contents}</p>
        <ol>
          {parts.map((part, k) => <li key={part.id}><a href={`#${part.id}`} onClick={jump}><span className="doc-num">{two(k + 1)}</span>{part.title}</a></li>)}
        </ol>
      </nav>

      {parts.map((part, k) => (
        <section key={part.id} id={part.id} className="doc-section" aria-labelledby={`${part.id}-title`}>
          <h2 id={`${part.id}-title`} className="doc-h2"><span className="doc-num">{two(k + 1)}</span>{part.title}</h2>
          <div className="doc-body">{part.body}</div>
        </section>
      ))}

      <aside className="doc-section" aria-labelledby="doc-more-title">
        <h2 id="doc-more-title" className="doc-h2">{PAGE.more}</h2>
        <ReportList except={study.slug} label={PAGE.more} />
      </aside>
    </main>
  );
}
