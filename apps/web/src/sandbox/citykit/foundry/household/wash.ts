import type { Bench } from '../../market/craft.ts'
import { spring } from './spring.ts'
import { rime } from './rime.ts'
import { rancor } from './rancor.ts'

export function wash(b: Bench) {
  if (b.theme === 'ice') rime(b)
  else if (b.theme === 'badlands') rancor(b)
  else spring(b)
}
