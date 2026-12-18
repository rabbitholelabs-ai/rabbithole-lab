// The app's own not-found screen, for an address the app holds but cannot fill: an unknown report, run or lab, or
// a malformed path under a known prefix. It says what the static 404 page says (404.html), in the same words.
import { useEffect, useLayoutEffect } from "react";
import { A } from "../nav";
import { Footer } from "./Footer";
import { TopBar } from "./TopBar";
import "./ui.css";

/** `what` names the missing thing ("report", "run", "lab"); a page, when left out. */
export function NotFound({ what = "page" }: { what?: string }) {
  useEffect(() => { document.title = "Page not found | Rabbithole"; }, []);
  // The address is served with status 200 (it is under a path the app holds), so search engines are told not to keep it.
  // A layout effect, so the tag also goes when a Suspense boundary hides this screen while the next one loads.
  useLayoutEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.append(meta);
    return () => meta.remove();
  }, []);
  return (
    <>
      <TopBar />
      <main id="main" className="page">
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
