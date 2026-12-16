// A screen past the homepage brings code of its own, fetched when the screen is first opened (src/entry.ts,
// src/main.tsx, src/PublicExample.tsx). After a release, the files an open tab knows about are gone, and a weak
// connection can drop one. Then the page reloads once by itself, since a fresh page names the current files. If the
// code is still missing, the screen says so and offers a reload. The homepage's early fetch never reloads anything.
// This file imports nothing, so src/entry.ts can use it without waiting for the app's shared code.

/** The words of a screen whose code did not arrive. */
export const NOT_LOADED = {
  title: "This page didn’t load.",
  why: "Reload it to try again.",
  reload: "Reload",
  home: "Back to the surface",
  reloading: "Reloading the page",
};

/** The code of a screen did not arrive. */
export class CodeMissing extends Error {
  constructor(cause?: unknown) {
    super("A screen's code did not load.", { cause });
    this.name = "CodeMissing";
  }
}

/** A screen's code on its way. A failure to fetch it becomes `CodeMissing`. */
export const screenCode = <T>(code: Promise<T>): Promise<T> => code.catch((error: unknown) => { throw new CodeMissing(error); });

type Store = Pick<Storage, "getItem" | "setItem">;
const mark = (address: string) => `rabbithole:reloaded:${address}`;

/** The tab's own storage, or null where the browser refuses it. */
export function tabStore(): Store | null {
  try { return sessionStorage; } catch { return null; }
}

/** The address a reload comes back to. */
export const here = () => location.pathname + location.search;

/** Whether the page may reload by itself for this address: it has not yet in this tab, and the tab can keep count. */
export function mayReload(store: Store | null, address: string): boolean {
  try { return store !== null && store.getItem(mark(address)) === null; } catch { return false; }
}

/** Counts the reload, so code that is still missing afterwards is reported, never reloaded again. False if it cannot be counted. */
export function countReload(store: Store | null, address: string): boolean {
  try { store?.setItem(mark(address), "1"); return store !== null; } catch { return false; }
}

/** True once per address in a tab: the page may reload by itself now, and is counted as having done so. */
export const reloadOnce = (store: Store | null, address: string) => mayReload(store, address) && countReload(store, address);

/** The app's own code, or a report's, did not arrive (src/entry.ts, src/PublicExample.tsx). The homepage keeps the
 *  drawing in index.html, and nothing reloads under a visitor who may be typing in it. A screen past the homepage starts
 *  from an empty root: it reloads once, then says so. */
export function screenFailed(): void {
  if (!document.documentElement.hasAttribute("data-screen")) return;
  const again = reloadOnce(tabStore(), here());
  drawNotLoaded(document.getElementById("root"), again);
  if (again) location.reload();
}

/** The screen that says the page did not load, drawn without the app, since the app's code may be what is missing.
 *  It has the words and the classes of src/ScreenGuard.tsx, which draws the same screen inside the app. */
function drawNotLoaded(root: HTMLElement | null, reloading: boolean): void {
  if (!root) return;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = "") => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
  };
  const state = el("div", "shell-in rp-in rp-state"), head = el("section", "rp-head"), main = el("main", "runpage"), shell = el("div", "shell");
  if (reloading) {
    const line = el("p", "shell-working");
    line.setAttribute("role", "status");
    line.append(el("span", "", NOT_LOADED.reloading));
    state.append(line);
  } else {
    const again = el("button", "sbtn", NOT_LOADED.reload), home = el("a", "sbtn on-soil", NOT_LOADED.home), actions = el("div", "actions");
    again.type = "button";
    again.addEventListener("click", () => location.reload());
    home.href = "/";
    actions.append(again, home);
    state.append(el("h1", "", NOT_LOADED.title), el("p", "lede", NOT_LOADED.why), actions);
  }
  head.append(state);
  main.append(head);
  shell.append(main);
  root.replaceChildren(shell);
}
