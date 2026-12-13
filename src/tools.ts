import { SOURCE_CATALOG, type ProviderId } from "../packages/contracts/src/sources.ts";

// The recorded dig predates the extra providers. Keep its original choices and order.
const original: ProviderId[] = ["openalex", "arxiv", "crossref", "pubmed", "datacite"];
export const REPLAY_TOOLS = original.map(id => SOURCE_CATALOG.find(t => t.id === id)!);
export const TOOLS = [...REPLAY_TOOLS, ...SOURCE_CATALOG.filter(t => !original.includes(t.id))];

// What the environment does with what they find.
export const ABILITIES = [
  { id: "team", name: "Builds the lab", does: "Picks the specialists, sources and checks your question needs" },
  { id: "review", name: "Tries to break every idea", does: "Reviews each one against earlier work and the field's own checks" },
  { id: "learn", name: "Revises its strategy", does: "After a failure it writes new rules, swaps specialists and runs again, but it can never change its own checks" },
] as const;
