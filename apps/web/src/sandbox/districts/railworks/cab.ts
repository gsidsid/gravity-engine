import type { Shell, V } from '../../vessel/geometry'
import { sides, up, type Region } from '../engineering'
import {
  amber,
  caution,
  chrome,
  fleet,
  glass,
  intake,
  lamp,
  rim,
  seal,
  serial,
  steel,
  voltage,
  web,
  wire,
  tread,
} from './stock'

// Suspended operator's cradle. Positive Z looks into the transfer lane.
// The inclined front and return glazing share a single pressure frame.
// Corner posts land on the actual ends of the chamfered windscreen.
export function cabin(g: Shell, region: Region, detail: boolean) {
  const { paint, trim } = fleet[region]
  if (!detail) {
    g.loft(
      paint,
      [
        [-2.279, 0.743, 0.77, 0.22],
        [-1.71, 0.926, 1.118, 0.293],
      ],
      [0, 0, 0],
      up,
    )
    g.loft(
      glass,
      [
        [-1.714, 0.926, 1.118, 0.293],
        [0.076, 1.005, 1.198, 0.315],
      ],
      [0, 0, 0],
      up,
    )
    g.loft(
      trim,
      [
        [0.058, 1.047, 1.23, 0.313],
        [0.273, 0.954, 1.131, 0.331],
      ],
      [0, 0, 0],
      up,
    )
    g.box(web, [0.412, 0.867, 0], [0.983, 1.334, 0.527])
    return
  }
  g.loft(
    web,
    [
      [-2.353, 0.703, 0.749, 0.203],
      [-2.216, 0.789, 0.867, 0.236],
      [-2.139, 0.811, 0.886, 0.228],
    ],
    [0, 0, 0],
    up,
  )
  g.loft(
    paint,
    [
      [-2.167, 0.789, 0.891, 0.239],
      [-2.101, 0.831, 0.916, 0.21],
      [-1.891, 0.927, 1.121, 0.269],
      [-1.719, 0.927, 1.121, 0.269],
    ],
    [0, 0, 0],
    up,
  )
  g.loft(
    seal,
    [
      [-1.749, 0.933, 1.128, 0.267],
      [-1.681, 0.933, 1.128, 0.267],
    ],
    [0, 0, 0],
    up,
  )
  g.loft(
    glass,
    [
      [-1.687, 0.917, 1.11, 0.277],
      [0.037, 0.989, 1.181, 0.321],
    ],
    [0, 0, 0],
    up,
  )
  g.loft(
    seal,
    [
      [0.024, 1.007, 1.204, 0.319],
      [0.091, 1.007, 1.204, 0.319],
    ],
    [0, 0, 0],
    up,
  )
  g.loft(
    trim,
    [
      [0.081, 1.026, 1.223, 0.318],
      [0.157, 1.064, 1.256, 0.327],
      [0.221, 1.061, 1.253, 0.327],
      [0.318, 0.929, 1.147, 0.316],
    ],
    [0, 0, 0],
    up,
  )
  for (const t of sides) {
    for (const s of sides) {
      const a: V = [s * 0.918, -1.736, t * 0.834],
        b: V = [s * 0.991, 0.092, t * 0.865]
      const c: V = [s * 0.646, -1.736, t * 1.111],
        d: V = [s * 0.67, 0.092, t * 1.185]
      g.beam(seal, a, b, 0.094, 0.083)
      g.beam(steel, a, b, 0.11, 0.048)
      g.beam(seal, c, d, 0.071, 0.098)
      g.beam(steel, c, d, 0.046, 0.119)
      g.box(web, [s * 0.733, -1.81, t * 0.99], [0.203, 0.127, 0.149], 0.016)
      g.box(amber, [s * 0.759, -1.796, t * 1.059], [0.134, 0.071, 0.041], 0.012)
      g.box(web, [s * 0.823, 0.141, t * 1.098], [0.297, 0.135, 0.177], 0.026)
      g.box(lamp, [s * 0.846, 0.144, t * 1.194], [0.172, 0.063, 0.041], 0.011)
    }
    g.beam(web, [t * 0.918, -1.731, -0.241], [t * 0.986, 0.064, -0.236], 0.087, 0.086)
    g.beam(web, [t * 0.918, -1.731, -0.604], [t * 0.986, 0.064, -0.599], 0.072, 0.076)
    g.beam(steel, [t * 0.932, -1.432, -0.235], [t * 0.982, -0.18, -0.23], 0.071, 0.052)
    g.box(web, [t * 0.951, -0.991, -0.42], [0.087, 0.282, 0.291], 0.026)
    g.box(amber, [t * 1.002, -0.939, -0.42], [0.019, 0.041, 0.118])
    g.pipe(wire, [t * 0.317, -1.629, 1.138], [t * 0.337, -0.784, 1.183], 0.021, 8)
    g.pipe(web, [t * 0.358, -1.369, 1.167], [t * 0.378, -0.224, 1.214], 0.026, 8)
    g.band(steel, [t * 0.332, -1.639, 1.123], -0.047, 0.047, 0.052, 0, 0.008, 10)
    // Four hanger straps and gussets carry the habitable floor directly
    // from the walkway stringer, independent of the rain hood.
    g.beam(web, [0.078, 0.31, t * 0.621], [0.492, 1.319, t * 0.621], 0.248, 0.147, 0.018)
    g.beam(steel, [0.798, 0.291, t * 0.621], [0.591, 1.319, t * 0.621], 0.227, 0.142, 0.021)
    g.band(chrome, [0.144, 0.397, t * 0.621], -0.095, 0.095, 0.085, 0, 0.011, 12)
    g.box(web, [0.471, 0.342, t * 0.628], [1.203, 0.124, 0.342], 0.026)
    g.beam(steel, [0.837, 0.321, t * 0.578], [1.331, 0.661, t * 0.578], 0.129, 0.171)
  }
  // Safety enclosure behind the driver's shoulder. The access ladder
  // ends above the deck lip and a drip guard covers the electrical door.
  g.loft(
    steel,
    [
      [-1.971, 0.666, 0.159, 0.067],
      [-1.784, 0.673, 0.216, 0.074],
      [0.156, 0.704, 0.231, 0.081],
    ],
    [0, 0, -1.092],
    up,
  )
  g.box(web, [0, -0.691, -1.324], [1.019, 1.369, 0.11], 0.031)
  g.box(trim, [0, -0.691, -1.389], [0.946, 1.28, 0.041], 0.008)
  g.mark(0, [0.173, -0.761, -1.412], [-0.414, 0, 0], [0, 0.207, 0], voltage)
  g.box(intake, [0.041, -0.368, -1.416], [0.752, 0.292, 0.039])
  g.box(web, [0, 0.023, -1.361], [1.126, 0.114, 0.43], 0.025)
  g.box(lamp, [0.044, -0.034, -1.501], [0.423, 0.033, 0.112])
  g.box(web, [0.034, -1.784, -1.234], [1.41, 0.249, 0.832], 0.048)
  g.box(tread, [0.034, -1.647, -1.363], [1.382, 0.05, 0.532])
  g.box(caution, [0.034, -1.762, -1.65], [1.227, 0.118, 0.047])
  for (const t of sides) {
    const x = 0.449 + t * 0.294
    g.pipe(steel, [x, -1.691, -1.562], [x, 1.892, -1.562], 0.039, 9)
    g.pipe(steel, [x, 1.892, -1.562], [x, 1.892, -1.42], 0.039, 9)
    g.pipe(steel, [x, 1.892, -1.42], [x, 1.398, -1.42], 0.039, 9)
  }
  for (let i = 0; i <= 9; i++)
    g.pipe(rim, [0.155, -1.386 + i * 0.296, -1.562], [0.743, -1.386 + i * 0.296, -1.562], 0.022, 8)
  g.box(web, [0, -2.039, 0.998], [0.79, 0.218, 0.141], 0.021)
  g.mark(0, [0, -2.039, 1.071], [0.539, 0, 0], [0, 0.221, 0], serial)
}
