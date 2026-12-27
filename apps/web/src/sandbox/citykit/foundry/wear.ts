import { add, mul, sub, cross, unit, type Shell, type V, type Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { shade, skin } from './form.ts'

// Broad exposure is handled once by surface.ts. Place mechanical
// scratches, oxide runs and heat marks at the actual physical joints.
function hash(x:number,y:number,seed:number){
  let a=(Math.imul(x,1780739)^Math.imul(y,1597334677)^seed)>>>0
  a=Math.imul(a^(a>>>16),0x7feb352d)
  a=Math.imul(a^(a>>>15),0x846ca68b)
  return ((a^(a>>>16))>>>0)/4294967295
}
const rust=metal.grit(0x674630)
const rubbed=metal.satin(0xa6a093)

/** Thin jagged loss of paint. A and B are on a flat substrate. Width is
 * transverse to the stroke. Its rolled margins plunge under the finish. */
export function scuff(g:Shell,a:V,b:V,normal:V,width:number,seed=1,stock:Coating=rubbed) {
  const t=sub(b,a),across=unit(cross(normal,t))
  const steps=Math.max(6,Math.min(31,Math.floor(Math.hypot(...t)*350)))
  const lift=Math.min(.00058,width*.176)
  const rows=Array.from({length:steps+1},(_,i)=>{
    const u=i/steps
    const spread=Math.min(1,.14+5*Math.min(u,1-u))
    const center=add(add(a,mul(t,u)),mul(across,width*(hash(i,2,seed)-.5)*.26))
    const left=-width*spread*(.12+.38*hash(i,5,seed))
    const right=width*spread*(.18+.32*hash(i,8,seed))
    return [[right,-lift],[right*.69,lift],[left*.69,lift*.81],[left,-lift]]
      .map(([w,h])=>add(add(center,mul(across,w)),mul(normal,h)))
  })
  // The exposed metal retains the plane of the substrate. Interpolate
  // its normal across the narrow, jagged paint loss, including at tips.
  const n=unit(normal)
  for(let i=0;i<rows.length;i++)for(let j=0;j<4;j++){
    const face=shade(stock,(j===1?1:.76)*(.71+.42*hash(i,j,seed)))
    const a=g.vertex(rows[i][j],n,face)
    if(i&&j)g.idx.push(a-5,a-1,a,a-5,a,a-4)
  }
}

/** A dark oxide run under a steel fixing. Set a to the contact point,
 * drop to the direction of drainage multiplied by its length. */
export function weep(g:Shell,a:V,drop:V,normal:V,width:number,seed=1,stock:Coating=rust) {
  const crosswise=unit(cross(normal,drop))
  for(let i=0;i<4;i++){
    const p=add(a,mul(crosswise,width*((i-1.5)/4)))
    const b=add(p,mul(drop,i===1?1:.13+.55*hash(i,3,seed)))
    scuff(g,p,b,normal,width*(i===1?.39:.177),seed+i,shade(stock,.76+.52*hash(i,5,seed)))
  }
}

/** A stacked weld bead with heat tint along both toes. */
export function weld(g:Shell,a:V,b:V,out:V,r=.003,seed=1) {
  const edge=sub(b,a),right=unit(cross(out,edge)),n=Math.max(6,Math.min(180,Math.round(Math.hypot(...edge)/r)*3))
  const m=metal.satin(0x80786b)
  const rows=Array.from({length:n+1},(_,i)=>{
    const p=add(a,mul(edge,i/n))
    const bead=.924+.097*Math.sin(2.06*i)+.058*hash(i,4,seed)
    return Array.from({length:9},(_,j)=>{
      const theta=-.25+j*(Math.PI+.5)/8
      const q=add(p,mul(right,r*Math.cos(theta)*bead))
      return add(q,mul(out,.66*r*Math.sin(theta)*bead))
    })
  })
  skin(g,rows,(i,j)=>shade(m,.69+.27*Math.sin(j*.404)+.18*hash(i,j,seed),j<2||j>6?12:0))
}
