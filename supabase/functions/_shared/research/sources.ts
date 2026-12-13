// Paper and dataset search adapters for the providers in the public catalogue.
// Shared by the legacy dig engine and the research worker. Runtime-neutral: env and fetch are injected,
// so Node tests and Deno Edge Functions import the same code.
import { SOURCE_CATALOG, SOURCE_LABEL, type DatasetSourceId, type ProviderId, type SourceId } from "../../../../packages/contracts/src/index.ts";
import type { Retrieval, SourceRecord } from "../execution/port.ts";

export type Paper = { key: string; title: string; year: number | null; url: string; source: string; abstract: string };
export type Source = SourceId;

export interface SourcesContext {
  /** Reads optional API keys (OPENALEX_API_KEY, NCBI_API_KEY). */
  env: (key: string) => string | undefined;
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  sleep?: (ms: number) => Promise<void>;
  warn?: (...args: unknown[]) => void;
}

const decode = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

const clean = (s: string) => decode(s.replace(/<[^>]+>/g, " "));

export const toolName: Record<Source, string> = SOURCE_LABEL;
/** The legacy fallback order after the agent's first choice. */
export const FALLBACK_ORDER: Source[] = ["crossref", "arxiv", "pubmed", "openalex"];

// Agents sometimes name the index inside the query.
const stripIndexNames = (q: string) => q.replace(/\b(arxiv|crossref|openalex|pubmed|datacite)\b:?/gi, " ").replace(/\s+/g, " ").trim();

// Repository descriptions include raw and entity-encoded markup. Only carry plain text,
// stable public identifiers and numeric years into citations.
// Strip tags without eating comparisons such as "p &lt; 0.05 and n &gt; 20".
const text = (v: unknown) => typeof v === "string"
  ? decode(v).replace(/<\/?[A-Za-z][\w:.-]*(?:\s[^<>]*)?\s*\/?>/g, " ").replace(/\s+/g, " ").trim()
  : "";
const yearOf = (v: unknown) => Number(String(v).match(/^\d{4}\b/)?.[0]) || null;
const doiOf = (v: unknown) => {
  const doi = typeof v === "string" ? v.trim().replace(/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)/i, "").toLowerCase() : "";
  return /^10\.\d+\/[^\s<>"]+$/.test(doi) ? doi : null;
};
const keywords = (s: string) => (s.match(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu) ?? [])
  .filter((w) => !/^(?:and|or|not)$/i.test(w)).slice(0, 8).join(" ");

