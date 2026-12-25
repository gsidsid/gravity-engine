import {clamp,mag,sub} from './frames.ts'
import type {Knot,Triple} from './schema.ts'

// A body-fixed chart never needs a heading from an almost vertical nose.
// Retain the nadir under the ship and give the current ground track room
// ahead. Radar altitude changes the footprint continuously, even in hover.
export function lowFlight(ship:Triple,floor:number,velocity:Triple,path:Knot[],port=false){
 const clearance=Math.max(0,ship[1]-floor)
 const horizontal=Math.hypot(velocity[0],velocity[2])
 const scale=clamp((horizontal-2)/(18+Math.abs(velocity[1])*.33))
 const cruise=scale*scale*(3-2*scale)
 const span=Math.max(port?90:62,clearance*(1.47+.47*cruise),horizontal*3.8)
 const travel=sub(path.at(-1)?.p??ship,ship)
 const range=Math.min(.52*span,Math.hypot(travel[0],travel[2])*.44)
 const factor=range/Math.max(.001,Math.hypot(travel[0],travel[2]))
 const center:Triple=[ship[0]+travel[0]*factor,floor,ship[2]+travel[2]*factor]
 const extent=Math.max(span,...path.map(k=>mag(sub(k.p,center))*.88))
 const fade=clamp((6400-clearance)/4050)
 return {
   center,span:extent,clearance,cruise,
   strength:fade*fade*(3-2*fade),
   // Look more steeply down during a final vertical settling burn while
   // preserving enough separation between hull and footprint to read sink.
   elevation:.50+(.45-.16*clamp(clearance/180))*(1-cruise),
 }
}

