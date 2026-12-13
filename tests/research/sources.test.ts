import assert from "node:assert/strict";
import { test } from "node:test";
import { DATASET_SOURCES, SOURCES } from "../../packages/contracts/src/index.ts";
import { createSearchClient, createSources } from "../../supabase/functions/_shared/research/sources.ts";

const ARXIV = "export.arxiv.org", CROSSREF = "api.crossref.org", OPENALEX = "api.openalex.org", PUBMED = "eutils.ncbi.nlm.nih.gov", DATACITE = "api.datacite.org";
const AT = new Date("2026-12-10T12:00:00Z");

const FEED = `<feed><entry><id>http://arxiv.org/abs/2101.00001v2</id><published>2021-01-01T00:00:00Z</published><title>A paper</title><summary>An abstract.</summary></entry></feed>`;
const EMPTY_FEED = `<feed></feed>`;

// A fake network: answers by host and records the order of calls. A host with no reply fails like a dead network.
function client(replies: Record<string, (url: string, init?: RequestInit) => Response>) {
  const called: string[] = [];
  const sources = createSources({
    env: () => undefined,
    sleep: async () => {},
    warn: () => {},
    fetch: async (url: string, init?: RequestInit) => {
      const { host } = new URL(url);
      called.push(host);
      if (!replies[host]) throw new TypeError("fetch failed");
      return replies[host](url, init);
    },
  });
  return { called, sources, search: createSearchClient(sources, () => AT) };
}

test("fallback never leaves allowed_sources", async () => {
  const { called, search } = client({ [ARXIV]: () => new Response("down", { status: 503 }) });
  const r = await search.papers("sleep spindles memory", "arxiv", ["arxiv", "pubmed"]);
  assert.deepEqual([...new Set(called)], [ARXIV, PUBMED]);
  assert.ok(!called.includes(CROSSREF) && !called.includes(OPENALEX));
  assert.equal(r.retrieval.ok, false, "every allowed index failed: provider unavailable");
  assert.equal(r.retrieval.count, 0);
  assert.match(r.retrieval.error ?? "", /arXiv 503/);
});

test("a requested index outside allowed_sources is never called", async () => {
  const { called, search } = client({ [ARXIV]: () => new Response(FEED) });
  const r = await search.papers("anything", "crossref", ["arxiv"]);
  assert.deepEqual(called, [ARXIV]);
  assert.equal(r.retrieval.requested_provider, "arxiv");
  assert.equal(r.retrieval.provider, "arxiv");
});

test("searched with nothing matching is ok with count 0, not a failure", async () => {
  const { search } = client({ [ARXIV]: () => new Response(EMPTY_FEED), [PUBMED]: (u) => new Response(JSON.stringify({ esearchresult: { idlist: [] } })) });
  const r = await search.papers("nothing at all", "arxiv", ["arxiv", "pubmed"]);
  assert.equal(r.retrieval.ok, true);
  assert.equal(r.retrieval.count, 0);
  assert.equal(r.retrieval.provider, "arxiv", "the first index that answered");
  assert.deepEqual(r.records, []);
});

test("returns normalized records with abstract access and a stamped retrieval", async () => {
  const { search } = client({ [ARXIV]: () => new Response(FEED) });
  const r = await search.papers("arxiv: a paper", "arxiv", ["arxiv"]);
  assert.deepEqual(r.records, [{ key: "arxiv:2101.00001", title: "A paper", year: 2021, url: "https://arxiv.org/abs/2101.00001", doi: null, provider: "arxiv", kind: "paper", access: "abstract", abstract: "An abstract." }]);
  assert.deepEqual(r.retrieval, { provider: "arxiv", requested_provider: "arxiv", query: "a paper", ok: true, count: 1, error: null, at: AT.toISOString() });
});

test("datasets without a description are metadata-only, and a DataCite outage is ok:false", async () => {
  const body = { data: [{ attributes: { doi: "10.5/DS", titles: [{ title: "Sleep set" }], publicationYear: 2020, descriptions: [] } }] };
  const up = client({ [DATACITE]: () => new Response(JSON.stringify(body)) });
  const r = await up.search.datasets("sleep spindles");
  assert.equal(r.records[0].kind, "dataset");
  assert.equal(r.records[0].access, "metadata");
  assert.equal(r.records[0].doi, "10.5/ds");
  assert.equal(r.retrieval.provider, "datacite");
  const down = client({});
  const d = await down.search.datasets("sleep spindles");
  assert.equal(d.retrieval.ok, false);
  assert.equal(d.records.length, 0);
});

