// The lab itself: what giving an agent a research lab means. One statement, the three things the lab does as three
// beats, and one link to an investigation told from start to finish; the figure beside them (under them on narrower
// screens). It names no study and states no result: those live in Reports and on /investigation.
import { HOME } from "../content/copy.home";
import { A } from "../nav";
import { LabFigure } from "./LabFigure";

const W = HOME.lab;

export function Lab() {
  return (
    <section id="lab" className="home-band lab" aria-labelledby="lab-title">
      <div className="home-col lab-in">
        <div className="lab-text">
          <h2 id="lab-title" className="statement">{W.heading}</h2>
          <ul className="lab-beats">
            {W.beats.map((beat) => (
              <li key={beat.title}>
                <h3 className="lab-beat">{beat.title}</h3>
                <p className="lab-beat-text">{beat.text}</p>
              </li>
            ))}
          </ul>
          <A className="link lab-more" href="/investigation">{W.more}</A>
        </div>
        <div className="lab-figure">
          <LabFigure label={W.figure} />
        </div>
      </div>
    </section>
  );
}
