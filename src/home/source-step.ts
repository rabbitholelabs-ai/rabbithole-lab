export type Direction = -1 | 1;

// Snap to the adjacent cell, allowing for fractional CSS pixels and Safari overscroll.
// Autoplay turns around at either end so one accessible list can run without clones.
export function sourceStep(position: number, end: number, width: number, direction: Direction, auto: boolean) {
  if (end <= 0 || width <= 0) return { left: 0, direction };
  const current = Math.max(0, Math.min(end, position));
  if (auto && current <= 1) direction = 1;
  if (auto && current >= end - 1) direction = -1;
  const next = Math.round(current / width) + direction;
  return { left: Math.max(0, Math.min(end, next * width)), direction };
}
