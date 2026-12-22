// The app: which screen the address names, its title, and the hand-over from the homepage drawn into index.html.
// Screens are fetched when first opened, each through `screenCode()`, and each sits inside a ScreenGuard, so a
// screen whose code does not arrive says so rather than leaving the page blank (lib/screen-code.ts).
// The tokens and the class kit come first, so every stylesheet after them (the shared UI, each screen) builds on them.
import "./styles/tokens.css";
import "./styles/base.css";
import { type ComponentType, lazy, StrictMode, Suspense, useEffect, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { moveFocus } from "./lib/focus";
import { ScreenGuard } from "./lib/ScreenGuard";
import { screenCode } from "./lib/screen-code";
import { takeArrival, toAnchor, useRoute } from "./nav";
import { legacy, moved, parse, type Route } from "./route";
import { Footer } from "./ui/Footer";
import { NotFound } from "./ui/NotFound";
import { TopBar } from "./ui/TopBar";

// An old address (`/?run=<id>`, `/#connect`) becomes its new one before anything is drawn, in place, so Back never
// passes through it. A draft riding in the history entry stays with it.
if (location.pathname === "/") {
  const moved = legacy(location.search, location.hash);
  if (moved) history.replaceState(history.state, "", moved);
}
// A path the site has moved (/reports → /library) becomes its new one the same way. The host redirects these itself
// (vercel.json); this covers the dev server and any copy of the page that reaches the app at the old path.
{
  const to = moved(location.pathname);
  if (to) history.replaceState(history.state, "", to + location.search + location.hash);
}

/** A screen's code, kept once it has arrived. `View` draws it at once when it has arrived, and waits for it otherwise.
    A failed fetch is forgotten, so the next try (the guard's, at the next address) asks for the code again. */
function screen<P extends object>(load: () => Promise<ComponentType<P>>) {
  let ready: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;
  const later = () => lazy(() => fetch().then((code) => ({ default: code })));
  const fetch = (): Promise<ComponentType<P>> => (pending ??= screenCode(load()).then(
    (code) => (ready = code),
    (error: unknown) => { pending = null; Later = later(); throw error; },
  ));
  let Later = later();
  function View(props: P) {
    const Ready = ready, Waiting = Later;
    return Ready ? <Ready {...props} /> : <Waiting {...props} />;
  }
  return { View, fetch };
}

const SCREENS = {
  home: screen(() => import("./routes/Home").then((m) => m.Home)),
  investigation: screen(() => import("./routes/Investigation").then((m) => m.Investigation)),
  reports: screen(() => import("./routes/Reports").then((m) => m.Reports)),
  report: screen(() => import("./routes/Report").then((m) => m.Report)),
  start: screen(() => import("./routes/Start").then((m) => m.Start)),
  request: screen(() => import("./routes/Request").then((m) => m.Request)),
  run: screen(() => import("./routes/Run").then((m) => m.Run)),
  connect: screen(() => import("./routes/Connect").then((m) => m.Connect)),
  digs: screen(() => import("./routes/Digs").then((m) => m.Digs)),
  lab: screen(() => import("./routes/Lab").then((m) => m.Lab)),
  signin: screen(() => import("./routes/SignIn").then((m) => m.SignIn)),
  about: screen(() => import("./routes/About").then((m) => m.About)),
  talk: screen(() => import("./routes/Talk").then((m) => m.Talk)),
};

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case "home": return <SCREENS.home.View />;
    case "investigation": return <SCREENS.investigation.View />;
    case "reports": return <SCREENS.reports.View />;
    case "report": return <SCREENS.report.View slug={route.slug} />;
    case "start": return <SCREENS.start.View goal={route.goal} />;
    case "request": return <SCREENS.request.View />;
    case "run": return <SCREENS.run.View id={route.id} />;
    case "connect": return <SCREENS.connect.View />;
    case "digs": return <SCREENS.digs.View />;
    case "lab": return <SCREENS.lab.View id={route.id} />;
    case "signin": return <SCREENS.signin.View />;
    case "about": return <SCREENS.about.View />;
    case "talk": return <SCREENS.talk.View />;
    case "notfound": return <NotFound />;
  }
}

const SITE = "Rabbithole";
/** The tab names the screen. A screen may name itself more exactly (a report's title) in an effect of its own:
    this one is set in a layout effect, which runs before any screen's effects. */
