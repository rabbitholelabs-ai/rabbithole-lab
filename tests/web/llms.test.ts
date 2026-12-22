import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { LIMITS } from "../../packages/contracts/src/limits.ts";
import { MCP_TOOLS } from "../../packages/contracts/src/mcp.ts";
import { REPORTS } from "../../apps/web/src/content/copy.docs.ts";

// llms.txt is what an agent reads to learn what Rabbithole is and where to call it. Its facts are the contract's: the
// tools, the limits and the addresses. Ported from the old site's delivery test.
const SITE = "https://rabbitholelabs.dev";
const llms = readFileSync(new URL("../../apps/web/public/llms.txt", import.meta.url), "utf8");

test("llms.txt names the API, its description and the MCP endpoint", () => {
  assert.match(llms, /^# Rabbithole\n/);
  for (const address of [`${SITE}/api`, `${SITE}/api/openapi.json`, `${SITE}/api/mcp`]) assert.ok(llms.includes(address), address);
});

test("llms.txt lists exactly the MCP tools the contract defines", () => {
  assert.deepEqual([...new Set(llms.match(/rabbithole_[a-z_]+/g))].sort(), MCP_TOOLS.map((tool) => tool.name).sort());
});

test("llms.txt states the contract's limits", () => {
  const { max_cost_usd: cost, max_duration_seconds: time, max_cycles: cycles, max_searches: searches } = LIMITS;
  const range = (limit: { min: string | number; default: string | number; max: string | number }, unit: string) => `${limit.min} to ${limit.max} ${unit} (default ${limit.default})`;
  assert.ok(llms.includes(`${range(cost, "USD")}, ${range(time, "seconds")}, ${range(cycles, "cycles")} and ${range(searches, "searches")}`), "the limits differ from packages/contracts");
});

test("llms.txt links every listed report at its new address, and no old one", () => {
  for (const slug of REPORTS.order) assert.ok(llms.includes(`(${SITE}/library/${slug})`), slug);
  assert.doesNotMatch(llms, /\/\?example=/);
});

test("llms.txt holds no key and no person", () => {
  assert.doesNotMatch(llms, /rh_live_/);
  assert.doesNotMatch(llms, /[\w.+-]+@[\w-]+\.\w+|github\.com/i);
  assert.doesNotMatch(llms, /Rabbit Hole|RabbitHole/);
});
