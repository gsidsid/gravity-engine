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
  [backZ,.875,.879,.691,.874,.013],
  [-1.952,.886,.915,.703,.905,.006],
  [rear[0],.927,.95,rear[2],rear[1],.002],
  [-1.481,.932,.946,.75,.917,.004],
  [-1.11,.909,.883,.769,.858,.019],
  [-.788,.879,.815,.778,.814,.048],
  [-.281,.85,.782,.778,.791,.054],
  [.278,.844,.775,.762,.788,.043],
  [.709,.858,.784,.757,.786,.03],
  [front[0],.891,.812,front[2],front[1],.008],
  [1.468,.912,.826,.678,.763,.004],
  [1.705,.906,.798,.642,.721,.006],
  [1.892,.873,.766,.596,.682,.009],
  [frontZ,.832,.717,.537,.658,.012],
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

// Below the shoulder a broad convex door folds inward under a shallow
// supporting flute. Both die radii continue into the rear wing and fade
// at the arch. Keeping the function independent of mesh sampling avoids
// stretching the reflections where the sheet runs up over the tyres.
export const tangent=(p:Landing)=>p[2]-.062
export function sectionX(p:Landing,y:number){
  const t=(y-spring)/(tangent(p)-spring),u=1-t
  const f=1.035-(.18+.82*ease((t-.045)/.86))
  return p[1]-.019*u*u-.006*u-p[5]*(f+.336*Math.sin(t*Math.PI*1.83+.331))
}
export function lowerX(p:Landing,y:number){
  const k=(spring-y)/(spring-.143)
  return sectionX(p,spring)-(.041-.64*p[5])*k*k+.011*k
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
  // Vary the radius of the rolled shoulder with the load over each
  // wheel. The inside control pair turns it down to the glazing bed.
  const v=1-u
  const k=.024+.019*ease((w-.851)/.064)
  const x=v*v*v*w+3*v*v*u*(w+.004)+3*v*u*u*(w-k)+u*u*u*s
  const y=v*v*v*tangent(p)+3*v*v*u*(h+.011)+3*v*u*u*(h+.005)+u*u*u*d
  return [q*x,y,z]
}

export function sideRow(b:Car,p:Landing,q:number,lo:number){
  const f=b.fine?[0,.18,.327,.494,.659,.814,.928,1]:b.mid?[0,.357,.59,.839,1]:[0,.525,1]
  const c=b.fine?[.132,.265,.42,.619,.823,1]:b.mid?[.218,.426,.71,1]:[.361,1]
  return [...f.map(t=>footing(p,lerp(lo,tangent(p),t),q)),...c.map(u=>rolled(p,q,u))]
}
