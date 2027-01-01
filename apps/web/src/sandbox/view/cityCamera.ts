import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { urbanStructures, type SitePlan, type StationBox, type UrbanLot } from '../simulation/sites.ts'
import { address, building } from '../urban/chart.ts'
import { gateBoxes } from '../urban/admiralty/survey.ts'
import { section } from '../urban/galleries/section.ts'
import { smooth } from './navigation.ts'

type Box = StationBox | UrbanLot
export type CityArm = (direction: Vector3, range: number) => void
const reach = 320, travel = 112

// Only the nearby street can cross the chase arm. Expand its addresses
// directly from the survey, even before its visible models are built.
// Keep a margin for movement so the set cannot pop at a window boundary.
function around(plan: SitePlan, east: number, south: number) {
  const radius = reach + travel + 12
  const nearby: Box[] = []
  function add(box: Box) {
    const width = box[2], depth = box[3], c = Math.abs(box[6]), s = Math.abs(box[7])
    if (Math.abs(east - box[0]) <= radius + width*c + depth*s &&
        Math.abs(south - box[1]) <= radius + width*s + depth*c) nearby.push(box)
  }
  for (const [x,z,u,v,h] of plan.central) add([x,z,u,v,plan.base,h,1,0])
  for (const d of plan.districts) {
    if (Math.abs(east-d.x)>radius+d.halfX || Math.abs(south-d.z)>radius+d.halfZ) continue
    for (const [x,z,u,v,h] of d.blocks) add([x,z,u,v,d.base,h,1,0])
  }
  const { capital, ...base } = plan
  for (const {box} of urbanStructures(base)) add(box)
  if (!capital) return nearby
  const wards = capital.wards
  for (let i = 0; i < wards.length; ++i) {
    const row = wards[i], limit = radius + row[2] + row[3]
    if (Math.abs(east-row[0])>limit || Math.abs(south-row[1])>limit) continue
    const [x,z,u,v,y,d,c,s,first,count] = row
    add([x,z,u,v,y-d,d,c,s])
    for (let j=first; j<first+count; ++j) add(building(row,address(capital,j)))
  }
  const galleries = capital.galleries
  if (galleries) for (let i=0; i<galleries.length; ++i) {
    const pair = galleries[i], a = wards[pair[0]]
    if (Math.abs(east-a[0])>radius+450 || Math.abs(south-a[1])>radius+450) continue
    const roof = section(a,wards[pair[1]])
    if (roof) add([roof.x,roof.z,roof.u,roof.v,roof.bottom,roof.level-roof.bottom,roof.c,roof.s])
  }
  if (capital.gate) for (const {box} of gateBoxes(capital.gate,{x:east,z:south,radius})) add(box)
  return nearby
}

/** Raise a chase view over a façade or stop the horizontal reach short
 * of it, whichever needs less pitch. Keep the requested range, azimuth
 * and drag state. The same query also serves future terrain previews. */
export function cityCamera() {
  // The camera outlives the active surface. Leaving a port must release
  // its full survey, even when the next flight has no city at all.
  const cache = new WeakMap<SitePlan,{east:number,south:number,boxes:Box[]}>()
  let windows: Box[] = [], x=0, z=0, y=0
  const clear: CityArm = (direction,range) => {
    const side = Math.hypot(direction.x,direction.z)
    if (side<1e-6 || !windows.length) return
    const dx=direction.x/side, dz=direction.z/side
    const start=Math.atan2(direction.y,side)
    let pitch=start
    for (let i=0; i<windows.length; ++i) {
      const b=windows[i], c=b[6], s=b[7]
      const a=(x-b[0])*c-(z-b[1])*s, h=(x-b[0])*s+(z-b[1])*c
      const u=dx*c-dz*s, v=dx*s+dz*c
      const distance=Math.max(Math.abs(a)-b[2],Math.abs(h)-b[3])
      const bottom=b[4]-y, top=bottom+b[5]
      // An enclosing planning volume can contain an open hangar. Never
      // force the eye through its roof to escape that volume.
      if (distance<=0 || distance>reach || distance>range+5) continue
      const margin=Math.min(4,distance*.62)
      const miss=Math.abs(a*v-h*u)-Math.abs(v)*b[2]-Math.abs(u)*b[3]
      if (miss>=margin) continue
      const w=b[2]+margin, d=b[3]+margin
      // Intersect the horizontal ray with the oriented footprint. A
      // thin wall between two terrain samples still blocks the picture.
      if (Math.abs(u)<1e-9 && Math.abs(a)>w || Math.abs(v)<1e-9 && Math.abs(h)>d) continue
      const loU=Math.abs(u)<1e-9?-Infinity:(-Math.sign(u)*w-a)/u
      const loV=Math.abs(v)<1e-9?-Infinity:(-Math.sign(v)*d-h)/v
      const hiU=Math.abs(u)<1e-9?Infinity:(Math.sign(u)*w-a)/u
      const hiV=Math.abs(v)<1e-9?Infinity:(Math.sign(v)*d-h)/v
      const enter=Math.max(loU,loV), leave=Math.min(hiU,hiV,range)
      if (enter>=leave || leave<=0) continue
      // Preserve an unobstructed view under raised decks and bridges.
      if (bottom>0 && Math.tan(start)*leave+1<bottom) continue
      const raised=top+2.5
      const angle=raised<=0 ? Math.atan2(raised,leave) :
        Math.min(Math.atan2(raised,Math.max(.25,enter)), Math.acos(Math.max(0,enter)/range))
      const weight=(1-smooth(0,margin,miss))*(1-smooth(reach-68,reach,enter))*(1-smooth(range-2,range,enter))
      pitch=Math.max(pitch,start+weight*(Math.min(1.546,angle)-start))
    }
    if (pitch>start) direction.set(dx*Math.cos(pitch),Math.sin(pitch),dz*Math.cos(pitch))
  }
  return (plan: SitePlan, east: number, south: number, altitude: number): CityArm => {
    x=east; z=south; y=altitude
    let cell=cache.get(plan)
    if (!cell || Math.max(Math.abs(x-cell.east),Math.abs(z-cell.south))>travel) {
      cell={east,south,boxes:around(plan,x,z)}
      cache.set(plan,cell)
    }
    windows=cell.boxes
    return clear
  }
}
