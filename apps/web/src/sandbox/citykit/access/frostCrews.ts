import type { Capital } from '../../urban/chart'
import type { Rect } from './routes'
import { curbWalk } from './frostWalks'

// The motorway terminal sits outside the building lots and is drawn by
// the road installer. Its two inward-facing lifts stand 19 m off axis.
// Measure the shutter face with the same route yaw and owner as that
// installer. Origins are ward-local, signed metres all the way to pour.
type Crew = Rect & { readonly crew: true }
const survey = new WeakMap<Capital, Map<number, Crew[]>>()
const empty: readonly Crew[] = []
const sill = 19 - 2.932, stem = curbWalk-.144, edge = 2.017
export function crewLinks(city: Capital, i: number): readonly Crew[] {
  if (!city.motorways?.length) return empty
  let index = survey.get(city)
  if (!index) {
    index = new Map<number, Crew[]>()
    survey.set(city,index)
    for (const road of city.motorways) {
      if (!road.length) continue
      const [,,,,,,c,s] = city.wards[road[0][3]-1]
      for (const [east,,south,owner,role] of road) {
        if (role !== 1 && role !== 2) continue
        const [e,n,u,v,,,a,b] = city.wards[owner-1]
        for (const hand of [-1,1]) {
          const dx = east + hand*s*sill - e, dz = south + hand*c*sill - n
          const x = dx*a-dz*b, z = dx*b+dz*a
          const end = Math.abs(z)+.456
          if (Math.abs(x)+edge > u || end > v || end <= stem) continue
          const entries = index.get(owner-1) ?? []
          entries.push({x, z:Math.sign(z)*(stem+end)*.5, u:edge, v:(end-stem)*.5, crew:true})
          index.set(owner-1,entries)
        }
      }
    }
  }
  return index.get(i) ?? empty
}
