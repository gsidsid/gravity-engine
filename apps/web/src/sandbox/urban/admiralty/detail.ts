export type TerminalLevel = 0 | 1 | 2

// The principal blocks and navigation marks are present in the approach
// drawing. The intermediate drawing adds metre-scale mullions, covers
// and rails. Give a three-metre bay a detail pixel, measured at the nearest
// edge of this particular section. The lens includes zoom and the display
// height, independent of transient render scale and temporal jitter.
export function terminalLevel(distance: number, pixel: number, previous: TerminalLevel): TerminalLevel {
  // Keep the original upper bound on streaming work even with a telescope.
  // A separate departure band absorbs small reversals and lens changes.
  const range = Math.min(4750, Math.max(1100, 3 / pixel))
  if (distance >= range * (previous ? 1.15 : 1)) return 0
  return distance < (previous === 2 ? 435 : 378) ? 2 : 1
}
