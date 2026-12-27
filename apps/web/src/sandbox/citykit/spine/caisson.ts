import { type Coating, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bay, bay } from './bays'
import { ink, mix, shift } from '../../urban/admiralty/works'
import { riser } from './risers'
import { machineRoom } from './machinery'

// Unpainted bulk material. Keep the saturation for seals, moving steel
// and maintenance covers instead of entire 100 m wide bearing faces.
const basalt=metal.grit(0x433f3b)
const foundry=metal.grit(0x61574d)
const worn=metal.satin(0x88796a)

export function castStock(f: Bay) {
  const {d}=f
  return d.dry?{rock:basalt,cast:foundry,edge:worn}:
    d.ice?{rock:d.p.frame,cast:d.spine,edge:d.alum}:
    {rock:d.p.dark,cast:d.p.frame,edge:d.lip}
}

/** Deep plated shoulders in the 45° cut between two surveyed walls.
 * Use the clipped volume, never extend beyond the two supporting planes.
 * At full throw each cheek is square to one of those walls. The opening
 * sits in the new nose and its floor is carried by the splayed soffit. */
export function caisson(f: Bay,level: number,last: number) {
  const {d,w,h,edge,at,station,n,key,use,side}=f
  const terminal=level===last
  const core=use==='core',armour=use==='armour'
  const k=key+level
  // An uninterrupted chase separates the big transfer floors. Keep
  // the last short lift landings straight when there is no headroom.
  if(w<10.4||h<24||(!terminal&&k%3===0&&h<172)) {
    riser(f)
    return
  }
  const {rock,cast,edge:flash}=castStock(f)
  const power=core?d.dry?13.83:10.71:armour?7.12:9.88
  const reach=Math.min(w*(terminal?.246:d.ice?.156:k%2?.201:.239),h*.142,power)
  const lip=Math.min(reach*.311,1.96)
  const start=Math.min(22.4,(terminal?.052:level===1?.112:k%2?.173:.046)*h)
  const stop=h-Math.min(18.73,(terminal?.031:k%3===2?.157:.061)*h)
  const low=start+reach,top=stop-reach
  const margin=Math.min(w*.077,2.69)
  const left=reach+(side===3?margin:0),right=reach+(side===3?0:margin)
  const end=(y: number,s: number,z: number,x: number)=>
    at(edge(s,y)+(s?-1:1)*x,y,z)
  const a=end(low,0,-reach,left),b=end(low,1,-reach,right)
  const c=end(top,1,-reach,right),e=end(top,0,-reach,left)
  const outer=[station(0,start),station(1,start),station(1,stop),station(0,stop)]
  const inner=[a,b,c,e]
  const plane=bay(d,a,b,c,e,side,k,use,cast)
  const bottom=core?d.p.dark:ink
  const coating=[bottom,rock,cast,side===3?d.spine:rock]
  const load=(m: Coating,x: V[],y: V[],i: number)=>{
    const q=(i+1)%4
    d.quad(m,x[i],x[q],y[q],y[i],n)
  }
  // Make a narrow counterflashing step around the two high-load edges.
  // All intermediate rings retain the same station correspondence.
  if(d.mid) {
    const ledge=inner.map((p,i)=>shift(mix(p,outer[i],lip/reach),n,-lip*.294))
    const flange=inner.map((p,i)=>mix(p,outer[i],lip/reach*.554))
    for(let i=0;i<4;i++){
      load(coating[i],outer,ledge,i)
      load(i===2?flash:ink,ledge,flange,i)
      load(i===0?d.p.frame:d.spine,flange,inner,i)
    }
  } else for(let i=0;i<4;i++)load(coating[i],outer,inner,i)
  f.outer(rock,0,start)
  f.outer(terminal?d.lip:d.p.frame,stop,h)
  if(plane.w>6&&plane.h>11){
    const kind=terminal?2:d.ice?1:d.dry?(side===5?(k%2?0:1):(k%2?2:0)):k%2?1:0
    machineRoom(plane,kind,cast)
  }
  else plane.outer(cast)
}
