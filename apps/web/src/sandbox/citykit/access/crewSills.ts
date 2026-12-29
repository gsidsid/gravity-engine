import type { Lines } from '../../urban/pavement/lines'
import { mix, type Paint } from '../../urban/pavement/surface'
import { finish } from '../../frontage/stock'
import { course } from '../../urban/pavement/finish'
import type { WinterLot } from './frostWalks'

// The apron is a real partition of the existing pavement. Keep every
// panel, heated slot and tactile strip flush with the crew shutter sill.
export function crewSills(d:Lines, p:Paint, lots:readonly WinterLot[], dx:number,dz:number){
  for(const pad of lots[0]?.landings ?? []){
    const x=pad.x*dx,z=pad.z*dz
    if(x<0 || z<0)continue
    if('arcade' in pad){
      // Separate the public return from the goods shutter. No raised
      // strip in the door sweep or on its cart track.
      if(pad.arcade==='walk'){
        const line=x+pad.u-.114
        d.stroke([line,z-pad.v],[line,z+pad.v],.071,p.shade,finish.extrusion)
      }else{
        const a=x-pad.u,b=x+pad.u-2.16,goods=pad.arcade==='goods'
        const width=pad.v-.135
        d.stroke([a,z],[b,z],2*width,goods?p.shade:mix(p.paver,p.walk,.5),finish.nonslip)
        d.stroke([a+.395,z-width],[a+.395,z+width],goods?.192:.12,p.seam,finish.drainage)
        if(goods)for(const side of [-1,1]){
          const v=z+side*(width-.18)
          d.stroke([a+.572,v],[b-.223,v],.107,p.trim,finish.paint)
        }
      }
    }
    if(!('crew' in pad)) continue
    const start=z-pad.v,end=z+pad.v
    const limit=end-1.947
    if(limit<start+1.14)continue
    const side=pad.u, runoff=end-1.119
    const stone=mix(p.shade,p.walk,.63), iron=mix(p.shade,p.walk,.21)
    d.stroke([x,start],[x,limit],2*side,stone,finish.nonslip)
    d.stroke([x,limit],[x,end],2*side,iron,finish.nonslip)
    const band=(z:number,width:number,colour:number,stock:number)=>
      d.stroke([x-side,z],[x+side,z],width,colour,stock)
    // Channel, two retention strips and paired flush release plates.
    band(runoff,.232,p.seam,finish.drainage)
    for(const s of [-1,1]){
      band(runoff+s*.087,.034,p.shade,finish.machined)
      const a=x+s*(side-.247)
      d.stroke([a-.059,runoff],[a+.059,runoff],.162,p.walk,finish.extrusion)
      d.stroke([a-.026,runoff],[a+.026,runoff],.077,p.seam,finish.drainage)
      // Outside the rolling aperture. Continue the physical edge rail
      // back to the sheltered block, with a short warning on approach.
      const b=x+s*(side-.18)
      d.stroke([b,start+.29],[b,limit],.066,p.trim,finish.extrusion)
      d.stroke([b,limit],[b,runoff-.141],.096,p.trim,course.stud)
    }
    band(limit,.099,p.shade,finish.drainage)
    band(limit+.18,.139,mix(p.walk,p.trim,.46),course.stud)
    for(let i=1;i<=2;i++)band(start+(limit-start)*i/3,.025,iron,finish.nonslip)
  }
}
