import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ABOUT } from "../../apps/web/src/content/copy.app.ts";

const WEB = fileURLToPath(new URL("../../apps/web/", import.meta.url));

test("the film on /about plays only when asked, and its files are there and web-sized", () => {
  const about = readFileSync(`${WEB}src/routes/About.tsx`, "utf8");
  const video = /<video[^>]*>/.exec(about)?.[0] ?? "";
  assert.ok(video, "About.tsx has a video");
  assert.equal(about.match(/<video/g)?.length, 1, "one video");
  for (const attr of ["playsInline", 'preload="none"', "poster=", "aria-label="]) assert.ok(video.includes(attr), `the video has ${attr}`);
  assert.doesNotMatch(video, /autoPlay|loop|muted/, "it never plays by itself");
  assert.ok(ABOUT.film.label.trim().length > 0);
  // The poster stands clean: the player's controls appear only once the film has been started, so no browser draws its
  // own play button over the artwork. Until then the whole poster is one button, labelled in its lower-left corner.
  assert.ok(video.includes("controls={started}"), "controls only once started");
  assert.match(about, /\{!started && \(\s*<button type="button" className="about-film-start" onClick=\{start\}>/, "the poster is a button until then");
  assert.match(about, /\{ABOUT\.film\.watch\}/);
  assert.equal(ABOUT.film.watch, "Watch the film");
  assert.equal(ABOUT.film.length, "0:26");
  // The owner's About page: no "How it works", and a lead without a full stop.
  assert.ok(!("how" in ABOUT) && !about.includes("about-how"));
  assert.doesNotMatch(ABOUT.lead, /\.$/);
  assert.match(ABOUT.what.lines[0], /^Rabbithole studies how computational research systems can produce more independently reproducible results/);
  assert.match(about, /film\.play\(\)/, "pressing it starts the film");
  // Both files are in public/ (served from the site's root), the film as MP4 and under 10 MB.
  const film = statSync(`${WEB}public${ABOUT.film.src}`), poster = statSync(`${WEB}public${ABOUT.film.poster}`);
  assert.ok(film.size > 0 && film.size < 10 * 1024 * 1024, `film.mp4 is ${film.size} bytes`);
  assert.ok(poster.size > 0 && poster.size < 200 * 1024, `the poster is ${poster.size} bytes`);
  assert.equal(readFileSync(`${WEB}public${ABOUT.film.src}`).subarray(4, 8).toString("latin1"), "ftyp", "an MP4 file");
  // The homepage does not carry it.
  assert.doesNotMatch(readFileSync(`${WEB}index.html`, "utf8"), /film\.mp4/);
});
