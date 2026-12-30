import type { Parked } from '../courtyards/parcels'
import sizes from '../../urban/fronts/sizes.json' with { type: 'json' }

export const landing=4.17
export const serviceBed=.461
export const apron=2.21
export const rearCourt=9.94
export const bendRun=3.32
export function property(family:number){
  const [u,v,h]=sizes[family-90]
  const start=v-apron,end=rearCourt-v
  const pitch=(landing-.038)/(start-end-bendRun)
  const run=(z:number)=>{
    const q=start-z,s=z-end
    return q<0?.038:s<0?landing:q<bendRun?.038+.5*pitch*q*q/bendRun:
      s<bendRun?landing-.5*pitch*s*s/bendRun:.038+pitch*(q-.5*bendRun)
  }
  const tables=family===99?[8.3,12.24,16.18,20.12]:family===100?
    [8.62,12.36,16.1,19.84,23.58,27.32]:[9.2,13.2,17.2,21.2,25.2,29.2,33.2]
  const bed=(7+u)*.5
  const cells:Parked[]=[{x:bed,y:serviceBed,z:v-5.425,c:1,s:0,id:family===99?6:family===100?9:2}]
  const roster=family===99?[4,-1,10,1]:family===100?[8,-1,11,0,-1,6]:[2,7,-1,5,6,12,-1]
  for(const [i,id] of roster.entries())if(id>=0)
    cells.push({x:tables[i],y:landing,z:v-4.74,c:i%3?1:-1,s:0,id})
  return {family,u,v,h,start,end,pitch,run,tables,bed,cells}
}
export type Property=ReturnType<typeof property>
