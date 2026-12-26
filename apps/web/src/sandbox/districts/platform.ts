import type { Coating, Shell, V } from '../vessel/geometry'
import { origin, up, type Region } from './engineering'

const footing: Coating = [0x6e6d67, 0.85, 8]

// Keep both the full roof of the physical slab and its standing height.
// The buried course starts at datum - 19 m. Only the top four metres
// stand proud of the cut. Set the retaining wall back from the ledge to
// expose the heat break at Frost and the battered abutments at Copper.
export function foundation(g: Shell, style: Region) {
  const ice = style === 'ice',
    dry = style === 'badlands'
  const toe = dry ? 9.99 : 9.96,
    recess = ice ? 9.81 : dry ? 9.88 : 9.91
  g.loft(
    footing,
    [
      [0, 10, 10, 0],
      [16.29, 10, 10, 0],
      [16.63, toe, toe, 0],
      [ice ? 16.92 : 18.16, recess, recess, 0],
      [19.42, recess, recess, 0],
      [19.6, 10, 10, 0],
      [20, 10, 10, 0],
    ],
    origin,
    up,
  )
  for (let k = 0; k < 4; k++) {
    const at = (s: number, y: number, u: number): V => [
      k === 0 ? s : k === 1 ? u : k === 2 ? -s : -u,
      y,
      k === 0 ? u : k === 1 ? -s : k === 2 ? -u : s,
    ]
    const n = ice ? 6 : dry ? 5 : 4
    for (let j = 0; j < n; j++) {
      const m = 17.62 * ((j + 0.5) / n - 0.5)
      const top = m + (ice ? (j % 2 ? 1 : -1) * 0.69 : 0),
        w = dry ? 0.66 : 0.26
      const lo = [at(m - w, 16.4, 10), at(m + w, 16.4, 10)]
      const hi = [at(top - 0.26, 19.58, dry ? 9.938 : 10), at(top + 0.26, 19.58, dry ? 9.938 : 10)]
      g.face([lo[0], lo[1], hi[1], hi[0]], footing, at(0, 0, 1))
      for (const side of [0, 1]) {
        const b = at(m + (side ? 1 : -1) * w, 16.4, recess - 0.03)
        const a = at(top + (side ? 1 : -1) * 0.26, 19.58, recess - 0.03)
        g.face([lo[side], hi[side], a, b], footing, at(side ? 1 : -1, 0, 0))
      }
    }
  }
}
