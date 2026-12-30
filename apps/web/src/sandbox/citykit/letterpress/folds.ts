import { setLine, type Standard } from './measure'

// Each corner records the edge leaving it. A polygon clipped to a crease
// has NO return along the cut. A physical cut (a flip clock's hinge) has
// a return on each side. Internal triangle edges never need either.
export type Corner = { x: number; y: number; edge: boolean }
type Process = (polygon: Corner[]) => void

export function impressions(
  standard: Standard, words: string, width: number, height: number, draw: Process, bold = false,
) {
  const { sorts, scale, baseline } = setLine(standard, words, width, height, bold)
  if (!(scale > 0)) return
  for (const { x, form: [, xy, ends, lids] } of sorts) {
    const neighbour: number[] = []
    let start = 0
    for (const end of ends) {
      for (let j = start; j < end; j++) neighbour[j] = j + 1 < end ? j + 1 : start
      start = end
    }
    const corner = (i: number, j: number): Corner => ({
      x: (x + xy[2 * i]) * scale,
      y: xy[2 * i + 1] * scale + baseline,
      edge: neighbour[i] === j || neighbour[j] === i,
    })
    for (let i = 0; i < lids.length; i += 3) {
      const a = lids[i], b = lids[i + 1], c = lids[i + 2]
      draw([corner(a, b), corner(b, c), corner(c, a)])
    }
  }
}

/** Clip a convex piece of a glyph to one side of a fold in sheet space.
 * Crossing exactly at a vertex must produce one vertex with the correct
 * outgoing edge, including at the clock hinge. */
export function half(
  path: Corner[], axis: 'x' | 'y', limit: number, sign: number, cut = false,
) {
  const out: Corner[] = []
  for (let i = 0; i < path.length; i++) {
    const a = path[i], b = path[(i + 1) % path.length]
    const d = sign * (a[axis] - limit), e = sign * (b[axis] - limit)
    if (d >= 0) out.push(d === 0 && e < 0 ? { ...a, edge: cut } : a)
    if (d * e < 0) {
      const t = d / (d - e)
      out.push({
        x: axis === 'x' ? limit : a.x + (b.x - a.x) * t,
        y: axis === 'y' ? limit : a.y + (b.y - a.y) * t,
        edge: d < 0 ? a.edge : cut,
      })
    }
  }
  return out
}

// Subdivide at the same absolute pitch across adjacent lid triangles
// so the two edges of even a tiny counter fit on a rumpled textile.
export function creases(path: Corner[], axis: 'x' | 'y', pitch: number, draw: Process) {
  const values = path.map(q => q[axis])
  const first = Math.floor(Math.min(...values) / pitch), end = Math.ceil(Math.max(...values) / pitch)
  if (end <= first + 1) return draw(path)
  for (let i = first; i < end; i++) {
    const cut = half(half(path, axis, i * pitch, 1), axis, (i + 1) * pitch, -1)
    if (cut.length >= 3) draw(cut)
  }
}
