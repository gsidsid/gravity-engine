import { powerCart, powerDetail, guideLight, guideDetail } from './tender'
import { lobby, concierge, platform, dispatch } from './groundFloor'
import { rack, racking, wiring, converter, controls } from './solar'
import { roof, filters } from './rooftops'
import { stall, approach } from './forecourt'
import { van, distantVan } from './motorpool'
import { service, locks, freight, ID } from './threshold'
// Small assets are specified in metres. Their count responds to the
// envelope, never their proportions. In particular an inverter, a lamp
// and a length of PV glass have the same dimensions at every site.
import { Shell, X, Y, Z, type Coating, type V } from '../vessel/geometry'
import {
  up,
  origin,
  sides,
  steel,
  graphite,
  white,
  nav,
  lantern,
  brass,
  type Region,
} from './engineering'

type Part = { name: string; size: V; draw: (g: Shell, region: Region) => void }
const body: Coating = [0x686f74, 0.61, 15],
  plaza: Coating = [0x484c50, 0.81, 18]
const frame = (r: Region) => (r === 'ice' ? white : r === 'badlands' ? brass : steel)

const nickel: Coating = [0xb3b7b4, 0.306, 21],
  zinc: Coating = [0x697374, 0.413, 21],
  recess: Coating = [0x1d292f, 0.536, 22],
  signal: Coating = [0xe29a32, 0.403, 21],
  dielectric: Coating = [0x344b51, 0.379, 21]
const repeater: Part = {
  name: 'Phased receiver',
  size: [10.8, 6.2, 4.42],
  draw(g, style) {
    // The two opposed phased faces share a sprung head bearing. The
    // cabinet beneath them accepts the mast and the rigid waveguides.
    g.loft(
      steel,
      [
        [0, 1.784, 1.734, 0.41],
        [0.19, 1.784, 1.734, 0.41],
        [0.812, 1.299, 1.231, 0.337],
      ],
      origin,
      up,
    )
    g.box(graphite, [0, 0.893, 0], [3.131, 0.901, 2.721])
    g.box(steel, [0, 3.339, 0], [1.183, 5.063, 1.685])
    g.box(frame(style), [0, 1.61, 0], [10.671, 0.224, 3.961])
    for (const s of sides) {
      const z = s * 1.764
      g.loft(
        frame(style),
        [
          [1.613, 5.373, 0.396, 0.239],
          [5.811, 5.373, 0.396, 0.241],
          [6.03, 5.168, 0.381, 0.232],
        ],
        [0, 0, z],
        up,
      )
      g.box(dielectric, [0, 3.813, s * 2.122], [10.23, 3.983, 0.129])
      g.box(nav, [s * 4.992, 6.079, z], [0.209, 0.221, 0.241])
      g.beam(steel, [0, 0.631, 0], [4.621 * s, 5.31, 0], 0.264, 0.317)
      g.box(steel, [s * 4.637, 3.744, 0], [0.324, 4.183, 3.21])
      g.box(steel, [s * 2.398, 3.851, 0], [0.223, 4.042, 3.141])
    }
  },
}

