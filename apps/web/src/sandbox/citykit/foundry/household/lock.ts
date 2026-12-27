import type { Bench } from '../../market/craft.ts'
import { reel } from './cable.ts'
import { arc } from './arc.ts'
import { roll } from './roll.ts'

export function lock(b: Bench) {
  if (b.theme === 'ice') arc(b)
  else if (b.theme === 'badlands') reel(b)
  else roll(b)
}
