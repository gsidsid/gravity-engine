import envelopes from './layout.json'

// Metres in the local runway frame, +X east, +Z south, deck elevation 0.
// These locations are shared with headless collision. The entire interior
// of each hall, control tower, tank farm and crane yard is conservatively
// occupied, including overhangs, aerials and all roof equipment.
export type Footprint = [x: number, z: number, halfX: number, halfZ: number, height: number]
export const footprints: readonly Footprint[] = envelopes as Footprint[]
export const padRadius = 40
export const runwayHalfSize = [80, 810] as const

// Extents of the improved surface inside the larger, graded terrain.
// The core contains the runway, two aprons and their paved overrun.
export const pavementBounds = { west: -1310, east: 1660, north: -1160, south: 1180, core: 245 } as const

// Building envelopes reserve depth for door canopies and pedestrian entrances,
// lateral clearance for rain gutters, and height for ventilation and antennas.
export const halls = footprints
  .slice(0, 3)
  .map(([x, z, u, v, h], i) => [-Math.sign(x), x, z, 2 * (v - 3), 2 * (u - 4), h - 2, i !== 1] as const)
export const blocks = footprints
  .slice(3, 9)
  .map(([x, z, u, v, h]) => [x, z, 2 * (v - 2), 2 * (u - 6), h - 5, -Math.sign(x)] as const)
export const control = [footprints[9][0], footprints[9][1]] as const
export const bridge = footprints[10]
export const storage = footprints.slice(11, 14)

// Heading, livery, tanker. The safety envelopes include mirrors and tow bars.
const fleet = [
  [1, 0, 1],
  [-1, 1, 0],
  [1, 2, 0],
  [1, 0, 1],
  [-1, 2, 0],
  [-1, 0, 0],
  [1, 1, 0],
  [-1, 2, 0],
  [1, 0, 1],
  [1, 3, 1],
  [-1, 0, 0],
]
export const vehicles = footprints.slice(14, 25).map(([x, z], i) => [x, z, ...fleet[i]])
const guidance = footprints.slice(25, 43)
export const masts = guidance.filter(([, , , , h]) => h > 2)
export const signs = guidance.filter(([, , , , h]) => h <= 2)
export const screens = footprints.slice(43, 47)

// Raised aprons and the taller envelopes on each deck. Heights remain
// absolute above grade, including the volume reserved for mechanical floors.
export const districts = {
  westTerraces: footprints.slice(47, 54),
  eastTerraces: footprints.slice(54, 60),
  gate: footprints.slice(60, 62),
  launch: footprints.slice(62, 64),
  terminal: footprints.slice(64, 66),
  arcades: footprints.slice(66, 77),
  spires: footprints.slice(77, 107),
  approach: footprints.slice(107, 115),
  links: footprints.slice(115, 123),
  needle: footprints.slice(123, 151),
  parcel: footprints.slice(151, 180),
  stations: footprints.slice(180, 192),
  taxi: footprints.slice(192, 194),
  cranes: footprints.slice(194, 201),
  marquees: footprints.slice(201, 203),
}

// The broad flight envelopes overlap at two western pads. Trim their
// fabricated edges and the machinery above them to the same 0.75 m
// setback from the surveyed collector strip. The safety chart stays
// conservative and independent of this architectural finish.
const collectorEdge = Math.max(...districts.taxi.map(([x, , r]) => Math.abs(x) + r))
export const transferQuays = districts.approach.map(([x, z, w, d, h]): Footprint => [
  x,
  z,
  Math.min(w, Math.abs(x) - collectorEdge - 0.75),
  d,
  h,
])
