// Node 22.18+. Run from the repository root:
//   node scripts/prelaunch-smoke.mjs [API_BASE]
// Defaults to the production Vercel /api rewrite. RABBITHOLE_BASE_URL also sets
// the base. Export RABBITHOLE_API_KEY to include HTTP and MCP preview checks.
// Public checks send no credential. Neither mode launches a run or lists private runs.
// Offline regression checks: node --test tests/api/prelaunch-smoke.test.ts
import { isDeepStrictEqual } from "node:util";
import openapi from "../docs/openapi.json" with { type: "json" };
import { validateRequest } from "../packages/contracts/src/request.ts";

const production = "https://rabbitholelabs.dev/api";
const previewPath = "/v1/runs/preview";
const previewTool = "rabbithole_preview_research";
const protocol = "2025-11-25";
const toolNames = [previewTool, "rabbithole_start_research", "rabbithole_get_run", "rabbithole_get_result", "rabbithole_cancel_run"].sort();
const draft = {
  question: "  How do clouds   affect estimates of planet radius?  ",
  constraints: { allowed_sources: ["arxiv"] },
  budget: { max_cost_usd: "0.10", max_cycles: 1 },
};

function check(condition, message) {
  if (!condition) throw new Error(message);
}

export async function checkPrelaunch({ base = production, apiKey, transport = fetch, log = console.log } = {}) {
  check(URL.canParse(base), "Invalid API base URL.");
  const url = new URL(base);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  check(url.protocol === "https:" || (url.protocol === "http:" && loopback), "Use HTTPS or a loopback HTTP base.");
  check(!url.username && !url.password && !url.search && !url.hash, "Use an API base without credentials, query or fragment.");
  const root = url.href.replace(/\/+$/, "");

  async function exchange(path, body, mcpVersion) {
    const method = body === undefined ? "GET" : "POST";
    const label = path === "/mcp" ? body.method : `${method} ${path}`;
    const headers = { Accept: path === "/mcp" ? "application/json, text/event-stream" : "application/json" };
    if (method === "POST") {
      headers.Authorization = `Bearer ${apiKey}`;
      headers["Content-Type"] = "application/json";
    }
    if (mcpVersion) headers["MCP-Protocol-Version"] = mcpVersion;
    let response;
    try {
      response = await transport(root + path, { method, headers, body: JSON.stringify(body), redirect: "error", signal: AbortSignal.timeout(15000) });
    } catch {
      throw new Error(`${label}: request failed, timed out or redirected.`);
    }
    const notification = body?.method === "notifications/initialized";
    check(response.status === (notification ? 202 : 200), `${label}: HTTP ${response.status}.`);
    if (notification) return;
    try {
      return await response.json();
    } catch {
      throw new Error(`${label}: invalid JSON response.`);
    }
  }

  const health = await exchange("/v1/health");
  check(health?.ok === true && health.api_version === "v1" && Boolean(health.engine), "Unexpected health response.");
  const document = await exchange("/openapi.json");
  check(document?.openapi === openapi.openapi, "Unexpected OpenAPI version.");
  for (const [path, operations] of Object.entries(openapi.paths)) {
    for (const [method, operation] of Object.entries(operations)) {
      if (operation.operationId) {
        check(document.paths?.[path]?.[method]?.operationId === operation.operationId, `OpenAPI lost ${method.toUpperCase()} ${path}.`);
      }
    }
  }
  check(document.paths?.[previewPath]?.post?.responses?.["200"], "OpenAPI is missing the HTTP preview response.");
  log("PASS Public health and OpenAPI routes");
  if (!apiKey) {
    log("SKIP Authenticated preview checks (RABBITHOLE_API_KEY is unset)");
    return;
  }

  const normalized = validateRequest(draft);
  check(normalized.ok, "Invalid smoke-test fixture.");
  const expected = { mode: "preview", request: normalized.request };
  const httpPreview = await exchange(previewPath, draft);
  check(isDeepStrictEqual(httpPreview, expected), "HTTP preview did not return only the normalized draft.");
  log("PASS HTTP research preview");

  let nextId = 0;
  async function rpc(method, params, version) {
    const id = ++nextId;
    const reply = await exchange("/mcp", { jsonrpc: "2.0", id, method, params }, version);
    check(reply?.jsonrpc === "2.0" && reply.id === id && !reply.error && reply.result, `Invalid MCP ${method} response.`);
    return reply.result;
  }

  const session = await rpc("initialize", { protocolVersion: protocol, capabilities: {}, clientInfo: { name: "rabbithole-prelaunch", version: "1.0.0" } });
  check(session.protocolVersion === protocol && session.capabilities?.tools && session.serverInfo?.name === "rabbithole", "Unexpected MCP initialization.");
  await exchange("/mcp", { jsonrpc: "2.0", method: "notifications/initialized" }, protocol);
  const catalog = await rpc("tools/list", {}, protocol);
  check(Array.isArray(catalog.tools) && isDeepStrictEqual(catalog.tools.map(t => t?.name).sort(), toolNames), "Unexpected MCP tool catalog.");
  const args = { question: draft.question, ...draft.constraints, ...draft.budget };
  const result = await rpc("tools/call", { name: previewTool, arguments: args }, protocol);
  check(!result.isError && isDeepStrictEqual(result.structuredContent, expected), "MCP preview did not return only the normalized draft.");
  log("PASS MCP initialization, five tools and research preview");
}

if (import.meta.main) {
  try {
    check(process.argv.length <= 3, "Usage: node scripts/prelaunch-smoke.mjs [API_BASE]");
    await checkPrelaunch({ base: process.argv[2] || process.env.RABBITHOLE_BASE_URL || production, apiKey: process.env.RABBITHOLE_API_KEY?.trim() });
  } catch (error) {
    console.error(`FAIL ${error.message}`);
    process.exitCode = 1;
  }
}
