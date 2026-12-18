// Offline-only audit of saved report.v1 artifacts. No API client, keys, model or clock.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { z } from "zod";
import { COMPLETENESS, EVENT_TYPES, EXECUTION_STATUSES, RESEARCH_OUTCOMES, STOP_REASONS } from "../packages/contracts/src/run.ts";
import { REPORT_SCHEMA_VERSION } from "../packages/contracts/src/report.ts";
import { fixture } from "../packages/fixtures/src/fixtures.ts";
import { hasLocator } from "./score.ts";

const count = z.number().int().nonnegative();
const amount = z.string().regex(/^\d+(?:\.\d{1,6})?$/);
const access = z.enum(["abstract", "full_text", "metadata"]);
const text = z.string().nullish();
const evidence = z.object({ source_id: z.string().min(1), access, reason: text });
const usage = z.object({
  estimated_cost_usd: amount.nullish(), reserved_cost_usd: amount.nullish(),
  price_version: text, reconciliation: z.enum(["settled", "pending"]).nullish(),
  searches: count.nullish(), model_calls: count.nullish(), input_tokens: count.nullish(), output_tokens: count.nullish(),
});

// Parse only the fields the audit uses. Exports may omit private prose or usage details.
const reportFields = z.object({
  schema_version: z.literal(REPORT_SCHEMA_VERSION),
  assessment: z.object({ outcome: z.enum(RESEARCH_OUTCOMES) }),
  execution: z.object({
    status: z.enum(EXECUTION_STATUSES), completeness: z.enum(COMPLETENESS), stop_reason: z.enum(STOP_REASONS).nullable(),
    usage_at_publication: usage.nullish(),
  }),
  provenance: z.object({ engine: text }).nullish(),
  coverage: z.object({ sources_inspected: count.nullish() }).nullish(),
  sources: z.array(z.object({
    id: z.string().min(1), access, kind: z.enum(["paper", "dataset"]),
    url: text.transform((url) => url ?? ""), doi: text.transform((doi) => doi ?? null),
  })),
  candidates: z.array(z.object({
    status: z.enum(["passed_checks", "rejected", "unassessed"]),
    supporting: z.array(evidence), review: z.array(z.object({ evidence: z.array(evidence) })),
    prior_work: z.object({ closest_source_id: text, difference: text, what_it_shows: text }).nullable(),
    proposed_test: z.object({ summary: text, setup: text, baseline: text, falsification: text, datasets: z.array(z.string()) }).nullable(),
  })),
});
const events = z.array(z.object({ id: count, type: z.enum(EVENT_TYPES) }));
const present = (value: string | null | undefined) => Boolean(value?.trim());

function checked<T>(schema: z.ZodType<T>, value: unknown, label: string): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const path = result.error.issues[0]?.path.join(".");
  throw new Error(`Invalid ${label}${path ? ` at ${path}` : ""}.`);
}

function eventCounts(value: unknown) {
  if (value == null) return null;
  const list = checked(events, typeof value === "object" && "events" in value ? value.events : value, "events");
  if (new Set(list.map((e) => e.id)).size !== list.length) throw new Error("Duplicate event cursor in the supplied extract.");
  const by_type = Object.fromEntries(EVENT_TYPES.map((type) => [type, 0]));
  for (const e of list) by_type[e.type]++;
  return { observed: list.length, by_type };
}

export function auditReport(value: unknown, eventInput?: unknown) {
  const raw = value && typeof value === "object" && "report" in value ? value.report : value;
  const r = checked(reportFields, raw, "report.v1");
  const sources = new Map(r.sources.map((s) => [s.id, s]));
  if (sources.size !== r.sources.length) throw new Error("Duplicate source ID in the supplied report.");

  const citations = { occurrences: 0, resolved: 0, resolved_with_locator: 0, described_and_inspected: 0 };
  const tests = { proposed: 0, with_baseline: 0, with_falsifier: 0, with_both: 0, dataset_refs: 0, resolved_dataset_refs: 0 };
  let groundedDifferences = 0;
  function cite(id: string, description: string | null | undefined, linkAccess?: z.infer<typeof access>) {
    citations.occurrences++;
    const source = sources.get(id);
    if (!source) return;
    citations.resolved++;
    if (!hasLocator(source)) return;
    citations.resolved_with_locator++;
    if (source.access !== "metadata" && linkAccess !== "metadata" && present(description)) citations.described_and_inspected++;
  }

  for (const c of r.candidates) {
    for (const link of [...c.supporting, ...c.review.flatMap((check) => check.evidence)]) {
      cite(link.source_id, link.reason, link.access);
    }
    const prior = c.prior_work;
    if (prior?.closest_source_id) {
      cite(prior.closest_source_id, prior.what_it_shows);
      const paper = sources.get(prior.closest_source_id);
      if (paper?.kind === "paper" && paper.access !== "metadata" && hasLocator(paper)
        && present(prior.what_it_shows) && present(prior.difference)) groundedDifferences++;
    }
    const test = c.proposed_test;
    if (!test) continue;
    for (const id of test.datasets) {
      tests.dataset_refs++;
      if (sources.get(id)?.kind === "dataset") tests.resolved_dataset_refs++;
    }
    if (!present(test.summary) && !present(test.setup)) continue;
    tests.proposed++;
    if (present(test.baseline)) tests.with_baseline++;
    if (present(test.falsification)) tests.with_falsifier++;
    if (present(test.baseline) && present(test.falsification)) tests.with_both++;
  }

  const u = r.execution.usage_at_publication;
  return {
    execution: { status: r.execution.status, outcome: r.assessment.outcome, completeness: r.execution.completeness, stop_reason: r.execution.stop_reason },
    sources: { listed: sources.size, reported_inspected: r.coverage?.sources_inspected ?? null },
    candidates: { total: r.candidates.length, reviewed: r.candidates.filter((c) => c.status !== "unassessed").length, with_inspected_prior_work_and_difference: groundedDifferences },
    citations, tests, events: eventCounts(eventInput),
    usage_at_publication: u ? {
      basis: r.provenance?.engine === "legacy-dig (fixture)" ? "illustrative_fixture" : "report_estimate",
      estimated_cost_usd: u.estimated_cost_usd ?? null, reserved_cost_usd: u.reserved_cost_usd ?? null,
      reconciliation: u.reconciliation ?? null, price_version: u.price_version ?? null,
      searches: u.searches ?? null, model_calls: u.model_calls ?? null, input_tokens: u.input_tokens ?? null, output_tokens: u.output_tokens ?? null,
    } : null,
  };
}

function readLocal(path: string): unknown {
  const data = readFileSync(path, "utf8");
  try { return JSON.parse(data); } catch { throw new Error("Input file does not contain valid JSON."); }
}

export function main(argv: string[]) {
  const { values } = parseArgs({ args: argv, options: { report: { type: "string" }, events: { type: "string" } } });
  if (values.events !== undefined && values.report === undefined) throw new Error("--events requires --report.");
  const results = values.report !== undefined
    ? [{ input: "local-report", ...auditReport(readLocal(values.report), values.events === undefined ? undefined : readLocal(values.events)) }]
    : (["fixture", "fixture-cancelled"] as const).map((id) => {
      const example = fixture(id);
      return { input: id, ...auditReport(example.report, example.events) };
    });
  return { schema_version: "offline-audit.v1", results };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { process.stdout.write(JSON.stringify(main(process.argv.slice(2)), null, 2) + "\n"); }
  catch (e) { console.error(e instanceof Error ? e.message : "Could not audit the input."); process.exitCode = 1; }
}
