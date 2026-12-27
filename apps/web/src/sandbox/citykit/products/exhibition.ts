import type { PortTheme } from '../../berths/reserve'
import type { Batch } from '../../urban/media/optics'
import type { Projector } from '../projectors/survey'
import { Works } from '../../port/kit'
import { type Coating, type Shell, type V, cross, sub, unit } from '../../vessel/geometry'
import { campaignType } from '../companies/campaign'

// Full cylinder diameter = 1000 drawing units. Height has its own scale.
// Only this adapter translates to chart metres and the optical buffers.
// Use inverse transpose for the normals of the surveyed, non-square sites.
export const exposure=(rgb:number,power:number):Coating=>[rgb,power,64]
export const tone=(a:number,b:number,t:number)=>{
  const ch=(s:number)=>Math.round(((a>>>s)&255)*(1-t)+((b>>>s)&255)*t)
  return (ch(16)<<16)|(ch(8)<<8)|ch(0)
}
export const polar=(r:number,y:number,a:number):V=>[Math.sin(a)*r,y,Math.cos(a)*r]
export const route={
  static:0, source:1, type:2, outer:3, inner:4, filament:5,
  casing:6, crown:7, throat:8, rotor:9, optic:10, spectrum:11, lens:12, trace:13,
}

type Sample={p:V,rgb:number,weight:number}

export function exhibition(site:Projector,theme:PortTheme,body:Batch,wire:Batch){
  const {x,y,z,c,s,width,height}=site
  const a=width*.001,b=height*.001
  function vertex(dst:Batch,p:V,v:V,group:number,weight:number,rgb:number,normal?:V){
    dst.p.push(x+a*(p[0]*c+p[2]*s),y+b*p[1],z+a*(p[2]*c-p[0]*s))
    dst.uv.push(v[0]*c+v[2]*s,v[1],v[2]*c-v[0]*s)
    if(normal)dst.axis.push(normal[0],normal[1],normal[2])
    else dst.axis.push(x,y,z)
    dst.spec.push(weight,group,rgb,height)
  }
  function line(group:number,rgb:number,weight:number,points:V[],normal?:V){
    const n=points.length
    for(let j=0;j<n;j++){
      const [u,v,w]=sub(points[Math.min(j+1,n-1)],points[Math.max(j-1,0)])
      const tangent:V=[u*a,v*b,w*a]
      const i=wire.p.length/3
      for(const k of [-1,1])vertex(wire,points[j],tangent,group,k*weight*a,rgb,normal)
      if(j)wire.index.push(i-2,i-1,i,i,i-1,i+1)
    }
  }
  function skin(group:number,draw:(shell:Shell)=>void){
    const t=new Works().g
    draw(t)
    const {pos,norm,tint,finish}=t.content(),start=body.p.length/3
    for(let k=0;k<pos.length;k+=3){
      const i=k/3,j=4*i
      const rgb=(Math.round(255*tint[j])<<16)|(Math.round(255*tint[j+1])<<8)|Math.round(255*tint[j+2])
      const n=unit([norm[k]/a,norm[k+1]/b,norm[k+2]/a])
      vertex(body,[pos[k],pos[k+1],pos[k+2]],n,group,finish[2*i],rgb)
    }
    for(const i of t.idx)body.index.push(start+i)
  }
  function film(group:number,U:number,V:number,at:(u:number,v:number)=>Sample){
    const grid:Sample[]=[]
    const base=body.p.length/3,stride=U+1
    for(let j=0;j<=V;j++)for(let i=0;i<=U;i++)grid.push(at(i/U,j/V))
    for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
      const k=j*stride+i
      const du=sub(grid[k+(i<U?1:0)].p,grid[k-(i>0?1:0)].p)
      const dv=sub(grid[k+(j<V?stride:0)].p,grid[k-(j>0?stride:0)].p)
      const q=cross(du,dv)
      const {p,weight,rgb}=grid[k]
      vertex(body,p,unit([q[0]/a,q[1]/b,q[2]/a]),group,weight,rgb)
    }
    // Tight folds can reverse curvature within a single sampling cell. Split
    // the crease at a tangent discontinuity, retaining the ordered surface
    // and per-vertex interpolation elsewhere on the smooth membrane.
    function triangle(i:number,j:number,k:number){
      const r=grid[i].p
      const q=cross(sub(grid[k].p,r),sub(grid[j].p,r))
      const n=unit([q[0]/a,q[1]/b,q[2]/a])
      const nx=n[0]*c+n[2]*s,nz=n[2]*c-n[0]*s
      for(const t of [i,j,k]){
        const v=base+t,h=3*v
        if(body.uv[h]*nx+body.uv[h+1]*n[1]+body.uv[h+2]*nz>.066)body.index.push(v)
        else {
          const cell=grid[t]
          body.index.push(body.p.length/3)
          vertex(body,cell.p,n,group,cell.weight,cell.rgb)
        }
      }
    }
    for(let j=1;j<=V;j++)for(let i=1;i<=U;i++){
      const m=j*stride+i
      triangle(m-stride-1,m-1,m)
      triangle(m,m-stride,m-stride-1)
    }
  }
  // Share the exact intersections between adjacent print bands. A half
  // turn at grazing incidence serves the opposite approach from the same
  // indexed lettering. The subject can move clear of this baseline.
  function title(id:0|1|2){
    const scale=id===0?1.12:1.06
    const z0=id===0?106:119
    const points=new Map<string,number>()
    function index(x:number,y:number,rgb:number){
      const key=rgb+' '+x+' '+y
      const previous=points.get(key)
      if(previous!==undefined)return previous
      const i=body.p.length/3
      vertex(body,[x*scale,41+y*a/b*scale,z0],[0,0,1],route.type,1.06,rgb)
      points.set(key,i)
      return i
    }
    campaignType(id,(u,v,w,rgb)=>{
      const det=(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0])
      if(Math.abs(det)<1e-8)return
      const i=index(u[0],u[1],rgb),j=index(v[0],v[1],rgb),k=index(w[0],w[1],rgb)
      if(det>0)body.index.push(i,k,j)
      else body.index.push(i,j,k)
    })
  }

  // Each ray starts at a real emitter. Secondary lens positions are in
  // metres relative to the main aperture, even on a smaller installation.
  function feed(rgb:number,hot:number,reach:number,level:number){
    const radius=.42*site.aperture/a
    const limit=Math.min(6,Math.max(1.3,radius*.048))
    const heads=site.heads?.length?site.heads:[[0,0,0]]
    for(let i=0;i<heads.length;i++){
      const [u,v,w]=heads[i],source:V=[u/a,v/b,w/a]
      const az=Math.abs(u)+Math.abs(w)>.02?Math.atan2(u,w):i*2.4
      const target=polar(reach,level,az)
      line(route.source,rgb,limit*.72,[source,target])
      line(route.source,hot,limit*2.9,[source,target])
    }
    for(let i=0;i<8;i++){
      const angle=(i+.5)*Math.PI*.25
      const source=polar(radius,0,angle),end=polar(reach,level,angle)
      line(route.source,i%2?hot:rgb,limit*.69,[source,end])
      const t=(u:number,v:number):V=>polar(radius+(reach-radius)*v,level*v,angle+.125*u*(1-.77*v))
      film(route.source,1,3,(u,v)=>({p:t(2*u-1,v),weight:.083*(1-.84*v),rgb}))
    }
  }
  return {site,theme,line,skin,film,title,feed}
}
export type Exhibition=ReturnType<typeof exhibition>
