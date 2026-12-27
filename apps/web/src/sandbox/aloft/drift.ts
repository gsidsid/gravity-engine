import rings from '../../../../../worlds/rings.json' with {type:'json'}
import type {Triple} from '../simulation/schema.ts'

// The pieces of a ring as lists for the graphics card, and how they go round.

/** Outlines of pieces, levels of detail of each, and numbers in the row of a piece. */
export const outlines=12,levels=3,row=16

/** Rows of the pieces for each outline and level of detail. Those that are
 * large in the picture get more corners. */
export function sorted(rows:Float32Array){
 const bins=Array.from({length:outlines*levels},()=>[] as number[])
 for(let i=0;i<rows.length;i+=row){
  const far=Math.hypot(rows[i],rows[i+1],rows[i+2]),size=rows[i+3]/Math.max(far,1e-3)
  bins[rows[i+14]*levels+(size>.12?2:size>.025?1:0)].push(i)
 }
 return bins.map(at=>{
  const out=new Float32Array(at.length*row)
  at.forEach((from,k)=>out.set(rows.subarray(from,from+row),k*row))
  return out
 })
}
/** The place on a circle through `from` after some seconds, and its turn. */
export function along(from:Triple,seconds:number){
 const turn=seconds*Math.sqrt(rings.mu_m3_s2/Math.hypot(from[0],from[1])**3),[s,c]=[Math.sin(turn),Math.cos(turn)]
 return {turn,at:[c*from[0]-s*from[1],s*from[0]+c*from[1],from[2]] as Triple}
}
