// The two caps a person sets on the homepage's launch step (Experiment.tsx), read the way the run page reads its own
// (src/runlogic.ts, validateLaunch): a budget in dollars and cents, and whole compute hours. Commas between thousands
// are allowed. Plain TypeScript, so node can run it in a test.
import { COPY } from "./copy.ts";
import { fill } from "./words.ts";

const C = COPY.experiment;
const PLAIN = /^(\d+\.?\d*|\.\d+)$/; // digits with at most one point: what was typed is what is shown

export type CapsProblem = { field: "budget" | "hours"; text: string };
export type Caps = { budget: number; hours: number };

/** The budget and hours as typed, checked: the caps, or what to fix first (the budget, then the hours). */
export function readCaps(budgetText: string, hoursText: string, need: number): Caps | CapsProblem {
  const budget = budgetText.replace(/,/g, "").trim(), hours = hoursText.replace(/,/g, "").trim();
  if (!budget) return { field: "budget", text: C.needBudget };
  if (!PLAIN.test(budget)) return { field: "budget", text: C.budgetNumber };
  if (!(Number(budget) > 0)) return { field: "budget", text: C.budgetAbove };
  if ((budget.split(".")[1] ?? "").replace(/0+$/, "").length > 2) return { field: "budget", text: C.budgetCents };
  if (hours && (!PLAIN.test(hours) || !Number.isInteger(Number(hours)))) return { field: "hours", text: C.hoursWhole };
  if (!(Number(hours || NaN) >= need)) return { field: "hours", text: fill(C.needHours, { n: need }) };
  return { budget: Number(budget), hours: Number(hours) };
}
