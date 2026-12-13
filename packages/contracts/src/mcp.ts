// MCP tool definitions, shared by the hosted MCP endpoint and the stdio server, so every host
// sees the same names, descriptions and schemas. Handlers live with each adapter.
import { DATASET_SOURCES, DEFAULT_SOURCES, SOURCES } from "./sources.ts";
import { LIMITS } from "./limits.ts";

export const MCP_SERVER_INFO = { name: "rabbithole", title: "Rabbithole research lab", version: "0.1.0" };

const runId = { type: "string", description: "The run_id returned by rabbithole_start_research." };

export const RESEARCH_TOOL_INPUT = {
  type: "object",
  properties: {
    question: { type: "string", minLength: 10, maxLength: 400, description: "The research question, as specific as you can make it." },
    context: { type: "string", maxLength: 4000, description: "What the user already knows, wants or cannot change." },
    in_scope: { type: "array", items: { type: "string" }, maxItems: 8 },
    out_of_scope: { type: "array", items: { type: "string" }, maxItems: 8 },
    allowed_sources: { type: "array", minItems: 1, items: { type: "string", enum: [...SOURCES] }, description: `Paper indexes. Defaults to ${DEFAULT_SOURCES.join(", ")}.` },
    evidence_access: { type: "string", enum: ["abstracts"], description: "Evidence depth supported by the lab." },
    include_datasets: { type: "boolean", description: "Also look for datasets an idea could be tested on." },
    allowed_dataset_sources: {
      type: "array", minItems: 1, items: { type: "string", enum: [...DATASET_SOURCES] },
      description: "Requires include_datasets to be true. Defaults to DataCite. Each index uses one search per dataset query.",
    },
    max_cost_usd: { type: "string", description: `Spending cap in USD, in whole cents, ${LIMITS.max_cost_usd.min} to ${LIMITS.max_cost_usd.max}.` },
    max_cycles: { type: "integer", minimum: LIMITS.max_cycles.min, maximum: LIMITS.max_cycles.max },
    max_duration_seconds: { type: "integer", minimum: LIMITS.max_duration_seconds.min, maximum: LIMITS.max_duration_seconds.max },
    max_searches: { type: "integer", minimum: LIMITS.max_searches.min, maximum: LIMITS.max_searches.max },
    metadata: { type: "object", maxProperties: 10, propertyNames: { maxLength: 40 }, additionalProperties: { type: "string", maxLength: 200 } },
    idempotency_key: { type: "string", maxLength: 200, description: "Used only when starting a run. Reuse it to retry safely." },
  },
  required: ["question"],
  additionalProperties: false,
} as const;

export const MCP_TOOLS = [
  {
    name: "rabbithole_preview_research",
    title: "Preview a research request",
    description: "Check a draft question, scope, sources and spending limits before launch. Returns the normalized request and its defaults. Uses no research budget and creates no run. A valid draft still needs quota and capacity at launch.",
    annotations: { readOnlyHint: true },
    inputSchema: RESEARCH_TOOL_INPUT,
  },
  {
    name: "rabbithole_start_research",
    title: "Start a research run",
    description:
      "Start a bounded research investigation in Rabbithole's lab. Use it when a question needs more than a quick answer: " +
      "it develops up to three competing hypotheses from scholarly abstracts, reviews each against fixed criteria and prior work, " +
      "and proposes a concrete next test. It runs in the background for a few minutes and spends from the account's allowance " +
      `(default cap $${LIMITS.max_cost_usd.default}, at most $${LIMITS.max_cost_usd.max}). Returns a run_id immediately; ` +
      "then call rabbithole_get_run until it is finished and rabbithole_get_result for the report. " +
      "Do not start a second run for the same question if the first call timed out: reuse the same idempotency_key.",
    inputSchema: RESEARCH_TOOL_INPUT,
  },
  {
    name: "rabbithole_get_run",
    title: "Check a research run",
    description: "Check a run's status, phase, spending and stop reason. Poll every few seconds while it is queued or running; it usually finishes within a few minutes.",
    inputSchema: { type: "object", properties: { run_id: runId }, required: ["run_id"], additionalProperties: false },
  },
  {
    name: "rabbithole_get_result",
    title: "Get a research report",
    description:
      "Get the report of a finished run: the assessment, every candidate with its review results, the closest prior work, the proposed test, coverage and limitations. " +
      "A candidate that passed only cleared the recorded AI review checks against the abstracts inspected; it is not proven and not certified novel. " +
      "format \"summary\" (default) is compact; \"markdown\" is the full human-readable report; \"json\" is the full structured report.",
    inputSchema: {
      type: "object",
      properties: { run_id: runId, format: { type: "string", enum: ["summary", "markdown", "json"] } },
      required: ["run_id"],
      additionalProperties: false,
    },
  },
  {
    name: "rabbithole_cancel_run",
    title: "Cancel a research run",
    description: "Stop a run. No new paid work starts after this; calls already in flight may still be charged. A partial report is kept if there is useful evidence.",
    inputSchema: { type: "object", properties: { run_id: runId }, required: ["run_id"], additionalProperties: false },
  },
] as const;

export type McpToolName = (typeof MCP_TOOLS)[number]["name"];
