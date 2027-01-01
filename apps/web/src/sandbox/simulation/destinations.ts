import { flightStands, selectedStand, type Stand } from '../berths/operations.ts'
import { startChart } from './chartTransfer.ts'
import { noonLongitude,usualMinutes } from './sun.ts'
import { homeSeed, ports } from './home.ts'
import { thresholdFinal } from '../flightdeck/runway.ts'
import { preset, validStart, type Mission, type Setup, type Start } from './schema.ts'
import { mostDays, portOf, siteFor, type Place } from './worlds.ts'

export type Destination = {
  id: string
  title: string
  mission: Mission
  place: Place
  kind: 'City' | 'Terrain' | 'Ocean' | 'Coordinates'
  stands?: Stand[]
}

// These are bookmarks, with no seed, weather, material or flight model of
// their own. The chart underneath a typed coordinate is resolved identically.
const cities: Destination[] = (['dustport','spaceport','snowport'] as const).map(mission => {
  const port = portOf(mission)!
  return { id: port.id, title: port.name, mission, place: port.place, kind: 'City', stands: flightStands(port.layout) }
})
const interior = [
  ['forest', 'Forest clearing'], ['marsh', 'Estuary'], ['alpine', 'Alpine range'],
  ['meadow', 'High meadow'], ['ice', 'Ice field'], ['badlands', 'Badlands'], ['dune', 'Dune sea'],
] as const
// A storm off the westward island, and the sea directly under the entry vector.
export const island: Destination = {id:'island',title:'Island coast',mission:'meadow',place:[-800_000,1_880_000],kind:'Ocean'}
export const mountainMeadow: Destination = {
  id:'mountain-meadow',title:'Mountain meadow',mission:'meadow',place:[38_182_437,134_500_705],kind:'Terrain',
}
export const destinations: Destination[] = [
  ...cities, island, {id:'origin', title:'Equatorial ocean',mission:'meadow',place:[0,0],kind:'Ocean'},
  mountainMeadow,
  ...interior.map(([mission,title]):Destination => ({id:mission,title,mission,place:siteFor(mission)!.place,kind:'Terrain'}))
]

export const samePlace = (a: Place,b: Place) => a[0]===b[0] && a[1]===b[1]
export function atPlace(place: Place): Destination {
  return destinations.find(d => samePlace(d.place,place)) ??
    {id:'custom',title:'Custom location',mission:'meadow',place,kind:'Coordinates'}
}
export function coordinates(latitude:string,longitude:string):Place|undefined {
  const number = (s:string) => /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s.trim()) ? Number(s) : NaN
  const a = number(latitude), b = number(longitude)
  if (!(Math.abs(a)<=90 && Math.abs(b)<=180)) return
  return [Math.round(a*1e6), Math.round(b*1e6)]
}
export function standLabel(s:Stand) {
  const kind = s.capital?'Capital berth':s.type==='pad'?'Pad':s.type==='upper'?'Upper deck':s.type==='terrace'?'Terrace':'Bay'
  return s.id+' · '+kind
}
export function firstStand(d:Destination) {
  return d.stands?.find(s=>s.id==='P1')?.id
}
export type Placement = {place: Place, start: Start, height: number, stand?: string, day?: number, heading?: number, minutes?:number, weather?:number}
export function placeShip(p:Placement, previous?:Setup): Setup | undefined {
  const site = atPlace(p.place)
  if (p.start==='ditch' && (p.stand!==undefined || site.kind!=='Ocean'))return
 if (p.start==='final' && (p.stand!==undefined ||
    !ports.some(port=>samePlace(p.place,thresholdFinal(port.layout,port.place,p.heading===180).place)))) return
  if (p.start==='landed' && site.kind==='Ocean') return
  if (p.day!==undefined && !(Number.isInteger(p.day) && p.day>=0 && p.day<=mostDays)) return
  const s:Setup = {...preset(site.mission),place:p.place,seed:homeSeed,globe:true,
    start:p.start,height:p.height,shield:p.start==='orbit'?500:0}
  if (p.minutes!==undefined && !(Number.isInteger(p.minutes)&&p.minutes>=0&&p.minutes<1440)) return
  s.noon=noonLongitude(p.place,p.minutes??usualMinutes)
  if(p.weather!==undefined)s.weather=p.weather
  if (p.day) s.day=p.day
  if (p.heading!==undefined) s.heading=p.heading
  if (previous?.vehicle) s.vehicle=previous.vehicle
  if (previous?.hull) s.hull=previous.hull
  if (p.stand!==undefined) {
    if (p.start==='orbit' || !selectedStand({...s,stand:p.stand})) return
    s.stand=p.stand
  } else if (site.stands && p.start!=='orbit') s.stand=firstStand(site)
  if (validStart(s)) return startChart(s)
}
// Arrivals is another way to request an approach above a real port.
// A landed or orbit placement cannot leak into Restart above or Fly-in.
export function flyIn(s:Setup,stand?:string):Setup {
  const {start:_,startPlace:_p,height:_h,heading:_a,stand:_s,...options}=s
  const local=s.globe&&s.place?atPlace(s.place):undefined
  const next=local?.kind==='City'?{...options,mission:local.mission,seed:homeSeed}:options
  return stand?{...next,stand}:next
}

export const startingCity = cities.find(d=>d.mission==='dustport')!
