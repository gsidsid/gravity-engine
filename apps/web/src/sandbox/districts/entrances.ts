import { pockets } from '../port/arcticLinks.ts'

// End of the painted lanes, and their outward unit vector. These are
// chart positions in metres, not a second collection of terrain heights.
// At Frost use the survey of the moving express rather than the grading
// rectangle. Its irregular station forecourts extend to different depths.
export type Entrance = readonly [x: number, z: number, normalX: number, normalZ: number]
export const frostGates = pockets.map(([x, z, yaw, , depth]): Entrance => {
  const u = yaw === 0 ? 1 : yaw === 2 ? -1 : 0
  const v = Math.abs(yaw) === 1 ? -yaw : 0
  return [x + u * (depth - 18), z + v * (depth - 18), u, v]
})

// The western bend carries a bonded-freight underpass. The rail
// centreline is 322 m off its tangent centre. The tunnel mouth faces
// radially outward so this gate can feed the northwest relief directly.
const diagonal = -Math.SQRT1_2
export const westBend: Entrance = [-1718 + 322 * diagonal, -1338 + 322 * diagonal, diagonal, diagonal]
frostGates.push(westBend)

// Rail heads, loading lifts and the service streets at the heads of
// Range's long depot rows. No arrival cuts across the paved centre.
// Each threshold is twelve metres inside the retaining wall. Keep
// this list at true survey coordinates, independently of the relief.
export const rangeWalls: Entrance[] = [
  [-1287, -965, -1, 0],
  [-1282, -478, -1, 0],
  [-1282, 54, -1, 0],
  [-1282, 601, -1, 0],
  [-1277, 894, -1, 0],
  [1599, -702, 1, 0],
  [1599, -417, 1, 0],
  [1593, 61, 1, 0],
  [1593, 329, 1, 0],
  [1588, 839, 1, 0],
  [-821, -1069, 0, -1],
  [-457, -1069, 0, -1],
  [518, -1040, 0, -1],
  [1237, -1093, 0, -1],
  [-1011, 1112, 0, 1],
  [-531, 1112, 0, 1],
  [773, 1126, 0, 1],
  [1334, 1126, 0, 1],
]
const range: Entrance[] = rangeWalls.map(([x, z, u, v]) => [x - 12 * u, z - 12 * v, u, v])

// Copper's open ore sheds, transfer towers and condenser yards.
const copper: Entrance[] = [
  [-1583, -805, -1, 0],
  [-1574, -232, -1, 0],
  [-1584, 305, -1, 0],
  [-1571, 1165, -1, 0],
  [1486, -965, 1, 0],
  [1576, -295, 1, 0],
  [1566, 504, 1, 0],
  [1583, 1124, 1, 0],
  [-951, -1497, 0, -1],
  [-296, -1500, 0, -1],
  [362, -1443, 0, -1],
  [1034, -1507, 0, -1],
  [-1197, 1449, 0, 1],
  [-380, 1473, 0, 1],
  [384, 1475, 0, 1],
  [1052, 1504, 0, 1],
]

// Solar concessions provide an open drive-through exchange. All other
// stops use the outside face of a surveyed building with a free apron.
const driveThrough = new Set([copper[7], copper[8], copper[11], copper[13]])
export function loadingOffset(theme: string, gate: Entrance) {
  if (theme === 'badlands') return driveThrough.has(gate) ? -5 : 14
  if (theme === 'ice') return gate === westBend ? -3.2 : 23.6
  return -8
}

export function entrances(theme: string) {
  return theme === 'ice' ? frostGates : theme === 'badlands' ? copper : range
}
