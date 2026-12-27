import type { PortTheme } from '../../../berths/reserve'

export type LocalPad = {
  /** Stable gate-local radio designator. */
  id: string
  x: number
  y: number
  z: number
  /** Protected touchdown cylinder, metres. */
  radius: number
  /** Radians from gate +Z toward +X. */
  heading: number
  occupied: boolean
}

// Importable by the journey planner without pulling in any scene code.
// Y is the actual upper wear plate. All approaches are vertical, with
// no bridges, passenger shells, luminaires or louvres in these circles.
const rows = {
  alpine:   { prefix:'RA', x:2496, y:547, z:-916, step:168, lead:58 },
  ice:      { prefix:'FI', x:3550, y:238, z:-1258, step:180, lead:66 },
  badlands: { prefix:'CD', x:1864, y:82, z:-559, step:168, lead:0 },
}
export function localPads(theme: PortTheme): LocalPad[] {
  const {prefix,x,y,z,step,lead}=rows[theme]
  return [0,1,2].map(i=>({
    id:prefix+(i+1), x:x+i*step, y, z:z+(i===1 ? lead : 0),
    radius:47, heading:0, occupied:i===2,
  }))
}
