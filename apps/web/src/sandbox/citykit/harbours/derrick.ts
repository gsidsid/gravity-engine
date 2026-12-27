import type { Book } from './plan'
import { baseBoxes, towers } from './derrickBase'
import { bridgeBoxes, bridge } from './derrickBridge'
import { loadBoxes, load } from './derrickLoad'
import { jibBoxes, jib } from './derrickJib'

// Rigid west leg, articulated east leg, two independent hoists. The
// rails and wheels sit on the drydock wall roofs at passenger datum +12.
// The volume between trusses stays separate from the suspension ropes.
export function derrick(book:Book) {
  book('plate crane',[...baseBoxes(),...bridgeBoxes(),...loadBoxes(),...jibBoxes],d=>{
    towers(d)
    bridge(d)
    load(d)
    jib(d)
  })
}
