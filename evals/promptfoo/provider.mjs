// A promptfoo provider that calls the research engine's own prompt builders and model adapter,
// so the suite tests exactly what the worker sends: instructions, task text, strict JSON schema and size.
// Node 26 strips the TypeScript types on import, so the engine's .ts files load as they are.
import { validateRequest } from "../../packages/contracts/src/index.ts";
import { K1 } from "../../supabase/functions/_shared/research/types.ts";
import { createOpenAIModel } from "../../supabase/functions/_shared/research/model.ts";
import { labelSources } from "../../supabase/functions/_shared/research/citations.ts";
import { PROMPT_VERSION, planPrompt, reviewPrompt } from "../../supabase/functions/_shared/research/prompts.ts";

/** Build the ModelCall a stage would send, from a test case's vars. Exported for the offline check. */
export function buildCall(vars) {
  if (vars.stage === "plan") {
    const v = validateRequest(vars.request);
    if (!v.ok) throw new Error(`invalid request fixture: ${JSON.stringify(v.error)}`);
    return planPrompt(v.request);
  }
  if (vars.stage === "review") {
    const contract = { ...vars.contract, criteria: [K1, ...vars.contract.criteria] };
    const papers = vars.papers.map((p, i) => ({ id: `fixture-${i + 1}`, access: "abstract", ...p }));
    const labelled = labelSources(papers, "P", 1200);
    return reviewPrompt({ contract, candidate: vars.candidate, offered: vars.offered ?? [], papers: labelled.block, datasets: null });
  }
  throw new Error(`unknown stage "${vars.stage}"`);
}

export default class RabbitholeStage {
  constructor(options = {}) {
    this.config = options.config ?? {};
    this.label = options.label ?? options.id ?? "rabbithole-stage";
  }

  id() {
    return this.label;
  }

  async callApi(_prompt, context) {
    const call = buildCall(context.vars);
    const model = createOpenAIModel({
      apiKey: process.env.OPENAI_API_KEY ?? "",
      model: this.config.model ?? process.env.OPENAI_MODEL ?? "gpt-6.1-terra",
      modelBig: this.config.modelBig ?? process.env.OPENAI_MODEL_BIG ?? "gpt-6.2-sol",
      fetch: (url, init) => fetch(url, init),
    });
    try {
      const r = await model.call(call);
      return {
        output: JSON.stringify(r.output),
        tokenUsage: { prompt: r.usage.input_tokens, completion: r.usage.output_tokens, total: r.usage.total_tokens },
        metadata: { model: r.model, size: call.size, promptVersion: PROMPT_VERSION },
      };
    } catch (e) {
      return { error: `${call.label} (${call.size}): ${e instanceof Error ? e.message : String(e)}` };
    }
  }
}
