// Four 3.54 m laminates across, three 2.064 m bays along the incline.
// The glass pitch matches the electrical contact grid in the material.
// Keep all this equipment in metres, even on a short row.
import { X, Y, Z, type Axes, type Shell, type Coating, type V } from '../vessel/geometry'
import { steel, graphite, white, lantern, brass, sides, up, nav, type Region } from './engineering'

const cap: Coating = [0xb4bcba, 0.348, 21],
  frame: Coating = [0x687373, 0.423, 21],
  cast: Coating = [0x9d9c91, 0.74, 14],
  panel: Coating = [0x182d41, 0.17, 16],
  panelBack: Coating = [0x686f74, 0.61, 15],
  insulation: Coating = [0x282e31, 0.572, 22],
  amber: Coating = [0xdd8529, 0.457, 21],
  blue: Coating = [0x79d9ff, 0.42, 7]
const tilt = 0.34,
  c = Math.cos(tilt),
  s = Math.sin(tilt)
const slope: Axes = [X, [0, c, -s], [0, s, c]]
const table: V = [14.4, 3.71, 5.97]
export const stringPitch = 16.96,
  alleyPitch = 12.04
const fixes = [-4.82, 4.82]
function at(x: number, y: number, z: number): V {
  return [x, 2.57 + s * z + c * y, c * z - s * y]
}

export const rack = {
  name: 'PV string',
  size: table,
  draw(g: Shell) {
    const plate = (y: number) => [
      at(-7.141, y, -3.083),
      at(7.141, y, -3.083),
      at(7.141, y, 3.083),
      at(-7.141, y, 3.083),
    ]
    g.face(plate(0), panel, Y)
    g.face(plate(-0.083), panelBack, [0, -1, 0])
    // A web continues through the bearing underneath the module. At
    // distance this is still the real support, seen from either side.
    for (const normal of sides) {
      g.face(
        [
          [-7.11, 2.175, 0],
          [7.11, 2.175, 0],
          [7.11, 2.52, 0],
          [-7.11, 2.52, 0],
        ],
        steel,
        [0, 0, normal],
      )
      for (const x of fixes)
        g.face(
          [
            [x - 0.123, 0.01, 0],
            [x + 0.123, 0.01, 0],
            [x + 0.123, 2.39, 0],
            [x - 0.123, 2.39, 0],
          ],
          steel,
          [0, 0, normal],
        )
    }
  },
}

export const racking = {
  name: 'PV support, inverter and junctions',
  size: table,
  draw(g: Shell) {
    for (const x of fixes) {
      g.box(cast, [x, 0.23, 0], [1.16, 0.46, 4.19])
      g.box(steel, [x, 1.24, 0], [0.31, 1.91, 0.36])
      for (const t of sides) g.beam(steel, [x, 0.43, t * 1.17], at(x, -0.198, t * 2.38), 0.138, 0.18)
      g.box(steel, at(x, -0.196, 0), [0.213, 0.234, 6.061], 0, slope)
      g.box(white, [x, 0.96, 0.37], [1.26, 0.96, 0.42])
      g.box(graphite, [x, 1.07, 0.584], [1.13, 0.17, 0.047])
      g.box(blue, [x + 0.33, 1.07, 0.61], [0.11, 0.07, 0.036])
    }
    // One rolled sill on each long edge, and the exact five stiles
    // shared by the four modules. No stacked rail on the opposing pier.
    for (const t of sides) g.box(frame, at(0, -0.091, t * 3.031), [14.4, 0.233, 0.101], 0, slope)
    for (let i = -2; i <= 2; i++) g.box(white, at(3.54 * i, -0.046, 0), [0.078, 0.14, 6.116], 0, slope)
    g.box(graphite, [0, 0.13, 0.87], [11.21, 0.22, 0.364])
  },
}

// A cable with strain relief at both ends. Control points select the
// bend between a harness clip and a gland without an open mitre.
function flex(g: Shell, paint: Coating, p: V[], radius: number) {
  for (let i = 1; i < p.length; i++) g.pipe(paint, p[i - 1], p[i], radius, 6)
}

