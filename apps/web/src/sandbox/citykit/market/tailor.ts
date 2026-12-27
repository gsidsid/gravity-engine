import {
  type V, type Coating, type Axes, along, add, sub, mul, unit, cross, dot, tau,
} from '../../vessel/geometry'
import { type Bench, upright } from './craft.ts'

/** Continuous normals on the garment and the object inside it. Columns
 * advance round the circumference, rows advance up the body of the part.
 * Leave the ends under a neighbouring seam, or cap them in the caller. */
export function skin(
  {g}:Bench,
  material:Coating,
  rows:V[][],
  loop=true,
){
  const columns=rows[0].length, base=g.pos.length/3
  for(let i=0;i<rows.length;i++){
    const row=rows[i],lower=rows[Math.max(0,i-1)],upper=rows[Math.min(rows.length-1,i+1)]
    for(let j=0;j<columns;j++){
      const previous=j?j-1:loop?columns-1:0,next=j+1<columns?j+1:loop?0:j
      const across=sub(row[next],row[previous]),up=sub(upper[j],lower[j])
      g.vertex(row[j],unit(cross(across,up)),material)
      if(i&&(j||loop)){
        const a=base+(i-1)*columns+previous,b=a+columns,d=base+(i-1)*columns+j
        g.idx.push(a,b,d+columns,a,d+columns,d)
      }
    }
  }
}

export type Cut=[station:number,depth:number,radius:number,forward?:number,offset?:number]
type Warp=(height:number,a:number,i:number)=>number
export function sewn(
  b:Bench,
  fabric:Coating,
  origin:V,
  cuts:Cut[],
  frame:Axes=upright,
  columns=16,
  warp?:Warp,
  cap=false,
){
  const [axis,front,side]=frame
  const rows=cuts.map(([h,d,w,z=0,x=0],i)=>Array.from({length:columns},(_,j)=>{
    const a=j*tau/columns, inset=warp?.(h,a,i)??0
    return add(add(origin,mul(axis,h)),add(mul(front,z+(d+inset)*Math.cos(a)),mul(side,x+(w+inset)*Math.sin(a))))
  }))
  skin(b,fabric,rows)
  if(cap){
    b.g.face(rows[0],fabric,mul(axis,-1))
    b.g.face(rows[rows.length-1],fabric,axis)
  }
}

// Form a small rounded mass between two near-poles. A true zero-radius
// loop would put coincident vertices at every tip. Cap the two end flats.
export function pad(
  b:Bench,stock:Coating,origin:V,
  radius:V,
  axes:Axes=upright,cols=10,count=7,
){
  const [h,d,w]=radius
  const cuts:Cut[]=Array.from({length:count},(_,i)=>{
    const a=Math.PI*(.052+.896*i/(count-1))
    return [-h*Math.cos(a),d*Math.sin(a),w*Math.sin(a)]
  })
  sewn(b,stock,origin,cuts,axes,cols,undefined,true)
}

/** Varying-diameter spline. The local frame is parallel transported so
 * that a gasket, power cord or pipe does not turn over at a change of plane. */
export function strand(
  b:Bench,stock:Coating,spine:V[],radii:number[]|number,n=7,close=true,
){
  const rows:V[][]=[]
  let radial=along(spine[0],spine[1])[1]
  let first:V=[0,0,0],last:V=[0,0,0]
  for(let i=0;i<spine.length;i++){
    const a=unit(sub(spine[i],spine[Math.max(i-1,0)]))
    const c=unit(sub(spine[Math.min(i+1,spine.length-1)],spine[i]))
    const tangent=unit(add(a,c))
    if(i===0)first=tangent
    last=tangent
    radial=unit(sub(radial,mul(tangent,dot(radial,tangent))))
    const side=cross(tangent,radial)
    const r=typeof radii==='number'?radii:radii[i]
    rows.push(Array.from({length:n},(_,j)=>{
      const phase=j*tau/n
      return add(spine[i],add(mul(radial,Math.cos(phase)*r),mul(side,Math.sin(phase)*r)))
    }))
  }
  skin(b,stock,rows)
  if(close){
    b.g.face(rows[0],stock,mul(first,-1))
    b.g.face(rows[rows.length-1],stock,last)
  }
}

// Cubic controls are explicit to keep hoses out of door tracks.
export function cubic(a:V,b:V,c:V,d:V,steps:number){
  return Array.from({length:steps+1},(_,i)=>{
    const t=i/steps,s=1-t
    return add(add(mul(a,s*s*s),mul(b,3*t*s*s)),add(mul(c,3*s*t*t),mul(d,t*t*t)))
  })
}
