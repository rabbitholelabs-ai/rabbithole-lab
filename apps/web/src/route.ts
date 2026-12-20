// The address names the screen. This file is plain TypeScript with no DOM access, so node can test it
// (tests/web/route.test.ts) and the build can read it (vite.config.ts).
//
// The site used to name its screens in the query and the hash (`/?run=<id>`, `/#connect`). Those links are still
// out there, printed by the API and the MCP server and handed between people, so `legacy()` turns each one into
// its new address, and src/main.tsx swaps it in before the first render.

export type Route =
  | { name: "home" }
  | { name: "investigation" }
  | { name: "reports" }
  | { name: "report"; slug: string }
  | { name: "start"; goal: string }
  | { name: "request" }
  | { name: "run"; id: string }
  | { name: "connect" }
  | { name: "digs" }
  | { name: "lab"; id: string }
  | { name: "signin" }
  | { name: "about" }
  | { name: "talk" }
  | { name: "notfound" };

/** The library's posts, by the name their address carries (/library/<slug>). */
export const REPORT_SLUGS = ["encrypted-math", "scent-trails", "earworms"] as const;
export type ReportSlug = (typeof REPORT_SLUGS)[number];

/** The query names of the old scheme. Any of them on `/` means an old address. */
export const LEGACY_PARAMS = ["example", "run", "dig", "ask", "start"] as const;

/** The hashes of the old homepage that now have pages of their own. The build's head script reads this too. */
export const LEGACY_HASH = /^#(?:connect(?:-.+)?|agents|example-.+|replay|digs|record|get-title)$/;

/** Path patterns the host must send to index.html, in vercel.json's `:name` syntax. `/` is index.html already. */
export const APP_PATHS: readonly string[] = [
  "/investigation",
  "/library",
  "/library/:slug",
  "/start",
  "/start/request",
  "/run/:id",
  "/connect",
  "/digs",
  "/lab/:id",
  "/sign-in",
  "/about",
  "/talk",
];

const NOT_FOUND: Route = { name: "notfound" };

/** One path segment, decoded. Null when it is empty or cannot be decoded. */
function segment(raw: string): string | null {
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

/** The screen an address names. Anything malformed under a known prefix is not found. */
export function parse(pathname: string, search: string): Route {
  // One trailing slash is forgiven: `/connect/` is `/connect`.
  const path = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const [first = "", ...rest] = path.split("/").slice(1);
  if (path === "/") return { name: "home" };

  if (rest.length === 0) {
    switch (first) {
      case "investigation": return { name: "investigation" };
      case "library": return { name: "reports" };
      case "start": return { name: "start", goal: new URLSearchParams(search).get("goal") ?? "" };
      case "connect": return { name: "connect" };
      case "digs": return { name: "digs" };
      case "sign-in": return { name: "signin" };
      case "about": return { name: "about" };
      case "talk": return { name: "talk" };
      default: return NOT_FOUND;
    }
  }
  if (rest.length !== 1) return NOT_FOUND;

  const tail = segment(rest[0]);
  if (tail === null) return NOT_FOUND;
  switch (first) {
    case "library": return (REPORT_SLUGS as readonly string[]).includes(tail) ? { name: "report", slug: tail } : NOT_FOUND;
    case "start": return tail === "request" ? { name: "request" } : NOT_FOUND;
    case "run": return { name: "run", id: tail };
    case "lab": return { name: "lab", id: tail };
    default: return NOT_FOUND;
  }
}

/** The new address for an old one (query or hash scheme), or null when the address is already new.
    It is asked only of addresses at `/`: the old scheme had no other path. */
export function legacy(search: string, hash: string): string | null {
  const q = new URLSearchParams(search);
  const at = (name: string) => encodeURIComponent(q.get(name) ?? "");
  // An old query wins over the hash, and drops everything else it carried (tracking tags, a stray anchor).
  if (q.has("example")) return `/library/${at("example")}`;
  if (q.has("run")) return `/run/${at("run")}`;
  if (q.has("dig")) return `/lab/${at("dig")}`;
  if (q.has("ask")) return "/start/request";
  if (q.has("start")) return `/start?goal=${at("start")}`;

  if (!LEGACY_HASH.test(hash)) return null;
  const name = hash.slice(1);
  if (name === "connect" || name === "agents") return "/connect";
  if (name.startsWith("connect-")) return `/connect#${name.slice("connect-".length)}`;
  if (name.startsWith("example-")) return `/connect#${name}`;
  if (name === "replay") return "/investigation";
  if (name === "digs") return "/digs";
  return "/library"; // #record and #get-title
}

/** Paths the site has moved, each to its new path, in vercel.json's `:name` syntax. The host answers each with a
    permanent redirect (vercel.json `redirects`); the app does the same for a path that reaches it anyway (the dev
    server, a link pressed inside the app), through `moved()`. */
export const MOVED_PATHS: readonly { from: string; to: string }[] = [
  { from: "/reports", to: "/library" },
  { from: "/reports/:slug", to: "/library/:slug" },
];

/** The new path for a moved one (one trailing slash forgiven), or null when the path has not moved. */
export function moved(pathname: string): string | null {
  const path = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  for (const { from, to } of MOVED_PATHS) {
    const names: string[] = [];
    const pattern = new RegExp(`^${from.replace(/:(\w+)/g, (_, name: string) => { names.push(name); return "([^/]+)"; })}$`);
    const match = pattern.exec(path);
    if (!match) continue;
    return to.replace(/:(\w+)/g, (_, name: string) => match[names.indexOf(name) + 1]);
  }
  return null;
}

/** What moving from one address to another does (both as path + query + hash):
    `screen` when the path or the query changes (a new screen, a new history entry);
    `anchor` when only the hash changes (the same screen, a new entry, scrolled to the anchor);
    `same` when nothing changes (no new entry, and the screen stays where it is, or goes to its anchor). */
export function step(from: string, to: string): "screen" | "anchor" | "same" {
  const split = (at: string) => {
    const i = at.indexOf("#");
    return i < 0 ? [at, ""] : [at.slice(0, i), at.slice(i)];
  };
  const [fromPage, fromHash] = split(from), [toPage, toHash] = split(to);
  if (fromPage !== toPage) return "screen";
  return fromHash === toHash ? "same" : "anchor";
}

/** The address of a screen. */
export function href(route: Route): string {
  switch (route.name) {
    case "home": return "/";
    case "investigation": return "/investigation";
    case "reports": return "/library";
    case "report": return `/library/${encodeURIComponent(route.slug)}`;
    case "start": return route.goal ? `/start?goal=${encodeURIComponent(route.goal)}` : "/start";
    case "request": return "/start/request";
    case "run": return `/run/${encodeURIComponent(route.id)}`;
    case "connect": return "/connect";
    case "digs": return "/digs";
    case "lab": return `/lab/${encodeURIComponent(route.id)}`;
    case "signin": return "/sign-in";
    case "about": return "/about";
    case "talk": return "/talk";
    case "notfound": return "/404";
  }
}
