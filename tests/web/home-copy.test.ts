import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { HOME } from "../../apps/web/src/content/copy.home.ts";

// The homepage's words. It says what the lab does and names no study: the recorded studies, their numbers and their
// results live in Reports and on /investigation (AGENTS.md: every measurement comes from a recorded study).
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
/** Labels the site never puts on anything it shows (AGENTS.md). */
const HEDGES = ["preview", "illustration", "illustrative", "simulated", "coming", "not run"];
/** Words that would name a recorded study. */
const STUDY_NAMES = ["rounding", "encrypted", "CKKS", "scent", "earworm"];

test("the homepage's words carry no hedging label", () => {
  const source = read("apps/web/src/content/copy.home.ts");
  for (const label of HEDGES) assert.doesNotMatch(source, new RegExp(`\\b${label}\\b`, "i"), `copy.home.ts says "${label}"`);
  // The words themselves, too, whatever the comments say.
  const words = JSON.stringify(HOME);
  for (const label of HEDGES) assert.doesNotMatch(words, new RegExp(`\\b${label}\\b`, "i"), `the homepage says "${label}"`);
});

test("the lab section states no number and names no study", () => {
  const said = JSON.stringify(HOME.lab);
  assert.doesNotMatch(said, /\d/, "a digit in the lab section");
  for (const name of STUDY_NAMES) assert.doesNotMatch(said, new RegExp(name, "i"), `the lab section names "${name}"`);
  assert.doesNotMatch(said, /\bprove[dn]?\b|\bproof\b|breakthrough|\bnovel\b|discovery/i);
  assert.equal(HOME.lab.heading, "Your agent can read. A lab can test.");
  assert.deepEqual(HOME.lab.beats.map((beat) => beat.title), ["It works out what to test.", "It runs the experiment.", "Each result shapes the next run."]);
});

test("the agents row lists five agents, each with its own place on the connect page's picker", () => {
  const ids = HOME.clients.apps.map((app) => app.id);
  assert.deepEqual(ids, ["claude", "chatgpt", "cursor", "gemini", "other"]);
  // The connect screen's picker (app/connect/Setup.tsx APPS), read from its source: node does not load .tsx.
  const declared = read("apps/web/src/app/connect/Setup.tsx").match(/export const APPS = \[([\s\S]*?)\] as const;/)?.[1] ?? "";
  const picker = new Map([...declared.matchAll(/\{ id: "([^"]+)", label: "([^"]+)" \}/g)].map((m) => [m[1], m[2]]));
  assert.ok(picker.size >= 5, "the picker's apps were read");
  for (const app of HOME.clients.apps) assert.equal(picker.get(app.id), app.name, `${app.id} is a picker id on /connect, under the same name`);
});

test("the hero's lead", () => {
  assert.equal(HOME.hero.lead, "A goal goes in. A question gets tested. Results come back.");
});
