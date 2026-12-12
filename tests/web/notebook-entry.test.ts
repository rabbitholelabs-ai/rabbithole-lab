import assert from "node:assert/strict";
import { test } from "node:test";
import { STANDARD_LIMITATIONS } from "../../packages/contracts/src/report.ts";
import { ENTRIES, notebookMarkdown, reviewTally } from "../../src/home/notebook-entry.ts";

test("each notebook export contains only the selected candidate, its source, test and limitations", () => {
  assert.deepEqual(ENTRIES.map((e) => e.slug), ["ckks", "perovskite", "earworms"]);
  for (const entry of ENTRIES) {
    const text = notebookMarkdown(entry, "Ada Lovelace"), s = entry.survivor;
    assert.ok(s.closest?.url && s.test && s.baseline && s.proveWrong);
    for (const field of ["Ada Lovelace", entry.ranOn, entry.question, entry.field, s.id, s.name, s.claim,
      `[${s.closest.title}](${s.closest.url}) (${s.closest.year})`, s.shows, s.adds, s.test, s.baseline,
      s.proveWrong, ...STANDARD_LIMITATIONS]) {
      assert.ok(field && text.includes(field), `${entry.slug} missing ${field}`);
    }
    assert.match(text, /Sample signature/);
    assert.match(text, /no authorship or discovery credit/);
    assert.match(text, /## Hypothesis\n\n\*\*Survived AI review\*\* .*Test not run/);
    assert.doesNotMatch(text, /\$0\.19|Proposed by/);
    for (const other of ENTRIES) if (other !== entry) assert.ok(!text.includes(other.survivor.claim));
    assert.ok(text.endsWith("\n"));
  }
});

test("signature stays literal, supports multilingual names and never invents a signer", () => {
  const entry = ENTRIES[0];
  assert.match(notebookMarkdown(entry, "   "), /Sample signature\*\* — Unsigned/);
  const name = "李 Ada``\r\n![x](https://example.invalid/) <img>";
  assert.ok(notebookMarkdown(entry, name).includes("``` 李 Ada`` ![x](https://example.invalid/) <img> ```"));
});

test("the review tally counts only recorded passes for the survivor", () => {
  const entry = structuredClone(ENTRIES[0]);
  const selected = entry.ideas.find((idea) => idea.id === entry.survivor.id)!;
  const total = selected.checks.length;
  selected.checks[0].result = "unknown";
  selected.checks[1].result = "fail";
  assert.deepEqual(reviewTally(entry), { passed: total - 2, total });
});
