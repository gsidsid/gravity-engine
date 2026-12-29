import { type Axes,type Coating,type V,Y,tau } from '../../../vessel/geometry'
import { type Car,alloy,iron,seal,sides,steel,tyre } from '../../../urban/fleet/schedule'
import type { Wheel } from '../motor/axle'
import { casing } from '../motor/axleTyre'
import { press } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { silver,cast,flint } from './marqueShell'

// Ten fluted vanes lean away from the leading shoulder of the tyre.
// The polished outer edge rolls under into a dark pressure return. A
// recessed brake disc, visible through the windows, is part of the wheel.
function spoke(w:Wheel,a:number){
  const {b,at,fine}=w
  const stock=fine?[
    [.182,.883,-.05,.165],[.231,.961,-.047,.171],[.274,.974,-.03,.141],
    [.414,1.029,.02,.093],[.517,1.039,.064,.084],[.562,1.014,.079,.097],
    [.6,.913,.084,.112],
  ]:[[.182,.901,-.05,.161],[.442,1.026,.029,.092],[.6,.928,.084,.119]]
  const section=stock.map(([rho,x,lead,half])=>{
    const r=(step:number,d:number)=>at(x+d,rho,a+lead+step*half)
    const heel=r(-1,-.302)
    if(!fine)return [heel,r(-1,-.041),r(-.721,0),r(.721,-.032),r(1,-.079),r(1,-.303),heel]
    return [heel,r(-1,-.052),r(-.894,-.016),r(-.653,0),r(-.322,-.002),r(-.15,-.037),
      r(.454,-.052),r(.672,-.026),r(.881,-.038),r(1,-.081),r(1,-.31),heel]
  })
  if(fine){
    press(b,cast,section,1,0,1)
    press(b,alloy,section,1,1,4)
    press(b,flint,section,1,4,6)
    press(b,silver,section,1,6,9)
    press(b,iron,section,1,9,11)
  }else{
    press(b,cast,section,1,0,1)
    press(b,silver,section,1,1,4)
    press(b,iron,section,1,4,6)
  }
}

function disc(w:Wheel){
  const {at,b,turn,seat,fine}=w
  if(!b.mid){
    turn(silver,[[.937,seat],[1.023,.617],[.981,.557]])
    turn(iron,[[.981,.557],[.436,.519]])
    turn(flint,[[.436,.519],[.79,.273],[.979,.221]])
    turn(cast,[[.979,.221],[1.032,0]])
    // Keep all ten openings in the traffic mesh. Both ends of each
    // blade dive into the turned stock in just two triangles.
    for(let i=0;i<10;i++){
      const a=i*tau/10
      sheet(b,silver,at(.926,.192,a-.191),at(.926,.192,a+.107),
        at(.909,.61,a+.169),at(.909,.61,a-.021),w.axis[0])
    }
    return
  }
  // Keep a dark land behind the rim. The inner bore and the brake
  // surface sit more than 70 mm inboard of the polished spoke ends.
  if(fine){
    turn(iron,[[.937,seat],[.378,.624],[.161,.574],[.104,.491],[.103,0]])
    turn(cast,[[.068,.528],[.229,.515],[.232,.294],[.29,.258],[.474,.237],[.474,0]])
  }else{
    turn(iron,[[.937,seat],[.147,.572],[.127,0]])
    turn(cast,[[.082,.528],[.232,.501],[.232,.272],[.474,0]])
  }
  if(fine){
    turn(flint,[[.218,.494],[.24,.49],[.24,.466],[.219,.459]])
    turn(iron,[[.227,.347],[.247,.341],[.249,.309],[.221,.307]])
  }
  if(fine){
    turn(alloy,[[.937,seat],[1.039,.636],[1.061,.622],[1.056,.604],[.987,.584],[.827,.581]])
    turn(flint,[[.827,.581],[.756,.57],[.514,.568]])
    turn(iron,[[.514,.568],[.138,.563]])
  }else{
    turn(alloy,[[.937,seat],[1.055,.625],[.984,.584]])
    turn(flint,[[.984,.584],[.619,.57],[.122,.563]])
  }
  for(let i=0;i<10;i++)spoke(w,i*tau/10)
  // The joint between the hub and each pair of spokes lies underneath
  // a captive five-bolt cap. Only the outer lip is mirror-turned.
  if(fine)turn(cast,[[.351,.252],[.772,.227],[.929,.218],[.982,.2],[.983,.124]])
  else turn(cast,[[.199,.252],[.932,.217],[.983,.124]])
  turn(steel,[[.983,.124],[1.039,.116],[1.053,.1]])
  turn(seal,[[1.053,.1],[1.036,.087]])
  turn(flint,[[1.036,.087],[1.058,.069],[1.059,0]])
  if(fine){
    for(let i=0;i<5;i++){
      const a=i*tau/5,c=at(.952,.164,a-.046)
      turn(iron,[[-.025,.027],[.046,.026],[.05,0]],10,c)
      turn(alloy,[[.04,.017],[.069,.016],[.078,.014],[.078,0]],6,c,true)
    }
    for(const q of [-1,1]){
      const a=q>0?.786:tau*.625
      b.t.beam(alloy,at(1.056,.048,a),at(1.056,.048,a+.874),.004,.005)
    }
    // A recessed valve in one window, out of the rotating balance land.
    const a=.429
    b.t.pipe(seal,at(.765,.589,a),at(.94,.526,a),.008,8,.006)
    b.t.pipe(steel,at(.917,.535,a),at(.97,.515,a),.005,8)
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