const EUROPEPMC = "www.ebi.ac.uk", ZENODO = "zenodo.org", DRYAD = "datadryad.org";

test("every advertised provider has an adapter of the right kind", () => {
  const { sources } = client({});
  assert.deepEqual(Object.keys(sources.tools).sort(), [...SOURCES].sort());
  assert.deepEqual(Object.keys(sources.datasetTools).sort(), [...DATASET_SOURCES].sort());
});

test("Europe PMC reads a bounded abstract page, preserves inequalities and shares DOI and PubMed identities", async () => {
  const hit = { id: "42", source: "MED", pmid: "42", doi: "10.1016/Study.X", title: "Sleep &lt;i&gt;quality&lt;/i&gt;", pubYear: "2024",
    abstractText: "<h4>Results</h4> p &lt; 0.05 and n &gt; 20." };
  const { search, called } = client({
    [ARXIV]: () => new Response(EMPTY_FEED),
    [EUROPEPMC]: (url, init) => {
      const { pathname, searchParams: params } = new URL(url);
      assert.ok(init?.signal);
      assert.equal(pathname, "/europepmc/webservices/rest/search");
      assert.equal(params.get("query"), "sleep light AND HAS_ABSTRACT:y");
      assert.equal(params.get("format"), "json");
      assert.equal(params.get("resultType"), "core");
      assert.equal(params.get("pageSize"), "2");
      return Response.json({ resultList: { result: [
        hit, { ...hit, pmid: "43", id: "43", doi: null },
        { ...hit, id: "45", doi: "10.1016/another" }, // Over-sized upstream page
      ] } });
    },
  });
  const r = await search.papers("Europe PMC: sleep & light", "arxiv", ["arxiv", "europepmc"]);
  assert.deepEqual(called, [ARXIV, EUROPEPMC]);
  assert.deepEqual(r.retrieval, { provider: "europepmc", requested_provider: "arxiv", query: "sleep & light", ok: true, count: 2, error: null, at: AT.toISOString() });
  assert.deepEqual(r.records.map((s) => s.key), ["doi:10.1016/study.x", "pmid:43"]);
  assert.deepEqual(r.records[0], {
    key: "doi:10.1016/study.x", title: "Sleep quality", year: 2024, url: "https://europepmc.org/article/MED/42", doi: "10.1016/study.x",
    provider: "europepmc", kind: "paper", access: "abstract", abstract: "Results p < 0.05 and n > 20.",
  });
});

test("Europe PMC deduplicates records before counting and keeps stable preprint identifiers", async () => {
  const hit = { title: "Sleep", id: "PPR456", source: "PPR", pubYear: "n.d.", abstractText: "An abstract." };
  const { search } = client({ [EUROPEPMC]: () => Response.json({ resultList: { result: [hit, hit] } }) });
  const r = await search.papers("sleep", "europepmc", ["europepmc"]);
  assert.equal(r.retrieval.count, 1);
  assert.equal(r.records[0].key, "europepmc:PPR:PPR456");
  assert.equal(r.records[0].year, null);
});

test("Europe PMC drops missing abstracts and invalid identifiers without inventing an outage", async () => {
  const hit = { title: "Music", source: "MED", id: "42" };
  const { search } = client({ [EUROPEPMC]: () => Response.json({ resultList: { result: [
    hit, { ...hit, abstractText: "Study", id: "../bad" }, null,
  ] } }) });
  const r = await search.papers("music", "europepmc", ["europepmc"]);
  assert.equal(r.retrieval.ok, true);
  assert.deepEqual(r.records, []);
});

test("Europe PMC can be the only allowed paper index, even when down", async () => {
  const { search, called } = client({ [EUROPEPMC]: () => new Response("busy", { status: 429 }) });
  const r = await search.papers("sleep light", "pubmed", ["europepmc"]);
  assert.deepEqual(called, [EUROPEPMC]);
  assert.equal(r.retrieval.requested_provider, "europepmc");
  assert.equal(r.retrieval.provider, "europepmc");
  assert.equal(r.retrieval.ok, false);
  assert.match(r.retrieval.error!, /429/);
});

