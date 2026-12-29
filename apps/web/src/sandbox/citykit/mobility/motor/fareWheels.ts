import { type Car, sides, iron, tyre } from '../../../urban/fleet/schedule'
import { type Axes, type Coating, type V, tau, Y, sub, unit, dot, cross, mul } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import type { Wheel } from './axle'
import { casing } from './axleTyre'
import { drive } from './axleHub'
import { sheet } from './die'

const graphite=metal.carbon(0x222321),heat=metal.satin(0x56524e)
const lip=metal.turned(0xd0c7ab), nickel=metal.turned(0xb4b7b3)
const alloy=metal.satin(0xa8a8a1),smoke=metal.satin(0x818683)
const liner=metal.elastic(0x131515),stud=metal.turned(0xc29856)
type Course=[number,number]

// City wheel, 18-inch tubeless bead. A ten-year fleet wheel has thick
// kerb cheeks and a replaceable centre cap. Form five swept brake ports
// between the ribs of a shallow shield. Their edges are real openings
// down to the swept metal of the rotor, no applied shadow or decal.
function shield(q:Wheel){
  const {n,s,at,turn,fine,axis,b}=q
  const pitch=tau/5,inner=.24,outer=.59
  const machined=b.theme==='badlands'?lip:nickel
  const brushed=b.theme==='ice'?alloy:smoke
  const throat=fine?.642:.635
  turn(liner,[[.937,.665],[.997,.678],[1.044,.674]])
  turn(machined,[[1.044,.674],[1.094,.658],[1.088,throat]])
  turn(graphite,[[1.088,throat],[.963,.614],[.936,outer]])
  // The barrel and brake turn with the hub. A narrow dark return
  // behind the brake disc catches the first edge of dust.
  turn(graphite,[[.936,outer],[.21,.584],[.21,.553]])
  if(fine){
    // Annular burnish marks from the inner and outer edge of the pad
    // leave the swept face itself at the 21.42 mm service plane.
    turn(heat,[[.21,.553],[.21,.513]])
    turn(graphite,[[.21,.513],[.203,.507],[.21,.502]])
    turn(heat,[[.21,.502],[.21,.394]])
    turn(nickel,[[.21,.394],[.211,.388]])
    turn(heat,[[.211,.388],[.21,.34]])
  }else turn(heat,[[.21,.553],[.21,.34]])
  turn(graphite,[[.21,.34],[.21,.214]])
  // The forging draws out from the central lock and falls toward the
  // outer flange again. Continue the satin highlight over the shared
  // sector edge and stop it precisely at the rolled wall of each vent.
  const normal=(p:V)=>{
    const v=sub(p,q.p)
    const r=Math.hypot(v[1],v[2])
    const k=1.97*(r/q.r-.429)/r
    return unit([q.s,v[1]*k,v[2]*k])
  }
  const crown=(l:V,p:V,r:V)=>{
    const u=unit(cross(sub(p,l),sub(r,l)))
    const face=dot(u,axis[0])>0?u:mul(u,-1)
    const points=[l,p,r]
    const normals=points.map(normal)
    q.t.face(points,brushed,axis[0],normals.map(n=>dot(n,face)>.68?n:face))
  }
  for(let j=0;j<5;j++){
    const a=(j+.5)*pitch
    const p=(x:number,r:number,w:number)=>at(x,r,a+s*pitch*w)
    const boundary:V[]=[],rim:V[]=[],cool:V[]=[],lower:V[]=[]
    const steps=n/5
    const span=(start:number,end:number)=>Array.from({length:steps+1},(_,i)=>start+(end-start)*i/steps)
    const station=(d:number,r:number,u:number,x:number,y:number,v:number)=>{
      boundary.push(p(d,r,u))
      rim.push(p(x,y,v))
      const k=y-.436
      cool.push(p(x-.044,y-k*.153,v*.917))
      lower.push(p(.57,y-k*.257,v*.845))
    }
    // Entries and exits are deliberately handed. The narrow recess
    // catches a glint at the cutting edge on either side of the car.
    for(const u of span(-.5,.5)){
      const k=u*u*4
      station(.883,inner,u,1.032-.021*k,.316+.076*k,.526*u-.041)
    }
    station(1.082,.435,.5,1.027,.448,.292)
    for(const u of span(.5,-.5)){
      const k=u*u*4
      station(.936,outer,u,.996+.016*k,.553-.04*k,.538*u+.014)
    }
    station(1.082,.435,-.5,1.025,.449,-.335)
    const centre=p(.83,.432,0)
    for(let i=0;i<rim.length;i++){
      const k=(i+1)%rim.length
      const l=boundary[i],r=boundary[k]
      const u=sub(l,rim[k]),v=sub(r,rim[i])
      if(dot(u,u)<dot(v,v)){
        crown(l,r,rim[k]);crown(l,rim[k],rim[i])
      }else{
        crown(l,r,rim[i]);crown(r,rim[k],rim[i])
      }
      const hint=sub(centre,rim[i])
      if(fine){
        sheet(b,machined,rim[i],rim[k],cool[k],cool[i],axis[0])
        sheet(b,graphite,cool[i],cool[k],lower[k],lower[i],hint)
      }else sheet(b,graphite,rim[i],rim[k],lower[k],lower[i],hint)
    }
  }
  // Centre dish, locknuts and sealed bearing share the fleet jig.
  turn(alloy,[[.883,inner],[.86,.224]])
  drive(q)
  if(!fine)return
  // Moulded shoulder witness lugs are keyed back through the sidewall.
  // Split the indicator into two arcs and a shorter balancing group.
  for(const j of [0,1,2,3,15,16,17,24,25]){
    const theta=(j+.174*s*q.z)*tau/n
    const p=(d:number,r:number,w:number)=>at(d,r,theta+w)
    const base=[p(.962,.751,-.018),p(.962,.755,.052),p(.962,.776,.054),p(.962,.772,-.022)]
    const top=[p(1.012,.751,-.018),p(1.012,.755,.052),p(1.012,.776,.054),p(1.012,.772,-.022)]
    const gum=j===2||j===16?tyre:liner
    sheet(b,gum,top[0],top[1],top[2],top[3],axis[0])
    for(let k=0;k<4;k++){
      const f=(k+1)%4
      sheet(b,gum,base[k],top[k],top[f],base[f],sub(top[k],p(1.012,.765,.019)))
    }
  }
  // Raised service valve, one per wheel in the protected return behind
  // the rim guard. Never move the contact band or the steering centre.
  const valve=(d:number)=>at(d,.622,.229)
  q.t.pipe(liner,valve(.912),valve(1.076),.0076,8)
  q.t.pipe(stud,valve(1.064),valve(1.103),.0057,8)
}

