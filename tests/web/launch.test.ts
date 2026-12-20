import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  dollars, LAUNCH_HINT, LAUNCH_MAX, LAUNCH_STUDY, type LaunchForm, launchForm, launchKey, parseLaunch, queueLaunch, validateLaunch,
} from "../../apps/web/src/api/runlogic.ts";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const problem = (form: LaunchForm) => {
  const check = validateLaunch(form);
  assert.equal(check.ok, false, `${JSON.stringify(form)} should not launch`);
  return check as Extract<typeof check, { ok: false }>;
};
const at = new Date("2026-12-14T10:30:00.000Z");

test("each run keeps its own launch", () => {
  assert.equal(launchKey("example-earworms"), "rh-launch-example-earworms");
  assert.notEqual(launchKey("run_a"), launchKey("run_b"));
});

test("a budget in dollars and whole compute hours can launch", () => {
  assert.deepEqual(validateLaunch({ budget: "250", hours: "12" }), { ok: true, budget_usd: "250.00", compute_hours: 12 });
  assert.deepEqual(validateLaunch({ budget: " 0.5 ", hours: " 1 " }), { ok: true, budget_usd: "0.50", compute_hours: 1 });
  assert.deepEqual(validateLaunch({ budget: "1249.99", hours: "40" }), { ok: true, budget_usd: "1249.99", compute_hours: 40 });
  assert.deepEqual(validateLaunch({ budget: "12.500", hours: "8.0" }), { ok: true, budget_usd: "12.50", compute_hours: 8 });
  assert.deepEqual(
    validateLaunch({ budget: String(LAUNCH_MAX.budget_usd), hours: String(LAUNCH_MAX.compute_hours) }),
    { ok: true, budget_usd: "100000.00", compute_hours: 1000 },
  );
});

test("a launch without a usable budget says what the budget needs", () => {
  const cases: [string, string][] = [
    ["", "Set a budget before you launch."],
    ["   ", "Set a budget before you launch."],
    ["plenty", "Enter the budget as a number of dollars."],
    ["1e3", "Enter the budget as a number of dollars."],
    ["1,000", "Enter the budget as a number of dollars."],
    ["$250", "Enter the budget as a number of dollars."],
    ["0", "Set a budget above $0."],
    ["-5", "Set a budget above $0."],
    ["0.001", "Enter the budget in dollars and cents."],
    ["19.999", "Enter the budget in dollars and cents."],
    ["100000.01", "Set a budget of $100,000 or less."],
  ];
  for (const [budget, message] of cases) assert.deepEqual(problem({ budget, hours: "12" }), { ok: false, budget: true, hours: false, message }, budget);
});

test("a launch without usable compute hours says what the hours need", () => {
  const cases: [string, string][] = [
    ["", "Set the compute hours before you launch."],
    ["a day", "Enter the compute hours as a whole number."],
    ["1.5", "Enter the compute hours as a whole number."],
    ["2e1", "Enter the compute hours as a whole number."],
    ["0", "Set at least 1 compute hour."],
    ["-3", "Set at least 1 compute hour."],
    ["1001", "Set 1,000 compute hours or fewer."],
  ];
  for (const [hours, message] of cases) assert.deepEqual(problem({ budget: "250", hours }), { ok: false, budget: false, hours: true, message }, hours);
});

test("one sentence covers two wrong fields, and both fields are marked", () => {
  assert.deepEqual(problem({ budget: "", hours: " " }), { ok: false, budget: true, hours: true, message: "Set a budget and compute hours before you launch." });
  // Otherwise the budget is fixed first, then the hours.
  assert.deepEqual(problem({ budget: "0", hours: "" }), { ok: false, budget: true, hours: true, message: "Set a budget above $0." });
  assert.deepEqual(problem({ budget: "", hours: "1.5" }), { ok: false, budget: true, hours: true, message: "Set a budget before you launch." });
});

