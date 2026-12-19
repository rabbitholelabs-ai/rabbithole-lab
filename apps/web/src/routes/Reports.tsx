// /reports: the three recorded reports, one entry each: the question, and one quiet line with how it came out. Under
// the lead, the one way in to /investigation, the featured study told from start to finish.
import { REPORTS } from "../content/copy.docs";
import { ReportList } from "../docs/ReportList";
import { A } from "../nav";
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
          <p><A className="link" href="/investigation">{REPORTS.investigation}</A></p>
        </header>
        <ReportList label={REPORTS.listLabel} />
      </main>
      <Footer />
    </>
  );
}
