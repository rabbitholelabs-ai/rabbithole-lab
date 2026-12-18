// /reports: the three recorded reports, one entry each: the question, and one quiet line with how it came out.
import { REPORTS } from "../content/copy.docs";
import { ReportList } from "../docs/ReportList";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../styles/docs.css";

export function Reports() {
  return (
    <>
      <TopBar />
      <main id="main" className="page read doc">
        <header className="doc-head">
          <h1 className="display">{REPORTS.title}</h1>
          <p className="lead">{REPORTS.lead}</p>
        </header>
        <ReportList label={REPORTS.listLabel} />
      </main>
      <Footer />
    </>
  );
}
