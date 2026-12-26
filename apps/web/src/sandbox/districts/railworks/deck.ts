import { type Shell, type Coating, Y } from '../../vessel/geometry'
import { sides, up, type Region } from '../engineering'
import {
  amber,
  chrome,
  fleet,
  lamp,
  rim,
  seal,
  steel,
  tread,
  web,
  voltage,
  serial,
  intake,
} from './stock'

// Cast-in landing guides. The shippable cassette occupies 3.40 x 2.48 m.
// Each underpaint and stripe is a real vector footprint, not a UV stretch.
const white: Coating = [0xe4e2d0, 0.595, 58]
const safety: Coating = [0xdf993f, 0.593, 58]
const road: Coating = [0x4a4e49, 0.718, 56]
function paint(g: Shell, m: Coating, x: number, z: number, w: number, d: number, y = 0.014) {
  g.face(
    [
      [x - w * 0.5, y, z - d * 0.5],
      [x + w * 0.5, y, z - d * 0.5],
      [x + w * 0.5, y, z + d * 0.5],
      [x - w * 0.5, y, z + d * 0.5],
    ],
    m,
    Y,
  )
}

export function stand(g: Shell) {
  // Leave bare concrete under the actual load so the four lock shoes
  // touch the datum. The guide stripes frame the drop at a safe offset.
  for (const s of sides) {
    for (const t of sides) {
      paint(g, safety, 2.392 * s, 1.527 * t, 0.165, 1.16)
      paint(g, safety, 1.809 * s, 2.017 * t, 1.024, 0.143)
      paint(g, white, 1.98 * s, 1.645 * t, 0.284, 0.11)
      g.box(web, [2.699 * s, 0.061, 1.336 * t], [0.262, 0.133, 0.808], 0.032)
      g.box(amber, [2.699 * s, 0.133, 1.336 * t], [0.124, 0.021, 0.393], 0.007)
    }
    paint(g, white, 0, 2.019 * s, 0.716, 0.13)
    paint(g, white, 0, 2.114 * s, 0.126, 0.315, 0.016)
    paint(g, white, 2.384 * s, 0, 0.149, 0.726)
    g.box(steel, [2.757 * s, 0.062, 0], [0.361, 0.128, 0.514], 0.033)
    g.mark(0, [2.759 * s, 0.129, 0], [0, 0, -0.421], [0.233, 0, 0], serial)
  }
}

export function aisle(g: Shell) {
  // The lane edge is 96 mm on every slab, independent of its length.
  paint(g, road, 0, 0, 1, 6.84, 0.007)
  for (const s of sides) {
    paint(g, white, 0, s * 3.32, 1, 0.096)
    paint(g, safety, 0, s * 3.116, 1, 0.074)
  }
}

export function drain(g: Shell) {
  g.box(web, [0, 0.004, 0], [3.31, 0.012, 0.274])
  g.box(tread, [0, 0.012, 0], [3.254, 0.011, 0.203])
  for (const s of sides) g.box(chrome, [0, 0.017, s * 0.122], [3.312, 0.021, 0.027])
  for (let i = -2; i <= 2; i++) g.box(rim, [i * 0.657, 0.026, 0], [0.031, 0.021, 0.277])
}

// Short drop tower where a footbridge meets an open quay. The walkable
// landing begins inside the housing; the lower receiver faces the court.
export function socket(g: Shell, region: Region) {
  const { trim, paint } = fleet[region]
  g.loft(
    web,
    [
      [0, 0.43, 0.386, 0.083],
      [0.17, 0.41, 0.353, 0.054],
      [0.621, 0.36, 0.329, 0.044],
      [0.749, 0.454, 0.433, 0.058],
    ],
    [0, 0, 0],
    up,
  )
  g.loft(
    trim,
    [
      [0.736, 0.442, 0.428, 0.049],
      [0.822, 0.483, 0.469, 0.068],
      [0.932, 0.483, 0.469, 0.068],
      [0.995, 0.439, 0.457, 0.061],
    ],
    [0, 0, 0],
    up,
  )
  g.loft(
    [0x354c55, 0.199, 30],
    [
      [0.828, 0.492, 0.479, 0.071],
      [0.914, 0.492, 0.479, 0.071],
    ],
    [0, 0, 0],
    up,
  )
  g.box(steel, [0, 0.975, 0], [0.93, 0.05, 0.935])
  for (const s of sides) {
    g.box(intake, [0, 0.492, s * 0.357], [0.447, 0.359, 0.043])
    g.box(seal, [0, 0.164, s * 0.366], [0.529, 0.321, 0.065])
    g.box([0x627072, 0.535, 31], [0, 0.159, s * 0.397], [0.448, 0.312, 0.029])
    g.box(paint, [0, 0.319, s * 0.417], [0.585, 0.036, 0.149])
    g.box(lamp, [0, 0.297, s * 0.427], [0.354, 0.009, 0.059])
    g.box(steel, [s * 0.369, 0.392, 0], [0.083, 0.688, 0.682])
    for (const t of sides)
      g.beam(paint, [s * 0.38, 0.624, t * 0.312], [s * 0.442, 0.774, t * 0.374], 0.051, 0.055)
  }
}

