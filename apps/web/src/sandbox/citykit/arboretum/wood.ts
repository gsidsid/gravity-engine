// Arborist's drawing. Stations follow the wood, in metres, from collar
// to tip. Every fork has a station on its parent, including the outline.
import { X, Y, Z, add, sub, mul, cross, dot, unit, type V, type Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import type { Outline } from '../finishing/outline.ts'

export type Plant = { bed: Outline; variant: number; level: 0|1|2; free?: boolean }
export type Growth = [p:V, radius:number]
export const mix=(a:V,b:V,k:number)=>add(a,mul(sub(b,a),k))
export const offset=(v:V,x:number,y:number,z:number):V=>[v[0]+x,v[1]+y,v[2]+z]
export const random=(x:number)=>{
  let u=Math.imul(x|0,0x297a2d39)
  u=Math.imul(u^(u>>>13),0x165667b1)
  return ((u^(u>>>15))>>>0)/4294967296
}
export const stain=(m:Coating,f:number):Coating=>{
  const c=(shift:number)=>Math.min(255,Math.round(((m[0]>>>shift)&255)*f))
  return [(c(16)<<16)|(c(8)<<8)|c(0),m[1],m[2]]
}

const bark = [0x64503f,0x665849,0x815a3e].map(x=>metal.grit(x))
const tissue = [0x645b39,0x553e2e,0x77643f].map(x=>metal.grit(x))
const cork = [0x9f7d5e,0x8d6a52,0xb78957].map(x=>metal.grit(x))
const species=(p:Plant)=>p.bed.dust?2:p.bed.ice?1:0

// Transport the section along the tangent. Flutes follow the sapwood
// through bends, fading out toward young growth. The roughness and
// pigment troughs run along fissures instead of across mesh edges.
export function stem(p:Plant,path:Growth[],sides:number,key:number) {
  const {g}=p.bed, old=path[0][1]>.077
  const scale=species(p),knurl=old&&p.level===2
  if(knurl){
    const split:Growth[]=[]
    for(let i=0;i<path.length;i++){
      if(i&&i<6){
        const [a,r]=path[i-1],[b,s]=path[i]
        for(const t of [.342,.711])split.push([mix(a,b,t),r+(s-r)*t])
      }
      split.push(path[i])
    }
    path=split
  }
  const count=path.length
  const base=path[0][1]>.035?bark[scale]:tissue[scale]
  let tangent=unit(sub(path[1][0],path[0][0]))
  let u=unit(cross(tangent,Math.abs(tangent[1])>.9?Z:Y))
  const caps:Array<{points:V[],out:V,stock:Coating,c:V}>=[]
  let previous=0,length=0
  for(let i=0;i<count;i++){
    const [c,r]=path[i]
    const before=i>0?unit(sub(c,path[i-1][0])):tangent
    const after=i+1<count?unit(sub(path[i+1][0],c)):before
    tangent=unit(add(before,after))
    const slope=i>0?(path[i-1][1]-r)/Math.max(.01,Math.hypot(...sub(c,path[i-1][0]))):0
    u=unit(sub(u,mul(tangent,dot(tangent,u))))
    const v=cross(tangent,u),origin=g.pos.length/3
    if(i)length+=Math.hypot(...sub(c,path[i-1][0]))
    // A second vertex at the seam shares its exact position and normal
    // with vertex zero. Each transverse grain chart spans one revolution.
    for(let step=0;step<=sides;step++){
      const j=step%sides
      const a=j*Math.PI*2/sides+.376*key+(knurl?.065*Math.sin(4*c[1]+key):0)
      const lobe=.74*Math.sin(3*a+.63*c[1]+key)+.26*Math.sin(5*a-.21*c[1])
      const groove=knurl?Math.cos(2*Math.PI*j*.5)*(.749+.251*Math.cos(3*a+c[1])):0
      const tone=random(403*key+13*j)
      const rig=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)))
      const tilt=add(mul(u,-Math.sin(a)),mul(v,Math.cos(a)))
      const radius=r*(1+(old?.086:.05)*lobe+.059*groove)
      const normal=unit(add(add(rig,mul(tilt,-.109*Math.cos(3*a+c[1])+.29*groove)),mul(tangent,slope)))
      const f=(.766+.37*tone+.271*groove+.126*lobe)*(c[1]<.64?.68:1)
      g.vertex(add(c,mul(rig,radius)),normal,stain(base,f),.05+.9*step/sides,-65.02-length)
    }
    if(i>0){
      for(let j=0;j<sides;j++){
        const k=j+1
        g.idx.push(previous+j,origin+j,origin+k,previous+j,origin+k,previous+k)
      }
    }
    if(i===0||i===count-1) {
      // Keep the cut distinct from the lengthwise fibre. A small branch
      // ends at a bud or a scar, never an open polygon.
      const points:V[]=[]
      for(let j=0;j<sides;j++){
        const n=(origin+j)*3
        points.push([g.pos[n],g.pos[n+1],g.pos[n+2]])
      }
      const out=mul(tangent,i?1:-1), stock=i?cork[scale]:base
      caps.push({points,out,stock,c})
    }
    previous=origin
  }
  // Complete all indexed sides before adding either end face. Retain
  // contiguous vertex/index runs for preparation and contact measurement.
  for(const {points,out,stock,c} of caps) {
    if(knurl)for(let j=0;j<sides;j++)g.face([c,points[j],points[(j+1)%sides]],stock,out)
    else g.face(points,stock,out)
  }
}

