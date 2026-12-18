// The app's own not-found screen, for an address the app holds but cannot fill: an unknown report, run or lab, or
// a malformed path under a known prefix. It says what the static 404 page says (404.html), in the same words.
import { useEffect } from "react";
import { A } from "../nav";
import { Footer } from "./Footer";
import { TopBar } from "./TopBar";
import "./ui.css";

/** `what` names the missing thing ("report", "run", "lab"); a page, when left out. */
export function NotFound({ what = "page" }: { what?: string }) {
  useEffect(() => { document.title = "Page not found | Rabbithole"; }, []);
  return (
    <>
      <TopBar />
      <main className="page">
        <div className="read stack-5">
          <div className="stack-3">
            <h1 className="display">This {what} does not exist.</h1>
            <p className="lead">Go back to the homepage, or read one investigation from its goal to its result.</p>
          </div>
          <p className="notfound-ways">
            <A className="btn-quiet" href="/">Back to the homepage</A>
            <A className="link" href="/reports/encrypted-math">Open the encrypted-math report</A>
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
