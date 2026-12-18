import assert from "node:assert/strict";
import { test } from "node:test";
import { CYCLE, REST, scene } from "../../apps/web/src/home/lab-scene.ts";

// The lab figure's drawing (home/lab-scene.ts) is a pure function of time: the build draws scene(REST) into
// index.html and reduced motion keeps it, so that still has to say the whole thing on its own.

test("the still shows the levels, struck ideas, the checks and the one thread", () => {
  const s = scene(REST);
  assert.ok(s.rings.length >= 5, "levels receding down the shaft");
  assert.ok(s.ticks.length >= 3, "ideas struck at the checks");
  assert.ok(s.thread.length >= 1, "the thread");
  assert.ok(s.dots.length >= 15, "teams of agents");
});

test("the same moment always draws the same picture", () => {
  assert.deepEqual(scene(REST + 3.3), scene(REST + 3.3));
});

test("one turn plays the three beats in order and sinks one level", () => {
  const beats: number[] = [];
  for (let i = 0; i < 70; i++) {
    const b = scene(REST - 0.335 * CYCLE + (i / 70) * CYCLE).phase;
    if (beats.at(-1) !== b) beats.push(b);
  }
  assert.deepEqual(beats, [0, 1, 2]);
  // A turn later the picture is the same shape one level deeper: the same number of levels on show.
  assert.equal(scene(REST).rings.length, scene(REST + CYCLE).rings.length);
});

test("every number drawn is finite, at every moment of a turn", () => {
  for (let i = 0; i <= 140; i++) {
    const s = scene(REST + (i / 140) * CYCLE * 2, { lean: Math.sin(i), tilt: Math.cos(i) });
    const text = JSON.stringify(s);
    assert.doesNotMatch(text, /NaN|Infinity|null/, `moment ${i}`);
  }
});
