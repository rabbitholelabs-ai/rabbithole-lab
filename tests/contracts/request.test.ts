import { test } from "node:test";
import assert from "node:assert/strict";
import { DATASET_SOURCES, SOURCE_CATALOG, SOURCE_LABEL, SOURCES, RESEARCH_TOOL_INPUT, MCP_TOOLS, requestHash, validateRequest, LIMITS, toMicros, fromMicros } from "../../packages/contracts/src/index.ts";

const ok = (x: unknown) => { const r = validateRequest(x); assert.equal(r.ok, true, JSON.stringify(r)); return (r as { request: any }).request; };
const bad = (x: unknown, code: string) => { const r = validateRequest(x); assert.equal(r.ok, false); assert.equal((r as any).error.code, code); return (r as any).error; };

test("fills every default and echoes effective limits", () => {
  const r = ok({ question: "  Why do  some songs get stuck in your head? " });
  assert.equal(r.question, "Why do some songs get stuck in your head?");
  assert.deepEqual(r.budget, { max_cost_usd: LIMITS.max_cost_usd.default, max_duration_seconds: 600, max_cycles: 2, max_searches: 24 });
  assert.deepEqual(r.constraints.allowed_sources, ["arxiv", "openalex", "crossref", "pubmed"]);
  assert.equal(r.constraints.evidence_access, "abstracts");
});

test("rejects unknown fields instead of dropping them", () => {
  bad({ question: "Which retrieval strategies reduce unsupported claims?", temperature: 1 }, "invalid_request");
  bad({ question: "Which retrieval strategies reduce unsupported claims?", budget: { max_tokens: 5 } }, "invalid_request");
});

test("asking for more than the alpha allows is unsupported, never silently capped", () => {
  bad({ question: "Which retrieval strategies reduce unsupported claims?", budget: { max_cost_usd: "50" } }, "unsupported_constraint");
  bad({ question: "Which retrieval strategies reduce unsupported claims?", budget: { max_cycles: 9 } }, "unsupported_constraint");
  bad({ question: "Which retrieval strategies reduce unsupported claims?", constraints: { evidence_access: "full_text" } }, "unsupported_constraint");
  bad({ question: "Which retrieval strategies reduce unsupported claims?", constraints: { allowed_sources: ["google"] } }, "unsupported_constraint");
});

test("rejects scope that contradicts itself", () => {
  bad({ question: "Which retrieval strategies reduce unsupported claims?", constraints: { in_scope: ["Model training"], out_of_scope: ["model training"] } }, "invalid_request");
});

test("money round-trips exactly", () => {
  assert.equal(toMicros("0.50"), 500000);
  assert.equal(toMicros(1.25), 1250000);
  assert.ok(Number.isNaN(toMicros("1e3")));
  assert.ok(Number.isNaN(toMicros({ usd: 1 })) && Number.isNaN(toMicros(true)) && Number.isNaN(toMicros(Infinity)));
  bad({ question: "Which retrieval strategies reduce unsupported claims?", budget: { max_cost_usd: { usd: 1 } } }, "invalid_request");
  assert.equal(fromMicros(1999999), "2.00");
  assert.equal(ok({ question: "Which retrieval strategies reduce unsupported claims?", budget: { max_cost_usd: 1 } }).budget.max_cost_usd, "1.00");
});

test("the normalized spending cap never rounds fractional cents", () => {
  const question = "Which questions are worth following up?";
  for (const amount of ["0.056", "0.051", 0.055, 0.05000001, 0.49999999]) {
    assert.match(bad({ question, budget: { max_cost_usd: amount } }, "invalid_request").message, /whole number of cents/);
  }
  for (const amount of ["0.050", "0.050000", 0.05]) {
    assert.equal(ok({ question, budget: { max_cost_usd: amount } }).budget.max_cost_usd, "0.05");
  }
  for (const amount of ["0.500000", 0.5, 0.57]) {
    assert.equal(ok({ question, budget: { max_cost_usd: amount } }).budget.max_cost_usd, Number(amount).toFixed(2));
  }
  assert.equal(toMicros("0.056789"), 56789, "underlying cost accounting retains micro-dollar precision");
});

