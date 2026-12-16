// The homepage. It follows one investigation from a goal to its result: the replay under the hero tells it whole,
// and each section below is one step of the same study. Every word is in home/copy.ts; the study's facts are in home/study.ts.
import { type ReactNode, useLayoutEffect, useState } from "react";
import { connectionFromHash } from "./Connect";
import { Agents } from "./home/Agents";
import type { Typed } from "./home/Ask";
import { Closing, Footer } from "./home/Closing";
import { Experiment } from "./home/Experiment";
import { Faq } from "./home/Faq";
import { Bar, Hero } from "./home/Hero";
import { Proof } from "./home/Proof";
import { Question } from "./home/Question";
import { Record } from "./home/Record";
import { Stage } from "./home/Stage";
import { Trails } from "./home/Trails";
import { moveFocus } from "./shell/focus";

// Sections of the earlier homepage that links still name, and where the same story is told now.
const FORMER: Partial<Record<string, string>> = {
  why: "question", // the recorded digs to pick from now open the question
  how: "replay", // one question followed all the way down is the replay
  notebook: "record", // the notebook page is kept with the report
  launch: "experiment", // the run on Rabbithole's hardware
  specimens: "question", // the ideas that survived, with the ones struck down
  access: "start", // the ways in: a goal on the website, or the agent's reference
};

export function Home({ typed, labs, onStart, onDirect }: { typed: Typed; labs: ReactNode; onStart: (topic: string) => void; onDirect: (question: string) => void }) {
  // Each press of "Watch one investigation" plays the replay from the start.
  const [watch, setWatch] = useState(0);
  // The keyboard goes with it, so the next Tab continues in the replay rather than in the hero above it.
  const play = () => {
    setWatch((n) => n + 1);
    const replay = document.getElementById("replay");
    replay?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    moveFocus(replay);
  };
  // A link from a report or another site arrives with a section's name. The browser's own jump into the drawing in
  // index.html races the app replacing that drawing, so the app lands there itself before its first paint, again on the
  // next frame, and once more when the fonts settle, unless the visitor has moved.
  useLayoutEffect(() => {
    let id = "";
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    // A link to the agents' setup lands on its panel, as the section does when it opens it (src/home/Agents.tsx).
    if (connectionFromHash(`#${id}`)) id = "connect";
    const target = id ? document.getElementById(FORMER[id] ?? id) : null;
    if (!target) return;
    let at = -1, live = true;
    const land = () => {
      if (!live || (at >= 0 && Math.abs(scrollY - at) > 1)) return;
      target.scrollIntoView({ block: "start" });
      at = scrollY;
    };
    land();
    const frame = requestAnimationFrame(land);
    void document.fonts?.ready.then(land);
    return () => { live = false; cancelAnimationFrame(frame); };
  }, []);
  return (
    <div className="cross">
      <Bar />
      <main>
        <Hero typed={typed} onStart={onStart} onDirect={onDirect} onWatch={play} />
        <Stage watch={watch} />
        <Proof />
        <Question />
        <Experiment />
        <Agents />
        <Trails />
        <Record />
        <Faq />
        <Closing labs={labs} onStart={onStart} onDirect={onDirect} />
      </main>
      <Footer />
    </div>
  );
}
