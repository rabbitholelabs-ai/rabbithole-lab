import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { exampleRoute } from "../../src/example-route.ts";
import { fixture } from "../../src/fixtures.ts";
import type { Node, Run } from "../../src/data.ts";

test("the public sample is allowlisted independently of private run IDs and development fixtures", () => {
  for (const dev of [true, false]) {
    assert.equal(exampleRoute("?example=earworms", dev), "earworms");
    assert.equal(exampleRoute("?utm_source=chat&example=earworms", dev), "earworms");
    for (const query of ["?example=", "?example=unknown", "?example=fixture", "?example=earworms&example=earworms", "?example=earworms&run=private", "?dig=123&example=earworms"]) {
      assert.equal(exampleRoute(query, dev), "unavailable", query);
    }
    assert.equal(exampleRoute("?run=66476075-dc8d-41d7-8e53-c06ea76764a1", dev), null);
    assert.equal(exampleRoute("?dig=66476075-dc8d-41d7-8e53-c06ea76764a1", dev), null);
    assert.equal(exampleRoute("", dev), null);
  }
  assert.equal(exampleRoute("?run=fixture", false), "unavailable");
  assert.equal(exampleRoute("?run=fixture-running", true), null);
});

test("the sample retains the public lab's question, winning claim and source URLs", () => {
  const saved = JSON.parse(readFileSync(new URL("../../src/featured.json", import.meta.url), "utf8")) as { run: Run; nodes: Node[] };
  const report = fixture("fixture").report!;
  const publicUrls = new Set(saved.nodes.flatMap((node) => node.output?.papers?.map((paper) => paper.url) ?? []));
  assert.equal(report.question.original, saved.run.question);
  assert.equal(report.candidates.find((c) => c.id === report.assessment.recommended_candidate_id)?.hypothesis, saved.run.finding?.claim);
  for (const source of report.sources) assert.ok(publicUrls.has(source.url), source.url);
  assert.ok(report.limitations.some((line) => line.includes("Adapted from a public demo lab")));
});