test("a problem takes the hint's place without moving the card: none is longer than the hint", () => {
  const forms: LaunchForm[] = [];
  for (const budget of ["", "plenty", "0", "0.001", "100000.01", "250"]) for (const hours of ["", "a day", "0", "1001", "12"]) forms.push({ budget, hours });
  const messages = new Set(forms.map(validateLaunch).flatMap((check) => check.ok ? [] : [check.message]));
  assert.equal(messages.size, 10);
  for (const message of messages) {
    assert.ok(message.length < LAUNCH_HINT.length, message);
    assert.match(message, /^(Set|Enter) .+\.$/);
  }
});

test("a launch joins the queue with its two caps and the time, and reads back the same", () => {
  const check = validateLaunch({ budget: "250", hours: "12" });
  assert.ok(check.ok);
  const launch = queueLaunch(check, at);
  assert.deepEqual(launch, { budget_usd: "250.00", compute_hours: 12, queued_at: "2026-12-14T10:30:00.000Z" });
  assert.deepEqual(parseLaunch(JSON.stringify(launch)), launch);
});

test("a queued launch holds its caps and its time and nothing else: no result, progress or status", () => {
  const stored = JSON.stringify({ budget_usd: "250.00", compute_hours: 12, queued_at: at.toISOString(), status: "completed", progress: 0.8, result: { speedup: "2.1x" } });
  assert.deepEqual(parseLaunch(stored), { budget_usd: "250.00", compute_hours: 12, queued_at: at.toISOString() });
});

test("anything this page did not store is no launch", () => {
  const good = { budget_usd: "250.00", compute_hours: 12, queued_at: at.toISOString() };
  const bad: unknown[] = [
    null, undefined, "", "queued", "{", "null", "[]", "12", JSON.stringify([good]),
    {}, { ...good, budget_usd: 250 }, { ...good, budget_usd: "250" }, { ...good, budget_usd: "0.00" }, { ...good, budget_usd: "100000.01" }, { ...good, budget_usd: "lots" },
    { ...good, compute_hours: "12" }, { ...good, compute_hours: 1.5 }, { ...good, compute_hours: 0 }, { ...good, compute_hours: 1001 }, { ...good, compute_hours: null },
    { ...good, queued_at: "yesterday" }, { ...good, queued_at: "2026-12-14" }, { ...good, queued_at: 1765708200000 }, { budget_usd: good.budget_usd, compute_hours: 12 },
  ];
  for (const stored of bad) {
    const text = typeof stored === "string" || stored == null ? stored : JSON.stringify(stored);
    assert.equal(parseLaunch(text), null, String(text));
  }
});

test("a withdrawn launch returns to the form with its caps, and an empty form starts empty", () => {
  assert.deepEqual(launchForm(null), { budget: "", hours: "" });
  for (const form of [{ budget: "250", hours: "12" }, { budget: "1249.99", hours: "40" }, { budget: "0.50", hours: "1" }]) {
    const check = validateLaunch(form);
    assert.ok(check.ok);
    assert.deepEqual(launchForm(queueLaunch(check, at)), form);
  }
});

test("dollars are written whole when there are no cents", () => {
  assert.equal(dollars("250.00"), "$250");
  assert.equal(dollars("250.50"), "$250.50");
  assert.equal(dollars("1249.99"), "$1,249.99");
  assert.equal(dollars(LAUNCH_MAX.budget_usd), "$100,000");
});

test("a queued launch points to a recorded study, where a full run can be watched", () => {
  assert.deepEqual(LAUNCH_STUDY, { label: "Watch a full run on the encrypted-math study", href: "/library/encrypted-math" });
});

test("the report page offers the launch and carries no hedging label", () => {
  const page = read("apps/web/src/routes/Run.tsx");
  assert.match(page, /<LaunchCard runId=\{run\.run_id\} \/>/);
  // The launch wording lives in the card's own file and in the shared run-page parts: check every one of them.
  for (const file of ["apps/web/src/routes/Run.tsx", "apps/web/src/app/run/LaunchCard.tsx", "apps/web/src/app/run/parts.tsx"]) {
    for (const label of [/not run/i, /illustrat/i, /simulated/i, /This is a proposal/]) assert.doesNotMatch(read(file), label, file);
  }
  assert.doesNotMatch(read("apps/web/src/styles/run.css"), /\.notrun\b/);
});
