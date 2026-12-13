// Public provider registry. Catalogue order is also the canonical order of request allowlists.
export const SOURCE_CATALOG = [
  { id: "arxiv", name: "arXiv", kind: "paper", does: "Finds preprints in physics, maths and computing" },
  { id: "openalex", name: "OpenAlex", kind: "paper", does: "Searches research papers across disciplines" },
  { id: "crossref", name: "Crossref", kind: "paper", does: "Looks up journal articles and their records" },
  { id: "pubmed", name: "PubMed", kind: "paper", does: "Searches biology and medicine" },
  { id: "europepmc", name: "Europe PMC", kind: "paper", does: "Finds life science papers and preprints" },
  { id: "datacite", name: "DataCite", kind: "dataset", does: "Finds datasets registered with a DOI" },
  { id: "zenodo", name: "Zenodo", kind: "dataset", does: "Finds datasets shared by research teams" },
  { id: "dryad", name: "Dryad", kind: "dataset", does: "Finds data published alongside research" },
] as const;

export type ProviderId = (typeof SOURCE_CATALOG)[number]["id"];
export const SOURCES = Object.freeze(SOURCE_CATALOG.filter((s) => s.kind === "paper").map((s) => s.id));
export type SourceId = (typeof SOURCES)[number];
export const DATASET_SOURCES = Object.freeze(SOURCE_CATALOG.filter((s) => s.kind === "dataset").map((s) => s.id));
export type DatasetSourceId = (typeof DATASET_SOURCES)[number];
export const SOURCE_LABEL = Object.fromEntries(SOURCE_CATALOG.map((s) => [s.id, s.name])) as Record<ProviderId, string>;

// Adding an index must not change existing normalized requests, hashes or opt-in boundaries.
export const DEFAULT_SOURCES = ["arxiv", "openalex", "crossref", "pubmed"] as const satisfies readonly SourceId[];
export const DEFAULT_DATASET_SOURCES = ["datacite"] as const satisfies readonly DatasetSourceId[];
