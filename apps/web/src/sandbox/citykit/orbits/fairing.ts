import type { Works } from '../../port/kit'
import type { Mark } from './alignment'
import { type V, type Coating, along, cross, dot, mul, sub, unit, Y } from '../../vessel/geometry'
import { elevation, type Grade } from './grade'

// A chord remains the authority for surveyed width, tyre support and
// stationing. Both edge tangents must still meet the next chord exactly.
// Blending over a whole 104 m chord at R948 would put its rail more than
// a metre off the structure. Compress the Hermite lift inside the spare
// 90 mm of measured edge cover. Its first derivative at a seat is one.
export const edgeTravel=.078
type Knot={ f:number,shift:number,bank:number }
type Band=(left:number,right:number)=>void

export function fairing(g:Works,a:Mark,b:Mark,origin:V,road:Grade,lod:number,locked:boolean) {
  const x=a.dx,z=a.dz,length=a.length
  const s0=Math.sin(a.tangent),c0=Math.cos(a.tangent)
  const s1=Math.sin(b.tangent),c1=Math.cos(b.tangent)
  const ds=s1-s0,dc=c1-c0
  const du=-x*ds+z*dc, dw=z*ds+x*dc
  const first=(x*s0-z*c0)/Math.max(.25,x*c0+z*s0)
  const last=(x*s1-z*c1)/Math.max(.25,x*c1+z*s1)
  const skew=Math.max(Math.abs(first),Math.abs(last))>.00004
  const turn=!locked && length>.4 && skew
  const along=(f:number):Knot=>{
    const row=f*(1-f),peak=first-(first+last)*f
    const shift=row*length*peak,bank=row*(du*peak+dw*(2*f-1))
    // One multiplier across the whole section keeps the transverse
    // cut a line, even at an inflection or a changing carriage width.
    const scale=edgeTravel/Math.hypot(edgeTravel,Math.abs(shift)+6.5*Math.abs(bank))
    return {f,shift:shift*scale,bank:bank*scale}
  }
  const root:Knot={f:0,shift:0,bank:0},tip:Knot={f:1,shift:0,bank:0}
  const rows=[root]
  const error=(p:Knot,q:Knot,r:Knot,k:number)=>
    Math.abs(p.shift+(q.shift-p.shift)*k-r.shift)+6.5*Math.abs(p.bank+(q.bank-p.bank)*k-r.bank)
  const split=(p:Knot,q:Knot,level:number)=>{
    // Quarter samples catch a reverse alignment with zero mid-chord
    // departure. Long straight members get no additional drawing.
    const m=along((p.f+q.f)*.5)
    const tolerance=lod?.004:.034
    const arc=(q.f-p.f)*length,drift=(q.shift-p.shift)/arc
    const joint=lod&&((p.f===0&&Math.abs(drift-first)>.0055)||
      (q.f===1&&Math.abs(drift-last)>.0055))
    if(level<(lod?9:2) && arc>.32 &&
      (joint || error(p,q,m,.5)>tolerance ||
       error(p,q,along(.75*p.f+.25*q.f),.25)>tolerance ||
       error(p,q,along(.25*p.f+.75*q.f),.75)>tolerance)){
      split(p,m,level+1)
      split(m,q,level+1)
    }else rows.push(q)
  }
  if(turn)split(root,tip,0)
  else rows.push(tip)

  const basis=(f:number):V=>{
    if(f===0)return [c0,0,s0]
    if(f===1)return [c1,0,s1]
    if(!turn)return [x,0,z]
    const u=Math.max(0,f-.00001),v=Math.min(1,f+.00001)
    const slope=(along(v).shift-along(u).shift)/(length*(v-u))
    return unit([x-z*slope,0,z+x*slope])
  }
  // Every consumer samples the same installed, piecewise-linear steel,
  // including the intermediate brackets, luminous buttons and kerb seam.
  const position=(f:number,w:number,h:number):V=>{
    if(f===0)return [a.x-origin[0]-s0*w,a.y-origin[1]+h,a.z-origin[2]+c0*w]
    if(f===1)return [b.x-origin[0]-s1*w,b.y-origin[1]+h,b.z-origin[2]+c1*w]
    let d=0
    if(rows.length>2){
      let i=1
      while(i+1<rows.length&&rows[i].f<f)i++
      const p=rows[i-1],q=rows[i],k=(f-p.f)/(q.f-p.f)
      d=p.shift+k*(q.shift-p.shift)+w*(p.bank+k*(q.bank-p.bank))
    }
    const u=a.x+(b.x-a.x)*f-w*(s0+ds*f)-z*d
    const v=a.z+(b.z-a.z)*f+w*(c0+dc*f)+x*d
    const y=turn?elevation(road,u,v):a.y+(b.y-a.y)*f
    return [u-origin[0],y-origin[1]+h,v-origin[2]]
  }
  const intervals=(lo:number,hi:number,part:Band)=>{
    let p=lo
    for(let i=1;i<rows.length-1;i++){
      const f=rows[i].f
      if(f>=hi)break
      if(f<=lo)continue
      if((f-p)*length>.0001)part(p,f)
      p=f
    }
    if((hi-p)*length>.0001)part(p,hi)
  }
  const normals=rows.map(r=>basis(r.f))
  const normal=(f:number,u:number,v:number,up:number,hint:V):V=>{
    let i=0
    while(i+1<rows.length&&rows[i].f<f)i++
    const t=rows[i].f===f?normals[i]:basis(f)
    const n=unit(cross([t[0],(b.y-a.y)/length,t[2]],[-t[2]*(v-u),up,t[0]*(v-u)]))
    return dot(n,hint)<0?mul(n,-1):n
  }
  // Adjacent faces on the same pressing use one tangent normal. Never
  // average across the sharply folded edges of a rail profile.
  const face=(m:Coating,u:number,y:number,v:number,h:number,hint:V=Y,l=0,r=1)=>{
    let p=position(l,u,y),q=position(l,v,h)
    // Preserve the original sheet atlas on planar straight girder skins.
    if(!skew){g.g.face([p,position(r,u,y),position(r,v,h),q],m,hint);return}
    let n=normal(l,u,v,h-y,hint)
    intervals(l,r,(_,right)=>{
      const c=position(right,u,y),d=position(right,v,h),k=normal(right,u,v,h-y,hint)
      g.g.face([p,c,d,q],m,hint,[n,k,k,n])
      p=c;q=d;n=k
    })
  }
  return {rows,position,basis,intervals,face}
}
export type Fairing=ReturnType<typeof fairing>

// Both ends of these members are let into a shoe. Roll the four long
// edges continuously, without machining two hidden chamfers per end.
export function strut(g:Works,m:Coating,a:V,b:V,h:number,w:number,fold:number){
  const length=Math.hypot(...sub(b,a))
  g.g.loft(m,[[0,h/2,w/2,fold],[length,h/2,w/2,fold]],a,along(a,b))
}
