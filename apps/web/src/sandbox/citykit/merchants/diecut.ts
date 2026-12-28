import { cross, sub, type Coating, type V } from '../../vessel/geometry'
import type { Bench } from '../tenants/workbench'

// A convex blank in the shop's own reading plane. Fold each exposed
// return into the receiving bed. A hanging cloth needs both faces.
export function diecut(b:Bench,cap:Coating,side:Coating,front:number,back:number,
                       xy:readonly number[],both=false){
  const {at,view:[n],t}=b
  const p:V[]=[],q:V[]=[]
  let area=0
  for(let j=0;j<xy.length;j+=2){
    const x=xy[j],y=xy[j+1],k=(j+2)%xy.length
    area+=x*xy[k+1]-y*xy[k]
    p.push(at(x,y,front))
    q.push(at(x,y,back))
  }
  if(area<0){p.reverse();q.reverse()}
  t.face(p,cap,n,p.map(()=>n))
  for(let i=0;i<p.length;i++){
    const k=(i+1)%p.length
    t.face([p[i],p[k],q[k],q[i]],side,cross(sub(p[k],p[i]),n))
  }
  if(both)t.face(q.reverse(),side,[-n[0],-n[1],-n[2]])
}
