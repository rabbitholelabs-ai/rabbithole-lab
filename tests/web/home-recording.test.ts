import assert from "node:assert/strict";
import { test } from "node:test";
import { recording } from "../../scripts/home-recording.ts";
import saved from "../../src/featured.json" with { type: "json" };
import { learned } from "../../src/learned.ts";
import type { Node } from "../../src/data.ts";

const original = saved.nodes as unknown as Node[];

test("the inline recording retains the complete timeline, search URLs and review evidence", () => {
  assert.equal(recording.run.question, saved.run.question);
  assert.deepEqual(recording.run.lab.checks, saved.run.lab.checks);
  assert.equal(recording.run.finding.claim, saved.run.finding.claim);
  assert.deepEqual(recording.run.finding.closest, saved.run.finding.closest);
  assert.deepEqual(recording.run.finding.checks, saved.run.finding.checks);
  assert.deepEqual(learned(recording.nodes), learned(original));
  assert.equal(recording.nodes.length, original.length);
  for (const [i, node] of recording.nodes.entries()) {
    const full = original[i];
    for (const key of ["id", "parent_id", "title", "round", "role", "status", "created_at", "finished_at"] as const) {
      assert.equal(node[key], full[key]);
    }
    if (node.role === "tool" || node.role === "skeptic") assert.equal(node.brief, full.brief);
    assert.equal(node.output?.candidateCount, full.output?.candidates?.length);
    assert.deepEqual(node.output?.checks, full.output?.checks);
    assert.deepEqual(node.output?.lessons, full.output?.lessons);
    assert.deepEqual(node.output?.papers, full.output?.papers?.map(({ url }) => ({ url })));
  }
});

test("the homepage ships less than half of the full saved run", () => {
  const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value));
  assert.ok(bytes(recording) < bytes(saved) / 2);
});
