// Four ways to make the same free check, as plain text tabs: Prompt, MCP, SDK and cURL. Each sends the featured goal,
// word for word, and shows what comes back, built from the contract so it cannot drift from the service.
// Tab ids are `example-<id>` and the shown panel is `example-panel`, so `/connect#example-sdk` lands on its tab.
import type { KeyboardEvent } from "react";
import { MCP_TOOLS, validateRequest } from "../../../../../packages/contracts/src/index.ts";
import { API_BASE, DOCS_API_BASE } from "../../api/client";
import { AGENTS } from "../../content/copy.app";
import { ENCRYPTED } from "../../content/study";
import { CopyButton } from "../CopyButton";

export const TAB_IDS = ["prompt", "mcp", "sdk", "curl"] as const;
export type TabId = (typeof TAB_IDS)[number];

const ASKED = ENCRYPTED.goal;
const AUTH = `"Authorization: Bearer $RABBITHOLE_API_KEY"`;
// The SDK already points at the hosted service and reads the key from the shell. Any other deployment names its address.
const HOSTED = DOCS_API_BASE !== API_BASE;
const CODE: Record<TabId, string> = {
  prompt: AGENTS.prompt,
  mcp: [`claude mcp add --transport http rabbithole \\`, `  ${DOCS_API_BASE}/mcp \\`, `  --header ${AUTH}`].join("\n"),
  sdk: [
    `import { Rabbithole } from "@rabbithole/sdk";`,
    ``,
    HOSTED ? `const rh = new Rabbithole();` : `const rh = new Rabbithole({ baseUrl: "${DOCS_API_BASE}" });`,
    `const check = await rh.runs.preview({`,
    `  question: "${ASKED}",`,
    `  budget: { max_cost_usd: "0.50" },`,
    `});`,
  ].join("\n"),
  curl: [
    `curl --fail-with-body -sS \\`,
    `  ${DOCS_API_BASE}/v1/runs/preview \\`,
    `  -H ${AUTH} \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{"question": "${ASKED}"}'`,
  ].join("\n"),
};
// The check answers with the request as the contract fills it in; adding the server answers with the tools.
const checked = validateRequest({ question: ASKED });
const CHECKED = checked.ok ? [
  `{ "mode": "preview", "request": {`,
  `  "question": ${JSON.stringify(checked.request.question)},`,
  `  "constraints": { "evidence_access": "${checked.request.constraints.evidence_access}", … },`,
  `  "budget": { "max_cost_usd": "${checked.request.budget.max_cost_usd}", "max_cycles": ${checked.request.budget.max_cycles}, … }`,
  `} }`,
].join("\n") : "";
const ANSWER: Record<TabId, string> = { prompt: CHECKED, mcp: MCP_TOOLS.map((tool) => tool.name).join("\n"), sdk: CHECKED, curl: CHECKED };

export function Examples({ selected, onSelect }: { selected: TabId; onSelect: (id: TabId) => void }) {
  const move = (e: KeyboardEvent) => {
    const at = TAB_IDS.indexOf(selected);
    const to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? TAB_IDS.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = TAB_IDS[(to + TAB_IDS.length) % TAB_IDS.length];
    onSelect(next);
    document.getElementById(`example-${next}`)?.focus();
  };
  const panelId = (id: TabId) => (id === selected ? "example-panel" : `example-panel-${id}`);
  return (
    <div className="examples stack-3">
      <div className="tabs-bar">
        <div className="tabs" role="tablist" aria-label={AGENTS.examplesLabel} onKeyDown={move}>
          {TAB_IDS.map((id) => <button key={id} id={`example-${id}`} role="tab" type="button" aria-selected={id === selected} aria-controls={panelId(id)} tabIndex={id === selected ? 0 : -1} onClick={() => onSelect(id)}>{AGENTS.tabs[id]}</button>)}
        </div>
        <CopyButton text={CODE[selected]} label={AGENTS.copy[selected]} />
      </div>
      {/* Only the chosen example is shown, at its own height; the others stay in the page, inert and hidden. */}
      <div className="panes">
        {TAB_IDS.map((id) => {
          const on = id === selected;
          return (
            <div key={id} id={panelId(id)} className="pane stack-3" role="tabpanel" aria-labelledby={`example-${id}`} aria-hidden={on ? undefined : true} inert={!on}>
              <p className="muted">{AGENTS.notes[id]}</p>
              <pre className="code-block" tabIndex={on ? 0 : -1}><code>{CODE[id]}</code></pre>
              {ANSWER[id] && <div className="stack-2">
                <p className="muted small">{AGENTS.answers[id]}</p>
                <pre className="code-block answer"><code>{ANSWER[id]}</code></pre>
              </div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
