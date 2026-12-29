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
  [-1.743,.931,.722, -1.044,1.185,.545],
  [-1.143,.862,.765, -.747,1.249,.599],
  [-.527,.799,.780, -.508,1.272,.614],
  [1.144,.785,.748, .276,1.209,.566],
]