const aerial: Part = {
  name: 'Receiver rails and signal harnesses',
  size: repeater.size,
  draw(g) {
    const front: [V, V, V] = [[0, 0, -1], Y, X]
    const back: [V, V, V] = [Z, X, Y]
    for (const sign of sides) {
      const z = sign * 2.193
      // Continuous cooling slots and individual rectangular waveguide
      // modules, fastened to the same extruded aluminium chassis.
      for (let i = -4; i <= 4; i++) {
        const x = i * 1.088
        g.box(recess, [x, 3.802, z], [0.086, 3.914, 0.021])
        for (let j = 0; j <= 8; j++) {
          const y = 2.041 + j * 0.441
          g.box(zinc, [x, y, z], [0.239, 0.083, 0.03])
          if (i % 2 === 0)
            g.turn(
              nickel,
              [x, y, z],
              [
                [0.011, 0.023],
                [0.016, 0.021],
                [0.017, 0],
              ],
              6,
              sign < 0 ? front : back,
            )
        }
      }
      for (let j = 0; j < 8; j++) g.box(recess, [0, 2.251 + 0.441 * j, z], [10.28, 0.041, 0.031])
      for (const s of sides) {
        g.box(nickel, [s * 4.988, 3.833, z], [0.143, 4.013, 0.026])
        g.box(zinc, [s * 5.319, 3.073, sign * 1.818], [0.121, 1.991, 0.427])
        g.box(recess, [s * 5.374, 3.201, sign * 1.821], [0.039, 1.434, 0.343])
        for (let k = 0; k < 8; k++)
          g.box(nickel, [s * 5.382, 2.617 + 0.151 * k, sign * 1.819], [0.029, 0.076, 0.313])
        g.beam(zinc, [4.549 * s, 4.961, 0], [2.321 * s, 2.237, sign * 1.491], 0.115, 0.16)
        g.beam(nickel, [4.549 * s, 1.689, 0], [4.356 * s, 5.463, sign * 1.467], 0.13, 0.16)
        g.box(nickel, [s * 4.168, 5.862, sign * 1.191], [1.936, 0.167, 0.617])
      }
      g.box(steel, [0, 1.43, sign * 1.766], [10.31, 0.174, 0.221])
      g.box(recess, [0, 1.42, sign * 1.882], [9.83, 0.141, 0.073])
      g.box(lantern, [0, 1.391, sign * 1.928], [1.161, 0.083, 0.068])
      for (const s of sides) {
        // End stops and actuators are live mechanical connections to
        // both faces, including the otherwise unseen underside.
        const x = s * 3.849
        g.box(zinc, [x, 1.419, sign * 0.927], [1.431, 0.206, 0.631])
        g.box(recess, [x, 1.303, sign * 0.917], [1.047, 0.137, 0.433])
        for (let j = -3; j <= 3; j++)
          g.box(nickel, [x + j * 0.136, 1.217, sign * 0.916], [0.062, 0.117, 0.451])
        const h = sign * 0.671
        g.beam(zinc, [1.311 * s, 0.526, h], [3.583 * s, 1.389, h], 0.304, 0.291)
        g.pipe(nickel, [0.783 * s, 0.711, h], [3.701 * s, 1.411, h], 0.122, 9)
        const conduit: V[] = [
          [1.62 * s, 0.833, 1.017 * sign],
          [2.094 * s, 0.836, 1.341 * sign],
          [2.742 * s, 0.907, 1.361 * sign],
          [3.371 * s, 1.113, 1.233 * sign],
          [3.549 * s, 1.286, 1.117 * sign],
        ]
        for (let i = 1; i < conduit.length; i++) g.pipe(recess, conduit[i - 1], conduit[i], 0.063, 8)
      }
      for (let j = -4; j <= 4; j++) {
        g.box(zinc, [j * 0.317, 0.461, sign * 1.516], [0.12, 0.651, 0.237])
        g.turn(
          nickel,
          [j * 0.317, 0.39, sign * 1.616],
          [
            [0, 0.044],
            [0.053, 0.044],
            [0.053, 0],
          ],
          6,
          sign < 0 ? front : back,
        )
      }
      g.pipe(zinc, [-4.91, 5.437, sign * 0.786], [4.91, 5.437, sign * 0.786], 0.128, 10)
      for (let k = -2; k <= 2; k++) g.box(steel, [k * 2.236, 5.419, sign * 0.933], [0.212, 0.39, 1.372])
    }
  },
}

