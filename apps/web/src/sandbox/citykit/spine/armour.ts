import { type V, type Coating, cross, sub, dot } from '../../vessel/geometry'
import { distance, mix, shift, ink } from '../../urban/admiralty/works'
import { tile } from '../../port/kit'
import type { Bay } from './bays'

/** Structural armour between the room survey and the weather edge.
 * Preserve the four bearing edges. Every plate rises out of a rebated
 * joint, so its visible shoulder and heel are real surfaces. */
export function armour(f: Bay,a: V,b: V,c: V,e: V,i: number,base: Coating,clearance: number) {
  const {d,key,n}=f
  const {t,fine,ice,dry}=d
  const vertical=i%2===1,hood=i===2
  const front=f.side===4
  const length=Math.min(distance(a,b),distance(e,c))
  const axis=sub(b,a),normal=cross(n,axis)
  const width=Math.min(Math.abs(dot(normal,sub(e,a))),Math.abs(dot(normal,sub(c,b))))/distance(a,b)
  if(clearance<.317||width<1.163||length<3.5) {
    d.quad(base,a,b,c,e,n)
    return
  }
  const recess=Math.min(width*.451,length*.193,clearance*.931,hood?5.27:vertical?2.46:1.743)
  const pieces=Math.max(1,Math.min(fine?5:3,Math.round(length/(fine?18.63:front?28.42:43.91))))
  const at=(u: number,v: number,h=0)=>shift(mix(mix(a,b,u),mix(e,c,u),v),n,h)
  const heavy=hood||(vertical&&(i+key)%4===1)
  const stand=hood?1:heavy?.896:vertical?.593:.486
  const bevel=Math.min(recess*.368,.687,width*.107)
  const flash=dry?d.p.rib:ice?d.alum:d.spine
  for(let j=0;j<pieces;j++) {
    const index=key+i*3+j*5
    const l=j/pieces,r=(j+1)/pieces
    const plate=[at(l,0),at(r,0),at(r,1),at(l,1)]
    const h=stand*recess*(j===0?.95:index%3?.726:.871)
    // Six, nine and twelve metre spans still use the same small corner
    // shear. Only the load-spreading knee is allowed a longer kick.
    const x=Math.min(.133/pieces,(h*.492+bevel)/length)
    const y=Math.min(.22,(h*.38+bevel)/width)
    const kick=Math.min(.147/pieces,.257*width/length)
    const target=heavy&&index%3!==0
    const skin=dry?(target?d.spine:index%3===2?d.p.rib:base):target?d.spine:base
    if(!heavy) {
      const p=[at(l+x,y,h),at(r-x,y,h),at(r-x,1-y,h),at(l+x,1-y,h)]
      for(let k=0;k<4;k++){
        const q=(k+1)%4
        d.quad(k===2?ink:k===0?flash:d.p.frame,plate[k],plate[q],p[q],p[k],n)
      }
      t.face(p,skin,n)
      continue
    }
    const lo=l+x,hi=r-x
    const k0=kick*(index%2?.793:.487),k1=kick*(index%2?.487:.793)
    const map=(x: number)=>Math.min((1-2*y)*.327,x*length/width)
    const face=[
      at(lo+k0,y,h),at(hi-k1,y,h),at(hi,y+map(k1),h),at(hi,1-y-map(k0),h),
      at(hi-k0,1-y,h),at(lo+k1,1-y,h),at(lo,1-y-map(k1),h),at(lo,y+map(k0),h),
    ]
    for(let k=0;k<4;k++) {
      const q=(k+1)%4
      const m=k===2?ink:k===0?flash:d.p.frame
      d.quad(m,plate[k],plate[q],face[k*2+1],face[k*2],n)
      t.face([plate[q],face[k*2+1],face[q*2]],d.lip,n)
    }
    if(!target||width<2.42||(hi-lo)*length<6.3) {
      t.face(face,skin,n)
      continue
    }
    // A filter recess under the lifted brow. Corners run into the
    // adjacent mitres. Metal lands take the wear along the upper edge.
    const seat=Math.min(.543,h*.673,width*.142)
    const x0=lo+kick+(hi-lo)*.073,x1=hi-kick-(hi-lo)*.093
    const v0=y+(1-y*2)*.326,v1=1-y-(1-y*2)*.268
    const grille=[at(x0,v0,h-seat),at(x1,v0,h-seat),at(x1,v1,h-seat),at(x0,v1,h-seat)]
    for(let k=0;k<4;k++) {
      const q=(k+1)%4
      d.quad(k===2?d.lip:skin,face[2*k],face[2*k+1],grille[q],grille[k],n)
      t.face([face[2*k+1],face[2*q],grille[q]],skin,n)
    }
    d.g.sheet(tile.vent,dry?0x483f37:ice?0x475767:0x32494c,grille,n)
    const count=Math.min(fine?5:2,Math.floor((x1-x0)*length/(fine?2.77:5.08)))
    for(let k=0;k<count;k++){
      const x=x0+(x1-x0)*(k+.5)/count,dx=Math.min(.136/length,(x1-x0)/count*.16)
      const a=at(x-dx,v0,h-seat),b=at(x-dx,v1,h-seat)
      const c=at(x+dx,v1,h-seat),e=at(x+dx,v0,h-seat)
      const u=at(x,v0,h-.041),v=at(x,v1,h-.041)
      d.quad(d.spine,a,b,v,u,n)
      d.quad(d.lip,u,v,c,e,n)
      t.face([a,u,e],ink,sub(a,b))
      t.face([b,v,c],ink,sub(b,a))
    }
  }
}
