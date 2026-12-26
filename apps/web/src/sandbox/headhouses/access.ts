import { field, type PortTheme } from '../berths/reserve.ts'

// The survey breaks into groups of three service piers. Face the infield
// except where an adjacent pad, a tower or the express viaduct cuts off
// approach. At Frost the two west transfer halls face one another across
// the break in the freight line. Coordinates are in the runway frame.
const approaches = {
  alpine: ['SEE', 'EEE', 'EEN', 'ENN', 'WNW', 'NWN', 'WWW', 'WSS', 'SSS'],
  ice: ['SES', 'ENE', 'NEE', 'NNN', 'WNW', 'SNN', 'SWW', 'SSW', 'SSS'],
  badlands: ['ESE', 'ESE', 'ENE', 'NNN', 'NNN', 'NNW', 'WWW', 'WWS', 'SSS', 'S'],
}

export interface PierGate {
  x: number
  z: number
  dx: number
  dz: number
}

// Road meets the 22 m arrivals cut at grade exactly on the envelope.
// Directions point from the door to the road.
export function pierGates(theme: PortTheme): PierGate[] {
  const faces = approaches[theme].join('')
  return field(theme).piers.map(([x, z, u, v], i) => {
    const face = faces[i]
    const dx = face === 'E' ? 1 : face === 'W' ? -1 : 0
    const dz = face === 'S' ? 1 : face === 'N' ? -1 : 0
    return { x: x + dx * u, z: z + dz * v, dx, dz }
  })
}