test("equal requests hash equally regardless of key order", async () => {
  const a = ok({ question: "Which retrieval strategies reduce unsupported claims?", budget: { max_cycles: 1, max_searches: 10 } });
  const b = ok({ budget: { max_searches: 10, max_cycles: 1 }, question: "Which retrieval strategies reduce unsupported claims?" });
  assert.equal(await requestHash(a), await requestHash(b));
  const c = ok({ question: "Which retrieval strategies reduce unsupported claims?", budget: { max_cycles: 2, max_searches: 10 } });
  assert.notEqual(await requestHash(a), await requestHash(c));
});

test("preview and start advertise identical draft constraints", () => {
  const preview = MCP_TOOLS.find((tool) => tool.name === "rabbithole_preview_research");
  const start = MCP_TOOLS.find((tool) => tool.name === "rabbithole_start_research");
  assert.ok(preview && start);
  assert.equal(preview.inputSchema, start.inputSchema);
  assert.equal(preview.annotations.readOnlyHint, true);
  for (const limit of Object.keys(LIMITS)) assert.ok(limit in preview.inputSchema.properties);
});

test("the catalogue keeps paper and dataset selections separate across requests and MCP", async () => {
  const question = "Which retrieval strategies reduce unsupported claims?";
  assert.deepEqual(SOURCES, ["arxiv", "openalex", "crossref", "pubmed", "europepmc"]);
  assert.deepEqual(DATASET_SOURCES, ["datacite", "zenodo", "dryad"]);
  assert.deepEqual(SOURCE_CATALOG.map((s) => SOURCE_LABEL[s.id]), SOURCE_CATALOG.map((s) => s.name));
  assert.deepEqual(RESEARCH_TOOL_INPUT.properties.allowed_sources.items.enum, SOURCES);
  assert.deepEqual(RESEARCH_TOOL_INPUT.properties.allowed_dataset_sources.items.enum, DATASET_SOURCES);

  const selected = (ids: string[]) => ok({ question, constraints: {
    allowed_sources: ["europepmc", "arxiv"], include_datasets: true, allowed_dataset_sources: ids,
  } });
  const r = selected(["dryad", "zenodo", "dryad"]);
  assert.deepEqual(r.constraints.allowed_sources, ["arxiv", "europepmc"]);
  assert.deepEqual(r.constraints.allowed_dataset_sources, ["zenodo", "dryad"]);
  assert.equal(await requestHash(r), await requestHash(selected(["zenodo", "dryad"])));
  assert.notEqual(await requestHash(r), await requestHash(selected(["dryad"])));

  bad({ question, constraints: { allowed_sources: ["zenodo"] } }, "unsupported_constraint");
  for (const ids of [["pubmed"], ["dryad", "unknown"]]) {
    bad({ question, constraints: { include_datasets: true, allowed_dataset_sources: ids } }, "unsupported_constraint");
  }
  for (const ids of [[], null, "dryad", [42]]) {
    bad({ question, constraints: { include_datasets: true, allowed_dataset_sources: ids } }, "invalid_request");
  }
  for (const include_datasets of [false, undefined]) {
    bad({ question, constraints: { include_datasets, allowed_dataset_sources: ["dryad"] } }, "invalid_request");
  }
});

test("previously accepted requests retain their v1 idempotency hashes", async () => {
  const question = "Which retrieval strategies reduce unsupported claims?";
  const legacy = ok({ question, constraints: { include_datasets: true } });
  assert.equal("allowed_dataset_sources" in legacy.constraints, false);
  assert.equal(await requestHash(ok({ question })), "38bf8bf4a9c86c87287e98c4ccc3b605ac6b6d26df26af16e3117ba272b9f27d");
  assert.equal(await requestHash(legacy), "df81ed89369ae6528f986f4cc1d8a3c70d4b95bbc5648e2a60eb30235937e695");
});
