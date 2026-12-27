import { type V } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { core } from '../../headhouses/section'
import { type Site, sides, beam, rooms, canopy, plant, lumen, alloy, shadow } from './stock'
import { letters } from './entry'

// NARA. Six long, double-aspect residential bars alternate across a rear
// services spine. Their deep exterior landings leave a real outdoor room
// between neighbours. No two open gardens have the same upstairs neighbour.
function terrace(b:Site,i:number) {
  const {g,cold,dry,detail,shell,paint,frame}=b
  const s=i%2===0?1:-1
  const x=(cold?14:19)*s, z=cold?0:5
  const w=cold?49:43
  const y=33+i*57
  const front=z+25
  rooms(b,x,z,w,25,y,y+37,tile.windows,s===1?b.basalt:shell)
  canopy(b,x,z,w+3.86,29.6,y+1.89,5.34,s===1?frame:paint)
  const outer=x+s*(w-2)
  // One strut seats on the next lower transfer, the other in the core.
  const socket:V=[outer,y-1.44,front-5]
  beam(b,frame,[s*59,Math.max(b.base-.87,y-22),29],socket,5.12,5.91)
  beam(b,paint,[s*35,Math.max(b.base-.93,y-19),-26],[outer,y-1.87,-14],6.34,7.1)
  if(!detail){
    // Four storeys of sheltered common rooms at the inboard end.
    const px=x-s*(w-8)
    g.g.box(paint,[px,y+24,front+1],[11,25,3.67])
    lumen(b,px,y+14.1,front+2.89,6.9,.53)
    return
  }
  const lip=front+4.22
  const a=x-w+1.4,c=x+w-1.4
  const span=c-a
  for(const k of [0,1]) {
    const level=y+1.89+k*18
    const half=span*.5
    if(k===1)g.g.box(frame,[x,level-.35,front+1.47],[span+1,.74,5.87],.17)
    const n=Math.ceil(span/3.5)
    g.g.beam(alloy,[a,level+1.16,lip],[c,level+1.16,lip],.13,.18)
    g.g.beam(frame,[a,level+.19,lip],[c,level+.19,lip],.47,.24)
    for(let j=0;j<=n;j++){
      const p=x-half+span*j/n
      g.g.beam(frame,[p,level-.21,lip],[p,level+1.17,lip],.17,.18)
    }
    if(dry)g.g.box(shell,[x,level+3.4,front+.89],[span,.65,3.2],.12)
  }
  const settle=outer-s*7.71
  for(const k of sides)g.g.box(frame,[settle+k*5.81,y+41.97,front-5],[.36,10.24,.56])
  g.g.box(b.basalt,[settle,y+47,front-6],[13,.51,8.21],.11)
  g.g.box(shadow,[settle,y+46.51,front-5],[9.4,.92,2.63],.17)
}

export function residence(b:Site){
  const {g,base,h,detail,frame,paint,shell,basalt}=b
  rooms(b,-3,-24,41,15,base-1.14,399,tile.offices,frame)
  for(const k of sides){
    const x=k*59
    // The inclined heel and folded cap meet every residential bar. The
    // rear shear wall runs from the station level to the upper conservatory.
    if(!detail){
      core(g,x,29,[
        [base-1.26,5,8,2,frame], [40,4.6,6,2,shell], [353,4.6,6,2,basalt],
        [389,5,7.61,2,paint,-4*k],
      ])
      g.g.beam(frame,[k*40,base-1,-35],[k*40,387,-35],9.83,9.4)
    }else{
      for(let j=0;j<6;j++){
        const y=33+57*j
        g.g.box(paint,[x,y,34.62],[9.7,2.24,1.46],.31)
      }
    }
  }
  for(let i=0;i<6;i++)terrace(b,i)
  rooms(b,0,0,58,31,371,400,tile.glazing,shell)
  canopy(b,0,0,63,37,374,6.83,paint)
  plant(b,0,-3,39,26,399,h)
  if(!detail)g.g.box(paint,[12,385,32],[46,14,2.63])
  letters(b,12,385,33.315,7.66)
}
