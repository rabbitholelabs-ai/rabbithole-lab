// The two recorded studies the website follows from a goal to a result.
// Every figure here was recorded: it comes from the study's films and its review record (specimens.ts).
// Nothing on the site may state a measurement that is not in this file. A field the record does not hold is null,
// and the page leaves that line out rather than filling it in.
import { SPECIMENS, type Specimen } from "./specimens.ts";

export type Verdict = "pass" | "fail" | "unclear";

/** What the lab did between one run and the next. The shape is fixed: saw, changed, because. */
export type Step = { saw: string | null; changed: string; because: string | null };

export type Run = {
  n: number;
  /** Compute time as recorded, in hours. `to` differs from `from` when the record gives a range. */
  hours: { from: number; to: number };
  step: Step;
  /** The run after which the lab stopped. */
  last?: boolean;
};

export type Check = { name: string; target: string; verdict: Verdict; said: string };

export type Study = {
  slug: "encrypted-math" | "scent-trails";
  /** Short name used in lists. */
  name: string;
  field: string;
  who: string;
  goal: string;
  /** The question the lab derived, in plain words. Null where the record gives only the goal. */
  question: string | null;
  sources: number;
  searches: number | null;
  /** The experiment's name, where the record gives one. */
  experiment: string | null;
  /** The proposed test in one sentence, where the record describes one. */
  plan: string | null;
  /** The two methods compared, where the study compared two. */
  methods: readonly { id: "A" | "B"; name: string; says: string }[];
  constant: readonly string[];
  /** A worked example small enough to check by hand. */
  example: readonly { label: string; sum: string }[];
  runs: readonly Run[];
  /** How much was tested, where the record says. */
  sample: string | null;
  /** The headline of the result card: the number, what it measures, the target and the verdict word. */
  result: { number: string; measure: string; target: string; verdict: Verdict; word: string };
  checks: readonly Check[];
  /** What the lab asks next, when the result fell short. */
  next: string | null;
  /** The specimen that holds this study's recorded review, when there is one. */
  specimen: string | null;
};

const hoursText = ({ from, to }: Run["hours"]) => (from === to ? `${from} h` : `${from} to ${to} h`);
export const runHours = (run: Run) => hoursText(run.hours);
/** The same time in full words, for a sentence: "15 hours", "2 to 3 hours". */
export const runHoursLong = ({ hours: { from, to } }: Run) => (from === to ? `${from} hours` : `${from} to ${to} hours`);
/** Total compute across every run: "19 to 20 hours". */
export function totalHours(study: Study) {
  const from = study.runs.reduce((sum, r) => sum + r.hours.from, 0), to = study.runs.reduce((sum, r) => sum + r.hours.to, 0);
  return from === to ? `${from} hours` : `${from} to ${to} hours`;
}
/** The same total, short, for a clock: "19 to 20 h". */
export const totalHoursShort = (study: Study) => hoursText({ from: study.runs.reduce((sum, r) => sum + r.hours.from, 0), to: study.runs.reduce((sum, r) => sum + r.hours.to, 0) });
/** The highest total the record allows, used as the smallest compute cap that covers the study. */
export const hoursNeeded = (study: Study) => study.runs.reduce((sum, r) => sum + r.hours.to, 0);
export const reviewOf = (study: Study): Specimen | undefined => SPECIMENS.find((s) => s.slug === study.specimen);

export const ENCRYPTED: Study = {
  slug: "encrypted-math",
  name: "Rounding together",
  field: "Cryptography",
  who: "A person studying encryption",
  goal: "Find a way to make encrypted calculations more accurate.",
  question: "Could rounding numbers together make encrypted math more accurate, using the same number of bits?",
  sources: 61,
  searches: 12,
  experiment: null,
  plan: "Compare two ways of rounding on the same encrypted inputs, with the same number of bits.",
  methods: [
    { id: "A", name: "Round separately", says: "Each number is rounded on its own." },
    { id: "B", name: "Round together", says: "The numbers are rounded as a group." },
  ],
  constant: ["Same encrypted inputs", "Same number of bits"],
  example: [
    { label: "Exact", sum: "2.4 + 2.4 = 4.8" },
    { label: "Rounded separately", sum: "2 + 2 = 4" },
    { label: "Rounded together", sum: "2 + 3 = 5" },
  ],
  runs: [
    { n: 1, hours: { from: 15, to: 15 }, step: { saw: "Precision, measured for both methods on the same encrypted inputs.", changed: "It adapted the test and ran it again.", because: null } },
    { n: 2, hours: { from: 2, to: 2 }, step: { saw: null, changed: "It adapted the test again.", because: null } },
    { n: 3, hours: { from: 2, to: 3 }, last: true, step: { saw: "A median precision gain of at least 0.5 bit. Rare errors and boundary errors both pass.", changed: "Nothing.", because: "The target set before launch was met." } },
  ],
  sample: null,
  result: { number: "≥ 0.5 bit", measure: "Median precision gain", target: "Target: at least 0.5 bit", verdict: "pass", word: "Target met" },
  // The targets are the ones the recorded review fixed for the proposed test: half a median bit of gain,
  // and no worse tail or boundary maximum than the baseline, which rounds each coefficient on its own.
  checks: [
    { name: "Median precision", target: "Gain of at least 0.5 bit", verdict: "pass", said: "Target met" },
    { name: "Rare errors", target: "No worse than rounding separately", verdict: "pass", said: "Pass" },
    { name: "Boundary errors", target: "No worse than rounding separately", verdict: "pass", said: "Pass" },
  ],
  next: null,
  specimen: "ckks",
};

export const TRAILS: Study = {
  slug: "scent-trails",
  name: "Scent trails",
  field: "Search agents",
  who: "A software engineer",
  goal: "Could three search agents find more relevant results by leaving a scent trail, as ants do?",
  question: null,
  sources: 26,
  searches: null,
  experiment: "Two Read Echo",
  plan: null,
  methods: [],
  constant: [],
  example: [],
  runs: [],
  sample: "5,500 questions",
  result: { number: "No clear gain", measure: "Relevant results, across 5,500 questions", target: "Target: more relevant results with a trail", verdict: "fail", word: "Fell short" },
  checks: [
    { name: "The signal", target: "The trail carries a signal", verdict: "pass", said: "Gets through" },
    { name: "Overall gain", target: "More relevant results", verdict: "unclear", said: "No clear gain" },
  ],
  next: "When should an agent follow the trail?",
  specimen: null,
};

export const STUDIES = [ENCRYPTED, TRAILS] as const;
/** The post's own address, in the Technical Library. */
export const studyUrl = (study: Study) => `/library/${study.slug}`;
/** The address the record itself names: what went back to the agent, and the Markdown copy, say /reports/<slug>.
    It is part of the record, so it is kept as it was; the host and the app send it on to studyUrl() for good. */
export const recordedUrl = (study: Study) => `/reports/${study.slug}`;
