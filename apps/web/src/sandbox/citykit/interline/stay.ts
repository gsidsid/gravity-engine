import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { StationBox } from '../../simulation/sites'
import { yard } from '../../urban/admiralty/works'
import { hands } from './section'
import { stayForm } from './stayForm'
import { cradle } from './stayCradle'
import { mast } from './stayMast'
import { web } from './stayWeb'

/** Origin at the upper motor floor of the A1 bay. The road starts at
 * X=21, the lower apron closes at X=-34 and the first conventional
 * bearing sits at (span,rise,0). The bay has no ground bearing. */
export function stay(g:Works,theme:PortTheme,detail:number,span:number,rise:number,depth:number){
  const d=yard(g,theme,detail),f=stayForm(span,rise,depth)
  cradle(d,f)
  web(d,f)
  mast(d,f)
}

export function* stayBoxes(x:number,y:number,z:number,dx:number,dz:number,
  span:number,rise:number,depth:number):Generator<{box:StationBox}>{
  const {tail,back,top,count,level,station,lines}=stayForm(span,rise,depth)
  const section=(l:number,r:number,a:number,b:number,lo:number,hi:number,s=1):{box:StationBox}=>{
    const u=(l+r)*.5,v=(a+b)*.5*s
    return {box:[x+u*dx-v*dz,z+u*dz+v*dx,(r-l)*.5,(b-a)*.5,y+lo,hi-lo,dx,-dz]}
  }
  // Four moving trays descend below the lower sill. The front and
  // rear bearing blocks have separate bounds to preserve this pocket.
  yield section(-34,19.42,-18.83,18.83,-depth-7.36,-depth-.36)
  yield section(-34,-19.12,-15.17,15.17,-depth-1.51,-depth-.01)
  yield section(-7.31,16.71,-11.92,11.92,-depth-1.51,-depth+.69)
  for(const s of hands){
    yield section(-22.53,19.18,12.45,22.86,-depth-4.8,-depth+1.74,s)
    yield section(-23.4,19.34,16.77,22.89,-depth+.56,7.99,s)
    yield section(14.56,span,16.93,22.15,Math.min(0,rise)-13.12,Math.max(0,rise)+5.87,s)
    yield section(span-6.55,span+6.55,14.46,23,rise-14.28,top+2.31,s)
    yield section(span,tail+4.5,17.37,21.08,rise-15.38,rise-12.08,s)
  }

  for(let i=1;i<count;i++){
    const u=station(i),h=level(u)
    yield section(u-1.69,u+1.69,-20.21,20.21,h-12.07,h-7.31)
    for(const s of hands)yield section(u-1.01,u+1.01,11.4,20.1,h-11.19,h-2.36,s)
  }
  yield section(span-6.02,span+6.02,-21.42,21.42,rise-14.03,rise-9.71)
  for(const s of hands)yield section(span-4,span+4,6.58,20.18,rise-18.67,rise-4.37,s)
  for(const u of [span+.581*back,tail]){
    yield section(u-3.92,u+3.92,-21.38,21.38,rise-16.23,rise-12.06)
    for(const s of hands)yield section(u-4.46,u+4.46,14.61,23,rise-15.4,rise+8.19,s)
  }
  // Segment each stay independently, keeping the opening between wires
  // navigable. Height variation, not a fixed per-span count, controls
  // the approximation. Tapered drain boots need the wider end boxes.
  for(const {start,end,main} of lines){
    const [u,v,w]=start,a=end[0]-u,b=end[1]-v
    const n=Math.max(1,Math.ceil(Math.abs(b)/6.6))
    for(let i=0;i<n;i++){
      const r=i===0||i===n-1?(main?1.24:.85):main?.59:.397
      const l=u+a*i/n,h=v+b*i/n
      for(const s of hands)yield section(Math.min(l,l+a/n)-r,Math.max(l,l+a/n)+r,w-r,w+r,
        Math.min(h,h+b/n)-r,Math.max(h,h+b/n)+r,s)
    }
  }
}
