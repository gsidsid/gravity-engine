import { type Axes,type Coating,type V,Y,tau } from '../../../vessel/geometry'
import { type Car,alloy,iron,seal,sides,steel,tyre } from '../../../urban/fleet/schedule'
import type { Wheel } from '../motor/axle'
import { casing } from '../motor/axleTyre'
import { sheet } from '../motor/die'
import { cast,flint,paint } from './marqueShell'

// Powder-coated motor bell behind the ventilated five-pocket rim.
// The exposed cap carries the harmonic balancer in the rear pair,
// while the front hubs are dished to admit the steering bearing.
const motor=paint(0x929589,.413)
function motorEnd(w:Wheel){
  const {axis,b,turn,seat,at,fine,z}=w
  if(!b.mid){
    turn(iron,[[.937,seat],[1,.514],[.744,.491]])
    turn(motor,[[.744,.491],[.893,.31],[.978,0]])
    return
  }
  turn(flint,[[.937,seat],[1.012,seat-.026],[.972,.555],[.819,.516]])
  turn(iron,[[.819,.516],[.283,.47],[.261,.33],[.552,.292],[.589,.245],[.602,0]])
  turn(steel,[[.283,.47],[.349,.454],[.493,.45],[.507,.391],[.332,.372]])
  turn(motor,[[.589,.245],[.862,.317],[.954,.293],[.968,.227]])
  turn(seal,[[.968,.227],[.927,.203],[.926,.167]])
  turn(cast,[[.926,.167],[1.024,.142],[1.029,0]])
  const direction=(a:number,e:number):V=>[0,-e*Math.sin(a),e*w.s*Math.cos(a)]
  for(let k=0;k<5;k++){
    const a=k*tau/5+.198
    const p=at(.916,.292,a-.535),r=at(1.001,.554,a-.343)
    const q=at(.916,.292,a+.535),s=at(1.001,.554,a+.343)
    const v=at(.683,.461,a-.43),u=at(.683,.461,a+.43)
    sheet(b,motor,p,q,s,r,axis[0])
    sheet(b,iron,p,r,v,at(.661,.281,a-.52),direction(a,-1))
    sheet(b,iron,q,s,u,at(.661,.281,a+.52),direction(a,1))
    sheet(b,flint,v,r,s,u,[0,Math.cos(a),w.s*Math.sin(a)])
    if(fine){
      const c=at(.921,.19,a)
      turn(iron,[[-.093,.037],[.084,.031],[.089,0]],10,c)
      turn(alloy,[[.077,.019],[.129,.017],[.129,0]],6,c,true)
      const b0=at(.95,.335,a-.177),b1=at(.95,.335,a+.177)
      const b2=at(1.009,.501,a+.112),b3=at(1.009,.501,a-.112)
      sheet(b,steel,b0,b1,b2,b3,axis[0])
      sheet(b,flint,b1,b2,at(.827,.513,a+.107),at(.811,.333,a+.159),direction(a,1))
      sheet(b,flint,b0,b3,at(.827,.513,a-.107),at(.811,.333,a-.159),direction(a,-1))
    }
  }
  if(z<0)turn(flint,[[1.02,.109],[1.069,.087],[1.069,.044],[1.024,.037]])
  else turn(steel,[[1.008,.096],[1.043,.072],[1.022,0]])
}

export function micaMotors(b:Car){
  const {t,g,r,halfTyre:d,fine,mid,model}=b
  for(const s of sides)for(const z of b.axles){
    const p:V=[s*b.track,r,z],axis:Axes=[[s,0,0],Y,[0,0,s]]
    const n=mid?fine?40:20:12
    const at=(x:number,y:number,a:number):V=>[p[0]+s*d*x,r+r*y*Math.cos(a),z+s*r*y*Math.sin(a)]
    const turn=(m:Coating,path:[number,number][],steps=n,c=p,flat=false)=>
      t.turn(m,c,path.map(([u,v])=>[d*u,r*v]),steps,axis,0,tau,flat)
    const wheel:Wheel={b,t,model,r,d,s,z,p,axis,n,fine,seat:.608,core:.164,heavy:false,power:z<0,at,turn}
    t.pipe(iron,[p[0]-s*(d+.53*r+.04),r,z],[p[0]-s*(d-.026),r,z],r*.372,fine?16:8)
    g.articulated(-32-z,()=>{
      if(mid)casing(wheel)
      else turn(tyre,[[-1,0],[-1,.83],[-.72,1],[.72,1],[1,.83],[.937,wheel.seat]])
      motorEnd(wheel)
    },r*.25)
  }
}
