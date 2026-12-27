// Coil-over with ground-flat tangential ends let into the two spring
// seats. Angles follow the actual inclined piston rather than world up.
import { type Coating,type V,add,along,cross,mul,sub,unit,tau } from '../../vessel/geometry'
import { type Yard } from './coachwork.ts'
import { at, burnish,cast,dark,gun,nickel,steel } from './machining.ts'

export function shock(a:Yard,start:V,end:V,r:number,paint:Coating,turns=7) {
  const {g,fine}=a,b=along(start,end),l=Math.hypot(...sub(end,start))
  const n=fine?16:6
  g.pipe(burnish,start,end,r*.364,n)
  g.turn(gun,start,[[.06*l,.246*r],[.07*l,.612*r],[.59*l,.612*r],[.612*l,.317*r]],n,b)
  for(const t of [.045,.841]) {
    g.band(steel,start,t*l,(t+.114)*l,r*1.2,.334*r,fine?r*.098:0,n,b)
    if(fine) {
      g.band(dark,start,(t+.02)*l,(t+.039)*l,r*1.231,r*1.066,.0005,n,b)
      g.band(nickel,start,(t+.073)*l,(t+.082)*l,r*1.214,r*1.145,0,n,b)
    }
  }
  if(!fine){
    g.turn(paint,start,[[.139*l,.892*r],[.861*l,.892*r]],7,b)
    return
  }
  g.band(cast,start,.59*l,.634*l,r*.691,.343*r,.0014,n,b)
  const lead=.714*l/(turns*tau),wire=Math.min(.179*r,.36*tau*lead)
  const count=turns*18
  for(let i=0;i<=count;i++){
    const f=tau*turns*i/count,c=Math.cos(f),s=Math.sin(f)
    const center=at(start,b,c*r,s*r,lead*f+l*.143)
    const tangent=unit(add(mul(b[0],lead),add(mul(b[1],-s*r),mul(b[2],c*r))))
    const radial=add(mul(b[1],c),mul(b[2],s)),binormal=cross(tangent,radial)
    const base=g.pos.length/3
    for(let j=0;j<7;j++){
      const t=j*tau/7,normal=add(mul(radial,Math.cos(t)),mul(binormal,Math.sin(t)))
      g.vertex(add(center,mul(normal,wire)),normal,paint)
      if(!i)continue
      const v=base+j,k=base+(j+1)%7
      g.idx.push(v-7,v,k,k,k-7,v-7)
    }
  }
}
