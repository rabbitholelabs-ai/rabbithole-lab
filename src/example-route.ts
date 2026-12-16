export const EARWORM_EXAMPLE_URL = "/?example=earworms";
// Private QA builds can explicitly enable the development fixtures.
export const fixturesEnabled = Boolean(import.meta.env?.DEV || import.meta.env?.VITE_RH_FIXTURES === "1");

/** The two recorded studies that have a report. The slugs are the ones in src/home/study.ts; tests/web/study.test.ts keeps them in step. */
export const STUDY_EXAMPLES = ["encrypted-math", "scent-trails"] as const;
export type StudyExample = (typeof STUDY_EXAMPLES)[number];
/** Every public example, by the name its address carries. */
const EXAMPLES = ["earworms", ...STUDY_EXAMPLES] as const;
export type ExampleRoute = (typeof EXAMPLES)[number] | "unavailable";

/** A sample is a named document. No query value is used to select a fixture or private run. */
export function exampleRoute(search: string, allowFixtures: boolean): ExampleRoute | null {
  const params = new URLSearchParams(search);
  if (params.has("example")) {
    const names = params.getAll("example");
    const named = names.length === 1 && !params.has("run") && !params.has("dig") ? EXAMPLES.find((name) => name === names[0]) : undefined;
    return named ?? "unavailable";
  }
  if (!allowFixtures && params.get("run")?.startsWith("fixture")) return "unavailable";
  return null;
}
