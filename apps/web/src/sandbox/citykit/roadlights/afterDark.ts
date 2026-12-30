const sat=(v:number)=>Math.min(1,Math.max(0,v))
const cubic=(v:number)=>sat(v)**2*(3-2*sat(v))
export function dusk(sunHeight:number){
  return cubic((.018-sunHeight)/.137)
}
