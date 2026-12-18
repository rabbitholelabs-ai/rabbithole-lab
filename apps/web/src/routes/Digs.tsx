// /digs: Your digs, from the research API, then any earlier labs.
// A stub until its lane fills it in: it names itself inside the page column.
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";

export function Digs() {
  return (
    <>
      <TopBar />
      <main className="page">
        <h1 className="title">Digs</h1>
      </main>
      <Footer />
    </>
  );
}
