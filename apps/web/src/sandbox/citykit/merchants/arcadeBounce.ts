import { fixtureLight } from './fixtureLight'
import type { Stall } from './arcadeKit'

// The hand lamps are smaller than one cell in the city lighting grid.
// Carry their very short, diffuse return on the inventory itself. This
// keeps the dark side of a vessel, the wall behind and the open street
// independent, even with the lamp outside the budget for wet highlights.
type Diffuser=readonly [
  u:number, h:number, v:number, halfLength:number, spread:number,
  strength:number, cool:number, lowerShelf?:number,
]

// In the stall frame. A shelf is opaque to the strip directly above it.
// The last two centimetres of each lip are a flat, unilluminated edge.
const bench:readonly Diffuser[][]=[
  [[-1.539,2.311,.17,1.21,.77,.69,1],[-2.211,1.718,-.247,.28,.47,.39,0],[3.913,1.795,-.063,.45,.53,.51,0]],
  [[-3.209,2.368,-.152,1.115,.83,.68,0],[-.296,2.836,.022,.83,1.15,.8,0]],
  [[-1.852,1.519,.343,.14,.49,.48,1],[-2.599,2.426,-.363,1.487,.45,.5,0,1.148],
   [3.841,1.513,-.091,.52,.41,.68,0]],
  [[-1.292,1.794,-.25,.48,.64,.72,0]],
  [[-.682,1.976,.18,1.54,.86,.66,1]],
  [[-1.602,2.127,.048,.13,.69,1.2,0],
   [2.313,2.663,-.098,.862,.53,.98,0,2.125],
   [2.346,2.046,-.147,.77,.59,1.16,0,1.412],
   [.487,2.584,-.207,.649,.75,.97,0,.98]],
]
const {abs,min,max,sqrt}=Math

export function taskLighting(b:Stall,trade:number,first:number){
  const lights=bench[trade]
  if(!lights.length)return
  const {pos,norm,tint,finish}=b.t.content()
  const pool=fixtureLight(b.g,first)
  const [x0,,z0]=b.at(0,0,0)
  // Applied once when the worker builds this module. No new transparent
  // faces, draw calls, or screen-space effects on distant street views.
  for(let i=first,k=i*3;k<pos.length;i++,k+=3){
    const material=finish[2*i+1]
    const h=pos[k+1]
    if(norm[k+1]<-.82||h<.59||h>2.84||material===70||material===71||material===75)continue
    const u=pos[k]-x0,v=pos[k+2]-z0
    let gold=0,white=0
    for(let j=0;j<lights.length;j++){
      const f=lights[j]
      const dy=f[1]-h
      if(dy<.013||h<(f[7]??.59))continue
      const du=f[0]-u,dz=f[2]-v,r=f[4]
      if(abs(du)>f[3]+2.1*r||abs(dz)>2.1*r)continue
      const dx=du-min(f[3],max(-f[3],du))
      const side=(dx*dx+dz*dz)/(r*r)
      const a=max(0,1-.23*side)
      const inv=1/sqrt(dx*dx+dy*dy+dz*dz+.043)
      const incidence=(norm[k]*dx+norm[k+1]*dy+norm[k+2]*dz)*inv
      // A small contribution from the counter rises into the shaded
      // face. Never wrap the light beneath drawers or through the shelf.
      if(incidence<-.37)continue
      const energy=(.128+.815*max(0,incidence))*a*a*f[5]*
        min(1,dy*9)/(1+.284*dy*dy+.625*side)
      if(f[6])white+=energy
      else gold+=energy
    }
    if(!(gold+white>0))continue
    pool[i-first]=(white>gold?1:-1)*Math.round(127*min(1,(white+gold)*1.56))
    const j=i*4
    // Use headroom rather than multiplying by a fixed exposure. A black
    // gasket gets less fill than glazed clay. White stock cannot clip.
    for(let ch=0;ch<3;ch++){
      const c=tint[j+ch]
      const power=white*(ch===0?.761:ch===1?.935:1)+gold*(ch===0?1:ch===1?.788:.516)
      tint[j+ch]=c+(1-c)*min(.74,power*(.217+.365*c))
    }
  }
}
