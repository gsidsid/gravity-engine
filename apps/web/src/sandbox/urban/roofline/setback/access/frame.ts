import type { Wall } from '../../../commons/district'

// One drawing for the survey, the window wall and the recessed loggia.
// The latter two also reserve the same vertical riser and its edge trim.
export function frame(e: Wall) {
  const { b, w, major, a0, b0, reach } = e
  const { top, lo, streetHead } = b
  const low = streetHead + (lo ? Math.min(1.322, (top - lo) * 0.177) : 0.679)
  const high = top - Math.min(major ? 1.127 : 0.762, (top - low) * 0.228)
  const edge = major ? reach : Math.min(0.681, reach * 0.674)
  const pier = Math.min(w * 0.207, major ? 1.238 : 0.813)
  const a = -w + Math.max(pier, edge * a0)
  const c = w - Math.max(pier, edge * b0)
  const width = c - a
  const count = Math.max(1, Math.round((high - low) / (b.bridge ? 3.462 : b.civic ? 4.837 : 3.746)))
  const pitch = (high - low) / count
  const bays = Math.max(2, Math.round(width / (b.shop ? 4.121 : b.civic ? 4.699 : 3.57)))
  const riser =
    width > 23.67 && major
      ? { x: a + width * (e.hand > 0 ? 0.331 : 0.694), belt: Math.min(3.932, width * 0.094) }
      : undefined
  return { a, c, z: -edge, low, high, count, pitch, bays, riser }
}
