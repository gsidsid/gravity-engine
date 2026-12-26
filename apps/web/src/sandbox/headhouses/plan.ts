import { field, type PortTheme } from '../berths/reserve'
import { pierGates } from './access'
import type { Pose } from '../port/fabrication'

// Local -Z points through the public entrance. Height and widths are
// survey constraints, so the installation needs no nonuniform scaling.
export type Pier = {
  theme: PortTheme
  index: number
  pose: Pose
  w: number
  d: number
  height: number
  kind: number
  front: number
}

export function survey(theme: PortTheme): Pier[] {
  const gates = pierGates(theme)
  return field(theme).piers.map(([x, z, u, v, height, kind], index) => {
    const { dx, dz } = gates[index]
    const turn = dx ? -dx : dz === 1 ? 2 : 0
    const w = dx ? v : u, d = dx ? u : v
    return { theme, index, pose: [x, 0, z, turn], w, d, height, kind, front: 31 - d }
  })
}

export function place({pose:[x,,z,t=0]}: Pier, u:number, y:number, v:number):Pose {
  const c = t === 0 ? 1 : t === 2 ? -1 : 0
  const s = t === 2 ? 0 : t
  return [x + c*u + s*v, y, z - s*u + c*v, t]
}