export function createSources(ctx: SourcesContext) {
  const sleep = ctx.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  const warn = ctx.warn ?? ((...a: unknown[]) => console.warn(...a));

  const get = async (url: string, deadline?: AbortSignal) => {
    const ask = () => {
      const timeout = AbortSignal.timeout(12000);
      return ctx.fetch(url, { signal: deadline ? AbortSignal.any([deadline, timeout]) : timeout });
    };
    const r = await ask();
    if (r.status !== 429 || url.includes("openalex")) return r; // OpenAlex answers 429 when the day's allowance is gone, so waiting is no use
    await r.body?.cancel();
    await sleep(900 + Math.random() * 1600); // several reviewers search at once
    return ask();
  };

  async function arxiv(q: string, deadline?: AbortSignal): Promise<Paper[]> {
    const terms = q.replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/\s+/).filter((w) => w.length > 2).slice(0, 6);
    const url = `https://export.arxiv.org/api/query?search_query=${encodeURIComponent(terms.map((t) => `all:${t}`).join(" AND "))}&max_results=8&sortBy=relevance`;
    const r = await get(url, deadline);
    if (!r.ok) throw new Error(`arXiv ${r.status}`);
    const xml = await r.text();
    return xml.split("<entry>").slice(1).map((e) => {
      const tag = (t: string) => clean(e.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] ?? "");
      const id = (tag("id").match(/abs\/(.+?)(v\d+)?$/)?.[1]) ?? "";
      return { key: `arxiv:${id}`, title: tag("title"), year: Number(tag("published").slice(0, 4)) || null, url: `https://arxiv.org/abs/${id}`, source: SOURCE_LABEL.arxiv, abstract: tag("summary") };
    }).filter((p) => p.key !== "arxiv:" && p.title);
  }

  async function crossref(q: string, deadline?: AbortSignal): Promise<Paper[]> {
    const r = await get(`https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(q)}&rows=8&filter=has-abstract:true,type:journal-article&select=DOI,title,abstract,issued`, deadline);
    if (!r.ok) throw new Error(`Crossref ${r.status}`);
    // deno-lint-ignore no-explicit-any
    return ((await r.json()).message.items as any[]).filter((i) => i.title?.[0]).map((i) => ({
      key: `doi:${i.DOI.toLowerCase()}`, title: clean(i.title[0]), year: i.issued?.["date-parts"]?.[0]?.[0] ?? null,
      url: `https://doi.org/${i.DOI}`, source: SOURCE_LABEL.crossref, abstract: clean(i.abstract ?? ""),
    }));
  }

  async function openalex(q: string, deadline?: AbortSignal): Promise<Paper[]> {
    const key = ctx.env("OPENALEX_API_KEY");
    const r = await get(`https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=8&select=id,doi,title,type,publication_year,abstract_inverted_index${key ? `&api_key=${key}` : ""}`, deadline);
    if (!r.ok) throw new Error(`OpenAlex ${r.status}`);
    // deno-lint-ignore no-explicit-any
    return ((await r.json()).results as any[]).filter((w) => w.title && w.type !== "dataset").map((w) => {
      const words: string[] = [];
      for (const [word, at] of Object.entries(w.abstract_inverted_index ?? {})) for (const i of at as number[]) words[i] = word;
      return { key: w.doi ? `doi:${w.doi.replace("https://doi.org/", "").toLowerCase()}` : w.id, title: clean(w.title), year: w.publication_year ?? null, url: w.doi ?? w.id, source: SOURCE_LABEL.openalex, abstract: clean(words.join(" ")) };
    });
  }

  async function pubmed(q: string, deadline?: AbortSignal): Promise<Paper[]> {
    const base = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils", key = ctx.env("NCBI_API_KEY"), auth = key ? `&api_key=${key}` : "";
    const found = await get(`${base}/esearch.fcgi?db=pubmed&retmode=json&retmax=8&sort=relevance&term=${encodeURIComponent(`${q} AND hasabstract`)}${auth}`, deadline);
    if (!found.ok) throw new Error(`PubMed ${found.status}`);
    const ids: string[] = (await found.json()).esearchresult?.idlist ?? [];
    if (!ids.length) return [];
    const r = await get(`${base}/efetch.fcgi?db=pubmed&retmode=xml&id=${ids.join(",")}${auth}`, deadline);
    if (!r.ok) throw new Error(`PubMed ${r.status}`);
    return (await r.text()).split("<PubmedArticle>").slice(1).map((e) => {
      const head = e.split("<ReferenceList>")[0]; // cited papers carry ids and titles of their own
      const tag = (t: string) => clean(head.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] ?? "");
      const id = tag("PMID"), doi = head.match(/<ArticleId IdType="doi">([^<]+)</)?.[1]?.toLowerCase();
      const abstract = clean([...head.matchAll(/<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/g)].map((m) => m[1]).join(" "));
      return { key: doi ? `doi:${doi}` : `pmid:${id}`, title: tag("ArticleTitle"), year: Number(tag("PubDate").match(/\d{4}/)?.[0]) || null, url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`, source: SOURCE_LABEL.pubmed, abstract };
    }).filter((p) => p.title && p.url.match(/\d\/$/));
  }

  // A public, anonymous metadata request. Rate-limit failures are recorded without hammering
  // the service with retries. Zenodo asks clients to identify themselves on every request.
  async function lookup(provider: ProviderId, url: string, deadline?: AbortSignal) {
    const timeout = AbortSignal.timeout(20000);
    const r = await ctx.fetch(url, {
      signal: deadline ? AbortSignal.any([deadline, timeout]) : timeout,
      headers: { Accept: "application/json", "User-Agent": "Rabbithole/1.0 (+https://rabbithole-psi-ten.vercel.app)" },
    });
    if (!r.ok) {
      await r.body?.cancel();
      throw new Error(`${SOURCE_LABEL[provider]} ${r.status}`);
    }
    return r.json();
  }

  async function europepmc(q: string, deadline?: AbortSignal): Promise<Paper[]> {
    const terms = keywords(q);
    if (!terms) return [];
    // Core records include extensive metadata. Keep the response small enough for a bounded search.
    const pageSize = 2;
    const params = new URLSearchParams({ query: `${terms} AND HAS_ABSTRACT:y`, format: "json", resultType: "core", pageSize: String(pageSize) });
    const body = await lookup("europepmc", `https://www.ebi.ac.uk/europepmc/webservices/rest/search?${params}`, deadline);
    const hits = body?.resultList?.result;
    if (!Array.isArray(hits)) throw new Error("Invalid Europe PMC response");
    const papers: Paper[] = [];
    for (const hit of hits.slice(0, pageSize)) {
      const title = text(hit?.title), abstract = text(hit?.abstractText);
      const id = String(hit?.id ?? ""), source = String(hit?.source ?? "");
      if (!title || !abstract || !/^[A-Z]+$/.test(source) || !/^[A-Za-z0-9][\w.-]*$/.test(id)) continue;
      const doi = doiOf(hit.doi), pmid = hit.pmid ?? (source === "MED" ? id : "");
      const key = doi ? `doi:${doi}` : /^\d+$/.test(pmid) ? `pmid:${pmid}` : `europepmc:${source}:${id}`;
      papers.push({ key, title, year: yearOf(hit.pubYear), url: `https://europepmc.org/article/${source}/${id}`, source: SOURCE_LABEL.europepmc, abstract });
    }
    return papers;
  }

  // Dataset discovery never stands in for a paper search.
  async function datasets(q: string): Promise<Paper[]> {
    // Asking for every word finds nothing, so ask for the subject and any of the rest.
    const [subject, ...rest] = q.replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/\s+/).filter((w) => w.length > 2 && !/^(and|or|not|the|data|dataset|datacite)$/i.test(w));
    if (!subject) return [];
    const query = rest.length ? `${subject} AND (${rest.join(" OR ")})` : subject;
    const r = await get(`https://api.datacite.org/dois?query=${encodeURIComponent(query)}&resource-type-id=dataset&page%5Bsize%5D=6`);
    if (!r.ok) throw new Error(`DataCite ${r.status}`);
    // deno-lint-ignore no-explicit-any
    const found = ((await r.json()).data as any[]).map((d) => d.attributes).filter((a) => a.titles?.[0]?.title);
    return [...new Map(found.map((a) => [a.titles[0].title, a])).values()].map((a) => ({ // versions share a title
      key: `doi:${a.doi.toLowerCase()}`, title: clean(a.titles[0].title), year: a.publicationYear ?? null,
      url: `https://doi.org/${a.doi}`, source: SOURCE_LABEL.datacite, abstract: clean(a.descriptions?.[0]?.description ?? ""),
    }));
  }

  async function zenodo(q: string): Promise<Paper[]> {
    const terms = keywords(q);
    if (!terms) return [];
    const params = new URLSearchParams({ q: terms, type: "dataset", access_right: "open", size: "6" });
    const body = await lookup("zenodo", `https://zenodo.org/api/records?${params}`);
    const hits = body?.hits?.hits;
    if (!Array.isArray(hits)) throw new Error("Invalid Zenodo response");
    const records: Paper[] = [];
    for (const hit of hits.slice(0, 6)) {
      const m = hit?.metadata, title = text(m?.title), id = String(hit?.id ?? "");
      if (!title || !/^\d+$/.test(id) || m.resource_type?.type !== "dataset" || m.access_right !== "open") continue;
      const doi = doiOf(hit.doi ?? m.doi);
      records.push({ key: doi ? `doi:${doi}` : `zenodo:${id}`, title, year: yearOf(m.publication_date),
        url: `https://zenodo.org/records/${id}`, source: SOURCE_LABEL.zenodo, abstract: text(m.description) });
    }
    return records;
  }

  async function dryad(q: string): Promise<Paper[]> {
    const terms = keywords(q);
    if (!terms) return [];
    const params = new URLSearchParams({ q: terms, per_page: "6" });
    const body = await lookup("dryad", `https://datadryad.org/api/v2/search?${params}`);
    const hits = body?._embedded?.["stash:datasets"];
    if (!Array.isArray(hits)) throw new Error("Invalid Dryad response");
    const records: Paper[] = [];
    for (const hit of hits.slice(0, 6)) {
      const title = text(hit?.title), doi = doiOf(hit?.identifier);
      if (!title || !doi) continue;
      records.push({ key: `doi:${doi}`, title, year: yearOf(hit.publicationDate), url: `https://doi.org/${doi}`,
        source: SOURCE_LABEL.dryad, abstract: text(hit.abstract) });
    }
    return records;
  }

  const tools: Record<Source, (q: string, deadline?: AbortSignal) => Promise<Paper[]>> = { arxiv, crossref, openalex, pubmed, europepmc };
  const datasetTools: Record<DatasetSourceId, (q: string) => Promise<Paper[]>> = { datacite: datasets, zenodo, dryad };

  /**
   * Try the agent's chosen index first, then the others if it fails or comes back empty.
   * `allowed` bounds the chain: it never falls back to an index outside it. Returns every error seen.
   */
  async function chain(q: string, first: Source, allowed: readonly Source[]) {
    q = stripIndexNames(q);
    const order = [...new Set([first, ...FALLBACK_ORDER, ...allowed])].filter((s) => allowed.includes(s));
    // When extending the original chain, leave room in the 150s lease for the 90s model call.
    const deadline = allowed.includes("europepmc") ? AbortSignal.timeout(30000) : undefined;
    const tried: Source[] = [];
    let answered: Source | null = null;
    const errors: string[] = [];
    for (const s of order) {
      if (deadline?.aborted) break;
      tried.push(s);
      try {
        const papers = (await tools[s](q, deadline)).filter((p) => p.abstract); // agents judge abstracts, so a bare title is no use
        answered ??= s;
        if (papers.length) return { used: s, papers, ok: true, query: q, errors, tried };
      } catch (e) {
        errors.push(`${toolName[s]}: ${String(e instanceof Error ? e.message : e)}`);
        warn("search failed", s, String(e));
      }
    }
    return { used: answered ?? tried.at(-1) ?? first, papers: [] as Paper[], ok: answered !== null, query: q, errors, tried };
  }

  /** The legacy interface used by the dig engine: only its original four paper indexes. */
  async function search(q: string, first: Source): Promise<{ used: Source; papers: Paper[]; ok: boolean }> {
    const r = await chain(q, first, [first, ...FALLBACK_ORDER]);
    return { used: r.ok ? r.used : first, papers: r.papers, ok: r.ok };
  }

  return { search, datasets, chain, tools, datasetTools };
}

