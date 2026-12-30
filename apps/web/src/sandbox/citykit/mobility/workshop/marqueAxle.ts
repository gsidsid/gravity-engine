import { type Axes, type Coating, type V, Y, tau, add, sub, mul } from '../../../vessel/geometry'
import { type Car, sides, alloy, steel, iron, tyre } from '../../../urban/fleet/schedule'
import { type Wheel } from '../motor/axle'
import { casing } from '../motor/axleTyre'
import { sheet } from '../motor/die'
import { end } from '../heavy/form'
import { cast, flint, ochre, silver, teal } from './marqueShell'
import { coal, stove } from './shop'
import { namiWheels } from './namiWheels'

// The same reduction can be installed aft on the tailgate. This is a
// fixed fifth wheel, not another animated wheel group or contact point.
export const spareHub:V=[.062,1.331,-2.311]

function rotor(b:Car,s:number,z:number,trail:boolean,spare=false):Wheel{
  const {t,r,halfTyre:d,fine}=b
  const p:V=spare?spareHub:[s*b.track,r,z]
  const axis:Axes=spare?end(-1):[[s,0,0],Y,[0,0,s]]
  const n=b.mid?fine?40:20:12
  const at=(x:number,y:number,a:number):V=>add(p,add(mul(axis[0],d*x),
    add(mul(axis[1],r*y*Math.cos(a)),mul(axis[2],r*y*Math.sin(a)))))
  function turn(m:Coating,path:[number,number][],count=n,centre=p,flat=false){
    t.turn(m,centre,path.map(([x,y])=>[x*d,y*r]),count,axis,0,tau,flat)
  }
  return {b,t,r,d,n,s,z,p,axis,model:b.model,heavy:false,power:trail,
    seat:trail?.551:.648,core:trail?.225:.209,fine,at,turn}
}

// The heavy wheel's flange clamps a bead below the pressure of a road
// tyre. The countersunk bolts alternate with six cast-in buttresses. The
// city wheel has four much wider pressed covers and smaller air scoops.
function disc(w:Wheel){
  const {b,power:trail,core,seat,axis,fine,turn,at,n}=w
  const flange=trail?flint:silver
  if(!b.mid){
    turn(flange,[[.937,seat],[1,seat-.016],[.92,seat-.09]])
    turn(trail?coal:steel,[[.92,seat-.09],[.78,core],[.88,0]])
    return
  }
  turn(coal,[[.937,seat],[.961,seat-.031],[.18,seat-.044],[.18,0]])
  turn(flange,[[.933,seat+.004],[1.029,seat+.008],[1.064,seat-.012],
    [1.061,seat-.071],[.972,seat-.089],[.689,seat-.091]])
  turn(trail?cast:steel,[[.156,.031],[.186,core],[.724,core+.014],
    [.955,core-.021],[.999,core-.031]])
  turn(trail?flint:teal,[[.999,core-.031],[1.042,core-.05],[1.045,0]],n)
  const count=trail?6:4,spread=trail?.237:.569
  for(let j=0;j<count;j++){
    const a=j*tau/count
    const row=(d:number,r:number,k:number,t:number)=>{
      const p=(x:number,u:number)=>at(d+x,r,a+t+spread*k*u)
      return [p(-.072,-1),p(0,-.794),p(.013,.679),p(-.029,1),p(-.277,1),p(-.311,-1)]
    }
    const spokes=[
      row(.761,core-.033,.881,0),row(.947,core+.067,.891,.029*w.s),
      row(.913,seat-.144,trail?.712:1.047,.06*w.s),row(.87,seat-.066,trail?.824:1.163,.12*w.s),
    ]
    const middle=at(.862,.5*(core+seat),a+.048*w.s)
    for(let i=1;i<spokes.length;i++){
      const l=spokes[i-1],r=spokes[i]
      for(let k=0;k<6;k++){
        const j=(k+1)%6
        const norm=k<3?axis[0]:k===4?mul(axis[0],-1):sub(l[k],middle)
        sheet(b,k===1?(trail?cast:silver):k===0?flint:stove,l[k],r[k],r[j],l[j],norm)
      }
    }
    if(!fine)continue
    turn(coal,[[-.088,.038],[.028,.038],[.033,.031],[.033,0]],9,at(.981,core-.085,a))
    turn(alloy,[[.011,.023],[.087,.023],[.087,0]],6,at(.981,core-.085,a),true)
    if(trail)for(const k of [-1,1]){
      const p=at(1.054,seat-.046,a+k*.253)
      turn(j===0&&k>0?ochre:steel,[[-.033,.023],[.044,.023],[.044,0]],6,p,true)
    }
  }
  if(!fine)return
  turn(steel,[[1.034,.087],[1.084,.084],[1.095,.063],[1.098,0]],18)
  turn(trail?ochre:iron,[[1.083,.042],[1.107,.033],[1.107,0]],12)
}

export function D7Spare(b:Car){
  const q=rotor(b,1,0,true,true),n=b.fine?32:b.mid?20:12
  q.turn(tyre,[[-1,0],[-1,.832],[-.681,.973],[-.519,1],[.488,1],[.711,.982],
    [.94,.896],[.986,.813],[.937,q.seat]],n)
  disc(q)
  if(!b.mid)return
  // Sacrificial cover over the upward-facing tread and a cut in the
  // shoulder of each block. All ridges enter the original tyre land.
  for(let j=0;j<n;j++){
    const a=j*tau/n,v=(j+.58)*tau/n
    const p=q.at(-.351,.973,a),r=q.at(-.277,1.017,v)
    const t=q.at(.423,1.016,v+.08),k=q.at(.504,.981,a+.061)
    sheet(b,coal,p,r,t,k,sub(p,q.p))
    sheet(b,tyre,r,t,q.at(.401,.977,v+.083),q.at(-.27,.98,v),sub(r,p))
  }
}

// Retain the driven wheel centres, half shafts and articulation tags.
// Body selection acts before the wheels are built, never after upload.
export function roadWheels(b:Car,trail:boolean){
  if(!trail)return namiWheels(b)
  const {t,g,r,halfTyre:d}=b
  for(const s of sides)for(const z of b.axles){
    const q=rotor(b,s,z,trail),x=s*b.track
    t.pipe(iron,[x-s*(d+.53*r+.04),r,z],[x-s*(d-.026),r,z],r*.372,b.fine?16:8)
    g.articulated(-32-z,()=>{
      if(!b.mid)q.turn(tyre,[[-1,0],[-1,.83],[-.72,1],[.72,1],[1,.83],[.937,q.seat]])
      else casing(q)
      disc(q)
    },r*.25)
  }
}
