import { type Car, sides, steel, iron, alloy, seal } from '../../../urban/fleet/schedule'
import { type Wheel } from '../motor/axle'
import { casing } from '../motor/axleTyre'
import { type Axes, type V, type Coating, tau, Y, sub } from '../../../vessel/geometry'
import { sheet } from '../motor/die'
import { coal, nickel } from './shop'
import { flint, cast, paint } from './marqueShell'

const bronze=paint(0x93784b,.321)
const oxide=paint(0x8a402e,.41)

// The vent slots between the directional spokes remain open to the
// disc. Keep the caliper on the upright outside the spinning group.
function assembly(b:Car,s:number,z:number):Wheel{
  const {fine,mid,t,r,halfTyre:d,track,model}=b
  const p:V=[s*track,r,z],axis:Axes=[[s,0,0],Y,[0,0,s]]
  const n=fine?40:mid?20:12
  const at=(h:number,rho:number,a:number):V=>[s*(track+d*h),r+r*rho*Math.cos(a),z+s*r*rho*Math.sin(a)]
  const turn=(m:Coating,path:[number,number][],count=n,centre=p,flat=false)=>{
    t.turn(m,centre,path.map(([x,k])=>[x*d,k*r]),count,axis,0,tau,flat)
  }
  return {b,t,p,s,z,r,d,model,n,axis,at,turn,seat:.704,core:.176,power:false,heavy:false,fine}
}

function spider(q:Wheel){
  const {b,t,s,axis,core,seat,fine,at,turn}=q
  if(!b.mid){
    turn(nickel,[[.937,seat],[1,seat-.044],[.796,seat-.097]])
    turn(cast,[[.796,seat-.097],[.639,core],[.973,0]])
    return
  }
  // Annular lands are distinct from the dark rotor hat. Only the
  // turned shoulders catch a continuous highlight under rotation.
  turn(coal,[[.937,seat],[1.011,.697],[1.04,.677],[.893,.646],[-.014,.647],[-.014,0]])
  turn(nickel,[[1.023,.682],[1.054,.679],[1.073,.662],[1.055,.648],[.925,.644]])
  turn(flint,[[-.032,.516],[.168,.526],[.188,.519],[.188,.249],[.159,.227],[.141,0]])
  turn(steel,[[.188,.496],[.207,.492],[.209,.482],[.174,.479]])
  turn(cast,[[.107,.191],[.211,.23],[.407,.227],[.652,.183],[.909,.178],
    [1.017,.142],[1.04,.116],[1.04,0]])
  turn(bronze,[[1.027,.094],[1.062,.093],[1.071,.063],[1.036,.044]])
  turn(seal,[[1.033,.067],[1.059,.054],[1.068,0]],fine?16:10)
  for(let i=0;i<7;i++){
    const a=tau*i/7
    // A single handed spoke changes depth twice, leaving a narrow
    // machined face on its high side and a black chamfer behind.
    const row=(x:number,r:number,k:number,w:number)=>{
      const p=(d:number,u:number)=>at(x+d,r,a+s*k+u*w)
      return [p(-.085,-1),p(0,-.681),p(.009,.652),p(-.033,1),p(-.224,.982),p(-.213,-.954)]
    }
    const path=[row(.91,core-.023,-.028,.341),row(.84,.273,.051,.196),
      row(.992,.537,.208,.152),row(.946,.666,.227,.119)]
    const centre=at(.797,.443,a+s*.178)
    for(let j=1;j<path.length;j++){
      const c=path[j-1],d=path[j]
      for(let h=0;h<6;h++){
        const k=(h+1)%6
        const n=h<3?axis[0]:h===4?sub(q.p,centre):sub(c[h],centre)
        sheet(b,h===0?nickel:h===1?steel:h===2?flint:coal,c[h],c[k],d[k],d[h],n)
      }
    }
    if(!fine)continue
    for(const delta of [.22,.486]){
      const pin=at(.206,.439,a+delta)
      turn(coal,[[-.036,.022],[.027,.017],[.027,0]],7,pin)
    }
  }
  if(!fine)return
  for(let i=0;i<5;i++){
    const bolt=at(1.014,.127,i*tau/5)
    turn(seal,[[-.079,.034],[.029,.034],[.031,0]],9,bolt)
    turn(alloy,[[.021,.021],[.081,.021],[.084,0]],6,bolt,true)
  }
  const spine=(h:number,k:number):V=>at(1.061,h,k)
  t.beam(steel,spine(.053,-.169),spine(.053,2.941),.004,.006)
}

export function coupeWheels(b:Car){
  const {t,r,halfTyre:d,track}=b
  for(const s of sides)for(const z of b.axles){
    const q=assembly(b,s,z)
    t.pipe(iron,[s*(track-d-.53*r-.04),r,z],[s*(track-d+.026),r,z],r*.372,b.fine?16:8)
    if(b.mid){
      // Bolt the stationary yoke over the upper edge of the rotor.
      // Centre the jaws on the steering axis, clear of the turning spokes.
      const p=(x:number,h:number,v:number):V=>[s*(track+x),r+h,z+v]
      t.beam(iron,p(-.086,.057,0),p(-.047,.192,0),.031,.054)
      t.box(oxide,p(-.002,.193,0),[.102,.019,.046],.005)
      t.box(oxide,p(.047,.174,0),[.019,.058,.061],.006)
      if(b.fine)t.pipe(flint,p(.051,.164,0),p(.061,.164,0),.014,10)
    }
    b.g.articulated(-32-z,()=>{
      casing(q)
      spider(q)
    },r*.25)
  }
}