export type Sources = ReturnType<typeof createSources>;

// ---- The research worker's view: normalized records plus a retrieval record for every search. ----

export interface SearchResult {
  retrieval: Retrieval;
  records: SourceRecord[];
}

/** What the research stages use to search. Tests pass a fake. */
export interface SearchClient {
  /** Papers, starting at `first` and never falling back outside `allowed`. */
  papers(query: string, first: Source, allowed: readonly Source[]): Promise<SearchResult>;
  /** Exactly one selected dataset index per admitted search. Discovery only. */
  datasets(query: string, provider?: DatasetSourceId): Promise<SearchResult>;
}

export function toRecord(p: Paper, kind: SourceRecord["kind"]): SourceRecord {
  const provider = SOURCE_CATALOG.find((s) => s.kind === kind && s.name === p.source)?.id;
  if (!provider) throw new Error(`Unknown ${kind} provider: ${p.source}`);
  const abstract = p.abstract ?? "";
  return {
    key: p.key,
    title: p.title,
    year: p.year,
    url: p.url,
    doi: p.key.startsWith("doi:") ? p.key.slice(4) : null,
    provider,
    kind,
    access: abstract ? "abstract" : "metadata",
    abstract,
  };
}

/** Bind the adapters to the SearchClient interface. `now` stamps each retrieval. */
export function createSearchClient(sources: Sources, now: () => Date = () => new Date()): SearchClient {
  return {
    async papers(query, first, allowed) {
      const start = allowed.includes(first) ? first : allowed[0];
      if (!start) {
        return { records: [], retrieval: { provider: first, requested_provider: first, query, ok: false, count: 0, error: "no allowed source", at: now().toISOString() } };
      }
      const q = allowed.includes("europepmc") ? query.replace(/\beurope\s*pmc\b:?/gi, " ") : query;
      const r = await sources.chain(q, start, allowed);
      const records = [...new Map(r.papers.map((p) => [p.key, toRecord(p, "paper")])).values()];
      return {
        records,
        retrieval: {
          provider: r.used,
          requested_provider: start,
          query: r.query,
          ok: r.ok, // false only when every allowed index failed; true with count 0 means searched, nothing matched
          count: records.length,
          error: r.errors.length ? r.errors.join("; ").slice(0, 500) : null,
          at: now().toISOString(),
        },
      };
    },
    async datasets(query, provider = "datacite") {
      try {
        const matches = await sources.datasetTools[provider](query);
        const records = [...new Map(matches.map((p) => [p.key, toRecord(p, "dataset")])).values()].slice(0, 6);
        return { records, retrieval: { provider, requested_provider: provider, query, ok: true, count: records.length, error: null, at: now().toISOString() } };
      } catch (e) {
        return { records: [], retrieval: { provider, requested_provider: provider, query, ok: false, count: 0, error: String(e instanceof Error ? e.message : e).slice(0, 500), at: now().toISOString() } };
      }
    },
  };
}
