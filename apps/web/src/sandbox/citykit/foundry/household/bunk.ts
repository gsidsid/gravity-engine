import type { Bench } from '../../market/craft.ts'
import { awning } from './awning.ts'
import { alcove } from './alcove.ts'
import { trestle } from './trestle.ts'

export function bunk(b: Bench) {
  if (b.theme === 'ice') alcove(b)
  else if (b.theme === 'badlands') awning(b)
  else trestle(b)
}
