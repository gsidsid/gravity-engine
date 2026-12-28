import { platformTrail } from '../../transfers/trailMarks'
import type { V } from '../../../vessel/geometry'
import { type Yard, ink, rib, sides, zinc, up } from '../../../urban/admiralty/works'
import { legend, slab, weld } from '../../fabric/armour'
import { arrow, cityCode, lineOne } from '../../transfers/approachMarks'
import { type Book, interval } from '../plan'
import { inland } from '../reveal'
import type { Stop } from './express'
import { amber, basalt, nickel, porcelain, quartz, shade, trace } from './plant'

const lip=10.81, shoulder=16.16, sill=1.35
const centre=-111, run=108
const cars=[-145,-123,-101,-79]
const rampRun=18.36, outside=19.441

/** One independent platform each side of the open way. The old floor
 * survey is different at each stop. The new surface meets that floor
 * at the first unbroken walking edge, leaving both track volumes open.
 * Preserve the clear walk under and in front of the small station board. */
export function platforms(book:Book,p:Stop) {
  for(const s of sides){
    const part=(a:number,b:number,u:number,v:number,lo:number,hi:number)=>{
      const j=p.z+s*u,k=p.z+s*v
      return interval(p.x+Math.min(a,b),p.x+Math.max(a,b),Math.min(j,k),Math.max(j,k),p.y+lo,p.y+hi)
    }
    // Keep the 5.1 m boarding path at sill level. A single collision
    // prism up to the route sign would leave doors opening into a wall.
    const booking=[
      part(-165,-57,lip,shoulder,p.base,sill+.021),
      part(-165,-57,shoulder,p.edge,p.base,p.seat+.021),
      part(centre-3.39,centre+3.39,15.76,16.31,1.21,5.39),
      part(centre-8.81,centre+8.81,15.89,16.16,1.31,2.56),
    ]
    for(const q of sides){
      const axis=centre+11*q,edge=centre+q*run/2
      const foot=edge-q*(6.382+rampRun+.08)
      booking.push(
        part(centre+13.18*q,centre+47.39*q,15.89,16.16,1.31,2.56),
        part(axis-2.10,axis+2.10,shoulder,19.23,p.seat-.15,sill),
        part(edge,foot,shoulder,outside,p.seat-.15,sill),
        part(edge,foot,19.19,outside,p.seat-.12,2.56),
      )
      for(const r of sides)booking.push(
        part(axis+1.97*r,axis+2.14*r,16.04,19.27,p.seat-.13,2.49))
    }
    book('P1 '+(s<0?'north':'south')+' boarding',booking,d=>d.g.heatedFloor(()=>platform(d,p,s)))
  }
}

function platform(d:Yard,p:Stop,s:number) {
  const {box,mid,fine}=d
  const {x,y,z,base,seat,edge}=p
  const at=(u:number)=>z+s*u
  const a=x+centre
  if(s===1)platformTrail(d.g,false,x,y,z)
  const broom= d.ice?trace:d.dry?basalt:d.spine
  box(d.hull,a,y+(base+sill)/2,at((lip+shoulder)/2),run,sill-base,shoulder-lip)
  // Set the lower bearing back from the edge of the old track slab.
  // Only the walking course continues all the way to that joint.
  box(broom,a,y+seat-.163,at((shoulder+edge)/2),run,.326,edge-shoulder)
  box(d.spine,a,y+(base+seat-.216)/2,at((shoulder+edge)/2),
    run-.214,seat-.216-base,edge-shoulder-.241)
  // The tactile band stays flush with the wheel path through each door.
  box(amber,a,y+sill-.013,at(lip+.429),run-.37,.044,.298)
  for(const car of cars)for (const q of sides){
    const u=x+car+q*5.324
    box(porcelain,u,y+sill-.006,at(lip+1.133),2.348,.026,.427)
    if (!mid)continue
    for(const k of sides) {
      box(d.service,u+k*1.276,y+sill-.002,at(lip+1.477),.151,.03,1.382)
      box(ink,u+k*1.739,y+sill-.023,at(lip+.846),.478,.071,.269)
      box(d.light,u+k*1.739,y+sill+.011,at(lip+.837),.343,.019,.155)
    }
    if(fine)for(let i=-3;i<=3;i++)
      box(zinc,u+i*.304,y+sill+.009,at(lip+1.149),.109,.018,.279)
  }
  for(const q of sides) {
    stairs(d,p,s,x+centre+q*11)
    ramp(d,p,s,q)
    // Keep the two flights free. Only the vertical landings have a
    // continuous tubular return between the ramps and the stair openings.
    rail(d,a+q*13.187,a+q*47.367,y+sill,at(shoulder-.139))
  }
  rail(d,a-8.791,a+8.791,y+sill,at(shoulder-.139))
  // Passenger face of the blade looks into the car. The sign is behind
  // the 5.1 m clear zone, in the closed part of the outer safety rail.
  const sign=s<0 ? d : inland(d,a,at(shoulder))
  const u=s<0 ? a : 0, v=s<0 ? at(shoulder) : 0
  for(const q of sides)sign.box(weld,u+q*2.931,y+3.296,v+.076,.196,4.162,.213,.032)
  slab(sign,[u,y+4.697,6.697,1.317,.178],v-.128,v+.314,shade,.062)
  lineOne(sign,u-2.314,y+4.709,v+.314,.863,quartz)
  arrow(sign,u+2.191,y+4.693,v+.314,.725,0)
  legend(sign,cityCode(d),u-.136,y+4.69,v+.334,2.981,.844,porcelain)
  if (!mid)return
  // The broader cut at Frost has a long heated crossing. At Copper
  // the single drain is inboard of the grilles on the old steel deck.
  if(edge>30) {
    for(const q of sides){
      const b=x+centre+11*q
      box(amber,b,y+seat-.011,at((edge+20.14)*.5),.389,.041,edge-20.197)
      if(fine)for(const j of sides)
        box(weld,b+.37*j,y+seat-.014,at((edge+20.16)*.5),.114,.051,edge-20.262)
    }
    const n=d.ice?2:1
    for(let i=0;i<n;i++){
      const z0=at(edge-2.402-i*13.752)
      for (const q of [-1,0,1]){
        box(shade,a+q*33.536,y+seat-.018,z0,32.568,.046,.346)
        if (fine)for(let j=-11;j<=11;j++)
          box(nickel,a+q*33.536+j*1.337,y+seat+.001,z0,.278,.029,.31)
      }
    }
  }
  if(fine)for(let i=-12;i<=12;i++) {
    const t=a+4.246*i
    box(weld,t,y+sill-.019,at(15.207),.066,.054,1.299)
  }
}

