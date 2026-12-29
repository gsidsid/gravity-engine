// The gauge-1 cowl is shared with the parcel service and sweeper.
// Give the short-wheelbase van its own measured cabin, not their cab.
// Each station carries foot Z/Y/X and roof Z/Y/X, in body metres.
export const micaRails:[number,number,number,number,number,number][]=[
  [-1.893,1.021,.818, -1.754,1.623,.751],
  [-.526,.988,.84, -.511,1.661,.786],
  [.948,.956,.833, .554,1.64,.768],
  [1.51,.943,.808, .906,1.552,.714],
]
export const micaInk=0x9a9d8b
export const micaHeight=1.76
export const micaBadge=(hand:number)=>hand>0?.76:.843
