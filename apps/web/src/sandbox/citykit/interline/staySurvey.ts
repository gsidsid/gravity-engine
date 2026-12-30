import type { PortTheme } from '../../berths/reserve'
import type { StationBox } from '../../simulation/sites'
import type { V } from '../../vessel/geometry'

const hands=[-1,1] as const

export function stayForm(span:number,rise:number,depth:number){
  const back=Math.min(150,.46*span),tail=span+back
  const height=Math.max(43,.306*span+19),top=rise+height
  const count=Math.max(4,Math.round((span-15)/14.63))
  const level=(x:number)=>rise*Math.max(0,Math.min(1,(x-21)/(span-21)))
  const station=(i:number)=>15+(span-15)*i/count
  const fans=[-19.32,15]
  const pickets=Math.max(1,Math.floor((span-15)/46))
  for(let i=1;i<=pickets;i++)fans.push(station(Math.round(i*count/(pickets+1))))
  const lines:{start:V,end:V,main:boolean}[]=[]
  // Elevation on the tower increases toward the outermost shoe.
  // The two backstays land on separate transverse clamps. Their
  // fixed deck elevation allows a sliding road seat on either grade.
  for(const [i,x] of fans.entries()){
    lines.push({start:[x,level(x)+4.267,19.719],end:[span-4.239,
      top-5.77-(height*.486)*i/(fans.length-1),19.719],main:i<2})
  }
  lines.push({start:[tail,6.814+rise,19.923],end:[span+4.239,top-7.627,19.923],main:true})
  lines.push({start:[span+back*.581,6.127+rise,19.313],
    end:[span+4.239,top-height*.391,19.313],main:false})
  return {span,rise,depth,back,tail,height,top,count,level,station,lines}
}
export type StayForm=ReturnType<typeof stayForm>

export function* stayBoxes(x:number,y:number,z:number,dx:number,dz:number,
  span:number,rise:number,depth:number,theme:PortTheme='alpine'):Generator<{box:StationBox}>{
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
    yield section(-33.82,-19.61,13.81,15.51,-depth-1.29,-depth+.67,s)
    yield section(-22.53,19.18,12.45,22.86,-depth-4.8,-depth+1.74,s)
    yield section(-23.4,19.34,16.77,22.89,-depth+.56,7.99,s)
    if(theme!=='alpine')continue
    yield section(14.56,span,16.93,22.15,Math.min(0,rise)-13.12,Math.max(0,rise)+5.87,s)
    yield section(span-6.55,span+6.55,14.46,23,rise-14.28,top+2.31,s)
    yield section(span,tail+4.5,17.37,21.08,rise-15.38,rise-12.08,s)
  }

  if(theme!=='alpine'){
    // No diagonal cable volume in either industrial cantilever. The
    // ice gallery has a true overhead crossing, with 22 m clear below.
    const cold=theme==='ice',bottom=cold?-16:-35
    const hi=Math.max(0,rise),lo=Math.min(0,rise)
    for(const s of hands){
      yield section(13,span+5.6,16.13,22.99,lo+bottom,hi+(cold?33:9.1),s)
      yield section(14,span+5.6,14.37,16.32,lo-13.12,hi+5.9,s)
    }
    if(cold){
      yield section(21.04,span+4.8,-18.2,18.2,hi+23.41,hi+33)
      yield section(span-7,span+8,-22.97,22.97,rise-16.58,rise-7.03)
    }else{
      for(const s of hands)
        yield section(span-4.34,tail+3.96,16.19,22.99,rise-35,rise+10.28,s)
      for(const x of [span,tail])yield section(x-4.26,x+4.26,-22.74,22.74,rise-16.54,rise-5.68)
    }
    for(let i=1;i<count;i++){
      const u=station(i),h=level(u)
      yield section(u-2.17,u+2.17,-21.43,21.43,h-13.57,h-6.9)
    }
    return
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
