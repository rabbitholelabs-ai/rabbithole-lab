// A post in the Technical Library: the report of a recorded study, as a document. It holds the same record as the Markdown copy (study-markdown.ts), in
// the same order and the same words: the goal, the review, the question, the experiment, each run, the result, the run
// history and what went back to the agent. Every fact comes from study.ts and the study's recorded review
// (specimens.ts). A part the record does not hold is left out, so a shorter record makes a shorter report.
// The top says what kind of work it is, the question, the result (the page's one orange) and the counts in one line; the
// contents sit in a list at the right from 1024px, which follows the reader and marks the part in view, and are left
// out below 1024px; the end gathers what a reader can check (the Markdown copy among them), the next post, and one way
// to talk to the lab.
import { type MouseEvent, type ReactNode, useEffect, useState } from "react";
import { PAGE, REPORTS, SAYS } from "../content/copy.docs";
import { countsPieces, nextPost } from "../content/library";
import { Counts } from "./Counts";
import type { Idea, Specimen } from "../content/specimens";
import {
  checksLine, DOC, fill, historyGot, ideaTally, labWords, lessonRound, ORIGIN, PARTS, resultLine, roundsOf, word,
} from "../content/study-markdown";
import { recordedUrl, reviewOf, type Study, studyUrl } from "../content/study";
import { A, toAnchor } from "../nav";
import { Download } from "./Download";
import { Checks, Example, History, historyLine, Label, Methods, Result, Runs } from "./parts";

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
      <div className="doc-idea-head">
        <h4><span className="doc-num">{idea.id}</span> {idea.name}</h4>
        <p className="doc-status" data-status={idea.status}>{DOC.idea[idea.status]}</p>
      </div>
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
      <p>{fill(SAYS.getsFrom, { agent: SAYS.theirAgent })}</p>
      <dl className="rows">
        <div><dt>{DOC.got.result}</dt><dd>{resultLine(study)}</dd></div>
        <div><dt>{DOC.got.checks}</dt><dd>{checksLine(study)}</dd></div>
        {study.runs.length > 0 && <div><dt>{DOC.got.history}</dt><dd>{historyGot(study)}</dd></div>}
        {study.next && <div><dt>{PARTS.next}</dt><dd>{study.next}</dd></div>}
        {/* The address the agent was sent, as the record names it; it leads to the post's own address. */}
        <div><dt>{DOC.got.report}</dt><dd><A className="doc-inline" href={studyUrl(study)}>{ORIGIN.replace(/^https?:\/\//, "")}{recordedUrl(study)}</A></dd></div>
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

/** The part in view: the last one whose top has passed a line 30% down the window, and the last part of all once the
    page is scrolled to its end. */
function useCurrent(ids: readonly string[]): string {
  const [current, setCurrent] = useState(ids[0]);
  const key = ids.join(" ");
  useEffect(() => {
    const list = key.split(" ");
    let frame = 0;
    const read = () => {
      frame = 0;
      const line = innerHeight * 0.3;
      let at = list[0];
      for (const id of list) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) at = id;
      }
      if (scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2) at = list[list.length - 1];
      setCurrent(at);
    };
    const later = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    addEventListener("scroll", later, { passive: true });
    addEventListener("resize", later);
    return () => {
      removeEventListener("scroll", later);
      removeEventListener("resize", later);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [key]);
  return current;
}

/** The result at the top: the number, what it measures and the verdict on one line, the target under it. */
function TopOutcome({ study }: { study: Study }) {
  const r = study.result;
  return (
    <div className="post-outcome">
      <p className="post-outcome-line">
        <span className="post-number">{r.number}</span>{" "}
        <span className="post-measure">{r.measure} <span className="doc-verdict" data-verdict={r.verdict === "pass" ? "pass" : r.verdict === "fail" ? "fail" : "unknown"}>· {r.word}</span></span>
      </p>
      <p className="doc-small muted">{r.target}</p>
    </div>
  );
}

/** The end of a post: what a reader can take away and check, each with where to find it. */
function CheckIt({ study }: { study: Study }) {
  const ran = study.runs.length > 0;
  const reviewed = study.searches === null ? fill(DOC.reviewsSources, { sources: study.sources }) : fill(DOC.reviews, { sources: study.sources, searches: study.searches });
  return (
    <section id="check" className="doc-section" aria-labelledby="check-title">
      <h2 id="check-title" className="doc-h2">{PAGE.check}</h2>
      <ul className="doc-body post-takes">
        <li>
          <div><p className="post-take">{PAGE.record}</p><p className="doc-small muted">{PAGE.recordSays}</p></div>
          <Download study={study} />
        </li>
        <li>
          <div><a className="post-take post-take-link doc-inline" href="#review" onClick={jump}>{DOC.review}</a><p className="doc-small muted">{reviewed}</p></div>
        </li>
        {ran && (
          <li>
            <div><a className="post-take post-take-link doc-inline" href="#history" onClick={jump}>{PARTS.history}</a><p className="doc-small muted">{historyLine(study)}</p></div>
          </li>
        )}
      </ul>
    </section>
  );
}

/** The next post, and one way to talk to the lab. */
function End({ study }: { study: Study }) {
  const next = nextPost(study.slug);
  return (
    <>
      {next && (
        <aside className="post-next" aria-labelledby="post-next-title">
          <p id="post-next-title" className="post-kicker">{PAGE.next}</p>
          <A className="post-next-link" href={next.href}>
            <span className="post-next-title">{next.title}</span>
            {next.outcome && <span className="doc-small muted">{next.outcome.number} {next.outcome.measure} · {next.outcome.word}</span>}
          </A>
        </aside>
      )}
      <aside className="post-end" aria-label={PAGE.end}>
        <p className="post-end-line">{PAGE.end}</p>
        <p><A className="btn" href="/talk">{PAGE.talk}</A></p>
      </aside>
    </>
  );
}

export function StudyReport({ study }: { study: Study }) {
  const parts = partsOf(study);
  const current = useCurrent([...parts.map((part) => part.id), "check"]);
  useEffect(() => { document.title = studyTitle(study); }, [study]);
  return (
    <main id="main" className="page doc post">
      <header className="doc-head post-head">
        <p className="post-kicker">
          <A className="post-up" href="/library">{REPORTS.title}</A><span className="post-sep" aria-hidden="true">/</span>
          {REPORTS.kinds.study}<span className="post-sep" aria-hidden="true">·</span><span className="sr">, </span>{study.field}
        </p>
        <h1 className="title">{study.question ?? study.goal}</h1>
        <TopOutcome study={study} />
        <p className="post-counts"><Counts pieces={countsPieces(study)} /></p>
      </header>

      <nav className="post-rail" aria-label={PAGE.contents}>
        <ol>
          {parts.map((part) => (
            <li key={part.id}><a href={`#${part.id}`} onClick={jump} aria-current={current === part.id ? "location" : undefined}>{part.title}</a></li>
          ))}
        </ol>
        <p><a href="#check" onClick={jump} aria-current={current === "check" ? "location" : undefined}>{PAGE.check}</a></p>
      </nav>

      {parts.map((part) => (
        <section key={part.id} id={part.id} className="doc-section" aria-labelledby={`${part.id}-title`}>
          <h2 id={`${part.id}-title`} className="doc-h2">{part.title}</h2>
          <div className="doc-body">{part.body}</div>
        </section>
      ))}

      <CheckIt study={study} />
      <End study={study} />
    </main>
  );
}
