// SEN Sumi. Keep the complete 0-class road reservation and three metre
// wheelbase. Only the bumper covers, lamp stations and soft shadow shorten.
export const coupeHalf=2.21
export const coupeLamps=[.552,.594,coupeHalf-.005,-coupeHalf+.005] as const
export const coupeInk=0x325483
export const coupeHeight=1.338
export const coupeBadge=(s:number)=>s>0?.582:.654

// Lower door slot Z/Y/X, cant rail Z/Y/X. The fenestration shader
// and the formed glass are fitted to this same section drawing.
export const coupeRails:[number,number,number,number,number,number][]=[
  [-1.678,.908,.746, -1.012,1.209,.573],
  [-1.185,.842,.771, -.847,1.237,.599],
  [-.514,.779,.774, -.474,1.265,.632],
  [1.228,.799,.766, .398,1.209,.596],
]