function rail(d:Yard,a:number,b:number,y:number,z:number) {
  const {box,t,mid,fine}=d
  const w=Math.abs(b-a),x=(a+b)*.5
  box(rib,x,y+.061,z,w,.178,.193)
  const n=Math.ceil(w/(mid?2.68:6.94))
  for(let i=0;i<=n;i++) {
    const u=a+(b-a)*(.004+.992*i/n)
    box(i===0||i===n?amber:weld,u,y+.581,z,.094,1.113,.108)
  }
  t.pipe(nickel,[a,y+1.117,z],[b,y+1.117,z],.071,fine?9:5)
  if(mid)box(weld,x,y+.594,z+.028,w-.127,.061,.093)
}

function stairs(d:Yard,p:Stop,s:number,x:number) {
  const drop=sill-p.seat,n=Math.ceil(drop/.17),step=drop/n
  const tread=.336
  const y=p.y+p.seat
  for(let i=1;i<n;i++) {
    const height=drop-i*step
    const z=p.z+s*(shoulder+(i-.5)*tread)
    d.box(i%2?d.lip:d.spine,x,y+height/2,z,4.189,height,tread)
    if (d.mid)d.box(i===1||i===n-1?amber:zinc,x,y+height-.012,
      z+s*.131,3.824,.041,.049)
  }
  for(const q of sides) {
    const u=x+q*2.058
    const a=p.z+s*(shoulder-.024),b=p.z+s*(shoulder+n*tread)
    d.box(weld,u,p.y+sill+.442,a,.095,1.239,.134)
    d.box(weld,u,y+.477,b,.094,1.184,.139)
    d.t.pipe(nickel,[u,p.y+sill+1.034,a],[u,y+1.034,b],.069,d.fine?9:5)
  }
}

// Two independent longitudinal ramps maintain at least 1:12 at Frost.
// The platform edge and the original side floor are both horizontal.
// The short landing is wide enough for a chair to make the return turn.
function ramp(d:Yard,p:Stop,s:number,q:number) {
  const {box,t,mid,fine}=d
  const edge=p.x+centre+q*run*.5
  const a=edge-q*6.382,b=a-q*rampRun
  const near=p.z+s*shoulder,far=p.z+s*outside
  const h=p.y+sill,y=p.y+p.seat,low=y-.116
  box(d.spine,(edge+a)*.5-q*.0305,(h+y)*.5,(near+far)*.5,6.321,h-y,outside-shoulder)
  const quad=(i:number,j:number):V[]=>[[a,h,i],[b,y,i],[b,y,j],[a,h,j]]
  t.face(quad(near,far),d.alum,up)
  t.face([[a,h,far],[b,y,far],[b,low,far],[a,low,far]],d.lip,[0,0,s])
  t.face([[b,y,far],[b,y,near],[b,low,near],[b,low,far]],rib,[-q,0,0])
  // The other three faces bear on the platform, adjoining landing and base.
  rail(d,edge-q*.17,a+q*.047,h,far-s*.134)
  const z=far-s*.137
  const n=mid?7:3
  for(let j=0;j<=n;j++) {
    const k=j/n,x=a+(b-a)*k,u=h+(y-h)*k
    box(j===n?amber:weld,x,u+.501,z,.088,1.146,.099)
  }
  t.pipe(nickel,[a,h+1.057,z],[b,y+1.057,z],.067,fine?9:5)
  if(mid)t.pipe(weld,[a,h+.604,z],[b,y+.604,z],.041,fine?8:6)
}