function clamp(g: Shell, x: number, z: number) {
  g.box(cap, at(x, 0.028, z), [0.127, 0.03, 0.132], 0, slope)
  g.turn(
    frame,
    at(x, 0.041, z),
    [
      [0, 0.031],
      [0.022, 0.031],
      [0.028, 0.023],
      [0.028, 0],
    ],
    6,
    [slope[1], X, [0, -s, -c]],
    0,
    Math.PI * 2,
    true,
  )
}

// Atlas row zero is the etched electrical rating. The second row
// carries the emissive meter face. Read both from the access side.
function plate(g: Shell, x: number, y: number, z: number, width: number, height: number, row: number) {
  const dx = -Math.sign(z) * width * 0.5,
    dy = height * 0.5
  g.face(
    [
      [x - dx, y - dy, z],
      [x + dx, y - dy, z],
      [x + dx, y + dy, z],
      [x - dx, y + dy, z],
    ],
    [0x405758, 0.377, 23],
    [0, 0, Math.sign(z)],
    undefined,
    row,
  )
}

function inverter(g: Shell, x: number) {
  g.loft(
    cap,
    [
      [-0.627, 0.463, 0.19, 0.069],
      [-0.603, 0.493, 0.228, 0.069],
      [0.604, 0.493, 0.228, 0.069],
      [0.627, 0.463, 0.19, 0.069],
    ],
    [x, 0.973, 0.367],
  )
  g.box(insulation, [x, 0.91, 0.593], [1.169, 0.731, 0.047])
  g.box(frame, [x, 0.912, 0.62], [1.107, 0.694, 0.047])
  g.box(insulation, [x + 0.119, 1.077, 0.645], [0.723, 0.234, 0.061])
  for (let j = -3; j <= 3; j++) g.box(cap, [x, 0.807 + 0.036 * j, 0.651], [1.013, 0.014, 0.064])
  g.box(frame, [x + 0.307, 1.098, 0.679], [0.259, 0.124, 0.039])
  plate(g, x + 0.307, 1.098, 0.699, 0.236, 0.107, 1)
  g.box(insulation, [x, 0.604, 0.651], [0.657, 0.119, 0.031])
  plate(g, x, 0.604, 0.668, 0.618, 0.094, 0)
  for (let j = 0; j < 4; j++)
    g.box(j < 2 ? lantern : frame, [x - 0.158 + 0.058 * j, 1.081, 0.679], [0.027, 0.026, 0.028])
  g.turn(
    insulation,
    [x - 0.419, 1.099, 0.643],
    [
      [0, 0.114],
      [0.014, 0.117],
      [0.018, 0.109],
      [0.018, 0],
    ],
    16,
    [Z, X, Y],
  )
  g.turn(
    amber,
    [x - 0.419, 1.099, 0.655],
    [
      [0, 0.103],
      [0.014, 0.103],
      [0.027, 0.093],
      [0.048, 0.093],
      [0.058, 0.081],
      [0.058, 0],
    ],
    24,
    [Z, X, Y],
  )
  // Captive cover screws on a raised gasket. The lock-off selector
  // has a slotted thumb grip and visible open and closed index marks.
  for (const side of sides) {
    for (const y of [0.609, 1.231]) {
      const dx = x + 0.512 * side
      g.turn(
        cap,
        [dx, y, 0.638],
        [
          [0, 0.017],
          [0.009, 0.016],
          [0.014, 0.012],
          [0.014, 0.004],
          [0.008, 0.004],
        ],
        8,
        [Z, X, Y],
      )
    }
    for (const y of [0.632, 1.324]) {
      g.box(cap, [x + 0.585 * side, y, 0.607], [0.057, 0.104, 0.037])
      g.turn(
        frame,
        [x + 0.585 * side, y, 0.625],
        [
          [0, 0.016],
          [0.011, 0.016],
          [0.012, 0],
        ],
        6,
        [Z, X, Y],
      )
    }
    g.box(white, [x - 0.419, 1.099 + side * 0.119, 0.658], [0.014, 0.022, 0.027])
  }
  g.box(insulation, [x - 0.42, 1.101, 0.732], [0.028, 0.128, 0.067])
  for (const side of sides) {
    g.box(cap, [x + 0.492 * side, 1.398, 0.371], [0.143, 0.216, 0.416])
    g.box(frame, [x + 0.492 * side, 1.481, 0.371], [0.171, 0.088, 0.432])
    const a = x + 0.484 * side
    const b = x + 0.266 * side
    flex(
      g,
      side > 0 ? amber : insulation,
      [
        [a, 1.501, 0.371],
        [a, 1.664, 0.379],
        [b, 1.923, 0.334],
        [b, 2.21, 0.18],
      ],
      0.038,
    )
    g.turn(
      frame,
      [a, 1.51, 0.371],
      [
        [0, 0.067],
        [0.093, 0.067],
        [0.113, 0.048],
      ],
      9,
      up,
    )
    g.turn(
      cap,
      [a, 1.51, 0.371],
      [
        [0.028, 0.087],
        [0.062, 0.087],
      ],
      6,
      up,
      0,
      Math.PI * 2,
      true,
    )
    g.turn(
      insulation,
      [a, 1.51, 0.371],
      [
        [0.091, 0.066],
        [0.118, 0.049],
        [0.14, 0.042],
      ],
      8,
      up,
    )
    g.box(frame, [b, 2.271, 0.144], [0.192, 0.32, 0.243])
    // A paired AC conduit rolls out into the common buried trench.
    flex(
      g,
      frame,
      [
        [a, 0.561, 0.45],
        [a, 0.473, 0.511],
        [a, 0.413, 0.628],
        [a, 0.401, 0.794],
        [a, 0.29, 0.876],
        [a, 0.144, 0.878],
      ],
      0.061,
    )
    g.box(cast, [a, 0.364, 0.773], [0.191, 0.214, 0.31])
    for (const z of [-1.176, 1.176]) {
      g.box(frame, [x + 0.117 * side, 0.493, z], [0.232, 0.071, 0.391])
      g.turn(
        cap,
        [x + 0.157 * side, 0.53, z],
        [
          [0, 0.047],
          [0.037, 0.047],
          [0.037, 0],
        ],
        6,
        up,
      )
    }
    for (const z of [-2.97, -1.032, 1.032, 2.973]) clamp(g, x + 0.174 * side, z)
  }
}

