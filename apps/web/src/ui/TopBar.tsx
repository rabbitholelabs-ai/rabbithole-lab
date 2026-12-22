// The bar at the top of every screen: a skip link, the wordmark home, three quiet links (About, Reports, Talk to us)
// and "Request lab access" as a hairline button. The orange button is kept for each screen's own primary, so the bar's button is
// never orange. Under 640px the links live in the footer, and the bar keeps the wordmark and the button.
// That screen adds an email to the access list; accounts are later work (docs/placeholders.md).
import type { MouseEvent } from "react";
import { moveFocus } from "../lib/focus";
import { A, useRoute } from "../nav";
import { Wordmark } from "./Wordmark";
import "./ui.css";

/** Puts the keyboard on the screen's main landmark, past the bar. Works for any screen with a <main>. */
function skip(e: MouseEvent<HTMLAnchorElement>) {
  const main = document.querySelector<HTMLElement>("main");
  if (!main) return;
  e.preventDefault();
  if (!main.hasAttribute("tabindex")) main.tabIndex = -1;
  main.scrollIntoView();
  moveFocus(main);
}

export function TopBar() {
  const at = useRoute().name;
  return (
    <>
      <a className="skip btn-quiet" href="#main" onClick={skip}>Skip to content</a>
      <header className="topbar">
        <div className="topbar-in">
          <A className="topbar-home" href="/"><Wordmark /></A>
          <nav className="topbar-links" aria-label="Site">
            <A href="/about" aria-current={at === "about" ? "page" : undefined}>About</A>
            <A href="/library" aria-current={at === "reports" ? "page" : at === "report" ? "true" : undefined}>Technical Library</A>
            <A href="/talk" aria-current={at === "talk" ? "page" : undefined}>Talk to us</A>
          </nav>
          <A className="btn-quiet topbar-primary" href="/sign-in" aria-current={at === "signin" ? "page" : undefined}>Request lab access</A>
        </div>
      </header>
    </>
  );
}
