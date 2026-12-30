import type { Capital, Range } from '../../urban/chart'
import type { Road } from '../../urban/motorways/section'
import type { StationBox } from '../../simulation/sites'
import { workSide } from '../mobility/ordinary/workSide.ts'

export type Seat = {
  x: number; y: number; z: number; station: number; low: boolean
  c: number; s: number; stretch: number; repair: number
}
type Schedule = Map<Road, Seat[][]>
type Chord = { road: Road; x: number; y: number; z: number; dx: number; dz: number; span: number }
const shelves = new WeakMap<Capital, Schedule>()
const cells = 96
// The orbital land survey reserves a 19 m crown above a motorway.
export const high = 18.93
export const low = 8.91
export const postHalf = 1.217, postRadius = .219
export const beamHalf = 2.08, beamReach = 11.74, beamDrop = 3.34
// A 13 m girder and its parabolic chord descend no more than 33.7 m.
// Use the underpass type near the entire upper road, including clips.
function crossing(index: Map<string, Chord[]>, road: Road, x: number, y: number, z: number) {
  const a = Math.floor(x / cells), b = Math.floor(z / cells)
  let clearance = Infinity
  for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) {
    const nearby = index.get(u + ',' + v)
    if (!nearby) continue
    for (const c of nearby) {
      if (c.road === road || c.y < y - 13 || c.y > y + high + 34.6) continue
      const p = x - c.x, q = z - c.z
      const t = Math.max(0, Math.min(c.span, p * c.dx + q * c.dz))
      if ((p - t * c.dx) ** 2 + (q - t * c.dz) ** 2 > 26.8 ** 2) continue
      clearance = Math.min(clearance, c.y - y - 33.7)
    }
  }
  return clearance
}

/** Keep the surveyed pole position independent of any distance-dependent
 * cut count. Index each chord by station so the renderer and flight
 * envelope choose the same support even at a sheared transverse joint. */
export function mastSchedule(city: Capital): Schedule {
  const known = shelves.get(city)
  if (known) return known
  const layout: Schedule = new Map()
  const index = new Map<string, Chord[]>()
  const paths = city.motorways ?? []
  for (const road of paths) {
    const seats: Seat[][] = Array.from({ length: road.length }, () => [])
    layout.set(road, seats)
    for (let i = 1; i < road.length; i++) {
      const [x, y, z] = road[i - 1]
      const dx = road[i][0] - x, dz = road[i][2] - z
      const span = Math.hypot(dx, dz)
      if (!(span > 0)) continue
      const c: Chord = { road, x, y, z, dx: dx / span, dz: dz / span, span }
      const n = Math.ceil(span / cells)
      let prev = ''
      for (let j = 0; j <= n; j++) {
        const key = Math.floor((x + dx * j / n) / cells) + ',' + Math.floor((z + dz * j / n) / cells)
        if (key === prev) continue
        const bin = index.get(key)
        if (bin) bin.push(c)
        else index.set(key, [c])
        prev = key
      }
    }
  }
  for (const [road, seats] of layout) {
    const station = new Float64Array(road.length)
    let start = 0
    for (let i = 1; i < road.length; i++) {
      const [x,,z] = road[i - 1]
      station[i] = station[i - 1] + Math.hypot(road[i][0] - x, road[i][2] - z)
      if (!road[i][4] && i !== road.length - 1) continue
      const a = station[start] + (start === 0 ? 47 : 16)
      const b = station[i] - (i === road.length - 1 ? 47 : 16)
      if (b >= a) schedule(city, road, seats, station, start, i, a, b, index)
      start = i
    }
  }
  shelves.set(city, layout)
  return layout
}

