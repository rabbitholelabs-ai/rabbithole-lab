// Moving between screens without reloading the page. The address is the only state: `go()` writes it, `useRoute()`
// reads it, and Back and Forward work because the browser keeps the list. src/route.ts says what an address names.
import { type AnchorHTMLAttributes, type MouseEvent, useMemo, useSyncExternalStore } from "react";
import { parse, type Route } from "./route";

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

let arriving = false;

/** Opens an address. Within the site it is a new history entry (or replaces this one), and the screen follows.
    Another site, or a path the app does not hold (the API, a static file), is a plain page load. */
export function go(to: string, opts: { replace?: boolean; state?: unknown } = {}): void {
  const url = new URL(to, location.href);
  if (url.origin !== location.origin || parse(url.pathname, url.search).name === "notfound") {
    location.assign(url.href);
    return;
  }
  const next = url.pathname + url.search + url.hash;
  if (opts.replace) history.replaceState(opts.state ?? null, "", next);
  else history.pushState(opts.state ?? null, "", next);
  arriving = true;
  notify();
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
    return parse(url.pathname, url.search);
  }, [at]);
}

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/** A link. A plain click on an address of this site opens it with `go()`; anything else (a new tab, a download,
    another site, the API) is left to the browser, as is a jump to an anchor on the page that is already open. */
export function A({ href, onClick, ...rest }: Props) {
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if ((rest.target && rest.target !== "_self") || rest.download !== undefined) return;
    const url = new URL(href, location.href);
    if (url.origin !== location.origin || parse(url.pathname, url.search).name === "notfound") return;
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
    e.preventDefault();
    go(url.pathname + url.search + url.hash);
  };
  return <a href={href} onClick={click} {...rest} />;
}
