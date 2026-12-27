import type { Book } from './plan'
import { wet, wetBoxes } from './scrubberWet'
import { dry, dryBoxes } from './scrubberDry'
import { recovery, recoveryBoxes } from './scrubberRecovery'
import { supply, supplyBoxes } from './scrubberLines'

/** East wash plant. The route at z = -278 .. -196 remains open from
 * the finished deck at -17 to +59 below the overhead pipe rack. Each
 * collector is reachable at grade through its own bearing openings. */
export function scrubbers(book:Book) {
  book('wash plant',[...wetBoxes,...dryBoxes,...recoveryBoxes,...supplyBoxes()],d=>{
    wet(d)
    dry(d)
    recovery(d)
    supply(d)
  })
}
