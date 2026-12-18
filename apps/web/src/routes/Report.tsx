// /reports/<slug>: one recorded report. The two recorded studies are documents drawn here (docs/StudyReport.tsx);
// the earworm sample is the run page in sample mode, fed from fixtures, as it was before.
import { type ComponentType, lazy, Suspense, useEffect } from "react";
import { PAGE } from "../content/copy.docs";
import { STUDIES } from "../content/study";
import { StudyReport } from "../docs/StudyReport";
import { go } from "../nav";
import { Footer } from "../ui/Footer";
import { NotFound } from "../ui/NotFound";
import { TopBar } from "../ui/TopBar";
import "../styles/docs.css";

/** The run page's props, as the earworm sample used them. */
type RunProps = { id: string; onHome: () => void; onNewRequest?: (seed: string) => void; sample?: boolean };

/** While the run page's code arrives, or if it has none to give yet: the bar, one plain line, the footer. */
function Opening() {
  return (
    <>
      <TopBar />
      <main className="page read doc"><p className="muted" role="status">{PAGE.opening}</p></main>
      <Footer />
    </>
  );
}

// The run page is fetched only for the sample. Read by name, so this page builds and shows its plain line even
// before routes/Run.tsx exports `RunView`.
const RunView = lazy(() => import("./Run").then((m) => {
  const view = (m as Record<string, unknown>).RunView as ComponentType<RunProps> | undefined;
  return { default: view ?? (Opening as ComponentType<RunProps>) };
}));

function Sample() {
  useEffect(() => { document.title = PAGE.earworm; }, []);
  return (
    <Suspense fallback={<Opening />}>
      <RunView id="example-earworms" sample onHome={() => go("/reports")} />
    </Suspense>
  );
}

export function Report({ slug }: { slug: string }) {
  if (slug === "earworms") return <Sample />;
  const study = STUDIES.find((s) => s.slug === slug);
  if (!study) return <NotFound what="report" />;
  return (
    <>
      <TopBar />
      <StudyReport study={study} />
      <Footer />
    </>
  );
}
