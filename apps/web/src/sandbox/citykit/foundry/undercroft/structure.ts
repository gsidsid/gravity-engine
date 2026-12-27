import { add, mul, sub, type Coating, type Shell, type V } from '../../../vessel/geometry'
import { shade } from '../form.ts'

/** A run of folded, nonparallel wall or beam sections. A section gives
 * the inside and outside station in (z,y) along with a half width.
 * Exhaust ports and arch returns can then follow the exact same die. */
export type Bay=[zi:number,yi:number,zo:number,yo:number,w:number,xOffset?:number]
export function rib(g:Shell,m:Coating,x:number,sections:Bay[],a=0,b=1) {
  const rows=sections.map(([zi,yi,zo,yo,w,dx=0]):V[]=>{
    const at=(side:number,t:number):V=>[x+dx+side*w,yi+t*(yo-yi),zi+t*(zo-zi)]
    return [at(-1,a),at(1,a),at(1,b),at(-1,b)]
  })
  const mid=rows.map(p=>mul(add(p[0],p[2]),.5))
  const last=rows.length-1
  for(const i of [0,last]){
    g.face(rows[i],shade(m,.815),sub(mid[i],mid[i===0?1:last-1]))
  }
  for(let i=0;i<last;i++){
    const r=rows[i],s=rows[i+1]
    for(let k=0;k<4;k++){
      const z=(k+1)%4
      const out=sub(add(r[k],r[z]),mul(mid[i],2))
      const stock=shade(m,[.789,1.041,1.076,.964][k])
      g.face([r[k],r[z],s[z],s[k]],stock,out)
    }
  }
}

/** Interpolate the socket line along a flat extrusion. */
export function onBay(a:Bay,b:Bay,d:number,width:number):Bay {
  const f=(i:number)=>a[i]!*(1-d)+b[i]!*d
  return [f(0),f(1),f(2),f(3),width,(a[5]??0)*(1-d)+(b[5]??0)*d]
}
