// Around every screen (src/main.tsx). If the screen's code did not arrive (lib/screen-code.ts), the page reloads once
// by itself; otherwise, or if the screen fails in any other way, it says so with a reload and the way home, so the
// page is never left blank. A new address is a new screen, so Back and Forward always get a fresh try.
import { Component, type ReactNode } from "react";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import { CodeMissing, countReload, here, mayReload, NOT_LOADED, tabStore } from "./screen-code";

/** The screen that says the page did not load. While the page reloads by itself, it says that instead. */
export function NotLoaded({ reloading = false }: { reloading?: boolean }) {
  return (
    <>
      <TopBar />
      <main id="main" className="page">
        <div className="read stack-4">
          {reloading ? <p className="lead" role="status">{NOT_LOADED.reloading}</p> : <>
            <h1 className="title">{NOT_LOADED.title}</h1>
            <p className="lead">{NOT_LOADED.why}</p>
            <p className="notfound-ways">
              <button type="button" className="btn-quiet" onClick={() => location.reload()}>{NOT_LOADED.reload}</button>
              <a className="link" href="/">{NOT_LOADED.home}</a>
            </p>
          </>}
        </div>
      </main>
      <Footer />
    </>
  );
}

type Props = { at: string; children: ReactNode };
type State = { at: string; failed: false | "reloading" | "shown" };

export class ScreenGuard extends Component<Props, State> {
  state: State = { at: this.props.at, failed: false };

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.at === state.at ? null : { at: props.at, failed: false };
  }

  // Only reads whether a reload is still allowed: it is counted once the page commits to it, below.
  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { failed: error instanceof CodeMissing && mayReload(tabStore(), here()) ? "reloading" : "shown" };
  }

  componentDidCatch() {
    if (this.state.failed !== "reloading") return;
    if (countReload(tabStore(), here())) location.reload();
    else this.setState({ failed: "shown" });
  }

  render() {
    const { failed } = this.state;
    return failed ? <NotLoaded reloading={failed === "reloading"} /> : this.props.children;
  }
}
