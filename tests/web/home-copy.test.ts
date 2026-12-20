import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { HOME } from "../../apps/web/src/content/copy.home.ts";
import { SOURCES } from "../../packages/contracts/src/request.ts";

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

test("the lab section states no number, names no study and links nowhere", () => {
  const said = JSON.stringify(HOME.lab);
  assert.doesNotMatch(said, /\d/, "a digit in the lab section");
  for (const name of STUDY_NAMES) assert.doesNotMatch(said, new RegExp(name, "i"), `the lab section names "${name}"`);
  // AGENTS.md: the heading's "Reshaped by every discovery." is the owner's wording and one of two exceptions; nothing
  // else in the section says discovery, and nothing says proven, proof, breakthrough or novel.
  assert.doesNotMatch(said, /\bprove[dn]?\b|\bproof\b|breakthrough|\bnovel\b/i);
  const { heading, ...rest } = HOME.lab;
  assert.doesNotMatch(JSON.stringify(rest), /discover/i);
  assert.equal(heading.filter((line) => /discovery/i.test(line)).join(), "Reshaped by every discovery.");
  assert.deepEqual(HOME.lab.heading, ["A team built around your question.", "Reshaped by every discovery."]);
  assert.deepEqual(HOME.lab.statements.map(({ title, text }) => ({ title, text })), [
    { title: "Many questions. One to chase.", text: "Rabbithole turns ideas into questions. Questions into experiment specs." },
    { title: "The work changes. So does your team.", text: "Learn. Adapt. Repeat. Until completion." },
    { title: "Start it once. Leave the rest to us.", text: "Hours of research. Results straight back to your agent." },
  ]);


  // The section has no link: no key for one is left, and its component draws no anchor.
  assert.deepEqual(Object.keys(HOME.lab).sort(), ["figure", "heading", "statements"]);
  assert.doesNotMatch(read("apps/web/src/home/Lab.tsx"), /<A\b|<a\b|href=/);
  // The figure's name is one sentence.
  assert.equal(HOME.lab.figure.match(/[.!?](\s|$)/g)?.length, 1);
  assert.equal(HOME.lab.figure, "Your agent sends out a team of agents that branch through a search; most branches end, one finds the answer, and it returns to your agent.");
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

test("the hero's lead is the owner's line, the one place the site says breakthrough", () => {
  assert.equal(HOME.hero.lead, "Give your AI the freedom to pursue your next breakthrough");
  assert.doesNotMatch(HOME.hero.lead, /\.$/, "the lead carries no full stop (the owner's request)");
  // AGENTS.md: a candidate or a result is never called proven, a discovery, globally novel or a breakthrough. The
  // hero's line about the visitor's own next breakthrough is the one exception; nothing else on the homepage says it.
  const { hero, ...rest } = HOME;
  assert.doesNotMatch(JSON.stringify(rest), /\bprove[dn]?\b|\bproof\b|breakthrough|\bnovel\b/i);
  assert.doesNotMatch(hero.title, /breakthrough/i);
});

test("the goal box shows no label and no example: the box stands blank, named for screen readers", () => {
  assert.equal(HOME.ask.label, "What is your goal?");
  const ask = read("apps/web/src/home/Ask.tsx");
  assert.doesNotMatch(ask, /<label\b/, "no visible label");
  assert.match(ask, /aria-label=\{C\.label\}/);
  assert.match(ask, /placeholder=" "/, "the placeholder is one space, only so :placeholder-shown can tell the box is empty");
  assert.match(ask, /className="ask-caret" aria-hidden="true"/);
  assert.equal(HOME.ask.toAgents, "Connect your agent");
  assert.doesNotMatch(JSON.stringify(HOME.ask), /precise question/i);
});

test("the lab's one line of names is true: what the lab reads", () => {
  const [first, second, third] = HOME.lab.statements;
  // Only the first statement carries names. The owner removed the line of interfaces under the third.
  assert.ok("sources" in first && !("sources" in second) && !("sources" in third));
  for (const step of HOME.lab.statements) assert.ok(!("channels" in step), "a line of interfaces is back under a statement");
  assert.doesNotMatch(JSON.stringify(HOME.lab), /TypeScript SDK|HTTP API|"MCP"/);
  // The paper indexes are the contract's SOURCES; DataCite is the dataset registry read when include_datasets is on
  // (supabase/functions/_shared/research/sources.ts).
  assert.deepEqual(new Set(first.sources.names.map((name) => name.toLowerCase())), new Set([...SOURCES, "datacite"]));
  assert.match(read("supabase/functions/_shared/research/sources.ts"), /api\.datacite\.org/);
  assert.equal(first.sources.label, "Paper indexes and data sources");
  // Drawn as lists by the component, never typed there.
  const lab = read("apps/web/src/home/Lab.tsx");
  for (const name of first.sources.names) assert.ok(!lab.includes(name), `Lab.tsx types "${name}"`);
});