const TITLES: Record<Route["name"], string> = {
  home: "Rabbithole: give your agent a research lab",
  investigation: `One investigation | ${SITE}`,
  reports: `Technical Library | ${SITE}`,
  report: `Report | ${SITE}`,
  start: `Guided start | ${SITE}`,
  request: `Your request | ${SITE}`,
  run: `Run | ${SITE}`,
  connect: `Connect your agent | ${SITE}`,
  digs: `Your digs | ${SITE}`,
  lab: `Lab | ${SITE}`,
  signin: `Join the lab | ${SITE}`,
  about: `About | ${SITE}`,
  talk: `Talk to us | ${SITE}`,
  notfound: `Page not found | ${SITE}`,
};

/** While a screen's code is on its way: the bar and the footer, and a word for screen readers. */
function Opening() {
  return (
    <>
      <TopBar />
      <main id="main" className="page"><p className="sr" role="status">Opening the page</p></main>
      <Footer />
    </>
  );
}

/** Once a screen is drawn: after a click within the site it starts at its top, with the keyboard on its heading;
    an address with an anchor scrolls to it. Back and Forward keep the browser's own place. */
function Arrive({ at }: { at: string }) {
  useEffect(() => {
    const moved = takeArrival();
    if (moved) {
      if (toAnchor(location.hash)) return;
      scrollTo(0, 0);
      const heading = document.querySelector<HTMLElement>("main h1");
      if (!heading) return;
      if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
      moveFocus(heading);
      return;
    }
    // A page opened at an anchor (or Back to one): the anchor is drawn only now, so the browser could not go to it.
    let target: HTMLElement | null = null;
    try { target = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null; } catch { target = null; }
    target?.scrollIntoView();
  }, [at]);
  return null;
}

// index.html arrives with the homepage already drawn (src/static.tsx), and the live page takes its place in one step.
// What the visitor typed into the drawing is carried across, with the cursor: a box in the live page with the same id
// gets the text, through the same input event typing would send, so a controlled box takes it too.
// The drawing is read just before the swap, not when this file first runs: the homepage's code may still be on its
// way, and the visitor goes on typing meanwhile.
const ROOT = document.getElementById("root")!;
const DRAWN = ROOT.hasAttribute("data-static");
type Typed = { id: string; value: string; focused: boolean; start: number | null; end: number | null };
let TYPED: Typed[] = [];
const readTyped = (): Typed[] => ROOT.hasAttribute("data-static")
  ? [...ROOT.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[id], textarea[id]")].map((box) => ({
    id: box.id,
    value: box.value,
    focused: document.activeElement === box,
    start: box.selectionStart,
    end: box.selectionEnd,
  }))
  : [];

function carryTyped() {
  for (const was of TYPED) {
    const box = document.getElementById(was.id);
    if (!(box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement)) continue;
    if (was.value && !box.value) {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box), "value")?.set?.call(box, was.value);
      box.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (was.focused) {
      box.focus({ preventScroll: true });
      try { box.setSelectionRange(was.start, was.end); } catch { /* not every input type has a selection */ }
    }
  }
}

function App() {
  const route = useRoute();
  const at = location.pathname + location.search;
  useLayoutEffect(() => { document.title = TITLES[route.name]; }, [route]);
  useLayoutEffect(() => {
    if (!ROOT.hasAttribute("data-static")) return;
    ROOT.removeAttribute("data-static");
    carryTyped();
  }, []);
  return (
    <ScreenGuard at={at}>
      <Suspense fallback={<Opening />}>
        <Arrive at={at} />
        <Screen route={route} />
      </Suspense>
    </ScreenGuard>
  );
}

const start = () => {
  TYPED = readTyped();
  createRoot(ROOT).render(<StrictMode><App /></StrictMode>);
};
// The first screen's code is fetched before the first render, so the drawing gives way straight to the live page.
// If the homepage's code does not arrive, the drawing stays: it stands on its own, and nothing reloads under a visitor
// who may be typing in it. Any other screen renders, and its guard reports the missing code.
const first = parse(location.pathname, location.search);
const code = first.name === "notfound" ? null : SCREENS[first.name].fetch();
if (!code) start();
else code.then(start, () => { if (!(first.name === "home" && DRAWN)) start(); });
