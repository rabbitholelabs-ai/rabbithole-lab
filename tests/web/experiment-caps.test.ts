import assert from "node:assert/strict";
import { test } from "node:test";
import { readCaps } from "../../src/home/caps.ts";
import { COPY } from "../../src/home/copy.ts";
import { ENCRYPTED, hoursNeeded } from "../../src/home/study.ts";

// The homepage's launch step reads a budget and compute hours as the run page does: what was typed is what is shown,
// or one sentence says what to fix. Nothing typed is silently changed into another number.
const C = COPY.experiment, NEED = hoursNeeded(ENCRYPTED);
const problem = (budget: string, hours: string) => {
  const read = readCaps(budget, hours, NEED);
  return "field" in read ? `${read.field}: ${read.text}` : null;
};

test("caps that are fine are read as typed", () => {
  assert.deepEqual(readCaps("250", String(NEED), NEED), { budget: 250, hours: NEED });
  assert.deepEqual(readCaps("1,000.50", "1,200", NEED), { budget: 1000.5, hours: 1200 });
  assert.deepEqual(readCaps(" 12.5 ", `${NEED}.0`, NEED), { budget: 12.5, hours: NEED });
});

test("hours with a fraction are refused, never turned into another number", () => {
  assert.equal(problem("250", "20.5"), `hours: ${C.hoursWhole}`);
  assert.equal(problem("250", "1.2.3"), `hours: ${C.hoursWhole}`);
  assert.equal(problem("250", "."), `hours: ${C.hoursWhole}`);
  assert.equal(problem("250", ""), `hours: This study needs at least ${NEED} compute hours.`);
  assert.equal(problem("250", String(NEED - 1)), `hours: This study needs at least ${NEED} compute hours.`);
});

test("a budget that was typed but cannot be read says why", () => {
  assert.equal(problem("", String(NEED)), `budget: ${C.needBudget}`);
  assert.equal(problem("1.2.3", String(NEED)), `budget: ${C.budgetNumber}`);
  assert.equal(problem(".", String(NEED)), `budget: ${C.budgetNumber}`);
  assert.equal(problem("0", String(NEED)), `budget: ${C.budgetAbove}`);
  assert.equal(problem("0.00", String(NEED)), `budget: ${C.budgetAbove}`);
  assert.equal(problem("12.345", String(NEED)), `budget: ${C.budgetCents}`);
  assert.equal(problem("12.340", String(NEED)), null);
  // The budget is checked first, as on the run page.
  assert.equal(problem("", "20.5"), `budget: ${C.needBudget}`);
});

test("every message fits in the line it replaces", () => {
  const hint = `${C.budgetHint} ${C.hoursHint}`;
  for (const text of [C.needBudget, C.budgetNumber, C.budgetAbove, C.budgetCents, C.hoursWhole, C.needHours]) assert.ok(text.length <= hint.length, text);
});