// Raised edge modules on the runway: feeder, three isolated bus phases,
// a cable shroud, lockout panel and a downward-facing work light.
export function disconnect(g: Shell, region: Region) {
  const { trim, paint } = fleet[region]
  g.loft(
    web,
    [
      [0, 0.859, 0.514, 0.109],
      [0.259, 0.823, 0.441, 0.047],
      [0.382, 0.723, 0.419, 0.038],
    ],
    [0, 0, 0],
    up,
  )
  g.box(trim, [0, 1.217, 0], [1.393, 1.778, 0.711], 0.079)
  g.box(seal, [0, 1.124, -0.353], [1.303, 1.536, 0.083], 0.019)
  g.box(steel, [0, 1.119, -0.396], [1.202, 1.454, 0.068], 0.021)
  g.box(intake, [0, 1.46, -0.442], [0.963, 0.532, 0.061])
  g.mark(0, [0.136, 0.894, -0.434], [-0.494, 0, 0], [0, 0.243, 0], voltage)
  g.box(web, [-0.469, 0.911, -0.473], [0.087, 0.272, 0.132], 0.018)
  g.box(paint, [0, 2.166, 0], [1.557, 0.161, 0.921], 0.037)
  g.box(lamp, [0, 2.071, -0.399], [0.748, 0.042, 0.104])
  for (const t of sides) {
    g.box(web, [t * 0.651, 0.428, -0.378], [0.175, 0.261, 0.152], 0.038)
    g.pipe(steel, [t * 0.615, 0.551, -0.461], [t * 0.615, 1.677, -0.461], 0.037)
    for (const y of [0.594, 1.139, 1.657])
      g.band(chrome, [t * 0.615, 0, -0.461], y - 0.038, y + 0.038, 0.051, 0, 0.009, 9, up)
  }
}

export function conductor(g: Shell) {
  g.box(seal, [0, 0.5, 0], [0.475, 1, 0.27])
  for (const t of [-1, 0, 1]) {
    g.pipe(t ? steel : rim, [0.152 * t, 0, -0.151], [0.152 * t, 1, -0.151], 0.046, 12)
  }
}

export function elbows(g: Shell) {
  g.box(web, [0, 0, 0], [0.479, 0.281, 1])
  g.box(steel, [0, -0.139, 0], [0.511, 0.036, 1])
  for (const s of [-1, 0, 1])
    g.pipe(s ? steel : rim, [s * 0.154, -0.163, -0.498], [s * 0.154, -0.163, 0.499], 0.042, 10)
}

export function cutoff(g: Shell) {
  // Striping closes the end without suggesting a vehicle road through
  // the crane foundation. The service truck reverses between the stops.
  paint(g, safety, 0, 0, 0.156, 6.331, 0.024)
  paint(g, white, -0.311, 0, 0.102, 6.299, 0.021)
  for (let i = -3; i <= 3; i++) {
    const z = i * 0.819
    g.face(
      [
        [0.368, 0.019, z - 0.319],
        [0.948, 0.019, z + 0.093],
        [0.948, 0.019, z + 0.289],
        [0.368, 0.019, z - 0.123],
      ],
      safety,
      Y,
    )
  }
  for (const t of sides) {
    g.box(web, [0.682, 0.107, t * 2.597], [0.478, 0.223, 0.943], 0.047)
    g.box(steel, [0.661, 0.216, t * 2.597], [0.351, 0.083, 0.878], 0.021)
    g.box(amber, [0.471, 0.203, t * 2.597], [0.063, 0.063, 0.629], 0.012)
  }
}
