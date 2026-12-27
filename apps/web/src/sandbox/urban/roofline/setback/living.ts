import type { Terrace } from './lot'
import { hearth } from './living/hearth'
import { library } from './living/library'
import { solarium } from './living/solarium'
import { table } from './living/table'
import { garden } from './living/garden'
import { wash } from './living/wash'

// The tenant's use is signed on each shoulder, independent of camera
// distance or climate. Each drawing keeps its own circulation clear.
const tenants = [hearth, library, solarium, table, garden, wash]

export function living(s: Terrace) {
  tenants[s.use](s)
}
