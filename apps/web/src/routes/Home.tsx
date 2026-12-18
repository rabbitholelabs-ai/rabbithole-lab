// /: the homepage. Four parts: the hero with the goal box, one investigation, the apps it works in, and the film's
// end card. The build draws it into index.html (src/static.tsx), so it renders without a browser: anything that needs
// one (the canvases, the drift, the arcs) starts in an effect.
import { Clients } from "../home/Clients";
import { EndCard } from "../home/EndCard";
import { Hero } from "../home/Hero";
import { Investigation } from "../home/Investigation";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../styles/home.css";

export function Home() {
  return (
    <>
      <TopBar />
      <main id="main" className="home">
        <Hero />
        <Investigation />
        <Clients />
        <EndCard />
      </main>
      <Footer />
    </>
  );
}
