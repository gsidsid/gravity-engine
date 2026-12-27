// Local metres on the signed building. A quarter turn of the address
// also turns the centre, the approach and the boarding face. Aircraft
// arrive vertically, nose towards local +X. The core is beyond that end.
export type ExecutivePad = {
  family:number
  tower:string
  roof:number
  centre:readonly [x:number,y:number,z:number]
  // Full extent of the deck and shelter, including the stair and lamps.
  footprint:readonly [left:number,right:number,rear:number,front:number]
}

export const executiveDeck = {
  width:25,
  depth:19.7,
  rise:.68,
  headroom:4.94,
  // Keep this entire rectangle open to the sky above the inlaid lights.
  clearX:11.72,
  clearZ:9,
  inlay:.009,
}

function seat(family:number,tower:string,x:number,roof:number,z:number):ExecutivePad {
  return {
    family,tower,roof,
    centre:[x,roof+executiveDeck.rise,z],
    footprint:[x-12.5,x+18.8,z-9.85,z+9.85],
  }
}

// The three earlier buildings keep every service socket on their crest.
// At Atlas Hall the two sockets just miss opposite edges of the deck.
export const executivePads:readonly ExecutivePad[]=[
  seat(36,'Union',18.5,96.65,-1.3),
  seat(58,'Gantry',-10.5,307.027,0),
  seat(63,'Atlas Hall',-4.5,356.027,-2.06),
  seat(157,'Dawn Chorus',18.35,115.65,1.5),
]

export function executivePad(family:number) {
  return executivePads.find(p=>p.family===family)
}
