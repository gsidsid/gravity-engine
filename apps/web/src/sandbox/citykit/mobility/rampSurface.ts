import type { V } from '../../vessel/geometry'
import type { Arm, Gate } from './interlock'
import { coursePoint, courses, seamCuts, toe } from './interlockDeck.ts'
import { shoulder } from './interlock.ts'
import { halfWidth } from '../orbits/grade.ts'
import type { Ring } from './rampRing'

type Vertex=[x:number,z:number]
function triangle(a:V,b:V,c:V){
  const [x,y,z]=a,u=b[0]-x,v=b[2]-z,h=c[0]-x,k=c[2]-z
  const det=u*k-v*h
  function height(dx:number,dz:number){
    const s=((dx-x)*k-(dz-z)*h)/det,t=((dz-z)*u-(dx-x)*v)/det
    if(s>=-1e-6&&t>=-1e-6&&s+t<=1.000001)return y+s*(b[1]-y)+t*(c[1]-y)
  }
  return {height,a:Math.min(x,b[0],c[0]),b:Math.max(x,b[0],c[0]),
    l:Math.min(z,b[2],c[2]),r:Math.max(z,b[2],c[2])}
}

export function local(g:Gate,x:number,z:number):Vertex{
  return [(x-g.x)*g.dx+(z-g.z)*g.dz,(z-g.z)*g.dx-(x-g.x)*g.dz]
}
export function axis(g:Gate,x:number,z:number):Vertex{
  return [x*g.dx-z*g.dz,z*g.dx+x*g.dz]
}

// Cache the same diagonal cuts used by interlockPaving, with the
// abutting belt's transverse cuts in one common XZ frame. This sampler
// is constructed just for a turn and never rebuilt on a frame update.
export function pavement(ring:Ring,arm:Arm){
  const g=ring.gate
  const grid=new Map<number,ReturnType<typeof triangle>[]>()
  const cell=(x:number,z:number)=>Math.floor(x/8)*257+Math.floor(z/8)
  function quad(a:V,b:V,c:V,d:V){
    for(const t of [triangle(a,b,c),triangle(a,c,d)]){
      for(let i=Math.floor(t.a/8);i<=Math.floor(t.b/8);i++){
        for(let j=Math.floor(t.l/8);j<=Math.floor(t.r/8);j++){
          const key=i*257+j,items=grid.get(key)
          if(items)items.push(t)
          else grid.set(key,[t])
        }
      }
    }
  }
  const rows=courses(arm)
  const half=[0,.079,.246,7.116,7.284,toe,12.54,12.74,shoulder]
  for(const c of [4.5,9.9])for(const v of [-.867,.867])half.push(c+v-.237,c+v+.237)
  const cuts=half.flatMap(q=>[-q,q]).concat(seamCuts(arm)).sort((a,b)=>a-b)
  for(let i=1;i<rows.length;i++)for(let j=1;j<cuts.length;j++){
    const l=cuts[j-1],r=cuts[j]
    if(r-l<1e-6)continue
    const p=rows[i-1],q=rows[i]
    quad(coursePoint(arm,p,l),coursePoint(arm,q,l),coursePoint(arm,q,r),coursePoint(arm,p,r))
  }
  for(const {a,b} of ring.near){
    const cut=(v:typeof a,f:number):V=>{
      const [x,z]=local(g,v.x-Math.sin(v.tangent)*f,v.z+Math.cos(v.tangent)*f)
      return [x,v.y-g.y,z]
    }
    quad(cut(a,-halfWidth),cut(b,-halfWidth),cut(b,halfWidth),cut(a,halfWidth))
  }
  return function at(x:number,z:number){
    if(x*arm.s>=94&&Math.abs(z)<=shoulder)return 0
    const bin=grid.get(cell(x,z))
    if(bin)for(const t of bin){
      if(x<t.a-1e-6||x>t.b+1e-6||z<t.l-1e-6||z>t.r+1e-6)continue
      const y=t.height(x,z)
      if(y!==undefined)return y
    }
    return NaN
  }
}
export type Pavement=ReturnType<typeof pavement>
