import { type V, type Coating, add, mul, unit, cross, sub, X, Y, Z, tau, dot } from '../../vessel/geometry'
import { type Job } from './fabrication.ts'
import { tint } from './joinery.ts'

// Measured seam stations in the upholstery pattern: axial position,
// half-width, half-loft and offset normal to the pad.
type Rib=[number,number,number,number]

function sample(pattern:Rib[],u:number,k:number) {
  const step=Math.min(pattern.length-2,Math.max(0,Math.floor(u)))
  const a=pattern[Math.max(step-1,0)][k],b=pattern[step][k]
  const c=pattern[step+1][k],d=pattern[Math.min(step+2,pattern.length-1)][k]
  const t=u-step
  // Preserve monotonic axial travel through the two shallow end returns.
  if(k===0)return b+(c-b)*t
  const slope=(a:number,b:number)=>a*b<=0?0:2*a*b/(a+b)
  return b+(c-b)*t*t*(3-2*t)+slope(b-a,c-b)*t*(1-t)**2-slope(c-b,d-c)*t*t*(1-t)
}

// Actual, gently compressed volume. A pinched return below each broad
// face catches grazing light at the two staked seams, instead of painting
// a loose line above a faceted seat.
export function cushion(job:Job,finish:Coating,at:V,pattern:Rib[],back:boolean) {
  const {g,fine}=job
  const axis=back?Y:Z,normal=back?Z:Y
  const point=(u:number,a:number)=>{
    const signed=(f:number)=>Math.sign(f)*Math.abs(f)**.579
    const f=signed(Math.cos(a)),depth=signed(Math.sin(a))
    const x=f*sample(pattern,u,1)
    const seam=Math.max(0,Math.min(1,u,pattern.length-1-u))*Math.max(0,depth)*.009*Math.exp(-((Math.abs(f)-.747)**2)/.0016)
    const loft=depth*sample(pattern,u,2)-seam
    return add(at,add(mul(X,x),add(mul(axis,sample(pattern,u,0)),mul(normal,sample(pattern,u,3)+loft))))
  }
  const n=fine?26:12,steps=(pattern.length-1)*(fine?3:1)
  const ring=(i:number)=>{
    const u=(pattern.length-1)*i/steps
    return Array.from({length:n},(_,j)=>{
      const t=tau*j/n
      const out=add(mul(X,Math.cos(t)),mul(normal,Math.sin(t)))
      const axial=sub(point(u+.005,t),point(u-.005,t))
      const lateral=sub(point(u,t+.009),point(u,t-.009))
      const direction=unit(cross(axial,lateral))
      return {p:point(u,t),n:dot(direction,out)>0?direction:mul(direction,-1)}
    })
  }
  const close=(row:ReturnType<typeof ring>,side:number)=>{
    const centre=mul(add(row[0].p,row[n/2].p),.5)
    for(let j=0;j<n;j++)g.face([centre,row[j].p,row[(j+1)%n].p],finish,mul(axis,side))
  }
  let prev=ring(0)
  close(prev,-1)
  const edge=tint(finish,.81)
  for(let i=1;i<=steps;i++) {
    const next=ring(i)
    for(let j=0;j<n;j++) {
      const k=(j+1)%n
      const corners=[prev[j],prev[k],next[k],next[j]]
      const facing=add(add(prev[j].n,prev[k].n),add(next[j].n,next[k].n))
      const seam=fine&&(j===3||j===9)
      g.face(corners.map(v=>v.p),seam?edge:finish,facing,corners.map(v=>v.n))
    }
    prev=next
  }
  close(prev,1)
}
