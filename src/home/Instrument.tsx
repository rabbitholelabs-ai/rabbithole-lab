import type { ReactNode } from "react";
import { TOOLS } from "../tools";

// Each source is a different digging instrument.
const DRAWN: Record<string, ReactNode> = {
  openalex: <><path d="M24 7v5M17 12h14l3 6H14zM16 18v17h16V18M13 35h22v5H13z" /><path className="glow" d="M24 22c5 5 3 10 0 10s-5-5 0-10z" /></>,
  arxiv: <><path d="M24 14 24 42M8 19C15 8 33 8 40 19 32 14 16 14 8 19z" /><path className="glow" d="M21 11h6v7h-6z" /></>,
  crossref: <><circle cx="20" cy="19" r="12" /><path d="m29 28 12 13" /><path className="glow" d="M14 16h12M14 22h8" /></>,
  pubmed: <><path d="M18 8l8-3 6 16-8 3zM27 23l2 5M13 41h24M31 14c9 5 8 20-3 27" /><path className="glow" d="M16 31h15" /></>,
  europepmc: <><path d="M16 6h16M19 6v13L7 37a3 3 0 0 0 3 5h28a3 3 0 0 0 3-5L29 19V6" /><path className="glow" d="M14 27h20M22 34h.1M28 37h.1" /></>,
  datacite: <><path d="M7 16h34l-5 13H12zM16 16l3 13M24 16v13M32 16l-3 13" /><path className="glow" d="M17 35v1M24 37v1M31 35v1M21 42v1M28 42v1" /></>,
  zenodo: <><path d="M9 17h30v20a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3z" /><rect x="6" y="8" width="36" height="9" rx="3" /><path className="glow" d="M18 25v4h12v-4" /></>,
  dryad: <><path d="M10 36C4 17 20 11 40 6c0 21-8 37-26 33" /><path className="glow" d="m6 43 24-25M18 31v-9M18 31h10" /></>,
};
export const Instrument = ({ id }: { id?: string }) => <svg viewBox="0 0 48 48" className="instrument" aria-hidden="true">{(id && DRAWN[id]) || <><path d="M24 5v22M18 5h12" /><path className="glow" d="M15 27h18v7c0 6-9 10-9 10s-9-4-9-10z" /></>}</svg>;
export const toolId = (name?: string) => TOOLS.find((t) => t.name === name)?.id;
