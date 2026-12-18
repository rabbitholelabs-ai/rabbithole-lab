import { MCP_TOOLS } from "../../../../packages/contracts/src/mcp.ts";

export type ConnectionResult = "verified" | "denied" | "unreachable" | "unexpected";

/** The hosted server accepts stateless discovery. Listing tools never invokes a tool. */
export async function checkAgentConnection(
  base: string, key: string, signal: AbortSignal, request: typeof fetch = fetch,
): Promise<ConnectionResult> {
  let response: Response;
  try {
    response = await request(`${base}/mcp`, {
      method: "POST", signal, cache: "no-store", redirect: "error", credentials: "omit",
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json, text/event-stream", "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
  } catch {
    return "unreachable";
  }
  if (response.status === 401 || response.status === 403) return "denied";
  if (!response.ok) return "unreachable";
  try {
    const message = await response.json();
    if (message?.jsonrpc !== "2.0" || message.id !== 1 || message.error || !Array.isArray(message.result?.tools)) return "unexpected";
    const names = new Set(message.result.tools.map((tool: { name?: unknown } | null) => tool?.name));
    return MCP_TOOLS.every((tool) => names.has(tool.name)) ? "verified" : "unexpected";
  } catch {
    return "unexpected";
  }
}
