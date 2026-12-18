// Each screen brings code of its own, fetched when the screen is first opened (src/main.tsx). After a release, the
// files an open tab knows about are gone, and a weak connection can drop one. Then the page reloads once by itself,
// since a fresh page names the current files. If the code is still missing, the screen says so and offers a reload
// (lib/ScreenGuard.tsx). The homepage drawn into index.html never reloads under a visitor who may be typing in it.
// This file imports nothing: the build also writes `entryFailed` into the page's head (vite.config.ts).

/** The words of a screen whose code did not arrive. */
export const NOT_LOADED = {
  title: "This page didn’t load.",
  why: "Reload it to try again.",
  reload: "Reload",
  home: "Back to the homepage",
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

/** The app's own script did not arrive, on a screen other than the homepage. The build writes this function into the
 *  page's head as text (vite.config.ts), since the app's code is what is missing, so it names nothing outside itself.
 *  It keeps the same count as `reloadOnce`: it reloads once per address in a tab, then says so with a reload button. */
export function entryFailed(words: typeof NOT_LOADED): void {
  const address = location.pathname + location.search, key = "rabbithole:reloaded:" + address;
  let again = false;
  try {
    if (sessionStorage.getItem(key) === null) { sessionStorage.setItem(key, "1"); again = true; }
  } catch { again = false; }
  const root = document.getElementById("root");
  if (!root) return;
  const el = (tag: string, className: string, text: string) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
  };
  const column = el("div", "read stack-4", ""), main = el("main", "page", "");
  if (again) {
    const line = el("p", "lead", words.reloading);
    line.setAttribute("role", "status");
    column.append(line);
  } else {
    const reload = el("button", "btn", words.reload), home = el("a", "btn-quiet", words.home), actions = el("p", "", "");
    reload.setAttribute("type", "button");
    reload.addEventListener("click", () => location.reload());
    home.setAttribute("href", "/");
    actions.style.display = "flex";
    actions.style.flexWrap = "wrap";
    actions.style.gap = "var(--s-3)";
    actions.append(reload, home);
    column.append(el("h1", "title", words.title), el("p", "lead", words.why), actions);
  }
  main.append(column);
  root.removeAttribute("data-static");
  root.replaceChildren(main);
  if (again) location.reload();
}