// Roots surface close to the flared collar and disappear into real soil.
// Old pruning wounds are raised rolls around a smaller area of exposed cut.
export function bole(p:Plant,path:Growth[],key:number){
  const {bed:{g,dust,ice},level,variant}=p
  stem(p,path,[6,10,22][level],key)
  if(!level)return
  const root=path[1][0]
  const n=level===2?7:4
  for(let i=0;i<n;i++){
    const a=i*2.399963+key
    const r=.397+.21*random(233+i+key)
    const foot=(t:number,h:number,bend=0)=>offset(root,
      Math.cos(a+bend)*r*t,h-root[1],Math.sin(a+bend)*r*t*.68)
    stem(p,[[foot(.1,.733),.071],[foot(.53,.598,.107),.061],[foot(1,.552,-.133),.016]],
      level===2?7:4,key+i+140)
  }
  if(level<2)return
  const m=species(p)
  for(let i=0;i<3;i++){
    const k=2+i, j=key+i*157
    const [c,r]=path[k]
    const [b,s]=path[k+1]
    const a=variant*2.37+key*.63+2.317*i
    const d=unit([Math.cos(a),.16+random(j)*.52,Math.sin(a)])
    const start=mix(c,b,.433), depth=r*.57+s*.43
    const end=add(start,mul(d,depth*1.46))
    const w=depth*(ice?.26:dust?.49:.375)
    g.pipe(stain(bark[m],.79),add(start,mul(d,depth*.57)),end,w,10,w*.87)
    g.pipe(cork[m],add(end,mul(d,-.008)),add(end,mul(d,.003)),w*.71,10,w*.63)
    g.pipe(stain(bark[m],.63),add(end,mul(d,.0018)),add(end,mul(d,.0041)),w*.31,8,w*.27)
  }
  // Strips of exfoliating bark run with the cambium. Both ends penetrate
  // the bole instead of leaving loose flecks suspended above the wood.
  for(let i=0;i<52;i++){
    const k=1+(i%Math.min(4,path.length-1))
    const [a,r]=path[k],[b,s]=path[k+1]
    const heading=unit(sub(b,a))
    const u=unit(cross(heading,Math.abs(heading[0])>.8?Z:X))
    const v=cross(heading,u),phi=i*2.399963+key
    const around=add(mul(u,Math.cos(phi)),mul(v,Math.sin(phi)))
    const left=cross(heading,around)
    const q=key*67+i*13, at=.297+.406*random(q),h=.15+.146*random(q+1)
    const pt=(t:number,out:number,yaw:number)=>add(mix(a,b,t),
      mul(add(mul(around,out),mul(left,yaw)),r+t*(s-r)))
    const top=pt(at+h,.73,.018),low=pt(at-h,.689,-.091)
    const raised=pt(at,1.173,.02),w=.069+.194*random(q+2)
    const skin=stain(i%6===0?cork[m]:bark[m],.572+.83*random(q+3))
    for(const sign of [-1,1]){
      const edge=pt(at-sign*h*.29,.864,sign*w)
      const hint=add(around,mul(left,sign*1.66))
      g.face([raised,edge,low],skin,hint)
      g.face([raised,edge,top],skin,hint)
    }
  }
}
