// /reports/<slug>: one recorded report.
// A stub until its lane fills it in: it names itself inside the page column.
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";

export function Report({ slug }: { slug: string }) {
  return (
    <>
      <TopBar />
      <main className="page">
        <h1 className="title">Report {slug}</h1>
      </main>
      <Footer />
    </>
  );
}
