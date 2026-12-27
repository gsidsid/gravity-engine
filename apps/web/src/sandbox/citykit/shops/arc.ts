import type { Shop } from './joinery.ts'
import { processRig } from './arc/process.ts'
import { plinth } from './arc/plinth.ts'
import { stand } from './arc/stand.ts'
import { toolroom } from './arc/toolroom.ts'
import { sales } from './arc/hatch.ts'
import { gantry } from './arc/gantry.ts'
import { bore } from './arc/bore.ts'
import { derrick } from './arc/derrick.ts'

export { wheel } from './arc/wheel.ts'

export function arc(s: Shop) {
  plinth(s)
  stand(s)
  toolroom(s)
  sales(s)
  processRig(s)
  if (s.theme === 'alpine') gantry(s)
  else if (s.theme === 'ice') bore(s)
  else derrick(s)
}
