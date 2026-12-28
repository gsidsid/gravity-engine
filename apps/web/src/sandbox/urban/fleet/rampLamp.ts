import type { Passing } from '../carriageways/dispatch'

/** Midpoint of a lens pair and offset to the right lens. Pitch along
 * the axle chord, then rotate the lamp bar about that pitched axis as
 * in the vehicle instance. Reuse one scratch row for the full fleet. */
export function lampPair(row:Float64Array,p:Passing['p']&{bank?:number},
  gap:number,height:number,offset:number,pitch:number){
  const roll=p.bank??0,c=1/Math.hypot(1,roll),s=c*roll
  const u=height*c,v=height*s
  const along=(offset-u*p.grade)*pitch
  row[0]=p.x+along*p.dx-v*p.dz
  row[1]=p.y+(u+p.grade*offset)*pitch
  row[2]=p.z+along*p.dz+v*p.dx
  row[3]=gap*(c*p.dz-s*p.dx*p.grade*pitch)
  row[4]=gap*s*pitch
  row[5]=-gap*(c*p.dx+s*p.dz*p.grade*pitch)
}
