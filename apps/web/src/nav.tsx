// Moving between screens without reloading the page. The address is the only state: `go()` writes it, `useRoute()`
// reads it, and Back and Forward work because the browser keeps the list. src/route.ts says what an address names.
import { type AnchorHTMLAttributes, type MouseEvent, useMemo, useSyncExternalStore } from "react";
import { moveFocus } from "./lib/focus";
import { moved, parse, type Route, step } from "./route";

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

let arriving = false;

/** Opens an address. Within the site, a new path or query is a new history entry (or replaces this one), and the
    screen follows. A new hash on the same screen is a new entry too, and the page goes to that anchor. The address
    already open adds no entry: it only goes to its anchor, if it has one. Another site, or a path the app does not
    hold (the API, a static file), is a plain page load. */
export function go(to: string, opts: { replace?: boolean; state?: unknown } = {}): void {
  const url = within(new URL(to, location.href));
  if (url.origin !== location.origin || parse(url.pathname, url.search).name === "notfound") {
    location.assign(url.href);
    return;
  }
  const next = url.pathname + url.search + url.hash;
  const kind = step(location.pathname + location.search + location.hash, next);
  const state = "state" in opts ? opts.state : kind === "screen" ? null : history.state;
  if (opts.replace || kind === "same") history.replaceState(state, "", next);
  else history.pushState(state, "", next);
  if (kind === "screen") {
    arriving = true;
    notify();
  } else if (url.hash) {
    toAnchor(url.hash);
  }
}

/** The same address, at its new path if the site has moved it (src/route.ts `moved()`). Another site is left alone. */
function within(url: URL): URL {
  const to = url.origin === location.origin ? moved(url.pathname) : null;
  if (to) url.pathname = to;
  return url;
}

/** Scrolls to the element a hash names and puts the keyboard on it. False when there is no such element. */
export function toAnchor(hash: string): boolean {
  let target: HTMLElement | null = null;
  try { target = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null; } catch { target = null; }
  if (!target) return false;
  target.scrollIntoView();
  if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) target.tabIndex = -1;
  moveFocus(target);
  return true;
}

/** True once after each `go()`: the screen that opens should start at its top (or its anchor) and take the focus.
    Back and Forward do not count, so the browser keeps its own place for them. Read by src/main.tsx. */
export function takeArrival(): boolean {
  const was = arriving;
  arriving = false;
  return was;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    removeEventListener("popstate", listener);
  };
}

const address = () => location.pathname + location.search;

/** The screen the address names. It changes on `go()`, Back and Forward; a hash alone does not change it. */
export function useRoute(): Route {
  const at = useSyncExternalStore(subscribe, address, () => "/");
  return useMemo(() => {
    const url = new URL(at, "http://site");
    // A history entry from before a path moved (Back to /reports/…) opens the new screen.
    return parse(moved(url.pathname) ?? url.pathname, url.search);
  }, [at]);
}

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/** A link. A plain click on an address of this site opens it with `go()`, including the page already open and an
    anchor on it; anything else (a new tab, a download, another site, the API) is left to the browser. */
export function A({ href, onClick, ...rest }: Props) {
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if ((rest.target && rest.target !== "_self") || rest.download !== undefined) return;
    const url = within(new URL(href, location.href));
    if (url.origin !== location.origin || parse(url.pathname, url.search).name === "notfound") return;
    e.preventDefault();
    go(url.pathname + url.search + url.hash);
  };
  return <a href={href} onClick={click} {...rest} />;
}
