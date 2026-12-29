import { type Axes,type Coating,type V,Y,tau } from '../../../vessel/geometry'
import { type Car,alloy,iron,seal,sides,steel,tyre } from '../../../urban/fleet/schedule'
import type { Wheel } from '../motor/axle'
import { casing } from '../motor/axleTyre'
import { press } from '../motor/pressingDie'
import { cast,flint,paint } from './marqueShell'

// Split forged web, narrow outer bead and a sprung motor cover. The
// arm section is measured normal to each radial plane, so the back and
// return meet the same land even where the split flares into the rim.
const powder=paint(0x697270,.38),enamel=paint(0x33615a,.341)
function spoke(w:Wheel,angle:number,branch:number){
  const {at,b,s,fine}=w
  // Radius, face offset, sweep, half-width across the blade (radius units).
  const stations=fine?[
    [.173,.725,.119,.027],[.216,.831,.145,.039],[.29,.883,.142,.034],
    [.364,.938,.172,.029],[.455,.977,.238,.022],
    [.496,.98,.277,.027],[.525,.971,.291,.04],[.567,.891,.299,.049],
  ]:[
    [.174,.738,.13,.027],[.276,.879,.146,.038],
    [.458,.978,.236,.025],[.556,.924,.302,.046],
  ]
  const rows=stations.map(([r,x,a,d])=>{
    const theta=angle+branch*a+s*(r-.264)*.256
    const u=Math.sin(theta),v=s*Math.cos(theta)
    const p=(k:number,l:number):V=>{
      const point=at(x+k,r,theta)
      point[1]-=u*d*w.r*l
      point[2]+=v*d*w.r*l
      return point
    }
    return fine?[
      p(-.284,-.868),p(-.087,-1),p(-.028,-.944),p(-.002,-.736),
      p(.021,-.383),p(.039,.449),p(.027,.696),p(-.018,.974),
      p(-.104,.999),p(-.262,.813),
    ]:[p(-.266,-.917),p(-.039,-1),p(.019,-.63),p(.032,.611),
      p(-.035,1),p(-.267,.834)]
  })
  if(fine){
    press(b,cast,rows,1,0,2)
    press(b,steel,rows,1,2,4)
    press(b,alloy,rows,1,4,6)
    press(b,powder,rows,1,6,8)
    press(b,iron,rows,1,8,9)
  }else{
    press(b,iron,rows,1,0,2)
    press(b,alloy,rows,1,2,4)
    press(b,cast,rows,1,4,5)
  }
  press(b,iron,rows.map(r=>[r.at(-1)!,r[0]]),1)
  for(const i of [0,rows.length-1]){
    const q=angle+branch*stations[i][2]+s*(stations[i][0]-.264)*.256,h=i?1:-1
    b.t.face(rows[i],cast,[0,h*Math.cos(q),s*h*Math.sin(q)])
  }
}

function motorEnd(w:Wheel){
  const {b,turn,seat,at,fine,z}=w
  if(!b.mid){
    turn(flint,[[.937,seat],[1.008,.555],[.584,.491]])
    turn(powder,[[.584,.491],[.733,.274],[.902,0]])
    return
  }
  // The pressed hoop rolls out over the bead. An inward-facing return
  // around the spoke roots leaves a clear gap over the rotor bell.
  turn(cast,[[.937,seat],[1.019,.594],[1.033,.561]])
  turn(alloy,[[1.033,.561],[1.018,.541],[.963,.534]])
  turn(iron,[[.963,.534],[.711,.52],[.204,.486],[.132,.413],[.111,0]])
  if(fine){
    turn(seal,[[.938,.536],[.909,.518],[.843,.511],[.816,.527]])
    turn(flint,[[.148,.468],[.239,.456],[.258,.438],[.233,.281],[.19,.211]])
    turn(steel,[[.252,.408],[.264,.391],[.245,.339]])
  }else turn(flint,[[.144,.442],[.254,.422],[.237,.292]])
  turn(cast,[[.164,.31],[.415,.286],[.732,.238],[.816,.212]])
  turn(powder,[[.816,.212],[.852,.177],[.84,.098],[.702,.063]])
  turn(steel,[[.792,.118],[.894,.11],[.913,.094]])
  turn(z<0?enamel:seal,[[.913,.094],[.924,.07],[.926,0]])
  for(let k=0;k<5;k++){
    const a=k*tau/5+.071
    spoke(w,a,-1)
    spoke(w,a,1)
    const c=at(.829,.156,a+tau*.1)
    if(fine){
      turn(seal,[[-.081,.039],[.042,.038],[.045,.025],[.028,0]],10,c)
      turn(steel,[[.014,.021],[.102,.019],[.105,.012],[.105,0]],6,c,true)
    }else turn(iron,[[-.021,.031],[.065,.028],[.065,0]],6,c,true)
  }
  if(!fine)return
  // Small balancing tab and rubber tyre valve ride with their own rim.
  // The centre drive key is blind on the front axle.
  const k=at(.928,.521,1.901)
  turn(seal,[[-.104,.021],[.062,.014],[.062,0]],8,k)
  turn(flint,[[.056,.015],[.121,.014],[.121,0]],6,k,true)
  const hub=at(.917,0,0)
  turn(z<0?alloy:flint,[[-.023,.053],[.046,.049],[.055,.031],[.03,.024]],8,hub,true)
  turn(iron,[[.024,.027],[.042,.021],[.042,0]],8,hub,true)
  turn(steel,[[-.09,.021],[.011,.023],[.018,0]],8,at(1.027,.567,-1.067))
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
