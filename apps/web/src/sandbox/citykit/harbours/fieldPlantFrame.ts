import type { Coating, V } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { sweep } from '../../urban/terminal/profiles'

// Positive u points out to the drop. z runs towards the approach end on
// either bank. Both sides share the original roof datum and tie-downs.
export const seat = 8.442
export function cradle(d: Yard, x: number, z: number) {
  const s = Math.sign(x)
  const at = (u: number, y: number, v: number): V => [x + s * u, y, z + v]
  function bar(m: Coating, u: number, y: number, v: number, w: number, h: number, l: number) {
    d.box(m, x + s * u, y, z + v, w, h, l)
  }
  function ring(u: number, y: number, v: number, w: number, l: number, k: number) {
    const a = u - w / 2, b = u + w / 2, i = v - l / 2, j = v + l / 2
    return [
      at(a + k, y, i), at(b - k, y, i), at(b, y, i + k), at(b, y, j - k),
      at(b - k, y, j), at(a + k, y, j), at(a, y, j - k), at(a, y, i + k),
    ]
  }
  function plate(m: Coating, u: number, low: number, high: number,
    a: number, b: number, w: number, cut: number, lip = 0, dark = m) {
    const section = (y: number, r: number) =>
      ring(u, y, (a + b) / 2, w - 2 * r, b - a - 2 * r, cut - (2 - Math.SQRT2) * r)
    const rings = [section(low, 0)]
    if (lip) rings.push(section(high - lip, 0))
    rings.push(section(high, lip))
    sweep(d.g, rings, [m, dark], m)
  }
  return { d, at, bar, ring, plate, s }
}
export type Cradle = ReturnType<typeof cradle>

export function foundation(c: Cradle, u: number, v: number) {
  const { d, at, bar, ring, s } = c
  const { p, lip, hull, service, spine, g, t } = d
  bar(rib, 0, .482, 0, 2 * u - .521, .964, 2 * v - .862)
  const shoulder = 8.47 - 7.213
  sweep(g, [
    ring(0, .91, 0, 16.94, 142.32, 4.85),
    ring(0, seat - shoulder, 0, 16.94, 142.32, 4.85),
    ring(0, seat, 0, 14.426, 142.32 - 2 * shoulder, 4.85 - (2 - Math.SQRT2) * shoulder),
  ], [service, lip, spine, lip, service, lip, p.frame, lip], hull)

  // The pad-facing light strips are part of the approach drawing. Their
  // seven exact centres, sizes and bright/dim sequence stay independent
  // of the different pitches of the condensers above them.
  for (let i = 0; i < 7; i++) {
    const q = (i - 3) * 16.881
    const door = (i + 1) % 3 === 0
    bar(door ? d.light : d.dim, -8.457, 5.973, q, .243, .463, 13.277)
    if (!d.mid) continue
    // Return the vent and door die into the structural wall. A separate
    // floating image at the end of the launch bus is visible edge-on.
    const bay = (a: number) => [
      at(a, 5.214, q - s * 7.045), at(a, 5.214, q + s * 7.045),
      at(a, 2.082, q + s * 7.045), at(a, 2.082, q - s * 7.045),
    ]
    const front = bay(-8.775), foot = bay(-8.399)
    const hints: V[] = [[0, 1, 0], [0, 0, s], [0, -1, 0], [0, 0, -s]]
    for (let k = 0; k < 4; k++) {
      const h = (k + 1) % 4
      t.face([front[k], foot[k], foot[h], front[h]], ink, hints[k])
    }
    g.sheet(door ? tile.door : tile.vent, 0x868b86, front, [-s, 0, 0])
    for (const e of sides) bar(lip, -8.457, 4.699, q + e * 7.206, 1.629, 7.319, 1.034)
    if (!d.fine) continue
    if (!door) {
      for (let j = -4; j <= 4; j++)
        bar(lip, -8.849, 3.601, q + j * 1.31, .211, 3.186, .168)
    } else {
      for (const e of sides) bar(zinc, -8.819, 3.755, q + e * .193, .139, 2.72, .187)
    }
  }
}
