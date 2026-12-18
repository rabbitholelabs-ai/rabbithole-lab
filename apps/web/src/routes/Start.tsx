// /start?goal=<text>: the guided start.
// A stub until its lane fills it in: it names itself inside the page column.
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";

export function Start({ goal }: { goal: string }) {
  return (
    <>
      <TopBar />
      <main className="page">
        <h1 className="title">Start {goal}</h1>
      </main>
      <Footer />
    </>
  );
}
