// The homepage. It follows one investigation from a goal to its result: the replay under the hero tells it whole,
// and each section below is one step of the same study. Every word is in home/copy.ts; the study's facts are in home/study.ts.
import { type ReactNode, useEffect, useState } from "react";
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
  // A link from a report arrives with a section's name. The sections are drawn by script, so the browser's own jump
  // can find nothing: land there once they exist, and once more when the fonts settle, unless the visitor has moved.
  useEffect(() => {
    let id = "";
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    let at = -1, live = true;
    const land = () => {
      if (!live || (at >= 0 && Math.abs(scrollY - at) > 1)) return;
      target.scrollIntoView({ block: "start" });
      at = scrollY;
    };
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
