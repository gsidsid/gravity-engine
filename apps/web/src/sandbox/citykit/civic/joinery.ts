import { outlines } from '../../frontage/sign'
import { metal } from '../../port/metalwork'
import {
  type V, type Shell, type Coating, add, sub, mul, unit, cross, X, Y, Z,
} from '../../vessel/geometry'
import { forward, vertical } from './fabrication.ts'

export const zinc=metal.satin(0x90948e)
export const blackened=metal.carbon(0x363c40)
export const umber=metal.grit(0x79543f)
export const bolt=metal.turned(0xb7bab2)
export const oxide=metal.satin(0x876549)
export const felt=metal.grit(0x343437)
export const cable=metal.cord(0x202121)
export const ash=metal.grit(0xb38a64)
export const chalk=metal.ceramic(0xc5c4bb)
export const safety=metal.enamel(0xd89143)
export const quartz=metal.optic(0xffd59e)
export const rubber=metal.elastic(0x1c2123)

// Variations are cut from a single stock. Preserve the alloy kind and
// roughness so a swapped part still reads as the same material.
export function tint(m:Coating, factor:number):Coating {
  const c=(n:number)=>Math.min(255,Math.round(((m[0]>>n)&255)*factor))
  return [(c(16)<<16)|(c(8)<<8)|c(0),m[1],m[2]]
}

// Keyed cap screws with a dished shoulder. A six-sided broached recess ends
// below the rim instead of being drawn as a dark, coplanar hexagon.
export function fastener(g: Shell, at: V, r=.022, up=false) {
  const axes=up?vertical:forward
  g.turn(zinc,at,[[-r*.11,r],[r*.173,r],[r*.283,r*.73],[r*.284,r*.58]],8,axes)
  g.turn(bolt,at,[[.147*r,.691*r],[.534*r,.691*r],[.639*r,.572*r],[.639*r,.37*r]],6,axes)
  g.turn(rubber,at,[[.638*r,.387*r],[.334*r,.279*r],[.334*r,0]],6,axes)
}

// A pressed label includes real edges returning into its mounting face.
// Only the long edges of a stroke need returns. Sharing the short ones
// would leave duplicate caps at each corner of the factory lettering.
export function stamp(g: Shell,text:string,at:V,h:number,finish:Coating,right:V=X,up:V=Y,depth=.0026) {
  const n=unit(cross(right,up))
  const point=(u:number,v:number)=>add(at,add(mul(right,u*h),mul(up,-v*h)))
  for(const stroke of outlines(text).paths) {
    const back=stroke.map(([u,v])=>point(u,v))
    const front=back.map(p=>add(p,mul(n,depth)))
    g.face(front,finish,n)
    for(const [a,b,c] of [[0,1,3],[2,3,1]])
      g.face([back[a],back[b],front[b],front[a]],finish,sub(back[a],back[c]))
  }
}

/** Rolled sheet over a set of stations. Each station has left/right ends
 * and an outward normal. The top face, underside and both cut ends follow
 * the same actual bend. Shared strip edges are never emitted twice. */
export function fold(g: Shell, finish: Coating, back: Coating, rows: {a:V;b:V;n:V}[], thickness:number) {
  const rim=rows.map(({a,b,n})=>({a,b,c:add(a,mul(n,-thickness)),d:add(b,mul(n,-thickness)),n}))
  for(let k=1;k<rim.length;k++) {
    const p=rim[k-1],q=rim[k]
    g.face([p.a,p.b,q.b,q.a],finish,add(p.n,q.n),[p.n,p.n,q.n,q.n])
    g.face([p.c,p.d,q.d,q.c],back,mul(add(p.n,q.n),-1))
    g.face([p.a,p.c,q.c,q.a],finish,sub(p.a,p.b))
    g.face([p.b,p.d,q.d,q.b],finish,sub(p.b,p.a))
  }
  for(const i of [0,rim.length-1]) {
    const p=rim[i],q=rim[i===0?1:i-1]
    g.face([p.a,p.b,p.d,p.c],finish,sub(p.a,q.a))
  }
}

// Smooth front edge on a timber rung. The tangent at each station is
// measured across both neighbours, avoiding seams at the change of rake.
export function bentRail(g:Shell, finish:Coating, underside:Coating, x:number, width:number,
  yz:[number,number][], thickness:number) {
  const rows=yz.map(([y,z],j)=>{
    const p=yz[Math.max(j-1,0)],q=yz[Math.min(j+1,yz.length-1)]
    return {a:[x-width/2,y,z] as V,b:[x+width/2,y,z] as V,n:unit([0,q[1]-p[1],p[0]-q[0]])}
  })
  fold(g,finish,underside,rows,thickness)
}

// Telephone cable, silicone jacket or braided hose. Parallel transport
// keeps the cross-section round over a tight change of direction.
export function cord(g:Shell,finish:Coating,p:V,q:V,r:V,s:V,radius:number,count=10,sides=6) {
  const path=(u:number)=>{
    const v=1-u
    return add(add(mul(p,v**3),mul(q,3*u*v*v)),add(mul(r,3*u*u*v),mul(s,u**3)))
  }
  let lateral:V=Y
  for(let j=0;j<=count;j++) {
    const t=j/count,o=path(t)
    const axis=unit(sub(path(t+.0001),path(t-.0001)))
    if(j===0&&Math.abs(axis[1])>.962)lateral=Z
    const across=unit(cross(axis,lateral))
    lateral=cross(across,axis)
    const start=g.pos.length/3
    for(let k=0;k<sides;k++) {
      const a=k*2*Math.PI/sides
      const n=add(mul(lateral,Math.cos(a)),mul(across,Math.sin(a)))
      const b=g.vertex(add(o,mul(n,radius)),n,finish)
      if(j!==0) {
        const c=start+(k+1)%sides
        g.idx.push(b-sides,b,c,b-sides,c,c-sides)
      }
    }
  }
}
