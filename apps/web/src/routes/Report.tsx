// /reports/<slug>: one recorded report. The two recorded studies are documents drawn here (docs/StudyReport.tsx);
// the earworm sample is the run page in sample mode, fed from the fixture data, as old PublicExample.tsx did.
import { type ComponentType, lazy, Suspense, useEffect } from "react";
import { PAGE } from "../content/copy.docs";
import { STUDIES } from "../content/study";
import { StudyReport } from "../docs/StudyReport";
import { screenCode } from "../lib/screen-code";
import { go } from "../nav";
import { Footer } from "../ui/Footer";
import { NotFound } from "../ui/NotFound";
import { TopBar } from "../ui/TopBar";
import "../styles/docs.css";

/** The run page's props, as the earworm sample used them. */
type RunProps = { id: string; onHome: () => void; onNewRequest?: (seed: string) => void; sample?: boolean };

/** While the run page's code arrives: the bar, one plain line, the footer. */
function Opening() {
  return (
    <>
      <TopBar />
      <main className="page read doc"><p className="muted" role="status">{PAGE.opening}</p></main>
      <Footer />
    </>
  );
}

/** A run page that arrived without the view this page needs: said plainly, never left opening. */
const Missing: ComponentType<RunProps> = () => <NotFound what="report" />;

// The run page is fetched only for the sample, through screenCode() as main.tsx fetches screens: if it does not
// arrive, the screen guard says so and offers a reload. It draws its own bar, main and footer, so the page keeps one
// <main>. Read by name, so this page builds whatever routes/Run.tsx exports.
const RunView = lazy(() => screenCode(import("./Run")).then((m) => {
  const view = (m as Record<string, unknown>).RunView as ComponentType<RunProps> | undefined;
  return { default: view ?? Missing };
}));

function Sample() {
  // The run page leaves the sample's title to the page that shows it. Its effects run before this one.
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
