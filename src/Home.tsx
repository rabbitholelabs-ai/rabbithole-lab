// The homepage: one descent from a question at the surface to an entry in the record.
// Each section lives in src/home/ and owns its own styles. Words are in src/home/copy.ts.
import { type ReactNode, useState } from "react";
import { EARWORM_EXAMPLE_URL } from "./example-route";
import { Access } from "./home/Access";
import { Agents } from "./home/Agents";
import type { Typed } from "./home/Ask";
import { Closing, Footer } from "./home/Closing";
import { COPY } from "./home/copy";
import { Descent } from "./home/Descent";
import { Bar, Hero } from "./home/Hero";
import { Launch } from "./home/Launch";
import { DepthGauge } from "./home/motion/DepthGauge";
import { Notebook } from "./home/Notebook";
import { Proof } from "./home/Proof";
import { Replay } from "./home/Replay";
import { Specimens } from "./home/Wall";
import { Why } from "./home/Why";

export function Home({ here, typed, labs, onStart, onDirect }: { here: number; typed: Typed; labs: ReactNode; onStart: (topic: string) => void; onDirect: (question: string) => void }) {
  const [replay, setReplay] = useState(0);
  return (
    <div className="cross">
      <Bar here={here} />
      <main>
        <DepthGauge />
        <Hero typed={typed} onStart={onStart} onDirect={onDirect} onWatch={() => setReplay(n => n + 1)} />
        <section id="replay" tabIndex={-1} className="stage" aria-label="Replay of a real lab run">
          <div className="in">
            <Replay key={replay} title={COPY.replay.titlePrefix} states={COPY.replay.states} />
            <p className="stage-caption">{COPY.replay.caption} <a className="more" href={EARWORM_EXAMPLE_URL}>Read this run’s report<i aria-hidden="true">›</i></a></p>
          </div>
          <Proof />
        </section>
        <Why onDirect={onDirect} />
        <Descent />
        <Notebook />
        <Launch />
        <Agents />
        <Specimens onDirect={onDirect} />
        <Access />
        <Closing labs={labs} onStart={onStart} onDirect={onDirect} />
      </main>
      <Footer />
    </div>
  );
}
