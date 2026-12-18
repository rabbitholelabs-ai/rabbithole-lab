// /lab/<id>: an earlier lab as a plain read-only record.
// A stub until its lane fills it in: it names itself inside the page column.
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";

export function Lab({ id }: { id: string }) {
  return (
    <>
      <TopBar />
      <main className="page">
        <h1 className="title">Lab {id}</h1>
      </main>
      <Footer />
    </>
  );
}