const mast: Part = {
  // Extrude only the structural steelwork and continuous ducts. Ladder
  // rungs and attachment collars are manufactured in unscaled courses.
  name: 'Relay support',
  size: [5.8, 10, 5.8],
  draw(g) {
    g.loft(
      graphite,
      [
        [0, 1.613, 1.593, 0.381],
        [10, 1.613, 1.593, 0.381],
      ],
      origin,
      up,
    )
    for (const s of sides) {
      g.pipe(zinc, [s * 1.697, 0, 1.039], [s * 1.697, 10, 1.039], 0.122, 10)
      g.pipe(recess, [s * 1.731, 0, -1.041], [s * 1.731, 10, -1.041], 0.094, 10)
      g.pipe(signal, [s * 1.788, 0, -0.626], [s * 1.788, 10, -0.626], 0.051, 8)
      g.box(steel, [s * 1.571, 5, 0], [0.274, 10, 2.203])
      g.box(steel, [0, 5, s * 1.552], [1.871, 10, 0.261])
      for (const t of sides) g.box(steel, [s * 1.382, 5, t * 1.391], [0.457, 10, 0.439])
    }
  },
}

// Last partial flight under the safety cage, always an exact number
// of stock 300 mm risers. No scaled or partially buried ladders.
const rung: Part = {
  name: 'Mast access step',
  size: [5.8, 0.3, 5.8],
  draw(g) {
    for (const s of sides) {
      g.box(zinc, [s * 0.417, 0.15, -2.061], [0.092, 0.3, 0.128])
      g.box(nickel, [s * 0.417, 0.15, -2.112], [0.117, 0.3, 0.051])
      g.box(steel, [s * 0.417, 0.227, -1.861], [0.096, 0.057, 0.513])
    }
    g.box(signal, [0, 0.15, -1.927], [0.062, 0.3, 0.057])
    g.box(nickel, [0, 0.15, -2.045], [0.86, 0.036, 0.117])
  },
}

const climb: Part = {
  name: 'Mast fall arrest and cable carriers',
  size: [5.8, 4.8, 5.8],
  draw(g) {
    for (const s of sides) {
      const x = s * 0.417
      g.box(zinc, [x, 2.4, -2.061], [0.092, 4.8, 0.128])
      g.box(nickel, [x, 2.4, -2.112], [0.117, 4.8, 0.051])
      for (const y of [0.591, 2.991]) {
        g.box(steel, [x, y, -1.836], [0.096, 0.167, 0.564])
        g.box(steel, [s * 1.734, y, 0], [0.224, 0.193, 2.469])
        for (const t of sides)
          g.turn(
            nickel,
            [s * 1.722, y, 1.039 * t],
            [
              [-0.076, 0.166],
              [0.076, 0.166],
            ],
            9,
            up,
          )
      }
      g.box(steel, [s * 1.263, 4.654, 0], [0.872, 0.189, 3.431])
      g.box(zinc, [0, 4.654, s * 1.441], [3.289, 0.177, 0.448])
    }
    g.box(signal, [0, 2.4, -1.927], [0.062, 4.8, 0.057])
    for (let j = 0; j < 16; j++) g.box(nickel, [0, 0.15 + 0.3 * j, -2.045], [0.86, 0.036, 0.117])
    for (const y of [1.03, 3.43]) {
      g.box(steel, [0, y, -1.747], [2.071, 0.146, 0.211])
      g.turn(
        zinc,
        [0, y, -1.911],
        [
          [-0.037, 0.778],
          [0.037, 0.778],
          [0.037, 0.742],
          [-0.037, 0.742],
        ],
        13,
        up,
        0,
        Math.PI,
      )
    }
    for (const a of [0.21, 0.508, 0.794])
      g.box(
        zinc,
        [Math.cos(a * Math.PI) * 0.761, 2.4, -1.911 - Math.sin(a * Math.PI) * 0.761],
        [0.041, 4.8, 0.057],
      )
  },
}

