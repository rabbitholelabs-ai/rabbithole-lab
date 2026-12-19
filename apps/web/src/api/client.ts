// The website's client for the research API: @rabbithole/sdk, authenticated as the visitor's
// anonymous guest account. The website is just another client of the same /v1 routes.
import type { Report, UsageSnapshot } from "../../../../packages/contracts/src/index.ts";
import { type ApiKeyInfo, type CreatedKey, DEFAULT_BASE_URL, Rabbithole, RabbitholeError } from "../../../../packages/sdk-typescript/src/index.ts";
import { ensureUser, supabase } from "./supabase";
import { type AgentAccess, apiBaseFrom } from "./runlogic";

/** Flip to "soon" to hide key management: the section then describes the tools without issuing keys. */
export const AGENT_ACCESS: AgentAccess = "alpha";

export const API_BASE = apiBaseFrom({ VITE_RH_API_URL: import.meta.env.VITE_RH_API_URL, VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL });

// Samples and links show the address people use: the website's own /api path, which the host
// rewrites to the research API. That holds for the production function and for the offline build;
// any other deployment shows its own address. Requests, including key management and MCP
// discovery, always use the configured API_BASE.
const PUBLIC_API_BASE = "https://rabbitholelabs.dev/api";
const SHOWN_AS_PUBLIC = [DEFAULT_BASE_URL, "https://placeholder.supabase.co/functions/v1/research-api"];
export const DOCS_API_BASE = SHOWN_AS_PUBLIC.includes(API_BASE) ? PUBLIC_API_BASE : API_BASE;

export { RabbitholeError as ApiFailure };
export type ApiKey = ApiKeyInfo;
export type NewApiKey = CreatedKey;

// Reads use an existing guest session. Previewing a draft, starting a run or creating a key
// can start a guest session for the visitor.
const session = async () => (await supabase.auth.getSession()).data.session?.access_token;
const reader = new Rabbithole({ baseUrl: API_BASE, client: "web", accessToken: session });
const actor = new Rabbithole({ baseUrl: API_BASE, client: "web", accessToken: async () => (await ensureUser())?.access_token });

const OFFLINE = new Set(["network_error", "request_timeout"]);
// Same errors, in words for a visitor rather than a developer.
const plain = <T,>(p: Promise<T>): Promise<T> => p.catch((e) => {
  if (e instanceof RabbitholeError && OFFLINE.has(e.code)) e.message = "Could not reach Rabbithole. Check your connection and try again.";
  else if (e instanceof RabbitholeError && e.code === "unauthorized") e.message = "Could not start a guest session. Check your connection and try again.";
  throw e;
});

/** ready: false with poll_after_seconds null means the run is terminal and has no report. */
export type Result = { ready: true; report: Report; current_usage: UsageSnapshot } | { ready: false; poll_after_seconds: number | null };

export const api = {
  previewRequest: (request: Parameters<Rabbithole["runs"]["preview"]>[0], signal: AbortSignal) => plain(actor.runs.preview(request, { signal })),
  createRun: (request: Parameters<Rabbithole["runs"]["create"]>[0], idempotencyKey: string) => plain(actor.runs.create(request, { idempotencyKey })),
  listRuns: () => plain(reader.runs.list()),
  getRun: (runId: string) => plain(reader.runs.get(runId)),
  events: (runId: string, after: number) => plain(reader.runs.events(runId, { after })),
  cancel: (runId: string) => plain(reader.runs.cancel(runId)),
  async result(runId: string): Promise<Result> {
    try {
      return { ready: true, ...(await reader.runs.result(runId)) };
    } catch (e) {
      if (e instanceof RabbitholeError && e.code === "not_ready") return { ready: false, poll_after_seconds: Number(e.details.poll_after_seconds) || 3 };
      if (e instanceof RabbitholeError && e.code === "run_terminal") return { ready: false, poll_after_seconds: null };
      throw e;
    }
  },
  createKey: (name: string) => plain(actor.keys.create({ name })),
  listKeys: async () => (await plain(reader.keys.list())).keys.filter((k) => !k.revoked_at),
  revokeKey: (keyId: string) => plain(reader.keys.revoke(keyId)),
};
