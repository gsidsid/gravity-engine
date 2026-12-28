import type { PortTheme } from '../../berths/reserve'
import type { Eye } from '../../metropolis/intercity'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { yard } from '../../urban/admiralty/works'
import type { Streets } from '../../urban/batches'
import { hands } from '../interline/section'
import type { Route } from '../mobility/lines'
import type { supplies } from '../mobility/regional'
import { cartridge } from './heads'
import { aperture, regionalArm } from './regionalArm'
import { regionalSign } from './regionalSigns'
import { type Reading, regionalSeats } from './regionalSurvey'

export function regionalPost(g:Works,theme:PortTheme,lod:number,mode:number,reading:Reading,key:number){
  const d=yard(g,theme,lod)
  const narrow=mode===3, h=aperture(narrow)
  const optic=metal.optic(d.ice?0xffdbaf:d.dry?0xffe0af:0xd2f4ec)
  for(const s of hands)for(const u of narrow?[3.35]:[4.5,9.9])
    cartridge(g,lod,0,h,s*u,narrow?2.874:3.257,1.972,.699,optic,d.service)
  regionalArm(d,narrow)
  regionalSign(d,mode,reading,key)
}

/** Bind once for each route. The posts stand vertically at surveyed
 * bearings, leaving the articulated joints and their grades alone.
 * A1 and both rings use their own installations. */
export function localArms(line:Route,theme:PortTheme,streets:Streets,stock:ReturnType<typeof supplies>) {
  const lamps=regionalSeats(line).map(q=>{
    const {mode,reading,district,direction}=q
    const label=reading+(district?'-'+district:'')
    // Register the silhouette in the normal loading queue. A transient
    // fallback created after startup has no request at long range.
    const part=stock('regional street lantern '+mode+'/'+label,
      (g,l)=>regionalPost(g,theme,l,mode,reading,district))
    return {...q,c:line.dx*direction,s:-line.dz*direction,part}
  })
  return (eye:Eye,along:number)=>{
    // Use the sorted chainage to reject kilometres of identical
    // fixtures before projecting any individual visibility sphere.
    const limit=5600
    if(!lamps.length||Math.abs((eye.z-line.z)*line.dx-(eye.x-line.x)*line.dz)>limit)return
    let i=0,b=lamps.length
    while(i<b){
      const m=(i+b)>>>1
      if(lamps[m].at<along-limit)i=m+1
      else b=m
    }
    for(;i<lamps.length&&lamps[i].at<along+limit;i++){
      const {x,y,z,c,s,part}=lamps[i]
      const distance=Math.hypot(x-eye.x,y+9-eye.y,z-eye.z)
      // Keep a source behind the driver until it is outside the light
      // survey. Turning the camera must not extinguish the road ahead.
      if(distance>454&&!streets.visible(x,y+9,z,line.mode===3?12:17))continue
      if(distance<limit)streets.stand(part(distance),x,y,z,c,s)
    }
  }
}