// Twisted radial aerofoils. The pressure and suction sides meet at a
// rounded nose and a thin trailing edge. The marked tips clear the
// stationary duct at every rotation and at either simulation speed.
function vane(g: Shell, a: number, paint: Coating) {
  const c = Math.cos(a),
    s = Math.sin(a)
  const foil = (r: number, width: number, angle: number, offset: number): V[] => {
    const edge = [
      [-0.51, 0],
      [-0.37, 0.077],
      [0.03, 0.117],
      [0.42, 0.033],
      [0.51, -0.011],
      [0.29, -0.049],
      [-0.27, -0.081],
      [-0.47, -0.046],
    ]
    return edge.map(([u, v]) => {
      const tangent = offset + width * u
      return [c * r + s * tangent, 0.478 + v - angle * u, -s * r + c * tangent]
    })
  }
  const root = foil(0.817, 0.531, 0.511, 0)
  let start = root
  const section = (end: V[], m: Coating) => {
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8
      const hint: V = j === 0 ? [-s, 0.22, -c] : j === 4 ? [s, -0.61, c] : j < 4 ? Y : [0, -1, 0]
      g.face([start[j], end[j], end[k], start[k]], m, hint)
    }
    start = end
  }
  section(foil(1.691, 0.979, 0.493, -0.064), zinc)
  section(foil(3.494, 1.222, 0.317, 0.167), paint)
  section(foil(5.036, 1.078, 0.216, 0.471), paint)
  section(foil(5.218, 1.057, 0.196, 0.501), signal)
  section(foil(5.413, 0.976, 0.158, 0.507), paint)
  g.face(start, paint, [c, 0, -s])
}
const fan: Part = {
  name: 'Exhaust turbine',
  size: [11.4, 1.05, 11.4],
  draw(g, style) {
    g.turn(
      zinc,
      origin,
      [
        [0, 0.741],
        [0.177, 1.023],
        [0.627, 1.063],
        [0.744, 0.907],
        [0.781, 0.63],
        [0.903, 0.544],
        [0.973, 0.453],
        [0.973, 0],
      ],
      20,
      up,
    )
    g.turn(
      recess,
      origin,
      [
        [0.851, 0.574],
        [0.922, 0.586],
        [0.927, 0.502],
      ],
      20,
      up,
    )
    g.turn(
      nickel,
      origin,
      [
        [0.947, 0.434],
        [1.048, 0.331],
        [1.048, 0],
      ],
      16,
      up,
    )
    for (let k = 0; k < 7; k++) {
      const phi = (k * Math.PI * 2) / 7
      vane(g, phi, style === 'badlands' ? brass : style === 'ice' ? white : steel)
      g.turn(
        nickel,
        [Math.cos(phi) * 0.801, 0.722, -Math.sin(phi) * 0.801],
        [
          [0, 0.077],
          [0.091, 0.077],
          [0.099, 0],
        ],
        6,
        up,
      )
    }
  },
}

