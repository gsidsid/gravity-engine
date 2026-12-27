import type { Yard } from '../../urban/admiralty/works'
import type { V } from '../../vessel/geometry'

export type Rise = [y: number, x: number, z: number, u: number, v: number]
export type Program = 'shaft'|'core'|'armour'|'duct'

/** The flight survey fixes the centre, datum and allowable half spans
 * at each station. Cut lengths below are in metres, so a long narrow
 * armour pier gets the same true 45° saw cuts as the command core.
 * Ring order starts at the back and faces the apron on edge four. */
export function plan([y,x,z,u,v]: Rise,inset=0): V[] {
  const l=x-u+inset,r=x+u-inset,b=z-v+inset,f=z+v-inset
  const cut=Math.min(11.38,Math.min(u,v)*.166)-(2-Math.SQRT2)*inset
  return [
    [l+cut,y,b],[r-cut,y,b],[r,y,b+cut],[r,y,f-cut],
    [r-cut,y,f],[l+cut,y,f],[l,y,f-cut],[l,y,b+cut],
  ]
}

/** Real structural transfers. A change in section or deck landing
 * always survives at arrival range. A long unbroken rise also needs
 * intermediate pick-up floors to restrain the external wall. */
export function courses(d: Yard,rows: Rise[],use: Program) {
  const out: Rise[]=[rows[0]]
  const pitch=use==='duct'?206:use==='armour'?151:d.dry?117:d.ice?143:129
  for(let i=1;i<rows.length;i++) {
    const a=rows[i-1],b=rows[i],h=b[0]-a[0]
    if(!(h>0 && a[1]===b[1] && a[2]===b[2] && a[3]===b[3] && a[4]===b[4]))
      throw new RangeError('Begin a new bearing at a setback. Floors in a stack must align.')
    const count=Math.max(1,Math.round(h/pitch))
    for(let j=1;j<count;j++)out.push([a[0]+h*j/count,a[1],a[2],a[3],a[4]])
    out.push(b)
  }
  return out
}

/** The small 45-degree recess at the perimeter of the transfer slab
 * is the same at its head and foot. Occupied walls are vertical. */
export function transfer(d: Yard,a: Rise,b: Rise) {
  const h=b[0]-a[0],step=Math.min(h*.037,Math.min(a[3],a[4])*.039,2.14)
  const slab=Math.min(step*(d.ice?.86:.67),h*.061)
  const ring=(y:number,inset:number)=>plan([y,a[1],a[2],a[3],a[4]],inset)
  return {sole:ring(a[0]+step,step),crown:ring(b[0]-step-slab,step),shoulder:ring(b[0]-slab,0)}
}
