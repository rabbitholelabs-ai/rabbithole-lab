// The report of a recorded study, as a page. It holds the same record as the Markdown copy (study-markdown.ts), in the
// same order and the same words: the goal, the review, the question, the experiment, each run, the result, the run
// history and what went back to the agent. Every fact comes from study.ts and the study's recorded review
// (specimens.ts). A part the record does not hold is left out, so a shorter record makes a shorter report.
import { type MouseEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "../brand/icons";
import { EARWORM_EXAMPLE_URL } from "../example-route";
import { TopBar } from "../shell/TopBar";
import { COPY } from "./copy";
import { Call, Checks, chipKind, count, Example, fill, History, Methods, ResultCard, RunItem, Say } from "./parts";
import { Chip } from "./primitives";
import { save } from "./save";
import { SPECIMENS, type Idea, type Specimen } from "./specimens";
import { reviewOf, STUDIES, type Study, studyUrl, totalHours } from "./study";
import { checksLine, DOC, historyGot, ideaTally, labWords, lessonRound, ORIGIN, resultLine, roundsOf, studyMarkdown } from "./study-markdown";
import "./study-report.css";

const P = COPY.parts, A = COPY.record.actions;
/** Words only the page has. Every sentence the Markdown copy also says comes from DOC. */
const W = {
  back: "Back to the homepage",
  connect: "Connect your agent",
  start: "Start a dig",
  contents: "In this report",
  person: "The person",
  theirAgent: "Their agent",
  more: "More from the record",
  sample: "Sample report",
  open: "Open the report",
};
/** The earworm sample: a review with no experiment, kept as its own report. */
const SAMPLE = SPECIMENS.find((s) => s.slug === "earworms");
const two = (n: number) => String(n).padStart(2, "0");

/** What the browser tab says. */
export const studyTitle = (study: Study) => `${study.name} · ${DOC.kind} | ${DOC.brand}`;

type Part = { id: string; title: string; body: ReactNode };

function Goal({ study, review }: { study: Study; review: Specimen | undefined }) {
  return (
    <>
      <p className="study-p">{fill(DOC.asks, { who: study.who })}</p>
      <div className="study-card study-chat">
        <Say who="you" name={W.person}><p>{study.goal}</p></Say>
        <Say who="agent" name={W.theirAgent}><p>{DOC.calls}</p><Call carries={P.sends.goal} agent={W.theirAgent} /></Say>
      </div>
      {review && <p className="study-p">{labWords(review)}</p>}
    </>
  );
}

function IdeaCard({ idea, review }: { idea: Idea; review: Specimen }) {
  const s = review.survivor, won = idea.status === "survived" && idea.id === s.id;
  return (
    <article className="study-card study-idea" data-status={idea.status}>
      <div className="study-idea-head">
        <h3><span>{idea.id}</span>{idea.name}</h3>
        <Chip kind={idea.status === "survived" ? "pass" : idea.status === "struck" ? "fail" : "unknown"}>{DOC.idea[idea.status]}</Chip>
      </div>
      <p className="study-claim">{idea.hypothesis}</p>
      <ul className="study-verdicts">
        {idea.checks.map((c) => <li key={c.id}><span>{c.name}</span><Chip kind={c.result === "pass" && !won ? "plain" : c.result}>{DOC.verdict[c.result]}</Chip></li>)}
      </ul>
      {idea.why && <p className="study-note"><b>{DOC.why}.</b> {idea.why.check}: {DOC.verdict[idea.why.result].toLowerCase()}. {idea.why.note}</p>}
      {won && s.closest && (
        <p className="study-note">
          <b>{DOC.closest}.</b>{" "}
          {s.closest.url ? <a href={s.closest.url} target="_blank" rel="noreferrer">{s.closest.title}<span className="sr">{COPY.footer.newTab}</span></a> : s.closest.title}
          {s.closest.year && ` (${s.closest.year})`}{s.shows && `. ${s.shows}`}
        </p>
      )}
      {won && s.adds && <p className="study-note"><b>{DOC.adds}.</b> {s.adds}</p>}
    </article>
  );
}

function Review({ study, review }: { study: Study; review: Specimen | undefined }) {
  const lead = study.searches === null ? fill(DOC.reviewsSources, { sources: study.sources }) : fill(DOC.reviews, { sources: study.sources, searches: study.searches });
  if (!review) return <p className="study-p">{lead}</p>;
  const after = lessonRound(review);
  return (
    <>
      <p className="study-p">{lead} {ideaTally(review)} {fill(DOC.same, { checks: count(review.criteria.length) })}</p>
      {roundsOf(review).map((round) => (
        <div key={round.n} className="study-round">
          <p className="study-round-head"><b>{fill(DOC.round, { n: round.n })}</b>{round.team.length > 0 && <span><i>{DOC.team}</i><span className="sr">: </span>{round.team.join(", ")}</span>}</p>
          {round.ideas.map((idea) => <IdeaCard key={idea.id} idea={idea} review={review} />)}
          {round.n === after && (
            <div className="study-lessons">
              <p className="tag">{DOC.lessons}</p>
              <ul>{review.lessons.map((lesson) => <li key={lesson}>{lesson}</li>)}</ul>
            </div>
          )}
        </div>
      ))}
      <p className="study-careful">{DOC.careful}</p>
      <div className="study-asks">
        <p className="tag">{DOC.asksOf}</p>
        <dl>{review.criteria.map((c) => <div key={c.id}><dt>{c.name}</dt><dd>{c.question}</dd></div>)}</dl>
      </div>
    </>
  );
}

function Question({ study }: { study: Study }) {
  return (
    <>
      <p className="study-quote">{study.question}</p>
      {study.example.length > 0 && <div className="study-eg"><Example study={study} /></div>}
    </>
  );
}

function Experiment({ study, review }: { study: Study; review: Specimen | undefined }) {
  const s = review?.survivor;
  return (
    <>
      {study.experiment && <p className="study-p">{fill(DOC.named, { name: study.experiment })}{study.sample && ` ${fill(DOC.across, { name: study.experiment, sample: study.sample })}`}</p>}
      {study.plan && (
        <>
          <p className="study-p"><b>{P.proposed}.</b> {study.plan}</p>
          <div className="study-card study-test">
            <Methods study={study} />
            {study.checks.length > 0 && <Checks study={study} show="targets" />}
          </div>
        </>
      )}
      {study.runs.length > 0 && <p className="study-launch"><Icon name="launch" /><span>{DOC.launch}</span></p>}
      {s && (s.test || s.baseline || s.proveWrong) && (
        <dl className="study-lab">
          {s.test && <div><dt>{DOC.labTest}</dt><dd>{s.test}</dd></div>}
          {s.baseline && <div><dt>{DOC.baseline}</dt><dd>{s.baseline}</dd></div>}
          {s.proveWrong && <div><dt>{DOC.falsify}</dt><dd>{s.proveWrong}</dd></div>}
        </dl>
      )}
    </>
  );
}

function Runs({ study }: { study: Study }) {
  return (
    <div className="study-ground on-soil">
      <ol className="runs">{study.runs.map((run) => <RunItem key={run.n} run={run} study={study} />)}</ol>
      <p className="study-stops"><Icon name="check" />{P.stops}</p>
    </div>
  );
}

function Result({ study }: { study: Study }) {
  return (
    <>
      <div className="study-card study-result" data-verdict={study.result.verdict}><ResultCard study={study} wide /></div>
      {study.next && <p className="study-next"><span className="tag">{P.next}</span><span>{study.next}</span></p>}
    </>
  );
}

function Received({ study }: { study: Study }) {
  return (
    <div className="study-card study-chat">
      <Say who="agent" name={W.theirAgent}>
        <Call carries={P.sends.result} back agent={W.theirAgent} />
        <dl className="study-got">
          <div><dt>{DOC.got.result}</dt><dd>{resultLine(study)}</dd></div>
          <div><dt>{DOC.got.checks}</dt><dd>{checksLine(study)}</dd></div>
          {study.runs.length > 0 && <div><dt>{DOC.got.history}</dt><dd>{historyGot(study)}</dd></div>}
          {study.next && <div><dt>{P.next}</dt><dd>{study.next}</dd></div>}
          <div><dt>{DOC.got.report}</dt><dd><a href={studyUrl(study)}>{ORIGIN.replace(/^https?:\/\//, "")}{studyUrl(study)}</a></dd></div>
        </dl>
      </Say>
    </div>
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
    { id: "result", title: DOC.result, body: <Result study={study} /> },
    ran && { id: "history", title: P.history, body: <History study={study} /> },
    { id: "received", title: DOC.received, body: <Received study={study} /> },
  ];
  return parts.filter((part): part is Part => Boolean(part));
}

/** The part being read: the last one whose heading has passed the upper third of the screen. A part chosen in the
 *  contents stays marked until the reader scrolls on from where it landed: a short part's heading can land above that
 *  line together with the next one's, which would otherwise be marked instead. */
const LEAVE = 48; // px of scrolling, from where a chosen part landed, that hands the mark back to the reading line
function useCurrent(ids: string[]) {
  const [at, setAt] = useState(ids[0]);
  const chosen = useRef<{ id: string; y: number } | null>(null);
  const key = ids.join(" ");
  useEffect(() => {
    const all = key.split(" ");
    let frame = 0;
    const read = () => {
      frame = 0;
      const pick = chosen.current;
      if (pick && (Number.isNaN(pick.y) || Math.abs(scrollY - pick.y) < LEAVE)) return setAt(pick.id);
      chosen.current = null;
      const line = innerHeight * .34;
      let now = all[0];
      for (const id of all) if ((document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line) now = id;
      // At the foot of the page the last parts are too short to reach the line.
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) now = all[all.length - 1];
      setAt(now);
    };
    const on = () => { frame ||= requestAnimationFrame(read); };
    read();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, [key]);
  // A link in the contents marks its part at once. The page lands there on the next frame, and the mark holds from that spot.
  const choose = useCallback((id: string) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    chosen.current = { id, y: NaN };
    setAt(id);
    requestAnimationFrame(() => requestAnimationFrame(() => { if (chosen.current?.id === id) chosen.current.y = scrollY; }));
  }, []);
  return [at, choose] as const;
}

/** The copy to keep. The button says when the download has started and keeps its width while it does. */
function Keep({ study }: { study: Study }) {
  const [status, setStatus] = useState<"" | "started" | "failed">("");
  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(""), 3500);
    return () => clearTimeout(t);
  }, [status]);
  const keep = () => {
    try {
      save(`rabbithole-${study.slug}.md`, studyMarkdown(study));
      setStatus("started");
    } catch {
      setStatus("failed");
    }
  };
  return (
    <p className="study-keep">
      <button type="button" className="btn" aria-label={A.download} onClick={keep}>
        <Icon name={status === "started" ? "check" : "papers"} flat />
        <span className="swap"><span data-on={status !== "started"}>{A.download}</span><span data-on={status === "started"}>{A.started}</span></span>
      </button>
      <span className="study-keep-note" role="status">{status === "failed" ? A.failed : <span className="sr">{status === "started" ? A.started : ""}</span>}</span>
    </p>
  );
}

