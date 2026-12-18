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
});

test("an old address becomes its new one, and a new address is left alone", () => {
  eq(legacy("?run=abc&utm_source=x", "#top"), "/run/abc");
  eq(legacy("?example=scent-trails", ""), "/reports/scent-trails");
  eq(legacy("?start=ant%20trails", ""), "/start?goal=ant%20trails");
  eq(legacy("?ask=1", ""), "/start/request");
  eq(legacy("?dig=42", ""), "/lab/42");
  eq(legacy("", "#connect-cursor"), "/connect#cursor");
  eq(legacy("", "#example-curl"), "/connect#example-curl");
  eq(legacy("", "#replay"), "/investigation");
  eq(legacy("", "#get-title"), "/reports");
  eq(legacy("", "#digs"), "/digs");
  eq(legacy("", ""), null);
  eq(legacy("?goal=x", "#cursor"), null); // new-scheme addresses are left alone
});

test("href and parse agree", () => {
  for (const r of [{ name: "run", id: "a" }, { name: "report", slug: "earworms" }, { name: "lab", id: "9" }] as const) eq(parse(href(r), ""), r);
});

test("vercel.json rewrites exactly the app paths, and never has a catch-all", () => {
  const rewrites: string[] = JSON.parse(read("vercel.json")).rewrites.map((r: { source: string }) => r.source);
  for (const p of APP_PATHS) ok(rewrites.includes(p), p);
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
