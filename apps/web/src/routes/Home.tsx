// /: the homepage. The build draws it into index.html (src/static.tsx), so it must render without a browser.
// A stub until its lane fills it in. It already holds the three marks the build checks for in the drawn frame:
// the headline (#hero-title), the lead (.lead) and the investigation section (#investigation).
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";

export function Home() {
  return (
    <>
      <TopBar />
      <main className="page stack-6">
        <section id="goal" className="stack-3">
          <h1 id="hero-title" className="display">Give your agent a research lab.</h1>
          <p className="lead">Tell your AI agent a goal. Rabbithole derives a question worth testing, runs the experiments and brings the results back.</p>
        </section>
        <section id="investigation">
          <h2 className="title">Home</h2>
        </section>
      </main>
      <Footer />
    </>
  );
}