const pier: Part = {
  name: 'Cooling tower grilles',
  size: [13.6, 1.76, 13.6],
  draw(g) {
    g.loft(
      body,
      [
        [0, 6.73, 6.73, 0.911],
        [0.472, 6.73, 6.73, 0.911],
        [0.577, 6.609, 6.609, 0.827],
      ],
      origin,
      up,
    )
    g.turn(
      recess,
      origin,
      [
        [0.52, 5.864],
        [0.598, 5.832],
        [0.601, 0],
      ],
      26,
      up,
    )
    // The dark floor is the bottom of the discharge shaft. The guard
    // rises all the way around the impeller, even between its corners.
    g.turn(
      steel,
      origin,
      [
        [0.51, 6.151],
        [0.739, 5.985],
        [1.638, 5.951],
        [1.741, 5.846],
        [1.741, 5.607],
        [1.551, 5.579],
        [0.527, 5.579],
      ],
      32,
      up,
    )
    for (const s of sides) {
      g.box(zinc, [0, 0.789, s * 6.391], [11.847, 0.567, 0.461])
      g.box(zinc, [s * 6.391, 0.789, 0], [0.461, 0.567, 11.847])
      for (const t of sides) g.box(body, [s * 5.528, 0.845, t * 5.518], [1.388, 0.596, 1.497])
    }
  },
}
const grating: Part = {
  name: 'Turbine inspection grating',
  size: pier.size,
  draw(g) {
    for (const s of sides) {
      for (const t of sides) {
        const x = s * 5.584,
          z = t * 5.437
        g.box(recess, [x, 1.162, z], [1.131, 0.143, 1.134])
        g.box(steel, [x, 1.233, z], [1.036, 0.067, 1.027])
        g.box(signal, [x - 0.348, 1.282, z], [0.091, 0.067, 0.758])
        for (let j = -2; j <= 2; j++)
          g.box(nickel, [x + 0.127 + j * 0.137, 1.281, z], [0.071, 0.064, 0.784])
        g.beam(steel, [x, 0.881, z], [3.998 * s, 1.403, t * 3.984], 0.231, 0.244)
      }
      for (let i = -4; i <= 4; i++) {
        const a = i * 1.37
        g.box(nickel, [a, 0.846, s * 6.611], [0.112, 0.517, 0.197])
        g.box(nickel, [s * 6.611, 0.846, a], [0.197, 0.517, 0.112])
      }
      for (const p of [-0.093, 0.093]) {
        g.pipe(zinc, [s * 6.348, 1.138, p - 5.61], [s * 6.348, 1.138, p + 5.61], 0.072, 9)
        g.pipe(steel, [p - 5.574, 1.128, s * 6.341], [p + 5.574, 1.128, s * 6.341], 0.054, 8)
      }
    }
    // The cross wires clear even the shaft cap by 41 mm.
    for (let i = -16; i <= 16; i++) {
      const a = i * 0.336,
        t = Math.sqrt(5.709 * 5.709 - a * a)
      g.box(zinc, [a, 1.658, 0], [0.025, 0.027, 2 * t])
      g.box(zinc, [0, 1.682, a], [2 * t, 0.027, 0.025])
    }
    for (let k = 0; k < 12; k++) {
      const angle = (k * Math.PI) / 12,
        c = Math.cos(angle),
        s = Math.sin(angle)
      g.box(nickel, [0, 1.708, 0], [11.457, 0.043, 0.071], 0, [[c, 0, -s], Y, [s, 0, c]])
    }
    for (const r of [1.048, 3.457, 5.61]) {
      g.turn(
        zinc,
        origin,
        [
          [1.631, r],
          [1.727, r],
          [1.731, r - 0.062],
          [1.632, r - 0.062],
        ],
        32,
        up,
      )
    }
    g.turn(
      zinc,
      origin,
      [
        [1.674, 0.477],
        [1.755, 0.419],
        [1.755, 0],
      ],
      16,
      up,
    )
    for (let i = 0; i < 24; i++) {
      const angle = (i * Math.PI) / 12,
        c = Math.cos(angle),
        s = Math.sin(angle)
      g.turn(
        recess,
        [c * 5.719, 1.726, s * 5.719],
        [
          [0, 0.041],
          [0.033, 0.041],
          [0.033, 0],
        ],
        6,
        up,
      )
    }
  },
}
const pad: Part = {
  name: 'Ship tender berth',
  size: [2, 1, 2],
  draw(g) {
    g.face(
      [
        [-1, 1, -1],
        [-1, 1, 1],
        [1, 1, 1],
        [1, 1, -1],
      ],
      plaza,
      Y,
    )
  },
}

export const fittings = {
  rack,
  racking,
  repeater,
  mast,
  converter,
  service,
  roof,
  filters,
  fan,
  pier,
  pad,
  van,
  stall,
  locks,
  ID,
  distantVan,
  approach,
  freight,
  wiring,
  controls,
  lobby,
  concierge,
  platform,
  dispatch,
  aerial,
  climb,
  grating,
  rung,
  powerCart, powerDetail, guideLight, guideDetail,
}
export type Unit = keyof typeof fittings
export const units = Object.keys(fittings) as Unit[]
export const parts = Object.values(fittings)
export function component(n: number, region: Region) {
  const g = new Shell(true),
    part = parts[n]
  part.draw(g, region)
  for (let j = 0; j < g.pos.length; j += 3) {
    for (let k = 0; k < 3; k++) {
      g.pos[j + k] *= 20 / part.size[k]
      g.norm[j + k] *= part.size[k]
    }
    const len = Math.hypot(g.norm[j], g.norm[j + 1], g.norm[j + 2]) || 1
    for (let k = 0; k < 3; k++) g.norm[j + k] /= len
  }
  return g
}