// A stock table ends on the same pair of junction wells, including
// the last one before a service aisle. Each connector turns below grade.
export const wiring = {
  name: 'String clamps, trunk and feeder cables',
  size: table,
  draw(g: Shell) {
    for (const x of fixes) inverter(g, x)
    for (const z of [-1.032, 1.032]) {
      g.box(insulation, at(0, 0.001, z), [14.19, 0.031, 0.064], 0, slope)
      g.box(cap, at(0, 0.017, z), [14.19, 0.024, 0.033], 0, slope)
      g.box(frame, at(0, -0.124, z), [14.26, 0.114, 0.132], 0, slope)
      for (let i = -2; i <= 2; i++) clamp(g, i * 3.54, z)
    }
    for (const t of sides) {
      g.box(cap, at(0, 0.008, t * 3.071), [14.37, 0.054, 0.076], 0, slope)
      g.box(insulation, at(0, -0.137, t * 3.079), [14.31, 0.061, 0.023], 0, slope)
      g.box(cap, at(t * 7.15, -0.071, 0), [0.085, 0.176, 6.162], 0, slope)
      g.box(frame, at(t * 7.151, -0.164, 0), [0.094, 0.088, 6.14], 0, slope)
      g.box(frame, [t * 5.607, 0.141, 0.882], [0.857, 0.264, 0.737], 0.017)
      g.box(cast, [t * 5.607, 0.28, 0.882], [0.721, 0.044, 0.581])
      g.box(amber, [t * 5.607, 0.301, 0.882], [0.432, 0.02, 0.095])
      g.box(frame, [0, 2.231, t * 0.083], [14.162, 0.172, 0.13])
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * 3.54
        const pin = at(x, -0.142, t * 1.341)
        g.box(insulation, pin, [0.37, 0.137, 0.312], 0, slope)
        const k = t * 1.015
        const mid = at(x, -0.249, k)
        flex(
          g,
          insulation,
          [
            pin,
            mid,
            at(x + 0.199, -0.461, k * 0.649),
            at(x + 0.417, -0.441, k * 0.28),
            [x + 0.574, 2.233, 0.09 * t],
          ],
          0.033,
        )
        const edge = 3.54 * (j - 2) + 0.684
        g.box(amber, at(edge, -0.111, t * 3.062), [0.261, 0.151, 0.036], 0, slope)
        g.box(cap, at(edge, -0.114, t * 3.079), [0.088, 0.159, 0.031], 0, slope)
      }
    }
    // Removable perforated lids follow the trunk between cabinets.
    for (let i = -5; i <= 5; i++) {
      g.box(frame, [i * 0.93, 0.24, 0.874], [0.913, 0.057, 0.394])
      g.box(cap, [i * 0.93 + 0.461, 0.247, 0.875], [0.046, 0.083, 0.411])
    }
  },
}

