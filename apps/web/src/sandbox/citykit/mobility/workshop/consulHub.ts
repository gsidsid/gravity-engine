import { type Axes,type Coating,type V,Y,tau } from '../../../vessel/geometry'
import { type Car,alloy,iron,seal,sides,steel,tyre } from '../../../urban/fleet/schedule'
import type { Wheel } from '../motor/axle'
import { casing } from '../motor/axleTyre'
import { sheet } from '../motor/die'
import { silver,cast } from './marqueShell'

// Twin-shell aero disc with a machined face. Brake air is exhausted
// through twelve actual gaps between the cap and the rolled outer lip.
// The webs incline in the same running direction on both wheel hands.
function disc(w:Wheel){
  const {at,axis,b,n,turn,seat,fine}=w
  if(!b.mid){
    turn(silver,[[.937,seat],[1.014,seat-.03],[.97,seat-.104]])
    turn(iron,[[.97,seat-.104],[.89,seat-.188]])
    turn(steel,[[.89,seat-.188],[1.019,.182],[1,.137],[.89,0]])
    return
  }
  turn(iron,[[.937,seat],[.366,seat-.026],[.338,.206],[.582,.149],[.594,0]])
  turn(alloy,[[.937,seat],[1.028,seat-.028],[1.039,seat-.061],[.942,seat-.094],[.701,seat-.11]])
  turn(cast,[[.647,seat-.179],[.861,seat-.169],[.897,seat-.182]])
  turn(silver,[[.897,seat-.182],[.961,.343],[.991,.228],[.992,.168]])
  turn(seal,[[.992,.168],[.969,.156],[.969,.138]])
  turn(steel,[[.969,.138],[1.037,.122],[1.065,.103],[1.067,0]])
  const count=12
  for(let j=0;j<count;j++){
    const a=j*tau/count
    const p=at(.871,.441,a-.056),q=at(.877,.461,a+.093)
    const r=at(.936,.587,a+.237),s=at(.943,.587,a+.023)
    sheet(b,steel,p,q,r,s,axis[0])
    sheet(b,cast,p,s,at(.633,.58,a+.072),at(.607,.438,a),[0,-Math.sin(a),w.s*Math.cos(a)])
    if(!fine)continue
    if((j&1)===0){
      const c=at(.955,.229,a)
      turn(iron,[[-.045,.019],[.044,.021],[.044,0]],10,c)
      turn(alloy,[[.035,.012],[.061,.01],[.061,0]],6,c,true)
    }
    sheet(b,alloy,s,r,at(.728,.594,a+.266),at(.727,.592,a+.052),[0,Math.cos(a),w.s*Math.sin(a)])
  }
  if(fine){
    turn(iron,[[1.063,.078],[1.079,.066],[1.079,0]],n)
    for(const q of [-1,1]){
      const a=q>0?.785:tau*.625
      b.t.beam(alloy,at(1.078,.045,a),at(1.078,.045,a+.807),.003,.004)
    }
  }
}

export function consulWheels(b:Car){
  const {t,g,r,halfTyre:d,fine,mid,model}=b
  for(const s of sides)for(const z of b.axles){
    const p:V=[s*b.track,r,z],axis:Axes=[[s,0,0],Y,[0,0,s]]
    const n=mid?fine?40:20:12
    const at=(x:number,y:number,a:number):V=>[p[0]+s*d*x,r+r*y*Math.cos(a),z+s*r*y*Math.sin(a)]
    const turn=(m:Coating,path:[number,number][],steps=n,c=p,flat=false)=>
      t.turn(m,c,path.map(([u,v])=>[d*u,r*v]),steps,axis,0,tau,flat)
    const wheel:Wheel={b,t,model,r,d,s,z,p,axis,n,fine,seat:.659,core:.156,heavy:false,power:false,at,turn}
    t.pipe(iron,[p[0]-s*(d+.53*r+.04),r,z],[p[0]-s*(d-.026),r,z],r*.372,fine?16:8)
    g.articulated(-32-z,()=>{
      if(mid)casing(wheel)
      else turn(tyre,[[-1,0],[-1,.83],[-.72,1],[.72,1],[1,.83],[.937,wheel.seat]])
      disc(wheel)
    },r*.25)
  }
}
