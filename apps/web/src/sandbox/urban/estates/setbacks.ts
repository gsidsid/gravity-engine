import { metal } from '../../port/metalwork'
import type { Drawing } from './drawing'
import type { Wing } from './sections'
import type { fabrication } from './terraces'
import { leaseOf } from './setbacks/allocations'
import { fit, ends, seal, ferrule, stainless } from './setbacks/deck'
import { bath, orchard } from './setbacks/gardens'
import { collectors, lightCourt, stacks, airStation } from './setbacks/industrial'
import { dining, walk } from './setbacks/verandas'

// A lower roof is an extension of the occupier's floor. Preserve a free
// maintenance route even when only a drainage scupper fits on the return.
export function setback(
  s: Drawing,
  wing: Wing,
  plot: ReturnType<typeof fabrication>,
  headroom: number,
) {
  const H = Math.min(headroom - 0.23, 4.411)
  if (H < 1.622 || plot.width < 3.734 || plot.length * plot.width < 64) return
  const d = fit(s, plot, H)
  const { a, b, t, P, edge, block, panel } = d
  const use = leaseOf(s, wing)
  if (use === 'solar' && b > 1.31) return collectors(d)
  if (use === 'coil' || use === 'air') return airStation(d, use === 'coil')
  if (use === 'daylight') return lightCourt(d)
  if ((use === 'kiln' || use === 'stack') && a >= 4.2) return stacks(d, use === 'kiln')
  if (use === 'grow' || use === 'orchard') return orchard(d, use === 'grow')
  if (use === 'pool' && a >= 8 && b >= 5) return bath(d)
  if (use === 'dining' && b >= 3.64 && a >= 5.512 && !s.cold) return dining(d)
  if (use === 'dining' && s.cold) return orchard(d, true)
  if (use === 'dry' || use === 'walk' || use === 'dining') return walk(d, use === 'dry')
  const m = s.cold ? s.p.rib : metal.satin(0x687276)
  const length = a * 1.76,
    z = -b * 0.371
  block(m, 0, 0.176, z, length, 0.369, 1.122)
  if (!s.lod) return
  panel(seal, 0.074, 0.368, z, length - 0.427, 0.812)
  const slots = Math.min(14, Math.max(2, Math.floor(length / 1.23)))
  for (let i = 0; i < slots; i++) {
    const x = (length - 0.359) * ((i + 0.5) / slots - 0.5)
    block(stainless, x, 0.384, z, 0.089, 0.124, 0.947)
    if (s.near) for (const k of ends) block(ferrule, x + k * 0.23, 0.378, z, 0.061, 0.121, 0.891)
  }
  for (const j of ends) {
    edge(s.p.frame, 0, length, z + 0.561 * j, 0.381, 0.135)
    const u = j * length * 0.438
    t.pipe(ferrule, P(u, 0.269, z), P(u, 0.259, z + 1.727), 0.167, 8)
    t.pipe(stainless, P(u, 0.273, z + 1.719), P(u, -0.043, z + 1.719), 0.188, 8)
  }
}