// Reserve full-sized repair cuts first. Fill the spaces between them
// with regular stations, keeping both lift throats and sign portals free.
// Every station here is measured along the uncut survey, including bends.
function schedule(city:Capital, road:Road, seats:Seat[][], stations:Float64Array,
  first:number, last:number, a:number, b:number, index:Map<string, Chord[]>) {
  const targets:{distance:number;repair:number}[]=[]
  const host=city.wards[road[0][3]-1]
  if(!host)return
  for(let i=first+1;i<=last;i++){
    const span=stations[i]-stations[i-1]
    const count=Math.max(1,Math.round(span/36)),length=span/count
    for(let k=1;k+1<count;k++){
      const repair=workSide(road[0][3],i,k,count,length)
      if(!repair)continue
      const distance=stations[i-1]+(k+.5)*length
      if(distance>=a&&distance<=b)targets.push({distance,repair})
    }
  }
  const edge=Math.min(9,Math.max(0,(b-a-36)*.5))
  if(!targets.length&&b-a<36)targets.push({distance:(a+b)*.5,repair:0})
  if(!targets.length||targets[0].distance>=a+edge+29)
    targets.unshift({distance:a+edge,repair:0})
  if(b-edge-targets[targets.length-1].distance>=29)
    targets.push({distance:b-edge,repair:0})
  function seat(chord:number,distance:number,repair:number):Seat|undefined{
    const lo=stations[chord-1],hi=stations[chord],span=hi-lo
    if(span<4.5)return
    // Seat parallel to the actual median. The deck is sheared on a
    // bend, so its perpendicular width is the transverse projection.
    const p=road[chord-1],q=road[chord]
    const c=(q[0]-p[0])/span,s=(p[2]-q[2])/span
    const stretch=c*host[6]+s*host[7]
    if(stretch<.68)return
    const at=Math.max(lo+2.18,Math.min(hi-2.18,distance))
    const x=p[0]+c*(at-lo),z=p[2]-s*(at-lo),y=road[0][1]
    const room=crossing(index,road,x,y,z)
    if(room<low+.27)return
    return {x,y,z,station:at,c,s,stretch,repair,low:room<high+.82}
  }
  let chord=first+1,previousChord=chord
  let previous:Seat|undefined
  function place(distance:number,repair:number){
    while(chord<last&&stations[chord]<distance)chord++
    const next=seat(chord,distance,repair)
    if(!next)return
    // A low pair casts a much shorter pool. Infill only between two
    // underpass heads on the same support interval. Keep the opening
    // through a sign gantry free and re-survey the actual middle chord.
    if(next.low&&previous?.low&&next.station-previous.station>30){
      const middle=(previous.station+next.station)*.5
      let k=previousChord
      while(k<chord&&stations[k]<middle)k++
      const extra=seat(k,middle,0)
      if(extra&&extra.station-previous.station>=12&&next.station-extra.station>=12)
        seats[k].push({...extra,low:true})
    }
    seats[chord].push(next)
    previous=next
    previousChord=chord
  }
  for(let j=0;j<targets.length;j++){
    const {distance,repair}=targets[j]
    if(j){
      const prev=targets[j-1].distance
      const n=Math.ceil((distance-prev)/55)
      for(let step=1;step<n;step++)place(prev+(distance-prev)*step/n,0)
    }
    place(distance,repair)
  }
}

/** Two tight boxes preserve the open traffic lanes under each high
 * arm. The outboard flood housings live inside the existing pylons. */
export function* mastBoxes(city: Capital, range?: Range): Generator<{ box: StationBox }> {
  for (const [road, segments] of mastSchedule(city)) {
    if (!road.length) continue
    for (const segment of segments) for (const seat of segment) {
      const { x, y, z, c, s, stretch } = seat
      if (range && Math.max(Math.abs(range.x - x), Math.abs(range.z - z)) > range.radius + 12) continue
      const top = seat.low ? low : high
      yield { box: [x, z, postHalf, postRadius * stretch, y + 1.035, top - 1.035, c, s] }
      yield { box: [x, z, beamHalf, beamReach * stretch, y + top - beamDrop, beamDrop, c, s] }
    }
  }
}
