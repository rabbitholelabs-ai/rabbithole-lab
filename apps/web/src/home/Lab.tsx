// The lab itself: a team of agents that remakes itself and goes one level deeper with every result. From the wide
// width up the figure stands on the left and the words on the right; narrower, the heading, the figure, then the
// three statements. While the figure moves, the statement it is acting out stands a little brighter; without script
// or under reduced motion all three are the same, and none is ever hidden. It names no study and states no result.
import { useCallback, useState } from "react";
import { HOME } from "../content/copy.home";
import { LabFigure } from "./LabFigure";

const W = HOME.lab;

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
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
