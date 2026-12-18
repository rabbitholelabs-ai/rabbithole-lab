// /reports: the three recorded reports, one line each.
// A stub until its lane fills it in: it names itself inside the page column.
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";

export function Reports() {
  return (
    <>
      <TopBar />
      <main className="page">
        <h1 className="title">Reports</h1>
      </main>
      <Footer />
    </>
  );
}
