import type { Shell } from '../../vessel/geometry'
import { lane, wheel } from '../../citykit/kerbs/approachWear'

// Outer and inner margins of the 570 mm running bands on both hands.
// Compare as uploaded, so independently clipped corners at one station
// cannot create a second vertex a fraction of a micron away.
const margins = new Set<number>()
for (const z of [lane - wheel, lane + wheel])
  for (const side of [-1, 1]) {
    margins.add(Math.fround(side * (z - .285)))
    margins.add(Math.fround(side * (z + .285)))
  }

/** Polishing, paint and detector cuts subdivide just one side of a
 * long seam. At street level independently projected T-junctions leak
 * the deck below. Give both sides the same edge segments, retaining
 * separate vertices for the asphalt and the polished surface. */
export function stitchTracks(t: Shell, start: number) {
  const { pos, idx } = t
  const end = idx.length
  if (start === end) return
  const rows = new Map<number, number[]>()
  for (let i = 3 * idx[start]; i < pos.length; i += 3) {
    const z = Math.fround(pos[i + 2])
    if (!margins.has(z)) continue
    const row = rows.get(z)
    if (row) row.push(i)
    else rows.set(z, [i])
  }
  for (const row of rows.values()) row.sort((a, b) => pos[a] - pos[b])

  // Only one side of a nondegenerate triangle can run down the road.
  // Split around its opposite vertex. Do not add a second surface,
  // move a light or weld the material charts across an edge.
  for (let i = start; i < end; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = idx[i + k], b = idx[i + (k + 1) % 3]
      const z = Math.fround(pos[3 * a + 2])
      if (Math.fround(pos[3 * b + 2]) !== z) continue
      const row = rows.get(z)
      if (!row) break
      const c = idx[i + (k + 2) % 3]
      const l = pos[3 * a], r = pos[3 * b], dir = r > l ? 1 : -1
      let prev = a
      for (let j = dir > 0 ? 0 : row.length - 1; j >= 0 && j < row.length; j += dir) {
        const m = row[j], x = Math.fround(pos[m])
        if (dir * (x - Math.fround(pos[3 * prev])) <= 0) continue
        if (dir * (x - Math.fround(r)) >= 0) break
        const cut = t.edgePoint(a, b, (pos[m] - l) / (r - l))
        pos[3 * cut] = pos[m]
        pos[3 * cut + 2] = pos[m + 2]
        idx.push(prev, cut, c)
        prev = cut
      }
      idx[i + k] = prev
      break
    }
  }
}
