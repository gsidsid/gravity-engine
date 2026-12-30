import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { cast, identity, legend, slab, weld } from '../../fabric/armour'
import { bench } from '../../market/craft'
import { letters } from '../../market/signs'
import { inland } from '../reveal'
import {
  approach, endWalls, exitRight, far, flight, flightRise, flights, head, land, link,
  lower, near, rise, stair, step, steps, tread, turn, upper,
} from './plan'

const grate=metal.grate(0x454d4e)
const rescue=metal.optic(0xa6e1ce)
const rail=metal.satin(0xb4a082)

// Isolate the two runs from the shaft and from each other. Real door
// returns at each end keep the cross passage open at the two landings.
function lining(d:Yard){
  const {box}=d
  const [l,r]=stair
  const top=upper+head,base=lower-.53
  function panel(a:number,b:number,z:number,q:number,low:number,high:number){
    box(d.spine,(a+b)*.5,(low+high)*.5,(z+q)*.5,b-a,high-low,q-z)
  }
  panel(l-.492,l,approach,turn,base,top)
  panel(l-.53,r+.53,turn,turn+.452,base,top)
  panel(exitRight,r,approach-.438,approach,base,top)
  panel(l,exitRight,approach-.438,approach,lower+head,upper)
  panel(r,r+.44,link[3],turn,base,top)
  panel(r,r+.44,approach,link[3],lower+head,upper)
  // A pressure barrier runs down the centre between the flights only.
  panel(-764.359,-763.641,near,far,base,top)
  for(const q of endWalls)panel(...q)
  box(cast,-764,top+.115,(approach+turn)*.5,r-l+.747,.292,turn-approach+.343)
  box(cast,-764,lower-.417,(near+turn)*.5,r-l+.581,.477,turn-near+.316)
  box(rib,-764,upper+2.99,(near+far)*.5,r-l,.36,far-near)
  for(const y of [lower,upper]){
    const sign=inland(d,-766.3,near)
    // Signs face the stair users at the return and the outside corridor.
    slab(sign,[0,y+2.554,2.67,.522,.069],-.083,.071,ink,.022,weld)
    legend(sign,'EXIT',0,y+2.554,.073,2.07,.347,rescue)
    box(cast,-766.3,y+2.814,near,3.893,.181,.28)
    box(cast,-766.3,y+2.811,approach,3.93,.249,.257)
    slab(d,[-766.3,y+2.532,2.628,.588,.052],approach-.077,approach+.109,ink,.022,weld)
    legend(d,'EXIT',-766.3,y+2.538,approach+.112,2.183,.359,rescue)
    box(rescue,-766.3,y+2.897,approach+.114,1.811,.067,.087)
  }
}

function landing(d:Yard,k:number){
  const {box,mid,fine}=d
  const [a,b,c,e]=land(k),y=lower+k*flightRise
  const out=k%2?1:-1
  const u=(a+b)*.5,z=(c+e)*.5
  const rim=out>0?e:c
  box(grate,u,y-.1455,z,b-a,.291,e-c)
  for(const s of sides){
    box(cast,u+2.307*s,y-.341,z,3.716,.282,e-c-.143)
    box(d.light,u+2.307*s,y-.493,z,2.871,.094,.276)
  }
  if(!mid)return
  if(k>0&&k<flights){
    // A bulkhead marker every third landing survives a power outage.
    if(k%3===0){
      const face=out<0?d:inland(d,u,rim)
      const x=out<0?u:0,v=out<0?rim:0
      slab(face,[x,y+1.783,1.211,.717,.078],v-.064,v+.136,ink,.026,weld)
      letters(bench(face.g,face.theme,face.fine),String(k).padStart(2,'0'),[x,y+1.783,v+.147],.47,identity)
    }
    box(d.feature,u,y+.102,rim-out*.076,b-a-.03,.307,.221)
  }
  if(!fine)return
  for(const s of sides)box(zinc,u+1.629*s,y-.005,z,.079,.021,e-c-.046)
  for(let i=-3;i<=3;i++)box(weld,u,y-.016,z+i*.518,2.496,.039,.042)
}

/** A full 3.6 m remains between the handrails. A turn is 18 treads and
 * the return gains another 18. Every flight lands on the same grate that
 * the contact survey samples. No decorative stair over a solid slope. */
export function escape(d:Yard){
  const {box,t,mid,fine}=d
  lining(d)
  for(let k=0;k<=flights;k++){
    landing(d,k)
    if(k===flights)break
    const {x,s,y,a,b}=flight(k)
    for(let i=0;i<steps;i++){
      const [l,r,p,q,bottom,top]=step(k,i)
      box(grate,x,(bottom+top)*.5,(p+q)*.5,r-l,top-bottom,tread)
      if(!mid)continue
      const z=(p+q)*.5-s*.117
      box(i%6?weld:d.feature,x,top-.021,z,3.667,.055,.076)
      if(fine)for(const h of sides)
        box(ink,x+h*1.678,top-.028,z+.092*s,.146,.067,.037)
    }
    for(const h of sides){
      const u=x+1.876*h
      const p:V=[u,y,a],q:V=[u,y+flightRise,b]
      const bar=(dy:number,m:typeof rail,w:number,height:number)=>
        t.beam(m,[u,p[1]+dy,a],[u,q[1]+dy,b],w,height)
      bar(-.165,rib,.113,.257)
      bar(1.087,rail,.079,.077)
      if(mid)bar(.612,weld,.051,.053)
      const n=fine?6:3
      for(let j=0;j<=n;j++) {
        const f=j/n
        const z=a+f*(b-a),v=y+f*flightRise
        box(j===0?d.feature:cast,u,v+.489,z,.095,1.256,.089)
        if(fine)box(zinc,u,v+.187,z,.119,.119,.115)
      }
    }
    // The overlap of a nosing over the previous riser is intentional.
    if(mid&&k%2===0)box(rib,-764,y+rise,near+.071,.666,.271,.168)
  }
}
