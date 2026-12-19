import assert from "node:assert/strict";
import { test } from "node:test";
import { checkAgentConnection } from "../../apps/web/src/api/agentConnection.ts";
import { handle } from "../../supabase/functions/research-api/router.ts";
import { ALICE_KEY, BASE, setup } from "../api/harness.ts";

const base = `${BASE}/functions/v1/research-api`;
const signal = new AbortController().signal;

test("the connection check authenticates and discovers the hosted tools without starting a run", async () => {
  const { deps, wakes } = await setup();
  const requests: Request[] = [];
  const send: typeof fetch = async (input, init) => {
    const req = new Request(input, init);
    requests.push(req.clone());
    return handle(req, deps);
  };
  assert.equal(await checkAgentConnection(base, ALICE_KEY, signal, send), "verified");
  assert.equal(requests.length, 1);
  const [request] = requests;
  assert.equal(request.url, `${base}/mcp`);
  assert.equal(request.headers.get("Authorization"), `Bearer ${ALICE_KEY}`);
  assert.deepEqual(await request.json(), { jsonrpc: "2.0", id: 1, method: "tools/list" });
  assert.equal(wakes(), 0);
  assert.equal(await checkAgentConnection(base, "invalid", signal, send), "denied");
});

test("an incomplete catalog, unrelated response or offline server cannot claim a connection", async () => {
  for (const body of [
    { jsonrpc: "2.0", id: 1, result: { tools: [{ name: "unrelated_tool" }] } },
    { jsonrpc: "2.0", id: 1, error: { code: -32601 } },
    null,
  ]) {
    assert.equal(await checkAgentConnection(base, ALICE_KEY, signal, async () => Response.json(body)), "unexpected");
  }
  assert.equal(await checkAgentConnection(base, ALICE_KEY, signal, async () => new Response("bad json")), "unexpected");
  assert.equal(await checkAgentConnection(base, ALICE_KEY, signal, async () => { throw new TypeError("offline"); }), "unreachable");
});
