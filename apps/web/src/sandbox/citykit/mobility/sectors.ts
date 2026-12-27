// Stock bent to an arc. Profiles are measured [distance along the axle,
// distance from the axle], in metres, and include the inside return.
// Complete the radial cut faces exactly once. This is useful on formed
// mudguards, wind collars, heat radiators and actual open ring segments.
import { type Axes,type Coating,type V,add,cross,mul,sub,unit,tau } from '../../vessel/geometry'
import { type Yard } from './coachwork.ts'
import { at, type XY } from './machining.ts'

export function sector({g,fine}:Yard,m:Coating,p:V,b:Axes,
  profile:XY[],lo:number,hi:number,n:number) {
  const steps=fine?n:Math.max(3,Math.round(n*.26))
  const [ax,r,u]=b
  const area=profile.reduce((val,[x,y],i)=>{
    const [a,c]=profile[(i+1)%profile.length]
    return val+x*c-a*y
  },0)
  const stroke=area<0?profile:profile.slice().reverse()
  function ring(t:number) {
    const cos=Math.cos(t),sin=Math.sin(t)
    const radial=add(mul(r,cos),mul(u,sin))
    return {
      points:stroke.map(([x,h])=>at(p,b,cos*h,sin*h,x)),
      normals:stroke.map(([x,h],i)=>{
        const [s,k]=stroke[(i+1)%stroke.length]
        return unit(add(mul(ax,h-k),mul(radial,s-x)))
      }),
      tangent:cross(ax,radial),
    }
  }
  const cut=hi-lo<tau-.00001
  let row=ring(lo)
  if(cut)g.face(row.points,m,mul(row.tangent,-1))
  for(let j=1;j<=steps;j++){
    const next=ring(lo+(hi-lo)*j/steps)
    for(let i=0;i<stroke.length;i++) {
      const k=(i+1)%stroke.length
      const a=row.normals[i],z=next.normals[i]
      g.face([row.points[i],row.points[k],next.points[k],next.points[i]],m,
        add(a,z),[a,a,z,z])
    }
    row=next
  }
  if(cut)g.face(row.points,m,row.tangent)
}

/** Paired curves sewn together with smooth tangents and a folded return.
 * Pass rows ordered along the length. Reuse the station function on both
 * material and stitching so the seams track the actual wind-loaded fabric. */
export type SheetPoint=(across:number,along:number)=>V
export function skin(a:Yard,cloth:Coating,lining:Coating,point:SheetPoint,
  M:number,N:number,thickness:number) {
  const {g,fine}=a
  M=fine?M:Math.max(1,Math.round(M*.39))
  N=fine?N:Math.max(2,Math.round(N*.35))
  type Sample={p:V,b:V,n:V}
  const p=(i:number,j:number)=>point(Math.max(0,Math.min(M,i))/M,Math.max(0,Math.min(N,j))/N)
  function sample(i:number,j:number):Sample {
    const u=sub(p(i+1,j),p(i-1,j)),v=sub(p(i,j+1),p(i,j-1))
    const n=unit(cross(u,v)), q=p(i,j)
    return {p:q,b:sub(q,mul(n,thickness)),n}
  }
  function hem(a:Sample,b:Sample) {
    const n=cross(sub(b.p,a.p),a.n)
    g.face([a.p,a.b,b.b,b.p],lining,n)
  }
  const row=(j:number)=>Array.from({length:M+1},(_,i)=>sample(i,j))
  let prev=row(0)
  for(let j=0;j<N;j++) {
    const next=row(j+1)
    for(let i=0;i<M;i++) {
      const x=prev[i],y=prev[i+1],z=next[i+1],w=next[i]
      const ns=[x.n,y.n,z.n,w.n]
      g.face([x.p,y.p,z.p,w.p],cloth,x.n,ns)
      g.face([w.b,z.b,y.b,x.b],lining,mul(w.n,-1),ns.reverse().map(n=>mul(n,-1)))
      if(!j)hem(x,y)
      if(j+1===N)hem(z,w)
      if(!i)hem(w,x)
      if(i+1===M)hem(y,z)
    }
    prev=next
  }
}
