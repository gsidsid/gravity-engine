import type { V } from '../../../vessel/geometry'
import type { Car } from '../../../urban/fleet/schedule'
import { type Landing, blend } from '../motor/pressingDie'
import { coupeRails } from './coupePlan'

// Main die drawing. The upright section is measured to the tangent at
// the outside of the shoulder, not to the largest point of the roll.
// Stations: Z, half-width, shoulder Y, rail X, rail Y, lower door draw.
export const frontZ=2.047, backZ=-2.059, spring=.343, archRadius=.404
const rear=coupeRails[0],front=coupeRails[3]
const shape:Landing[]=[
  [backZ,.879,.917,.691,.908,.009],
  [-1.952,.899,.932,.703,.923,.006],
  [rear[0],.931,.94,rear[2],rear[1],.002],
  [-1.481,.932,.925,.75,.917,.004],
  [-1.11,.923,.878,.769,.858,.01],
  [-.888,.901,.848,.777,.827,.017],
  [-.665,.892,.826,.78,.814,.018],
  [-.281,.89,.819,.778,.791,.018],
  [.278,.89,.817,.762,.788,.018],
  [.709,.891,.815,.757,.786,.017],
  [front[0],.902,.818,front[2],front[1],.008],
  [1.468,.918,.825,.678,.773,.004],
  [1.705,.912,.793,.642,.758,.006],
  [1.892,.884,.744,.596,.719,.009],
  [frontZ,.838,.691,.537,.679,.012],
]

export const lerp=(a:number,c:number,t:number)=>a+(c-a)*t
export function ease(u:number){
  const t=Math.max(0,Math.min(1,u))
  return t*t*(3-2*t)
}
export function atZ(z:number):Landing{
  let i=0
  while(i+2<shape.length&&shape[i+1][0]<z)i++
  const h=shape[i][0],u=(z-h)/(shape[i+1][0]-h)
  const r=blend(shape,i,u)
  // Opening flange and glass agree to the last station, including
  // between the two short quarterlights. The die rolls over this edge.
  if(z>=rear[0]&&z<=front[0]){
    let j=0
    while(j<2&&coupeRails[j+1][0]<z)j++
    const a=coupeRails[j],b=coupeRails[j+1]
    const k=(z-a[0])/(b[0]-a[0])
    r[3]=lerp(a[2],b[2],k)
    r[4]=lerp(a[1],b[1],k)
  }
  return r
}

// The central stamp has two level returns. Neither follows the crown
// of the wheel arches. Feather only the last span of the tool into
// the original upper wing and wheel flange.
export const fluteLand=(z:number)=>ease((z+1.034)/.334)*ease((.994-z)/.236)
export const tangent=(p:Landing)=>p[2]-.047
export function sectionX(p:Landing,y:number){
  const t=(y-spring)/(tangent(p)-spring),u=1-t
  const flute=ease((t-.16)/.42)*(1-ease((t-.56)/.39))
  return p[1]-.024*u*u-.008*u-p[5]*(u+.52*flute)
}
export function lowerX(p:Landing,y:number){
  const k=(spring-y)/(spring-.143)
  return sectionX(p,spring)-.021*k*k+.009*k
}

export function footing(p:Landing,y:number,q:number):V{
  return [q*(y<spring?lowerX(p,y):sectionX(p,y)),y,p[0]]
}

// The template left by both wheel cutouts includes horizontal points
// at the rail and screen joints. Shorten the span at a joint instead of
// adding a second sample a fraction of a millimetre from the first.
export function stations(b:Car){
  const a:number[]=[]
  const n=b.fine?34:b.mid?22:12
  for(const z of b.axles){
    for(let i=0;i<=n;i++){
      const t=i/n
      a.push(z-archRadius*Math.cos(t*Math.PI))
    }
  }
  for(const z of [backZ,-1.963,frontZ,1.942,...coupeRails.map(c=>c[0])])a.push(z)
  if(b.mid)a.push(-2.012,-1.924,1.915,2.003)
  // The low mesh otherwise joins the axle return directly to the
  // centre door, skipping the trough and rolling the shoulder upward.
  // Carry that transition even when the narrow door seal drops away.
  else a.push(-2.012,-.888,-.768)
  if(b.fine)a.push(-2.038,-1.991,1.968,2.026)
  const count=b.fine?21:b.mid?11:5
  for(let i=1;i<count;i++){
    const z=lerp(b.axles[0]+archRadius,b.axles[1]-archRadius,i/count)
    if(coupeRails.every(c=>Math.abs(z-c[0])>.024))a.push(z)
  }
  a.sort((a,b)=>a-b)
  return a
}

export function rolled(p:Landing,q:number,u:number):V{
  const [z,w,h,s,d]=p
  // Two short curvature transitions join a diagonal return to a
  // broad, gently crowned pressing. Do not dome the entire fender.
  const a=ease(u/.393),tail=ease((u-.324)/.676)
  const span=w-s,k=Math.min(.036,span*.41)
  // Carry the light across the long rear wing in one tangent curve.
  // The quadratic leaves the side vertically and lies horizontal on
  // the shoulder before the land drops to the exact glass flange.
  const wing=ease((-z-.691)/.517),t=Math.min(1,u/.42)
  const x=w-k*lerp(ease((u-.036)/.382),t*t,wing)-(span-k)*tail
  const y=tangent(p)+(h-tangent(p))*lerp(a,t*(2-t),wing)+(d-h)*tail
  return [q*x,y,z]
}

export const shoulderCuts=(b:Car)=>b.fine?[.132,.265,.42,.619,.823,1]:
  b.mid?[.218,.426,.71,1]:[.19,.42,1]

// Both sides of the spring parting use the same two die datums. The
// lower land rolls just 3 mm into the door, with a single shallow
// draw up to the crease. A deep step here reads as a hooked shut line
// behind the window even with an exactly vertical hinge in side view.
export const sillCrown=.8595, toe=.8565

export function sideRow(b:Car,p:Landing,q:number,lo:number){
  const f=b.fine?[0,.18,.327,.494,.659,.814,.928,1]:b.mid?[0,.357,.59,.839,1]:[0,.525,1]
  // A nearly vertical lower door turns out to a tight ridge before
  // the thumb recess. The narrow upward-facing land reflects the sky,
  // then blends back under the lock. Measure from the road, not the
  // window sill, so the highlight stays straight across the door gap.
  const form=b.fine?
    [[spring,toe],[.394,.8585],[.539,.874],[.589,.885],[.601,.887],[.619,.881],[.677,.8785]]:
    b.mid?[[spring,toe],[.531,.873],[.6,.887],[.629,.88]]:[[spring,toe],[.599,.887]]
  const weight=fluteLand(p[0])
  const skin=f.map((t,i)=>{
    const y=lerp(lo,tangent(p),t)
    const x=footing(p,y,q)
    if(!weight||i>=form.length)return x
    const [datum,land]=form[i]
    x[0]=lerp(x[0],q*(land+.47*(p[1]-.89)),weight)
    x[1]=lerp(x[1],datum,weight)
    return x
  })
  const c=shoulderCuts(b)
  return [...skin,...c.map(u=>rolled(p,q,u))]
}
