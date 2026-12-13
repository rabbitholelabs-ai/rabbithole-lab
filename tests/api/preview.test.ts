import { test } from "node:test";
import assert from "node:assert/strict";
import { validateRequest } from "../../packages/contracts/src/index.ts";
import { BOB_KEY, setup } from "./harness.ts";
import { QUESTION } from "./fixtures.ts";

const path = "/api/v1/runs/preview";
const draft = {
  question: QUESTION,
  constraints: { in_scope: [" timing  "], allowed_sources: ["europepmc", "pubmed"], evidence_access: "abstracts", include_datasets: true, allowed_dataset_sources: ["dryad", "zenodo"] },
  budget: { max_cost_usd: "0.10", max_duration_seconds: 120, max_cycles: 1, max_searches: 5 },
  metadata: { source: "preview test" },
};

test("REST and hosted MCP preview return identical normalized drafts without creating work", async () => {
  const { call, store, wakes } = await setup();
  const validated = validateRequest(draft);
  assert.ok(validated.ok);
  const expected = { mode: "preview", request: validated.request };
  store.calls.length = 0;

  for (const token of [undefined, BOB_KEY]) {
    const r = await call("POST", path, { body: draft, token });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, expected);
  }
  const mcp = await call("POST", "/api/mcp", { body: {
    jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "rabbithole_preview_research", arguments: {
      question: draft.question, ...draft.constraints, ...draft.budget, metadata: draft.metadata, idempotency_key: "unused-preview-key",
    } },
  } });
  assert.equal(mcp.body.result.isError, undefined);
  assert.deepEqual(mcp.body.result.structuredContent, expected);
  assert.deepEqual(store.calls, Array(3).fill("workspaceForApiKey"));
  assert.equal(store.runs.size, 0);
  assert.equal(store.idem.size, 0);
  assert.equal(wakes(), 0);
});

test("preview authenticates before validation and preserves validation errors across transports", async () => {
  const { call, store, wakes } = await setup();
  assert.equal((await call("POST", path, { token: null, raw: "{" })).status, 401);
  assert.equal((await call("POST", path, { token: "bogus", body: draft })).status, 401);
  assert.equal((await call("POST", path, { raw: "{" })).status, 400);
  assert.equal((await call("POST", path, { body: { ...draft, workspace_id: "another-workspace" } })).status, 400);
  assert.equal((await call("POST", path, { body: { question: "short" } })).body.error.code, "invalid_request");
  const unsupported = await call("POST", path, { body: { ...draft, constraints: { evidence_access: "full_text" } } });
  assert.equal(unsupported.status, 422);
  const mcp = await call("POST", "/api/mcp", { body: { jsonrpc: "2.0", id: 1, method: "tools/call", params: {
    name: "rabbithole_preview_research", arguments: { question: draft.question, evidence_access: "full_text" },
  } } });
  assert.equal(mcp.body.result.isError, true);
  assert.deepEqual(mcp.body.result.structuredContent.error, unsupported.body.error);
  assert.equal(store.runs.size, 0);
  assert.equal(wakes(), 0);
});