function Counts({ study }: { study: Study }) {
  const ran = study.runs.length > 0;
  return (
    <dl className="study-counts">
      <div><dt>{DOC.counts.sources}</dt><dd>{study.sources}</dd></div>
      {study.searches !== null && <div><dt>{DOC.counts.searches}</dt><dd>{study.searches}</dd></div>}
      {ran && <div><dt>{DOC.counts.runs}</dt><dd>{study.runs.length}</dd></div>}
      {ran && <div><dt>{DOC.counts.compute}</dt><dd>{totalHours(study)}</dd></div>}
      {study.sample && <div><dt>{DOC.counts.sample}</dt><dd>{study.sample}</dd></div>}
    </dl>
  );
}

/** The other reports on the site: the other recorded study, with its result, and the earworm sample. */
function Others({ study }: { study: Study }) {
  return (
    <aside className="sec study-more" aria-labelledby="study-more-title">
      <div className="in">
        <h2 id="study-more-title" className="tag">{W.more}</h2>
        <ul>
          {STUDIES.filter((other) => other.slug !== study.slug).map((other) => (
            <li key={other.slug}>
              <a className="study-link" href={studyUrl(other)}>
                <span className="tag">{DOC.kind} · {other.field}</span>
                <b>{other.question ?? other.goal}</b>
                <span className="study-link-foot"><Chip kind={chipKind(other.result.verdict)}>{other.result.word}</Chip><span>{other.result.number}</span><i aria-hidden="true">›</i></span>
              </a>
            </li>
          ))}
          {SAMPLE && (
            <li>
              <a className="study-link" href={EARWORM_EXAMPLE_URL}>
                <span className="tag">{W.sample} · {SAMPLE.field}</span>
                <b>{SAMPLE.question}</b>
                <span className="study-link-foot"><span>{ideaTally(SAMPLE)}</span><i aria-hidden="true">›</i></span>
              </a>
            </li>
          )}
        </ul>
      </div>
    </aside>
  );
}