const enclosure: V = [14.7, 6.42, 12.1]
const door: Coating = [0x161f24, 0.58, 19]

export const converter = {
  name: 'Power conditioning station',
  size: enclosure,
  draw(g: Shell, style: Region) {
    const fascia = style === 'ice' ? white : style === 'badlands' ? brass : steel
    g.box(cast, [0, 0.12, 0], [14.68, 0.24, 12.1])
    g.loft(
      panelBack,
      [
        [0.24, 7.06, 5.137, 0.751],
        [5.159, 7.06, 5.137, 0.751],
      ],
      [0, 0, 0],
      up,
    )
    g.loft(
      fascia,
      [
        [4.935, 7.131, 5.471, 0.832],
        [5.145, 7.299, 5.71, 0.874],
        [5.396, 7.299, 5.71, 0.874],
      ],
      [0, 0, 0],
      up,
    )
    for (const t of sides) {
      g.box(door, [0, 2.293, t * 5.196], [5.12, 4.09, 0.181])
      g.box(lantern, [0, 4.431, t * 5.33], [4.13, 0.111, 0.16])
      for (const k of sides) g.box(graphite, [k * 4.67, 2.89, t * 5.152], [2.92, 2.61, 0.268])
      g.box(steel, [t * 4.636, 5.784, 0], [4.66, 0.841, 4.86])
      g.box(graphite, [t * 4.639, 6.226, 0], [4.22, 0.104, 4.268])
      g.box(frame, [t * 7.06, 2.522, 0], [0.31, 3.982, 6.406])
    }
    g.box(steel, [0, 5.734, 0], [5.47, 1.36, 4.611])
  },
}

