import assert from "node:assert/strict";
import { test } from "node:test";
import { type DatasetSourceId, reportProblems } from "../../packages/contracts/src/index.ts";
import type { SearchResult } from "../../supabase/functions/_shared/research/sources.ts";
import { request } from "./fakes.ts";
import { drain, idea, lab, PLAN, verdict } from "./scenario.ts";

// Different indexes can return the same DOI. The store assigns it one id, retaining the first kind.
function hits(query: string, provider: DatasetSourceId | "europepmc", ids: string[]): SearchResult {
  return {
    retrieval: { provider, requested_provider: provider, query, ok: true, count: ids.length, error: null },
    records: ids.map((id) => ({
      key: `doi:10.5555/${id}`, doi: `10.5555/${id}`, url: `https://doi.org/10.5555/${id}`,
      title: id, year: 2026, provider, kind: provider === "europepmc" ? "paper" : "dataset",
      access: "abstract", abstract: `Summary of ${id}.`,
    })),
  };
}

const plan = () => ({ ...PLAN, team: [{ ...PLAN.team[0], source: "europepmc" }] });

test("overlapping dataset indexes share six review slots without crowding out a source or repeating citations", async () => {
  const { store, deps } = lab({
    plan,
    synthesize: () => ({ ideas: [idea(1, 1, { data_query: "music recall", prior_queries: ["melodic recall"] })] }),
    review: () => verdict(["pass", "pass", "pass", "pass"], { datasets: ["D1", "[D1]", "D2"] }),
  });
  deps.search.papers = async (query) => hits(query, "europepmc", ["study"]);
  deps.search.datasets = async (query, provider = "datacite") =>
    hits(query, provider, ["shared", ...[1, 2, 3, 4, 5].map((i) => `${provider}-${i}`)]);
  store.seedRun(request({
    allowed_sources: ["europepmc"], include_datasets: true, allowed_dataset_sources: ["datacite", "zenodo", "dryad"],
  }, { max_cycles: 1, max_searches: 5 }));
  await drain(store, deps);

  const report = store.lastReport()!.report;
  const datasets = report.sources.filter((s) => s.kind === "dataset");
  assert.equal(report.execution.usage_at_publication.searches, 5);
  assert.equal(datasets.length, 6);
  assert.equal(new Set(datasets.map((s) => s.doi)).size, 6);
  assert.deepEqual(new Set(datasets.map((s) => s.provider)), new Set(["datacite", "zenodo", "dryad"]));
  const links = report.candidates[0].proposed_test!.datasets;
  assert.equal(links.length, 2);
  assert.equal(new Set(links).size, 2);
  assert.deepEqual(reportProblems(report), []);
});

test("a DOI collision cannot turn a paper into a test dataset or a dataset into prior work", async () => {
  const { store, deps, model } = lab({
    plan,
    synthesize: () => ({ ideas: [
      idea(1, 1, { data_query: "music recall", prior_queries: ["first check"] }),
      idea(1, 2, { prior_queries: ["later check"] }),
    ] }),
    review: () => verdict(["pass", "pass", "pass", "pass"], { datasets: ["D1"] }),
  });
  deps.search.papers = async (query) => hits(query, "europepmc", [query === "later check" ? "observations" : "study"]);
  deps.search.datasets = async (query, provider = "datacite") => hits(query, provider, ["study", "observations"]);
  store.seedRun(request({
    allowed_sources: ["europepmc"], include_datasets: true, allowed_dataset_sources: ["dryad"],
  }, { max_cycles: 1 }));
  await drain(store, deps);

  const report = store.lastReport()!.report;
  const [first, later] = report.candidates;
  const dataset = report.sources.find((s) => s.kind === "dataset");
  assert.ok(dataset);
  assert.equal(dataset.doi, "10.5555/observations");
  assert.deepEqual(first.proposed_test?.datasets, [dataset.id]);
  assert.equal(later.status, "unassessed");
  assert.equal(model.calls.filter((c) => c.label === "review").length, 1);
  assert.deepEqual(reportProblems(report), []);
});
