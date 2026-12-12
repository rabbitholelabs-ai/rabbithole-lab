// The specimen wall: six real surviving ideas, each with the rivals that fell, its closest earlier work and a way to prove it wrong.
import { useRef, useState } from "react";
import { Icon } from "../brand/icons";
import { Rabbit } from "../Rabbit";
import { COPY } from "./copy";
import { Head, More, Section, useInView } from "./primitives";
import { SPECIMENS, type Specimen } from "./specimens";
import "./wall.css";

const C = COPY.specimens;
// Lines this section needs that copy.ts does not hold yet.
const LOCAL_COPY = { dig: "Dig this question yourself", showAll: "Show all six", showFewer: "Show fewer" };
const FIRST = 3; // cards a phone shows before "Show all six"

function Card({ s, column, landing, onDirect }: { s: Specimen; column: number; landing: boolean; onDirect: (question: string) => void }) {
  const v = s.survivor, struck = s.ideas.filter((i) => i.status === "struck").length;
  const showCost = s.slug !== "earworms"; // The legacy sample has a fixture price, not a recorded spend.
  // The survivor leaps once, the first time its card comes into view. Nothing else arrives.
  const card = useRef<HTMLLIElement>(null), met = useInView(card, { once: true, margin: "0px 0px -18% 0px" });
  // The earlier paper's last word, its arrow and its year stay on one line.
  const cut = v.closest ? v.closest.title.lastIndexOf(" ") + 1 : 0;
  const prior = v.closest && <>{v.closest.title.slice(0, cut)}<span className="wall-tail">{v.closest.title.slice(cut)}{v.closest.url && <Icon name="external" />}{v.closest.year && <span className="wall-year">{v.closest.year}</span>}</span></>;
  return (
    <li ref={card} className="wall-card" data-leapt={met || undefined} style={{ ["--col" as string]: column }} tabIndex={landing ? -1 : undefined}>
      <p className="wall-top">
        <span className="mono-label">{s.field}</span>
        <span className="wall-cost">
          {showCost && <><span className="sr">{C.card.cost} </span>${s.costUsd}<i aria-hidden="true"> · </i></>}
          <span className="sr">{C.card.time} </span>{s.seconds} s
        </span>
      </p>
      <h3 className="wall-claim">
        <span className="wall-status"><b>Hypothesis</b> · Test not run</span>
        {v.claim}
      </h3>
      <p className="wall-fate">
        <span className="wall-rabbits" aria-hidden="true">{Array.from({ length: struck }, (_, i) => <Rabbit key={i} pose="asleep" />)}<Rabbit pose="leaping" /></span>
        <span>
          <span className="sr">{struck} struck down. </span>
          Survived AI review
        </span>
      </p>
      {v.closest && (
        <div className="wall-prior">
          <h4 className="mono-label">{C.card.closest}</h4>
          <p>{v.closest.url ? <a href={v.closest.url} target="_blank" rel="noreferrer">{prior}</a> : prior}</p>
        </div>
      )}
      {v.proveWrong && (
        <details className="wall-wrong">
          <summary><Icon name="plus" />{v.test ? "Proposed test" : C.card.falsify}<span className="sr"> for {v.name}</span></summary>
          {v.test && <p>{v.test}</p>}
          <p>{v.test && <b>{COPY.notebook.fields.falsify}</b>}{v.proveWrong}</p>
        </details>
      )}
      <More onClick={() => onDirect(s.question)}>{LOCAL_COPY.dig}<span className="sr"> in {s.field}</span></More>
    </li>
  );
}

export function Specimens({ onDirect }: { onDirect: (question: string) => void }) {
  const grid = useRef<HTMLUListElement>(null), toggle = useRef<HTMLButtonElement>(null);
  const [all, setAll] = useState(false);
  // On a phone the rest arrive in place and the keyboard lands on the first new card. Folding them away keeps the button in view.
  const flip = () => {
    setAll(!all);
    requestAnimationFrame(() => all ? toggle.current?.scrollIntoView({ block: "center" }) : (grid.current?.children[FIRST] as HTMLElement | undefined)?.focus());
  };

  return (
    <Section id="specimens" depth={6} label={C.label}>
      <Head title={C.h2} lede={C.sub} />
      <ul ref={grid} className="wall-grid" data-all={all}>
        {SPECIMENS.map((s, i) => <Card key={s.slug} s={s} column={i % 3} landing={i === FIRST} onDirect={onDirect} />)}
      </ul>
      {SPECIMENS.length > FIRST && <p className="wall-more"><button ref={toggle} type="button" className="btn quiet" aria-expanded={all} onClick={flip}>{all ? LOCAL_COPY.showFewer : LOCAL_COPY.showAll}<Icon name="plus" flat /></button></p>}
    </Section>
  );
}
