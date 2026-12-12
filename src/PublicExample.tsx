import { createRoot } from "react-dom/client";
import type { ExampleRoute } from "./example-route";
import { RunPage } from "./RunPage";
import { TopBar } from "./shell/TopBar";
import "./style.css";

export function renderExample(route: ExampleRoute) {
  const root = createRoot(document.getElementById("root")!);
  if (route === "earworms") {
    document.title = "Earworm sample report | Rabbithole";
    root.render(<RunPage id="example-earworms" sample onHome={() => location.assign("/#get-title")} />);
    return;
  }
  document.title = "Example unavailable | Rabbithole";
  root.render(<div className="shell"><TopBar links={[{ label: "Back to homepage", href: "/" }]} action={{ label: "Start a dig", href: "/" }} /><main className="runpage"><section className="rp-head"><div className="shell-in rp-in rp-state">
    <h1>This example is unavailable.</h1><div className="actions"><a className="sbtn" href="/">Back to Rabbithole</a></div>
  </div></section></main></div>);
}
