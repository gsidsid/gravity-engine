import type { Wall } from '../../urban/stacks/frame'
import { allocated } from '../tenants/leases'
import { castingLift } from './castingLift'
import { civicPortico } from './civicPortico'
import { catchment } from './catchment'
import { workface } from './workface'

// Match only the full street and rear bays. Keep the old mitres, end
// walls, apartment schedules, roof survey and lease keys independent.
// These sections follow the final housing wing on all three drawings.
export function workwall(f: Wall): boolean {
  const { site, b, lo, head } = f
  if (!(f.front || f.back) || f.shoulder || b.housing) return false
  const lift = site.index === 3 && b.work && lo === 53 && head === 151
  const exchange = site.index === 8 && b.use === 'civic' && lo === 57 && head === 102
  const bank = site.index === 15 && (
    (b.garden && lo === 177 && head === 205) || (b.use === 'civic' && lo === 205 && head === 251)
  )
  if (!lift && !exchange && !bank) return false
  if (f.front && allocated(site.g, lo, b.m[6])) return false
  const w = workface(f)
  if (lift) castingLift(w)
  else if (exchange) civicPortico(w)
  else catchment(w)
  return true
}
