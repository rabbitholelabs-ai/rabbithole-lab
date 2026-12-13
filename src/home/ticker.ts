// The sums behind the proof strip's tickers, kept apart from React so tests/web can check them.

/** How long a roll takes to come to rest when the keyboard reaches it, and to pick up again. */
export const GLIDE_MS = 320;

/** A soft landing: quick at first, slow at the end. `k` is progress from 0 to 1 and is held inside that range. */
export const settle = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;

/** Where `t` falls on a loop of length `span`, however far forwards or backwards it has run. */
export const wrap = (t: number, span: number) => (span > 0 ? ((t % span) + span) % span : 0);

/** The roll's speed between `from` and `to`, `elapsed` ms into a glide. */
export const glide = (from: number, to: number, elapsed: number) => from + (to - from) * settle(elapsed / GLIDE_MS);

/**
 * The moment in a lap at which the pane `offset` px along the list sits at the rail's front edge.
 * A lap of `span` ms slides the track by one list, `lap` px: leftwards, or rightwards when `reverse`.
 */
export const timeFor = (offset: number, lap: number, span: number, reverse = false) => {
  if (lap <= 0 || span <= 0) return 0;
  const along = wrap(offset, lap) / lap;
  return wrap((reverse ? 1 - along : along) * span, span);
};

/** The nearest moment to `t` at which the track sits on a whole pixel, so text at rest is not blurred. */
export const wholePixel = (t: number, span: number, lap: number, reverse = false) => {
  if (lap <= 0 || span <= 0) return 0;
  const along = wrap(t, span) / span, shift = Math.round((reverse ? 1 - along : along) * lap) / lap;
  return wrap((reverse ? 1 - shift : shift) * span, span);
};

/** Columns for laying `count` panes out when nothing may roll: as few rows as a rail `width` px wide allows, filled evenly. */
export const columnsFor = (count: number, width: number, cell: number) => {
  const rows = Math.ceil(count / Math.max(1, Math.floor(width / cell)));
  return Math.ceil(count / rows);
};
