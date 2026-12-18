// The first screen: the promise, the lead and the goal box, over the living ground (motion/Burrow.tsx), which keeps
// clear of every word in this section.
import { HOME } from "../content/copy.home";
import { Burrow } from "../motion/Burrow";
import { Ask } from "./Ask";

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <Burrow />
      <div className="hero-in">
        <h1 id="hero-title" className="display">{HOME.hero.title}</h1>
        <p className="lead">{HOME.hero.lead}</p>
        <Ask />
      </div>
    </section>
  );
}
