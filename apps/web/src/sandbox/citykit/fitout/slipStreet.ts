import type { Site } from '../../urban/fronts/site'
import { shopWindow } from '../glazing/passageCase'
import { fixtureLight } from '../merchants/fixtureLight'
import { indoors } from '../merchants/shelter'
import { slipFloor } from './slipFloor'
import { slipWalls } from './slipWalls'

// Installed luminous mouths in slipBanks. Their lower face hangs 17 mm
// below the folded cap. Each depth is measured from the back of the
// 850 mm counter. Keep the thermal and parcel stations independent.
// In Frost both have cool inspection tubes, with separate aprons.
const weighing=[
  [-2.31,2.327,.397,1.497,1.396],
  [-.162,2.439,.52,1.571,1.32],
  [2.116,2.746,.581,1.734,1.147],
]
const orders=[
  [-2.359,2.628,.549,1.79,.867],
  [-.012,1.902,.454,1.869,1.236],
  [2.323,2.665,.538,1.697,1.405],
]
export function slipLay(b:Site){
  const w=b.front-b.back
  const {store,wide}=shopWindow(w,1)
  const lo=store+wide*.5,hi=.2845*w-1.781
  const z=(b.front+b.back+lo+hi)*.5
  const lamps=(s:number)=>(s<0?weighing:orders).map(([u,y,d,length,power])=>({
    x:s*(b.side+.85-d),y:y-.017,z:z+s*u,half:length*.442,power
  }))
  return {z,length:hi-lo,hot:lamps(-1),cool:lamps(1)}
}

function response(b:Site,layout:ReturnType<typeof slipLay>,first:number){
  const {pos,norm}=b.t
  const gain=fixtureLight(b.g,first)
  for(let j=first,i=first*3;i<pos.length;j++,i+=3){
    const x=pos[i],y=pos[i+1],z=pos[i+2]
    const cold=x>0,s=cold?1:-1
    const dx=b.side-Math.abs(x)
    if(dx<0||dx>2.31||Math.abs(z-layout.z)>layout.length*.5+1.2)continue
    const top=cold?1.014:.966
    let energy=0
    for(const lamp of cold?layout.cool:layout.hot){
      const u=lamp.x-x,v=lamp.y-y
      if(v<=0)continue
      const d=Math.max(0,Math.abs(lamp.z-z)-lamp.half)*Math.sign(lamp.z-z)
      const span=u*u+d*d
      if(span>5.2)continue
      const thru=dx/Math.abs(u)
      const hit=y+thru*v
      // No light passes through a cupboard or the sides of the return.
      if(Math.abs(z+thru*d-layout.z)>layout.length*.5-.036)continue
      const mask=Math.max(0,Math.min(1,(hit-top+.051)*6))
      const normDot=Math.max(0,norm[i]*u+norm[i+1]*v+norm[i+2]*d)/Math.sqrt(.075+span+v*v)
      const gain=.064+Math.max(0,-s*norm[i])*.078+mask*normDot
      energy+=lamp.power*gain/((.796+.267*v*v)*(1+1.245*span+.241*span*span))
    }
    gain[j-first]=(cold||b.ice?1:-1)*Math.min(71,Math.round(145*energy/(.823+.423*energy)))
  }
}

export function slipStreet(b:Site){
  const layout=slipLay(b)
  indoors(b.g,()=>{
    const first=b.t.pos.length/3
    slipFloor(b)
    slipWalls(b,layout.z,layout.length)
    response(b,layout,first)
  })
}
