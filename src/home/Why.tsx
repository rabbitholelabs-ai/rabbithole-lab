// The recorded digs as a piece of product interface: choose a dig, choose an idea, read why it was struck down or
// what survived. Everything is drawn settled, straight from the recording: nothing counts up or types itself in.
// Every dig sits in one grid cell and so does every idea inside a dig, so no choice changes the height of the page.
import { useState, type ReactNode } from "react";
import { Icon } from "../brand/icons";
import { Rabbit } from "../Rabbit";
import { COPY } from "./copy";
import { fill } from "./parts";
import { Chip, Panes, Window } from "./primitives";
import { SPECIMENS, type Idea, type Specimen, type Verdict } from "./specimens";
import { ENCRYPTED } from "./study";
import "./why.css";

const C = COPY.question, P = COPY.parts;
/** The digs the explorer shows. The first is the review behind the study the whole page follows. */
const DIGS = ["ckks", "perovskite", "cats", "earworms"].flatMap((slug) => SPECIMENS.filter((s) => s.slug === slug));
/** The earworm dig's cost is not a recorded estimate, so it is never shown. */
const costed = (run: Specimen) => run.slug !== "earworms";

const clock = (s: number) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`);
const longDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const MARKS: Record<Verdict, ReactNode> = {
  pass: <path d="M2.6 6.4 5 8.8l4.4-5.4" />,
  fail: <path d="M3.2 3.2l5.6 5.6M8.8 3.2 3.2 8.8" />,
  unknown: <path d="M4.2 4.4a1.8 1.8 0 1 1 2.9 1.5c-.7.5-1.1.8-1.1 1.6M6 9.6v.1" />,
};
/** The rabbit sleeps beside a struck-down idea and leaps beside the survivor. Nowhere else. */
const POSE = { struck: "asleep", survived: "leaping", unreviewed: "idle" } as const;

/** The verdict on an idea in one word. A struck idea that failed the prior-work check is already known. */
function verdictOf(idea: Idea) {
  if (idea.status === "survived") return { word: C.verdicts.survived, kind: "pass" } as const;
  if (idea.status === "unreviewed") return { word: C.verdicts.unknown, kind: "unknown" } as const;
  const known = idea.checks.some((c) => c.id === "K1" && c.result === "fail");
  return { word: known ? C.verdicts.known : C.verdicts.struck, kind: "fail" } as const;
}
/** The lesson a strike left behind: the lab keeps it for the rounds that follow, so the last round leaves none. */
const lessonOf = (run: Specimen, idea: Idea) => (idea.status === "struck" && idea.cycle < run.cycles ? run.lessons[0] : undefined);

function DigTab({ run }: { run: Specimen }) {
  const [first, ...rest] = run.field.split(" ");
  return (
    <span className="q-dig-tab">
      <span className="q-dig-field">{first}{rest.length > 0 && <span className="q-dig-rest"> {rest.join(" ")}</span>}</span>
      <span className="q-dig-name">{run.curiosity}</span>
    </span>
  );
}

function IdeaTab({ idea, many }: { idea: Idea; many: boolean }) {
  return (
    <>
      <span className="q-den" data-status={idea.status}><Rabbit pose={POSE[idea.status]} /></span>
      <span className="q-tab-id">{idea.id}</span>
      <span className={many ? "sr" : "q-tab-name"}>{idea.name}</span>
      <span className="sr">, {verdictOf(idea).word}</span>
    </>
  );
}

function IdeaPane({ run, idea }: { run: Specimen; idea: Idea }) {
  const verdict = verdictOf(idea), won = idea.status === "survived";
  const misses = idea.checks.filter((c) => c.result !== "pass");
  const lesson = lessonOf(run, idea), prior = won ? run.survivor.closest : null;
  return (
    <div className="q-idea" data-status={idea.status} tabIndex={0}>
      <div className="q-idea-head">
        <p className="q-idea-name"><b>{idea.name}</b><span>{idea.id}</span></p>
        <ul className="q-ks">
          {idea.checks.map((c) => (
            <li key={c.id} title={`${c.name} · ${C.checkWords[c.result]}`}>
              <Chip kind={c.result === "pass" ? (won ? "pass" : "plain") : c.result}>
                <span aria-hidden="true">{c.id}</span>
                <svg viewBox="0 0 12 12" className="q-mark" aria-hidden="true">{MARKS[c.result]}</svg>
                <span className="sr">{c.id}, {c.name}: {C.checkWords[c.result]}.</span>
              </Chip>
            </li>
          ))}
        </ul>
        <Chip kind={verdict.kind}>{verdict.word}</Chip>
      </div>
      <p className="q-claim">{idea.hypothesis}</p>
      {misses.map((c) => (
        <div key={c.id} className="q-miss">
          <p className="q-miss-head"><b>{c.id} · {c.name}</b><span>{C.checkWords[c.result]}</span></p>
          {idea.why?.check === c.name && <p className="q-note">{idea.why.note}</p>}
        </div>
      ))}
      {lesson && <p className="q-lesson"><span className="tag">{P.lesson}</span><span className="sr">: </span>{lesson}</p>}
      {won && (
        <dl className="q-prior">
          {prior && (
            <div>
              <dt className="tag">{C.closest}</dt>
              <dd>
                {prior.url ? <a href={prior.url} target="_blank" rel="noreferrer">{prior.title}<Icon name="external" /><span className="sr">{COPY.footer.newTab}</span></a> : prior.title}
                {prior.year && <span className="q-year">{prior.year}</span>}
              </dd>
            </div>
          )}
          {run.survivor.adds && <div><dt className="tag">{C.adds}</dt><dd>{run.survivor.adds}</dd></div>}
        </dl>
      )}
    </div>
  );
}

function Dig({ run, picked, onPick }: { run: Specimen; picked: string; onPick: (id: string) => void }) {
  const struck = run.ideas.filter((i) => i.status === "struck").length, survived = run.ideas.filter((i) => i.status === "survived").length;
  const many = run.ideas.length > 3;
  return (
    <div className="q-dig">
      <div className="q-dig-head">
        <p className="tag">{run.slug === ENCRYPTED.specimen ? C.lab : P.questionLabel}</p>
        <p className="q-dig-q">{run.question}</p>
        <p className="q-meta">
          <span className="q-wide">{fill(C.meta.ran, { date: longDate(run.ranOn) })}</span>
          <span>{fill(C.meta.searches, { n: run.searches })}</span>
          <span>{fill(C.meta.sources, { n: run.sources })}</span>
          <span>{run.cycles === 1 ? C.meta.round : fill(C.meta.rounds, { n: run.cycles })}</span>
        </p>
      </div>
      <dl className="q-tally">
        <div data-k="proposed"><dt>{C.counters.proposed}</dt><dd>{run.ideas.length}</dd></div>
        <div data-k="struck"><dt>{C.counters.struck}</dt><dd>{struck}</dd></div>
        <div data-k="survived"><dt>{C.counters.survived}</dt><dd>{survived}</dd></div>
        <div data-k="time" className="q-wide"><dt>{C.counters.time}</dt><dd>{clock(run.seconds)}</dd></div>
        {costed(run) && <div data-k="cost" className="q-wide"><dt>{C.counters.cost}</dt><dd>${run.costUsd}</dd></div>}
      </dl>
      <Panes
        className={`q-ideas ${many ? "q-many" : ""}`} label={C.ideasLabel} idPrefix={`q-${run.slug}`} selected={picked} onSelect={onPick}
        items={run.ideas.map((idea) => ({ id: idea.id, label: <IdeaTab idea={idea} many={many} />, pane: <IdeaPane run={run} idea={idea} /> }))}
      />
    </div>
  );
}

export function Why() {
  const [dig, setDig] = useState(DIGS[0].slug);
  // The idea open in each dig. A dig opens on its first idea.
  const [picked, setPicked] = useState<Record<string, string>>({});
  return (
    <Window title={C.listHeading} className="q-win">
      <Panes
        className="q-digs" label={C.listHeading} idPrefix="q-dig" selected={dig} onSelect={setDig}
        items={DIGS.map((run) => ({
          id: run.slug,
          label: <DigTab run={run} />,
          pane: <Dig run={run} picked={picked[run.slug] ?? run.ideas[0].id} onPick={(id) => setPicked((was) => ({ ...was, [run.slug]: id }))} />,
        }))}
      />
    </Window>
  );
}
