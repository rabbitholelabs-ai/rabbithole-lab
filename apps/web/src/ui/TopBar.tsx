// The bar at the top of every screen: a skip link, the wordmark home, two quiet links (three in a build that shows the
// sign-in design, lib/flags.ts) and one quiet button.
// The orange button is kept for each screen's own primary, so the bar's "Start a dig" is a hairline button.
// Under 640px the links live in the footer, and the bar keeps the wordmark and the button.
import type { MouseEvent } from "react";
import { AUTH_UI } from "../lib/flags";
import { moveFocus } from "../lib/focus";
import { A, useRoute } from "../nav";
import { Wordmark } from "./Wordmark";
import "./ui.css";

const START = { label: "Start a dig", href: "/#goal" };

/** Puts the keyboard on the screen's main landmark, past the bar. Works for any screen with a <main>. */
function skip(e: MouseEvent<HTMLAnchorElement>) {
  const main = document.querySelector<HTMLElement>("main");
  if (!main) return;
  e.preventDefault();
  if (!main.hasAttribute("tabindex")) main.tabIndex = -1;
  main.scrollIntoView();
  moveFocus(main);
}

/** `primary` is the bar's button: "Start a dig" by default, none with `null`. On the guided start and the request
    card the visitor is already starting a dig, so the bar shows none there unless a screen names one. */
export function TopBar({ primary }: { primary?: { label: string; href: string } | null }) {
  const at = useRoute().name;
  const button = primary === undefined ? (at === "start" || at === "request" ? null : START) : primary;
  return (
    <>
      <a className="skip btn-quiet" href="#main" onClick={skip}>Skip to content</a>
      <header className="topbar">
        <div className="topbar-in">
          <A className="topbar-home" href="/"><Wordmark /></A>
          <nav className="topbar-links" aria-label="Site">
            <A href="/reports" aria-current={at === "reports" ? "page" : at === "report" ? "true" : undefined}>Reports</A>
            <A href="/connect" aria-current={at === "connect" ? "page" : undefined}>Connect</A>
            {AUTH_UI && <A href="/sign-in" aria-current={at === "signin" ? "page" : undefined}>Sign in</A>}
          </nav>
          {button && <A className="btn-quiet topbar-primary" href={button.href}>{button.label}</A>}
        </div>
      </header>
    </>
  );
}
