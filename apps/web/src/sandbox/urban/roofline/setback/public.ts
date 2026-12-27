import type { Terrace } from './lot'
import { walk, observatory } from './public/air'
import { buffet, carrels } from './public/lounge'
import { orrery, herbarium } from './public/school'

const terraces = [walk, observatory, buffet, orrery, herbarium, carrels]
export function civic(s: Terrace) {
  terraces[s.use](s)
}
