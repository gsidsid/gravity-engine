import { type Book, interval } from './plan'
import { craneRows, overhead } from './carrierLift'
import { warehouse } from './carrierGallery'
import { range, stop, receivers } from './carrierStop'

// RANGE 04. Gate coordinates share the west graving shelf datum in
// cantilever.ts. Keep the survey open both through the centre of the
// berth and under the spaces between the three overhead cross-beams.
export function carrier(book:Book) {
  for(const s of [-1,1]){
    const edge=(a:number,b:number,lo:number,hi:number,back:number,front:number)=>
      interval(range+s*(s<0?b:a),range+s*(s<0?a:b),back,front,lo,hi)
    book(s<0?'export shed':'arrivals exchange',[
      edge(208, s<0?251:242,134,361,-1054,-619),
      edge(178.5,208,134,158,-1050,-629),
      edge(184,208,158,236,-1013,-634)
    ],d=>warehouse(d,s))
  }
  book('hoist bridges',[
    interval(range-233,range-201,-1044,-620,338,367),
    interval(range+201,range+233,-1044,-620,338,367),
    ...craneRows.map(z=>interval(range-202,range+202,z-21,z+21,338,367))
  ],overhead)
  book('carrier arrest',[
    interval(range-212,range+212,-1074,-1055.5,134,344)
  ],stop)
  // Each shoe is recessed into the existing bed. None of the higher
  // collisions behind the shutter extend into this runout.
  book('capture plates',[-1,1].map(s=>interval(range+s*104-66,range+s*104+66,
    -1057,-694,134,134.58)),receivers)
}
