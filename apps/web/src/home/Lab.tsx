// The lab itself: a team of agents that remakes itself and goes one level deeper with every result. From the wide
// width up the figure stands on the left and the words on the right; narrower, the heading, the figure, then the
// three statements. While the figure moves, the statement it is acting out stands a little brighter; without script
// or under reduced motion all three are the same, and none is ever hidden. It names no study and states no result.
import { useCallback, useState } from "react";
import { HOME } from "../content/copy.home";
import { LabFigure } from "./LabFigure";

const W = HOME.lab;

/** One quiet line of names under a statement: what the lab reads, or how it reaches your agent. A list, so each name
    is read on its own; the dots between them are drawn in CSS and not read aloud. */
function Names({ list }: { list: { label: string; names: readonly string[] } | null }) {
  if (!list) return null;
  return <ul className="lab-step-names" aria-label={list.label}>{list.names.map((name) => <li key={name}>{name}</li>)}</ul>;
}

export function Lab() {
  const [beat, setBeat] = useState<0 | 1 | 2 | null>(null);
  const onBeat = useCallback((b: 0 | 1 | 2 | null) => setBeat(b), []);
  return (
    <section id="lab" className="home-band lab" aria-labelledby="lab-title">
      <div className="home-col lab-in">
        <h2 id="lab-title" className="statement lab-title">
          {W.heading.map((line, i) => <span key={line} className="lab-line">{i > 0 ? " " : ""}{line}</span>)}
        </h2>
        <div className="lab-figure">
          <LabFigure label={W.figure} onBeat={onBeat} />
        </div>
        <ul className="lab-steps" data-beat={beat ?? undefined}>
          {W.statements.map((step, i) => (
            <li key={step.title} className="lab-step" data-on={beat === i ? "" : undefined}>
              <h3 className="lab-step-title">{step.title}</h3>
              <p className="lab-step-text">{step.text}</p>
              <Names list={"sources" in step ? step.sources : "channels" in step ? step.channels : null} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