export function StudyReport({ study }: { study: Study }) {
  const parts = partsOf(study);
  const [at, choose] = useCurrent(parts.map((part) => part.id));
  return (
    <div className="cross study">
      <TopBar links={[{ label: W.back, href: "/#record" }, { label: W.connect, href: "/#agents" }]} action={{ label: W.start, href: "/" }} />
      <main>
        <div className="sec soil study-top">
          <div className="in">
            <div className="study-lead">
              <p className="study-kind"><span>{DOC.kind}</span><i aria-hidden="true">·</i><span>{study.field}</span></p>
              <h1 className="title">{study.question ?? study.goal}</h1>
              <Counts study={study} />
              <Keep study={study} />
            </div>
            <div className="study-sum on-paper"><ResultCard study={study} checks={false} /></div>
          </div>
        </div>

        <div className="sec study-body">
          <div className="in">
            <nav className="study-toc" aria-label={W.contents}>
              <p className="tag">{W.contents}</p>
              <ol>
                {parts.map((part, k) => (
                  <li key={part.id}><a href={`#${part.id}`} aria-current={at === part.id ? "true" : undefined} onClick={choose(part.id)}><i aria-hidden="true">{two(k + 1)}</i>{part.title}</a></li>
                ))}
              </ol>
            </nav>
            <div className="study-parts">
              {parts.map((part, k) => (
                <section key={part.id} id={part.id} className="study-part" aria-labelledby={`${part.id}-title`}>
                  <div className="study-part-head"><span aria-hidden="true">{two(k + 1)}</span><h2 id={`${part.id}-title`}>{part.title}</h2></div>
                  {part.body}
                </section>
              ))}
            </div>
          </div>
        </div>

        <Others study={study} />
      </main>
      <footer className="sec study-foot">
        <div className="in">
          <p>{COPY.footer.smallPrint}</p>
          <a className="more" href="/#record">{W.back}<i aria-hidden="true">›</i></a>
        </div>
      </footer>
    </div>
  );
}
