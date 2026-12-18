// /run/<id>: the run page.
// A stub until its lane fills it in: it names itself inside the page column.
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";

export function Run({ id }: { id: string }) {
  return (
    <>
      <TopBar />
      <main className="page">
        <h1 className="title">Run {id}</h1>
      </main>
      <Footer />
    </>
  );
}
