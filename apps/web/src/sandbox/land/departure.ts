import { cell, quads, detail, surveyReach } from './tile.ts'

// Resident sibling groups in front of a stationary ship. Use only the
// visible heading, never a route known to an instrumented flight. A
// vertical view has no useful azimuth and keeps the usual circular plan.
type Direction = { x:number, z:number }
export function departureFamilies(eye:Direction, gaze:Direction, clearance:number, fine:number) {
  const norm=Math.hypot(gaze.x,gaze.z)
  const plans:{level:number,x:number,z:number,rank:number}[]=[]
  if (norm<.05 || clearance>4*cell*quads*detail) return plans
  const ax=gaze.x/norm, az=gaze.z/norm
  // Cover a three-second acceleration into a fast climb, including
  // support grids for the neighbouring edges. Split the closest grid
  // only while the additional sampling is visible from the eye.
  const lead=3*2140
  for (let level=0;level<=3;level++) {
    const size=(cell*quads)<<level
    if(clearance>(level?detail*size:fine)*1.1)continue
    // A steep chase camera can look across the track during a bank.
    // Give the broad support grids a little more lateral reach, without
    // diverting the close mesh slots to the sides of the aircraft.
    const spread=level>=2?.42:.36
    const span=level===0?Math.min(lead,4*size):lead+size*.5
    const x0=Math.floor(eye.x/size),z0=Math.floor(eye.z/size)
    const steps=Math.ceil(span/size*1.13)+1
    for(let z=z0-steps;z<=z0+steps;z++)for(let x=x0-steps;x<=x0+steps;x++){
      if(Math.max(-x,x+1,-z,z+1)*size>=surveyReach(true))continue
      const dx=(x+.5)*size-eye.x,dz=(z+.5)*size-eye.z
      const forward=dx*ax+dz*az,side=Math.abs(dx*az-dz*ax)
      const edge=(Math.abs(ax)+Math.abs(az))*size*.5
      if(forward < -edge || forward>span+edge || side>edge+spread*Math.max(0,forward))continue
      // Get the 16 m support one family ahead. It spans the first
      // bank and needs all four siblings before an 8 m child can draw.
      const distant=level===1&&clearance>fine?Math.max(0,forward-2*size):0
      const rank=Math.max(0,forward-edge)+.75*Math.max(0,side-edge)-.2*size-(level===2?size:0)+distant
      plans.push({level,x,z,rank})
    }
  }
  return plans.sort((a,b)=>a.rank-b.rank||b.level-a.level)
}
