import type { V } from '../../vessel/geometry'

// The three supplies are spent heating air, a lined flue and industrial
// discharge. Coordinates are metric *after* the local shop transformations
// and *before* instance placement or visibility baking.
export type Supply=0|1|2
export type Outlet=[x:number,y:number,z:number,radius:number,source:Supply]
export type Air={
  cloud:number
  precipitation:number
  visibility_m:number
  humidity?:number
  temperature:number
}

// The weather and finish decorators present several views of a shell but
// share the same vertex array. Using that identity also makes Works.clear()
// a hard boundary. No optical records or marker vertices are manufactured.
const tables=new WeakMap<object,Outlet[]>()
export function outlet(positions:object,point:V,radius:number,source:Supply){
  if(radius<.145)return
  let ports=tables.get(positions)
  if(!ports)tables.set(positions,ports=[])
  ports.push([point[0],point[1],point[2],radius,source])
}

// A flue below a skybridge or tenant sign can be heated without having
// a clear discharge. Check the whole bore once after those later draws,
// in metric model space. The sweep uses the projected triangle interior
// and all three edges, including a vertical plate seen end-on from above.
function closeEdge(x:number,z:number,a:number,b:number,rr:number){
  const dx=a-x,dz=b-z
  const t=Math.max(0,Math.min(1,-(x*dx+z*dz)/(dx*dx+dz*dz||1)))
  return (x+t*dx)**2+(z+t*dz)**2<rr
}
function clearBore(p:number[],idx:number[],[x,y,z,r]:Outlet){
  const level=y+.064,rr=r*r
  for(let n=0;n<idx.length;n+=3){
    const i=3*idx[n],j=3*idx[n+1],k=3*idx[n+2]
    if(p[i+1]<=level&&p[j+1]<=level&&p[k+1]<=level)continue
    const a=p[i]-x,b=p[j]-x,c=p[k]-x
    if(Math.min(a,b,c)>r||Math.max(a,b,c)<-r)continue
    const u=p[i+2]-z,v=p[j+2]-z,w=p[k+2]-z
    if(Math.min(u,v,w)>r||Math.max(u,v,w)<-r)continue
    const ab=a*v-u*b,bc=b*w-v*c,ca=c*u-w*a
    if((ab>0&&bc>0&&ca>0)||(ab<0&&bc<0&&ca<0)||
      closeEdge(a,u,b,v,rr)||closeEdge(b,v,c,w,rr)||closeEdge(c,w,a,u,rr))return false
  }
  return true
}

// Small tuples travel with both the worker order and direct installation.
// An unrelated prepared shape keeps its original set of properties.
export function terminals(positions:number[],idx:number[]):{outlets?:Outlet[]}|undefined{
  const probes=tables.get(positions)
  if(!probes)return
  tables.delete(positions)
  const outlets=probes.filter(p=>clearBore(positions,idx,p))
  if(outlets.length)return {outlets}
}
