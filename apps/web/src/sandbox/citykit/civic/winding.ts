// Spiral stair fabrication. The station is measured in risers. Keep the
// thread and axial feed continuous at post saddles and change of section.
import { type Axes,type V,type Coating,add,mul,unit,cross,sub,tau,Y } from '../../vessel/geometry'
import { type Job,radial } from './fabrication.ts'
import { tint } from './joinery.ts'

export const steps=20,high=3.238,rise=high/steps
export const phase=.151,pitch=tau/steps,zero:V=[0,0,0]
export const angle=(i:number)=>phase+pitch*i
export const ray=(i:number,r:number,y:number)=>radial(angle(i),r,y)
export const point=(i:number,r:number,h:number)=>ray(i,r,h+i*rise)
export const outside=(i:number):Axes=>[radial(angle(i)),radial(angle(i)+Math.PI/2),Y]

/** A true helix, with a circular cross section perpendicular to the slope.
 * Handles, rope, heater coils and rolled returns use the same gauge. */
export function spiral(job:Job,stock:Coating,r:number,h:number,from:number,to:number,gauge:number) {
  const {g,fine}=job
  const around=fine?(gauge>.023?10:7):5
  const N=Math.ceil((to-from)*(fine?5:2)),section:V[]=[]
  const left:V[]=[]
  const end:V[]=[]
  for(let j=0;j<=N;j++) {
    const i=from+(to-from)*j/N
    const p=point(i,r,h)
    const [,t]=outside(i),across=radial(angle(i))
    const tangent=unit(add(mul(t,r*pitch),mul(Y,rise)))
    const pole=cross(tangent,across)
    const start=g.pos.length/3
    for(let k=0;k<around;k++){
      const x=tau*k/around
      const normal=add(mul(across,Math.cos(x)),mul(pole,Math.sin(x)))
      const v=add(p,mul(normal,gauge))
      g.vertex(v,normal,stock)
      if(j===0)left.push(v)
      if(j===N)end.push(v)
      if(j){
        const m=start+k,z=start+(k+1)%around
        g.idx.push(m-around,m,z,z,z-around,m-around)
      }
    }
    if(!j||j===N)section.push(mul(tangent,j?1:-1))
  }
  g.face(left,stock,section[0])
  g.face(end,stock,section[1])
}

type Web=[radius:number,height:number,trim?:Coating]
/** Rolled flat with optional lip material. Every vertical cross section
 * is an identical r,y profile; winding follows the true helical normal. */
export function ribbon(job:Job,stock:Coating,from:number,to:number,shape:Web[]) {
  const {g,fine}=job,N=Math.ceil((to-from)*(fine?6:3))
  const row=(i:number)=>{
    const q=shape.map(([r,h])=>point(i,r,h))
    const [,t]=outside(i)
    const basis=shape.map(([r],k)=>{
      const d=sub(q[(k+1)%q.length],q[k])
      const sense=(j:number)=>unit(cross(add(mul(t,j*pitch),mul(Y,rise)),d))
      return [sense(r),sense(shape[(k+1)%shape.length][0])]
    })
    return {q,basis,t}
  }
  let a=row(from)
  const rim=tint(stock,.83)
  g.face(a.q,rim,mul(a.t,-1))
  for(let j=1;j<=N;j++) {
    const b=row(from+(to-from)*j/N)
    for(let k=0;k<a.q.length;k++){
      const l=(k+1)%a.q.length
      const ns=[a.basis[k][0],a.basis[k][1],b.basis[k][1],b.basis[k][0]]
      g.face([a.q[k],a.q[l],b.q[l],b.q[k]],shape[k][2]??stock,add(ns[0],ns[2]),ns)
    }
    a=b
  }
  g.face(a.q,rim,a.t)
}
