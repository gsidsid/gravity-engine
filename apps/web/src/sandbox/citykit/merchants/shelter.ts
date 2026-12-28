import type { Works } from '../../port/kit'

// These are sealed rooms underneath other occupied floors. The outdoor
// depth atlas cannot resolve a cafe table from the canopy above it.
// Carry the exact stock range through the ordinary worker mesh. Using the
// otherwise blank width leaves grain, finish and named elevations intact.
// The exposed door return and the building roof stay on the weather map.
export function indoors(g:Works,install:()=>void){
  const start=g.g.pos.length/3
  install()
  const end=g.g.pos.length/3
  if(start===end)return
  const prior=g.chartStock
  g.chartStock=(positions,faces)=>{
    prior?.(positions,faces)
    for(let i=start*4;i<end*4;i+=4){
      // A heated strip lying inside a room is also dry. Elevation width
      // and artist-supplied material coordinates belong to other passes.
      if((faces[i]===0||faces[i]===-1)&&faces[i+1]===0)faces[i]=-2
    }
  }
}
