import type { District, House } from '../../commons/district'

// Local coordinates before fitting to the building. Y=0 at the deck, Z
// points out through the parapet. The lot includes the tenant's furniture
// and its own circulation. The continuous perimeter walk is held separately.
export type Terrace = {
  b: House
  d: District
  a: number
  r: number
  width: number
  depth: number
  h: number
  use: number
}
