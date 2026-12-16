import { createRoot } from "react-dom/client";
import { type ExampleRoute, STUDY_EXAMPLES } from "./example-route";
import { screenFailed } from "./screen-code";
import { TopBar } from "./shell/TopBar";
import "./style.css";

/** A public example is a named document: the earworm sample report, or the report of a recorded study.
    Each kind of report loads on its own, so one never waits for the other's code or its data.
    If that code does not arrive, the page reloads once by itself, then says so (src/screen-code.ts). */
export async function renderExample(route: ExampleRoute) {
  const root = () => createRoot(document.getElementById("root")!);
  try {
    if (route === "earworms") {
      const { RunPage } = await import("./RunPage");
      document.title = "Earworm sample report | Rabbithole";
      root().render(<RunPage id="example-earworms" sample onHome={() => location.assign("/#get-title")} />);
      return;
    }
    if (STUDY_EXAMPLES.some((slug) => slug === route)) {
      const [{ STUDIES }, { StudyReport, studyTitle }] = await Promise.all([import("./home/study"), import("./home/StudyReport")]);
      const study = STUDIES.find((s) => s.slug === route);
      if (study) {
        document.title = studyTitle(study);
        root().render(<StudyReport study={study} />);
        return;
      }
    }
  } catch {
    screenFailed();
    return;
  }
  document.title = "Example unavailable | Rabbithole";
  root().render(<div className="shell"><TopBar links={[{ label: "Back to the homepage", href: "/" }]} action={{ label: "Start a dig", href: "/" }} /><main className="runpage"><section className="rp-head"><div className="shell-in rp-in rp-state">
    <h1>This example is unavailable.</h1><div className="actions"><a className="sbtn" href="/">Back to the homepage</a></div>
  </div></section></main></div>);
}
