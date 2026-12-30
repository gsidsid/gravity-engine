import { type Axes, type Coating, type V, Y, tau } from '../../../vessel/geometry'
import { type Car, iron, steel, alloy, seal, sides, tyre } from '../../../urban/fleet/schedule'
import type { Wheel } from '../motor/axle'
import { casing } from '../motor/axleTyre'
import { cast, flint, paint } from './marqueShell'

// Steel split rims, bead retainers and an exposed hub reduction cover.
// The reduction housing attaches at the six drive dogs. The indexing
// stripe rides the rotating group, never the fixed axle or the body.
const zinc=paint(0x858375,.411),key=paint(0xcf9143,.369)
function portal(w:Wheel){
  const {b,seat,turn,at,fine}=w
  if(!b.mid){
    turn(zinc,[[.937,seat],[1,.575],[.64,.464],[.635,.31]])
    turn(iron,[[.635,.31],[1,.241],[1,0]])
    return
  }
  turn(cast,[[.937,seat],[1.016,.602],[1.009,.538],[.879,.516]])
  turn(zinc,[[.879,.516],[.66,.495],[.298,.401],[.29,.324],[.372,.29]])
  turn(iron,[[.372,.29],[.689,.322],[.823,.286],[.823,.173]])
  turn(flint,[[.823,.173],[.991,.155],[1.041,.111],[1.049,0]])
  for(let j=0;j<6;j++){
    const a=tau*(j+.123)/6,c=at(.535,.449,a)
    turn(iron,[[-.326,.061],[-.034,.066],[.01,.059],[.011,0]],fine?14:8,c)
    const stud=at(.808,.243,a+.495)
    turn(steel,[[-.125,.044],[.019,.044],[.063,.035],[.063,0]],6,stud,true)
    if(!fine)continue
    turn(alloy,[[.054,.025],[.113,.021],[.113,0]],6,stud,true)
    for(const q of [0,1]){
      const p=at(.991,.57,a+q*tau/12)
      turn(j===0&&q===1?key:steel,[[-.029,.021],[.044,.02],[.047,0]],6,p,true)
    }
  }
  if(fine){
    turn(seal,[[1.025,.09],[1.06,.086],[1.069,.058],[1.032,.058]])
    turn(steel,[[1.03,.054],[1.073,.051],[1.079,0]],8,w.p,true)
  }
}

export function d2Wheels(b:Car){
  const {t,g,r,halfTyre:d,fine,mid,model}=b
  for(const s of sides)for(const z of b.axles){
    const p:V=[s*b.track,r,z],axis:Axes=[[s,0,0],Y,[0,0,s]]
    const n=mid?fine?40:20:12
    const at=(x:number,y:number,a:number):V=>[p[0]+s*d*x,r+r*y*Math.cos(a),z+s*r*y*Math.sin(a)]
    const turn=(m:Coating,path:[number,number][],steps=n,c=p,flat=false)=>
      t.turn(m,c,path.map(([u,v])=>[d*u,r*v]),steps,axis,0,tau,flat)
    const wheel:Wheel={b,t,model,r,d,s,z,p,axis,n,fine,seat:.61,core:.173,heavy:true,power:true,at,turn}
    g.articulated(-32-z,()=>{
      if(mid)casing(wheel)
      else turn(tyre,[[-1,0],[-1,.83],[-.72,1],[.72,1],[1,.83],[.937,wheel.seat]])
      portal(wheel)
    },r*.25)
  }
}
