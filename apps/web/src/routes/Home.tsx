// /: the homepage. Four parts: the hero with the goal box, the research lab itself, the agents it plugs into, and the
// film's end card. The build draws it into index.html (src/static.tsx), so it renders without a browser: anything that
// needs one (the canvases, the turning figure, the arcs) starts in an effect.
import { Clients } from "../home/Clients";
import { EndCard } from "../home/EndCard";
import { Hero } from "../home/Hero";
import { Lab } from "../home/Lab";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../styles/home.css";

export function Home() {
  return (
    <>
      <TopBar />
      <main id="main" className="home">
        <Hero />
        <Lab />
        <Clients />
        <EndCard />
      </main>
      <Footer />
    </>
  );
}
