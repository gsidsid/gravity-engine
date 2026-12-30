import { shut, turnWindows, wall, type windows } from '../../citykit/nightfall/windows.ts'
import { width, steps } from './wells.ts'
import {gateBoxes} from '../admiralty/survey.ts'
import {motorwayBoxes} from '../motorways/section.ts'
import { section } from '../galleries/section.ts'
import {address, type Capital} from '../chart.ts'
import {plazaPlan} from '../../citykit/projectors/survey.ts'
import {plazaBoxes,retired} from '../../citykit/projectors/plan.ts'

/**
 * Terrain and pavement already bend with the planet. Keep the lighting
 * survey in their unbent metres. The two pairs of bytes encode the top
 * and the *underside* in decimetres. A street under an occupied viaduct
 * can see light coming in sideways, even when its sky is occluded.
 */
export { width, steps }
export const cells=width*width
export type Field={x:number,z:number,unit:number}
export type Catchment = {
  local(field: Field, radius: number): { wards: Uint32Array; galleries: Uint32Array }
  /** Ordered height sums of occupied addresses, excluding retired corners. */
  heights: Float64Array
}

export function tile(unit:number,x:number,z:number):Field{
  const block=width*unit/8
  return {x:block*Math.round(x/block),z:block*Math.round(z/block),unit}
}
export type Frontage = { lights: Uint32Array; x: number; z: number; u: number; v: number }
export type ReadWindows = ReturnType<typeof windows>
export type Volume = (x: number, z: number, u: number, v: number, c: number, s: number, low: number, high: number, source?: number, front?: Frontage) => void

/** Profiles of the two principal volumes observed from the asset's actual
 * triangles during skyline reduction. The upper plates of a stepped tower
 * must cast a narrower shadow than the entrance hall. */
export type Profile={x:number,z:number,u:number,v:number,top:number}[]

export function* survey(city:Capital, profiles:readonly Profile[], field:Field, draw:Volume, templates?:Uint16Array, catchment?:Catchment, read?:ReadWindows){
  const radius=field.unit*width*.5+420
  const distant=field.unit>=steps[2]
  const local=distant?undefined:catchment?.local(field,radius)
  const inset=field.unit===steps[0]?1.6:0
  const plazas=plazaPlan(city).at
  let work=0
  const front=read?{lights:new Uint32Array(16),x:0,z:0,u:0,v:0}:undefined
  const measured:ReturnType<ReadWindows>[]=[]
  const total=local?.wards.length??city.wards.length
  for(let row=0;row<total;row++){
    const i=local?.wards[row]??row
    if(++work>=512){work=0;yield}
    const ward=city.wards[i], x=ward[0],z=ward[1]
    if(Math.abs(x-field.x)>radius||Math.abs(z-field.z)>radius)continue
    const [,,u,v,level,d,c,s,start,count,,seed]=ward
    // Bit zero is the suspended deck flag. Never black out older avenues
    // between supports all the way down to the ground.
    const below=level-((seed&1)?32:d)
    draw(x,z,u,v,c,s,below,level,0)
    const plaza=plazas.get(ward)
    if(plaza)for(const {box:[a,b,w,l,y,h,r,t]} of plazaBoxes(plaza)){
      draw(a,b,w,l,r,t,Math.min(y,level+17.8),y+h,h>6?shut:0)
    }
    if(distant){
      // At this spacing the streets are narrower than a texel. A
      // representative cornice carries steep ridges into the far survey.
      let sum=catchment?.heights[i]??0
      if(!catchment)for(let j=start;j<start+count;j++)if(!plaza||!retired(plaza,j))sum+=address(city,j)[4]
      if(count)draw(x,z,u-14,v-14,c,s,below,level+sum/count*.73)
    }else for(let j=start;j<start+count;j++){
      if(plaza&&retired(plaza,j))continue
      const [a,b,w,l,h,f,k,turn]=address(city,j)
      const wx=x+a*c+b*s,wz=z-a*s+b*c
      const type=templates?.[j]??(f*4+k),profile=profiles[type]
      if(profile?.length){
        const r=turn===0?c:turn===1?-s:turn===2?-c:s
        const t=turn===0?s:turn===1?c:turn===2?-s:-c
        let openings=0
        if(read&&front){
          if(!measured[type]){
            measured[type]=read(type,w,l,h)
            yield
          }
          const {sections}=measured[type]
          front.u=2/w;front.v=2/l
          for(let q=0;q<16;q++)openings|=front.lights[q]=turnWindows(sections[q],r,t)
        }
        const stamp=openings?front:undefined
        for(const m of profile){
          if(stamp){stamp.x=m.x;stamp.z=m.z}
          draw(wx+m.x*r+m.z*t,wz-m.x*t+m.z*r,Math.max(1,m.u-inset),Math.max(1,m.v-inset),r,t,below,level+m.top,
            stamp?wall(0,m.top):shut,stamp)
        }
      }else draw(wx,wz,(turn%2?l:w)-inset,(turn%2?w:l)-inset,c,s,below,level+h+(f>=9&&f<=15?22:0))
    }
    if(!distant||!catchment)work+=count
    if(read&&work>=32){work=0;yield}
  }
  if(city.gate)for(const {box} of gateBoxes(city.gate,{x:field.x,z:field.z,radius})){
    const [x,z,u,v,low,h,c,s]=box
    draw(x,z,u,v,c,s,low,low+h,h>6?shut:0)
    if(++work>=512){work=0;yield}
  }
  if(!distant)for(const {box} of motorwayBoxes(city, {x:field.x,z:field.z,radius})){
    const [x,z,u,v,low,h,c,s]=box
    draw(x,z,u,v,c,s,low,low+h,u<4.25&&h>15.5?shut:0)
    if(++work>=512){work=0;yield}
  }
  const links=local?.galleries.length??city.galleries?.length??0
  if(!distant)for(let row=0;row<links;row++){
    const [i,j]=city.galleries![local?.galleries[row]??row]
    if(++work>=512){work=0;yield}
    const a=city.wards[i]
    if(Math.abs(a[0]-field.x)>radius||Math.abs(a[1]-field.z)>radius)continue
    const {x,z,u,v,c,s,bottom,level}=section(a,city.wards[j])!
    draw(x,z,u,v,c,s,bottom,level,0)
  }
}
