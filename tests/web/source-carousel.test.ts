import assert from "node:assert/strict";
import { test } from "node:test";
import { sourceStep } from "../../src/home/source-step.ts";
import { REPLAY_TOOLS, TOOLS } from "../../src/tools.ts";

test("autoplay reaches every source and turns at both ends on desktop and mobile", () => {
  for (const [visible, rail] of [[5, 978], [2, 373]]) {
    const width = rail / visible, last = TOOLS.length - visible;
    const end = Math.round(last * width);
    const offsets = Array.from({ length: last + 1 }, (_, i) => Math.round(i * width));
    const expected = [...offsets.slice(1), ...offsets.slice(0, -1).reverse(), offsets[1]];
    let current: ReturnType<typeof sourceStep> = { left: 0, direction: 1 };
    for (const next of expected) {
      current = sourceStep(Math.round(current.left), end, width, current.direction, true);
      assert.equal(Math.round(current.left), next);
    }
  }
});

test("manual navigation stays within bounds and tolerates overscroll, swipes and fractional widths", () => {
  assert.equal(sourceStep(-25, 700, 175, -1, false).left, 0);
  assert.equal(sourceStep(740, 700, 175, 1, false).left, 700);
  assert.equal(sourceStep(187, 746, 186.5, 1, false).left, 373);
  assert.equal(sourceStep(189, 746, 186.5, -1, false).left, 0);
  assert.equal(sourceStep(0, 0, 0, 1, true).left, 0);
});

test("the recorded dig keeps the sources offered when it ran", () => {
  assert.deepEqual(REPLAY_TOOLS.map(t => t.name), ["OpenAlex", "arXiv", "Crossref", "PubMed", "DataCite"]);
});
