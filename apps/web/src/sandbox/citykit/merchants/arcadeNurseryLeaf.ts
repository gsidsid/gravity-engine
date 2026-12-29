import { metal } from '../../port/metalwork'
import { add, cross, mul, sub, unit, Y, type V, type Coating, type Shell } from '../../vessel/geometry'
import type { Stall } from './arcadeKit'

// The two sides of the midrib catch light at different angles. The
// underside is cooler and more desaturated when seen from below a basket.
type Pigment = readonly [Coating,Coating,Coating]
const mix=(a:number,b:number,c:number):Pigment=>[metal.grit(a),metal.grit(b),metal.grit(c)]
export const bay=mix(0x3e6130,0x608442,0x718052)
export const soft=mix(0x739747,0x98a650,0x91a371)
export const fir=mix(0x234b3f,0x3a6957,0x638571)
export const fern=mix(0x427136,0x628942,0x74955c)
export const salt=mix(0x507865,0x789079,0x93a793)
export const wax=mix(0x426f72,0x739895,0x8fa69e)
export const ochre=mix(0xb77633,0xe9ab55,0xa86735)
export const ivory=mix(0xdacb9d,0xe5dfc5,0xb9b593)
export const rose=mix(0xa34d41,0xc37360,0x984133)
export const bark=metal.grit(0x69432f),stem=metal.grit(0x57713b)

type Shape='sprig'|'lance'|'heart'|'sword'
const shapes={
  sprig:[[.54,1]],
  lance:[[.19,.639],[.41,.993],[.718,.766]],
  heart:[[.097,.9],[.29,1],[.634,.696]],
  sword:[[.166,.852],[.456,1],[.706,.787],[.91,.292]],
}

// Emit both sides explicitly. The material can stay opaque and use the
// normal street pass. Keep normals discontinuous at the centre crease.
function lamina(t:Shell,a:V,b:V,c:V,m:Coating,under:Coating){
  const n=unit(cross(sub(b,a),sub(c,a))),v=mul(n,-1)
  const k=t.vertex(a,n,m)
  t.vertex(b,n,m)
  t.vertex(c,n,m)
  t.vertex(a,v,under)
  t.vertex(b,v,under)
  t.vertex(c,v,under)
  t.idx.push(k,k+2,k+1,k+3,k+4,k+5)
}

// Rise is measured above the straight petiole-to-tip line. Twist the
// lamina towards the tip, where the cross-section flattens and narrows.
export function blade(b:Stall,origin:V,d:V,width:number,rise:number,paint:Pigment,
                      roll:number,shape:Shape='sprig'){
  const a=b.at(...origin),tip=add(a,d)
  const right=unit(cross(Y,d)),normal=unit(cross(d,right))
  const twist=shape==='sword'?.48:shape==='heart'?.27:.12
  for(const sign of [-1,1]){
    const face=paint[sign>0?0:1]
    let p=a,edge:V|undefined
    for(const [f,k] of shapes[shape]){
      const center=add(a,mul(d,f))
      center[1]+=Math.sin(Math.PI*f)*rise
      const angle=roll+twist*(f-.5)+sign*(shape==='sword'?.352:.202)
      const span=sign*width*k*(1+sign*.071)
      const q=add(center,add(mul(right,span*Math.cos(angle)),mul(normal,span*Math.sin(angle))))
      if(sign>0){
        lamina(b.t,p,center,q,face,paint[2])
        if(edge)lamina(b.t,p,q,edge,face,paint[2])
      }else{
        lamina(b.t,p,q,center,face,paint[2])
        if(edge)lamina(b.t,p,edge,q,face,paint[2])
      }
      p=center
      edge=q
    }
    if(edge){
      if(sign>0)lamina(b.t,p,tip,edge,face,paint[2])
      else lamina(b.t,p,edge,tip,face,paint[2])
    }
  }
}

export function radial(angle:number,span:number,rise:number):V{
  return [Math.cos(angle)*span,rise,Math.sin(angle)*span]
}
export function between(a:V,c:V,k:number):V{
  return add(a,mul(sub(c,a),k))
}
