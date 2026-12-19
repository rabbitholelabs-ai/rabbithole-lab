import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { APP_PATHS, href, legacy, parse, step } from "../../apps/web/src/route.ts";

// The address names the screen. Old addresses (the query and hash scheme) are turned into new ones before the
// first render, and the host sends exactly the app's paths to the app.
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const eq = (actual: unknown, expected: unknown) => assert.deepEqual(actual, expected);
const ok = (value: unknown, message?: string) => assert.ok(value, message);

test("a path names its screen, and anything malformed under a known prefix is not found", () => {
  eq(parse("/", ""), { name: "home" });
  eq(parse("/run/abc-123", ""), { name: "run", id: "abc-123" });
  eq(parse("/reports/encrypted-math", ""), { name: "report", slug: "encrypted-math" });
  eq(parse("/reports/nope", ""), { name: "notfound" });
  eq(parse("/start", "?goal=Why%20do%20cats%20purr"), { name: "start", goal: "Why do cats purr" });
  eq(parse("/start/request", ""), { name: "request" });
  eq(parse("/lab/7", ""), { name: "lab", id: "7" });
  eq(parse("/run/", ""), { name: "notfound" });
  eq(parse("/run/a/b", ""), { name: "notfound" });
  eq(parse("/connect/", ""), { name: "connect" }); // one trailing slash is forgiven
  eq(parse("/sign-in", ""), { name: "signin" });
  eq(parse("/about", ""), { name: "about" });
  eq(parse("/talk", ""), { name: "talk" });
  eq(parse("/sign-in/x", ""), { name: "notfound" });
});

// The cases are shared with the browser journeys (scripts/browser_routes.py), which open each one in a real tab.
const LEGACY_CASES: { search: string; hash: string; to: string }[] = JSON.parse(read("tests/web/legacy-cases.json")).cases;

test("an old address becomes its new one, and a new address is left alone", () => {
  ok(LEGACY_CASES.length >= 20, "the shared legacy cases were read");
  for (const { search, hash, to } of LEGACY_CASES) eq(legacy(search, hash), to);
  eq(legacy("", ""), null);
  eq(legacy("?goal=x", "#cursor"), null); // new-scheme addresses are left alone
});

test("href and parse agree", () => {
  for (const r of [{ name: "run", id: "a" }, { name: "report", slug: "earworms" }, { name: "lab", id: "9" }, { name: "signin" }, { name: "about" }, { name: "talk" }] as const) eq(parse(href(r), ""), r);
});

test("vercel.json rewrites exactly the app paths, and never has a catch-all", () => {
  const rewrites: string[] = JSON.parse(read("vercel.json")).rewrites.map((r: { source: string }) => r.source);
  const app = rewrites.filter((s) => !s.startsWith("/api/")).sort();
  eq(app, [...APP_PATHS].sort());
  ok(!rewrites.some((s) => s === "/(.*)" || s === "/:path*"));
});

test("going to the address already open adds no history entry and opens no new screen", () => {
  eq(step("/reports", "/reports"), "same");
  eq(step("/", "/"), "same");
  eq(step("/connect#x", "/connect#x"), "same");
  eq(step("/connect", "/connect#x"), "anchor");
  eq(step("/connect#x", "/connect#y"), "anchor");
  eq(step("/connect#x", "/connect"), "anchor");
  eq(step("/run/a", "/run/b"), "screen");
  eq(step("/start?goal=a", "/start?goal=b"), "screen");
  eq(step("/connect", "/"), "screen");
});