function cycle(b:Car,s:number,z:number){
  const {t,r,halfTyre:d,fine,model}=b
  const p:V=[s*b.track,r,z],axis:Axes=[[s,0,0],Y,[0,0,s]]
  const n=fine?40:b.mid?20:12
  const turn=(m:Coating,rows:Course[],count=n,centre=p,flat=false)=>
    t.turn(m,centre,rows.map(([x,y]):Course=>[x*d,y*r]),count,axis,0,tau,flat)
  if(!b.mid){
    turn(tyre,[[-1,0],[-1,.819],[-.682,1],[.666,1],[1,.814],[.944,.675]])
    turn(nickel,[[.944,.675],[1.022,.637],[1.022,.547]])
    turn(smoke,[[1.022,.547],[.946,.28]])
    turn(graphite,[[.946,.28],[.997,0]])
    return
  }
  const at=(x:number,h:number,a:number):V=>[p[0]+s*d*x,r+r*h*Math.cos(a),z+s*r*h*Math.sin(a)]
  const q:Wheel={b,t,s,z,r,d,model,fine,n,p,axis,turn,at,seat:.665,core:.246,power:false,heavy:false}
  casing(q)
  shield(q)
}

export function fareWheels(b:Car){
  const {g,t,track,r,halfTyre:d}=b
  for(const s of sides)for(const z of b.axles){
    const p=(x:number):V=>[s*(track-x),r,z]
    t.pipe(iron,p(d+.53*r+.04),p(d-.026),r*.372,b.fine?16:8)
    g.articulated(-32-z,()=>cycle(b,s,z),r*.25)
  }
}
