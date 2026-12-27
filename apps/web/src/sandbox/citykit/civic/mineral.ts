import { metal } from '../../port/metalwork'
import { type Coating, type V, add, mul, unit, X, Z } from '../../vessel/geometry'
import { type Job, radial } from './fabrication.ts'
import { tint } from './joinery.ts'
import { noise } from './wear.ts'

export const oxideScale=metal.grit(0x674834)
export const peatStain=metal.grit(0x39352a)
export const saltRime=metal.grit(0x988f76)
export const oldCoat=metal.grit(0x817868)
export const verdigris=metal.grit(0x355249)
const dark=metal.grit(0x30332d)
const lime=metal.grit(0x9b917c)

type Point=(u:number,v:number,h:number)=>V

// A broken rim wicks mineral solution through adjacent pores. Chlorides
// linger around the wet margin of the repair. Vary the distance and the
// direction of each drip rather than laying a repeated pattern over the
// manufactured face. Depth goes back through the host at both ends.
function trail(job:Job,point:Point,normal:V,seed:number,paint:Coating,width:number,length:number) {
  const {g,fine}=job
  const n=fine?8:4
  const wear=noise(seed+.341)
  const u=(j:number)=>noise(j*1.371+seed)
  const at=(i:number)=>{
    const t=i/n
    const centre=width*((u(i*2+.781)-.5)*.26+.317*t*Math.sin(7.73*seed))
    const w=width*(.193+.412*u(i+.112))*(1-.747*t)
    const v=t*length
    const h=i===0||i===n?-.006:.0029+.0019*u(i+.852)
    return [point(centre-w,v,h-.0027),point(centre,v,h),point(centre+.798*w,v,h-.0036)]
  }
  const material=tint(paint,.827+.34*wear)
  const shadow=tint(paint,.74+.27*noise(seed+.059))
  let a=at(0)
  for(let k=1;k<=n;k++) {
    const b=at(k)
    const c=wear>.817&&k>n-3?lime:wear<.133&&k<4?dark:material
    for(let j=0;j<2;j++) {
      g.face([a[j],a[j+1],b[j]],j===0?shadow:c,normal)
      g.face([b[j],a[j+1],b[j+1]],c,normal)
    }
    a=b
  }
}

export function stains(job:Job,at:V,width:number,height:number,seed:number,paint:Coating=oxideScale,
  right:V=X,down:V=[0,-1,0],normal:V=Z) {
  const n=job.fine?11:4
  for(let i=0;i<n;i++) {
    const k=seed+i*1.0227
    const u=(i+.31+.441*noise(k+.41))/n
    const x=(u-.5)*width
    const y=noise(k-.181)*height*.121
    const w=(.118+.773*noise(k+.933))*width/n
    const l=(.193+.684*noise(k+.333)**1.51)*height
    const atUV=(du:number,v:number,h:number):V=>add(at,add(mul(right,x+du),add(mul(down,y+v),mul(normal,h))))
    trail(job,atUV,normal,k,paint,w,l)
  }
}

// The flat faces of a turned low-sided vessel lie on chords. Project
// directly onto those chords so even a short salt run follows the taper
// around a change of facet and cannot float over the underlying skin.
export function patina(job:Job,at:V,top:number,r1:number,bottom:number,r2:number,facets:number,
  angle:number,spread:number,seed:number,paint:Coating=oxideScale) {
  const n=job.fine?Math.ceil(spread*6):Math.ceil(spread*2)
  const half=Math.PI/facets
  for(let i=0;i<n;i++) {
    const k=seed+i*2.632
    const a=angle+spread*((i+.117+.71*noise(k))/n-.5)
    const l=(.241+.693*noise(k+.921))*(top-bottom)
    const chord=(t:number)=>Math.cos(half)/Math.cos(t-2*half*Math.floor(t/(2*half))-half)
    const point=(u:number,v:number,h:number)=>{
      const t=a+u
      const r=r1+(r2-r1)*v/(top-bottom)
      return add(at,radial(t,r*chord(t)+h,top-v))
    }
    trail(job,point,unit(radial(a,1,(r2-r1)/(top-bottom))),k,paint,(.052+.161*noise(k+.166)),l)
  }
}