export const controls = {
  name: 'Transformer coolers and HV isolators',
  size: enclosure,
  draw(g: Shell) {
    for (const s of sides) {
      const z = 5.314 * s
      // Hinged guide channels flank a recessed bay for the removable
      // transformer core. A sliding grille protects the fan bank.
      g.box(frame, [0, 4.624, z], [5.954, 0.534, 0.461], 0.027)
      g.box(insulation, [0, 4.573, z + 0.234 * s], [5.593, 0.214, 0.076])
      g.box(lantern, [0, 4.425, z + 0.237 * s], [4.419, 0.073, 0.087])
      for (let j = -6; j <= 6; j++) g.box(frame, [4.632 * s, 6.301, 0.302 * j], [4.32, 0.109, 0.098])
      for (let j = -7; j <= 7; j++) g.box(cap, [7.233 * s, 2.513, j * 0.386], [0.129, 3.834, 0.111])
      for (const t of sides) {
        g.box(frame, [t * 2.689, 2.317, z], [0.319, 4.191, 0.419])
        g.box(cap, [t * 2.582, 2.314, z + 0.21 * s], [0.079, 4.17, 0.132])
        g.box(amber, [t * 2.683, 1.027, z + 0.226 * s], [0.226, 1.502, 0.077])
        const x = 4.677 * t
        for (const dx of [-1.429, 0, 1.429]) g.box(frame, [x + dx, 2.89, z], [0.091, 2.722, 0.183])
        for (let i = -6; i <= 6; i++) g.box(cap, [x, 2.893 + 0.192 * i, z], [2.878, 0.077, 0.158])
        g.pipe(frame, [x, 0.784, z], [x, 1.593, z], 0.177, 10)
        g.turn(
          cap,
          [x, 1.095, z],
          [
            [-0.066, 0.184],
            [-0.043, 0.217],
            [0.043, 0.217],
            [0.064, 0.184],
          ],
          10,
          up,
        )
        g.box(frame, [x, 0.591, z], [1.391, 0.711, 0.663], 0.039)
        g.box(insulation, [x, 0.682, z + 0.32 * s], [1.044, 0.267, 0.127])
        g.box(frame, [x - 0.041, 0.663, z + 0.397 * s], [0.831, 0.158, 0.076])
        plate(g, x - 0.041, 0.663, 5.754 * s, 0.79, 0.124, 0)
        g.turn(
          steel,
          [3.151 * t, 0.226, 5.77 * s],
          [
            [0, 0.102],
            [1.064, 0.102],
            [1.139, 0.042],
            [1.139, 0],
          ],
          10,
          up,
        )
        g.turn(
          amber,
          [3.151 * t, 0.226, 5.77 * s],
          [
            [0.692, 0.105],
            [0.966, 0.105],
          ],
          10,
          up,
        )
        g.box(steel, [t * 4.717, 5.741, 2.43 * s], [4.476, 0.711, 0.111])
        for (let j = -5; j <= 5; j++)
          g.box(frame, [t * 4.715 + j * 0.369, 5.734, 2.509 * s], [0.111, 0.673, 0.137])
      }
      // Side plenums feed the closed cooling loop. Two insulated
      // headers carry the flow from exterior bushings into the slab.
      for (const u of [-1, 1]) {
        const x = s * 7.119,
          cable = u * 3.981
        g.box(frame, [x, 2.478, cable], [0.264, 4.358, 0.776])
        for (const a of [-0.186, 0.186]) {
          const z = cable + a
          g.turn(
            steel,
            [s * 7.209, 0, z],
            [
              [0.182, 0.104],
              [4.767, 0.104],
            ],
            10,
            up,
          )
          for (const y of [0.681, 2.549, 4.112])
            g.turn(
              cap,
              [s * 7.209, y, z],
              [
                [-0.052, 0.123],
                [0.052, 0.123],
              ],
              8,
              up,
            )
        }
        g.box(insulation, [x, 4.637, cable], [0.361, 0.316, 0.847])
      }
      g.box(frame, [s * 1.42, 0.184, 5.624], [2.71, 0.21, 0.74])
      g.box(frame, [s * 1.42, 0.184, -5.624], [2.71, 0.21, 0.74])
    }
    g.box(frame, [2.931, 0.943, -5.206], [0.261, 1.69, 0.278])
    g.pipe(cap, [2.946, 0.531, -5.411], [2.946, 1.391, -5.411], 0.069, 10)
    g.box(cap, [2.931, 1.617, -5.361], [0.492, 0.665, 0.371], 0.023)
    g.box(insulation, [2.93, 1.622, -5.557], [0.389, 0.562, 0.096])
    g.box(frame, [2.93, 1.713, -5.611], [0.304, 0.186, 0.061])
    plate(g, 2.93, 1.713, -5.644, 0.269, 0.145, 1)
    g.box(nav, [2.972, 1.536, -5.61], [0.092, 0.073, 0.048])
    // The shutter has a kick stop, a pull slot and retained rollers.
    for (const side of sides) {
      const z = 5.31 * side
      g.box(insulation, [0, 0.371, z], [5.16, 0.239, 0.128])
      g.box(frame, [0, 0.517, z], [5.16, 0.091, 0.164])
      g.box(amber, [0, 0.551, z + 0.067 * side], [4.91, 0.039, 0.084])
      for (let j = 0; j < 6; j++) {
        const y = 0.694 + j * 0.615
        for (const t of sides) {
          g.box(frame, [2.461 * t, y, z], [0.172, 0.218, 0.142])
          g.turn(
            cap,
            [2.474 * t, y, z],
            [
              [0.04, 0.047],
              [0.099, 0.047],
              [0.113, 0],
            ],
            7,
            side < 0 ? [[0, 0, -1], Y, X] : [Z, X, Y],
          )
        }
        g.box(frame, [0, y + 0.417, z - 0.019 * side], [4.96, 0.043, 0.078])
      }
    }
  },
}
