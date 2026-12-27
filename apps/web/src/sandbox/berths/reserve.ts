import airfields from './airfields.json' with { type: 'json' }
import { entrances } from '../districts/entrances.ts'
import type { District } from '../simulation/sites'

export type PortTheme = keyof typeof airfields
export function portTheme(theme: string): PortTheme {
  return theme === 'ice' || theme === 'badlands' ? theme : 'alpine'
}

export function field(theme: string) {
  return airfields[portTheme(theme)]
}

// Transfer stands at the end of the apron access lanes. A regional service
// takes priority when a route through the mountains reaches the same gate.
export function aprons(theme: string, districts?: readonly District[]) {
  if (theme !== 'alpine' || !districts?.some(d => d.outpost)) return []
  const depths = [320,220,357,269,248,176,275,386,283,281,284,217,282,230,281,351,230,291]
  return entrances(theme).map((gate, i) => ({
    x: gate[0] + gate[2] * depths[i],
    z: gate[1] + gate[3] * depths[i],
    gate,
  }))
}

// Survey coordinates are in metres. The outer taxiways and turbine halls
// share this exclusion with regional road routing and foliage scatter.
// Earlier charts do not have the outlying field installations.
export function reserve(theme: string, districts?: readonly District[], roads = false) {
  if (!districts?.some(d => d.outpost)) return () => Infinity
  const { areas, piers, pads, bays, carrier, terraces, capital } = field(theme)
  const lots = roads
    ? [...piers, ...terraces, ...bays.map(([x, z]) => [x, z, 108, 103]), ...pads.map(([x,z]) => [x,z,80,80])]
    : areas
  if (roads && capital) lots.push([capital.x,capital.z,capital.wing,capital.end])
  if (roads && carrier) lots.push([carrier[0],carrier[1],carrier[2],carrier[2]])

  // A road search probes millions of points. Outside each cell's
  // neighbourhood neither the vehicle clearance nor the 48 m scatter
  // feather can depend on another plaza.
  const cells = new Map<number, number[][]>()
  const bin = (n: number) => Math.floor(n / 256)
  for (const lot of lots) {
    const [x,z,u,v] = lot
    for(let j=bin(z-v-80); j<=bin(z+v+80); j++)
      for(let i=bin(x-u-80); i<=bin(x+u+80); i++){
        const key=i+64*j
        let cell=cells.get(key)
        if (!cell) cells.set(key, cell=[])
        cell.push(lot)
      }
  }
  return (x: number, z: number) => {
    if (Math.abs(x) > 4650 || Math.abs(z) > 4650) return Infinity
    const cell = cells.get(bin(x)+64*bin(z))
    if(!cell) return Infinity
    let near = Infinity
    for (let i = 0; i < cell.length; i++) {
      const a = cell[i]
      near = Math.min(near, Math.max(Math.abs(x - a[0]) - a[2], Math.abs(z - a[1]) - a[3]))
    }
    return near - 14
  }
}

// One or two white bars behind the bird mark on the passenger flight deck.
export const upperIds = ['U1', 'U2'] as const
export function hasStand(theme:string,id:unknown){
  if(typeof id!=='string')return false
  if(Object.hasOwn(airfields,theme)&&upperIds.some(code=>code===id))return true
  const {bays,pads,terraces,prefix,capital}=field(theme)
  if(capital&&id===prefix+(bays.length+1))return true
  return pads.some((_,i)=>id==='P'+(i+1))||bays.some((_,i)=>id===prefix+(i+1))||
    terraces.some((_,i)=>id===prefix+(i+1)||i!==1&&(id===prefix+(i+1)+'-A'||id===prefix+(i+1)+'-C'))
}