test("Zenodo only accepts open dataset records and never follows file or user-supplied links", async () => {
  const metadata = { title: "Intervals", resource_type: { type: "dataset" }, access_right: "open",
    publication_date: "2024-07-10", description: "<p>A &amp; B.</p>" };
  const { search, called } = client({ [ZENODO]: (url, init) => {
    assert.match(new Headers(init?.headers).get("User-Agent")!, /Rabbithole/);
    const { pathname, searchParams } = new URL(url);
    assert.equal(pathname, "/api/records");
    assert.deepEqual(Object.fromEntries(searchParams), { q: "music EEG", type: "dataset", access_right: "open", size: "6" });
    return Response.json({ hits: { hits: [
      { id: 123, doi: "10.5281/Zenodo.123", metadata, links: { html: "javascript:bad()" } },
      { id: 124, metadata: { ...metadata, description: null } },
      { id: 125, metadata: { ...metadata, resource_type: { type: "software" } } },
      { id: 126, metadata: { ...metadata, access_right: "closed" } },
      { id: "bad/path", metadata }, {},
    ] } });
  } });
  const r = await search.datasets("music & EEG", "zenodo");
  assert.deepEqual(called, [ZENODO]);
  assert.equal(r.retrieval.provider, "zenodo");
  assert.equal(r.retrieval.count, 2);
  assert.deepEqual(r.records[0], { key: "doi:10.5281/zenodo.123", doi: "10.5281/zenodo.123", title: "Intervals", year: 2024,
    provider: "zenodo", kind: "dataset", url: "https://zenodo.org/records/123", abstract: "A & B.", access: "abstract" });
  assert.equal(r.records[1].key, "zenodo:124");
  assert.equal(r.records[1].access, "metadata");
});

test("Dryad normalizes identifiers, strips markup and never follows downloads", async () => {
  const row = { title: "Ambient noise", publicationDate: "2021-09-30", identifier: "doi:10.5061/dryad.ABC", abstract: "<p>City recordings.</p>" };
  const { search, called } = client({ [DRYAD]: (url) => {
    const { pathname, searchParams } = new URL(url);
    assert.equal(pathname, "/api/v2/search");
    assert.deepEqual(Object.fromEntries(searchParams), { q: "ambient noise", per_page: "6" });
    return Response.json({ _embedded: { "stash:datasets": [row, row, { ...row, identifier: "javascript:bad()" }, {}] } });
  } });
  const r = await search.datasets("ambient noise", "dryad");
  assert.deepEqual(called, [DRYAD]);
  assert.equal(r.retrieval.count, 1);
  assert.deepEqual(r.records, [{ key: "doi:10.5061/dryad.abc", title: "Ambient noise", doi: "10.5061/dryad.abc",
    url: "https://doi.org/10.5061/dryad.abc", year: 2021, provider: "dryad", kind: "dataset", abstract: "City recordings.", access: "abstract" }]);
});

test("empty provider responses are distinct from outages or malformed data, without dataset fallback", async () => {
  for (const [provider, host, body] of [
    ["zenodo", ZENODO, { hits: { hits: [] } }],
    ["dryad", DRYAD, { _embedded: { "stash:datasets": [] } }],
  ] as const) {
    for (const [response, expectedOk] of [[Response.json(body), true], [Response.json({}), false], [new Response("slow", { status: 429 }), false]] as const) {
      const { called, search } = client({ [host]: () => response });
      const r = await search.datasets("sleep", provider);
      assert.deepEqual(called, [host]);
      assert.equal(r.retrieval.provider, provider);
      assert.equal(r.retrieval.requested_provider, provider);
      assert.equal(r.retrieval.count, 0);
      assert.equal(r.retrieval.ok, expectedOk);
      assert.equal(r.retrieval.error === null, expectedOk);
      if (response.status === 429) assert.match(r.retrieval.error!, /429/);
    }
  }
});

test("OpenAlex dataset descriptions cannot enter the paper evidence list", async () => {
  const { search } = client({ [OPENALEX]: (url) => {
    const fields = new URL(url).searchParams.get("select")?.split(",");
    assert.ok(fields?.includes("type"));
    const work = { title: "Music recall", abstract_inverted_index: { Findings: [0] } };
    return Response.json({ results: [
      { ...work, id: "https://openalex.org/W1", type: "dataset" },
      { ...work, id: "https://openalex.org/W2", type: "article" },
      { ...work, id: "https://openalex.org/W3" },
    ] });
  } });
  const r = await search.papers("music recall", "openalex", ["openalex"]);
  assert.equal(r.retrieval.count, 2);
  assert.deepEqual(r.records.map((s) => s.key), ["https://openalex.org/W2", "https://openalex.org/W3"]);
});
