// Automated pallet carrier. All three loads use the same induction skid.
// The top of the reaction plate is y=0, 10.5 mm above the two guide rails.
import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { metal, formedTube } from '../../port/metalwork'
import { type V, type Coating, type Axes, X, Y, Z, tau } from '../../vessel/geometry'
import { inscription } from '../estates/front'
import { stock, sweep } from '../terminal/profiles'

type Level = 0 | 1 | 2
const both = [-1, 1]
const axle: Axes = [Z, X, Y]
const shaft: Axes = [Y, Z, X]
const rubber = metal.elastic(0x161e22)
const oil = metal.carbon(0x252e33)
const iron = metal.satin(0x4e585e)
const aluminium = metal.turned(0xa7aba5)
const steelGrip = metal.satin(0x7d8282)
const brass = metal.turned(0xbd8d50)
const copper = metal.turned(0xb46536)
const ivory = metal.ceramic(0xe8e3d2)
const amber = metal.optic(0xff9c36)
const stop = metal.optic(0xfe3521)
const head = metal.optic(0xdbf1ee)
const pilot = metal.optic(0x65e2bf)
const lens = metal.glass(0x0b242d)
const deck = 0.785

function works(g: Works, theme: PortTheme, lod: Level) {
  const t = g.g,
    p = stock[theme],
    mid = lod > 0,
    fine = lod === 2
  const skin = metal.enamel(theme === 'ice' ? 0xda792e : theme === 'alpine' ? 0x28695e : 0xcc8a30)
  const lacquer = metal.enamel(theme === 'ice' ? 0x365161 : theme === 'alpine' ? 0x364954 : 0x763b29)
  const box = (m: Coating, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) =>
    t.box(m, [x, y, z], [w, h, d], r)
  const face = (
    m: Coating,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    s: number,
    rake = 0,
  ) => {
    const u = w / 2,
      k = h / 2
    t.face(
      [
        [x - u + rake, y + k, z],
        [x + u + rake, y + k, z],
        [x + u, y - k, z],
        [x - u, y - k, z],
      ],
      m,
      [0, 0, s],
    )
  }
  const end = (m: Coating, x: number, y: number, z: number, w: number, h: number) => {
    const d = w / 2,
      k = h / 2
    t.face(
      [
        [x, y + k, z - d],
        [x, y + k, z + d],
        [x, y - k, z + d],
        [x, y - k, z - d],
      ],
      m,
      [x, 0, 0],
    )
  }
  const print = (m: Coating, word: string, x: number, y: number, z: number, w: number, h: number) => {
    const at = t.pos.length
    inscription(g, word, [x * Math.sign(z), y, Math.abs(z)], w, h, m, false, true, 0, theme)
    if (z < 0)
      for (let i = at; i < t.pos.length; i += 3) {
        t.pos[i] *= -1
        t.pos[i + 2] *= -1
        t.norm[i] *= -1
        t.norm[i + 2] *= -1
      }
  }
  return { g, t, p, mid, fine, skin, lacquer, box, face, end, print }
}
type Car = ReturnType<typeof works>

// The bolster tapers into the optical bumper at either end. A raised
// datum on the centreline leaves room both sides for the primary coils.
function skid(c: Car, shuttle: boolean) {
  const { t, g, p, mid, fine, skin, box, face, end } = c
  const sections = [
    [-6.385, 0.592, 1.129, 0.257],
    [-5.69, deck, 1.59, 0.209],
    [5.41, deck, 1.59, 0.209],
    [6.385, 0.493, 1.077, 0.268],
  ]
  sweep(
    g,
    sections.map(([x, y, z, b]): V[] =>
      mid
        ? [
            [x, y, -z + 0.098],
            [x, y, z - 0.098],
            [x, y - 0.09, z],
            [x, b + 0.067, z],
            [x, b, z - 0.139],
            [x, b, -z + 0.139],
            [x, b + 0.067, -z],
            [x, y - 0.09, -z],
          ]
        : [
            [x, y, -z],
            [x, y, z],
            [x, b, z],
            [x, b, -z],
          ],
    ),
    mid ? [p.frame, p.flank, skin, iron, rubber, iron, skin, p.flank] : [p.frame, skin, oil, skin],
    oil,
  )
  box(oil, 0, 0.126, 0, 11.23, 0.252, 1.492)
  for (const s of both) {
    const z = s * 1.17
    box(iron, 0, 0.134, z, 10.9, 0.268, 0.408)
    for (const dir of both) {
      const lamp = dir > 0 ? head : stop
      if (!fine && !shuttle) end(lamp, 6.4 * dir, 0.392, 0.737 * s, 0.487, 0.099)
    }
  }
  if (!mid) return
  for (const d of both) {
    // Split lens blocks flank a recessed pair of active ranging heads.
    box(rubber, d * 6.286, 0.381, 0, 0.182, 0.182, 2.219)
    end(lens, d * 6.389, 0.383, 0, 0.535, 0.132)
    for (const s of both) {
      // The amber side stripe turns onto the raked shoulders. The
      // optical heads remain visible from above an adjacent platform.
      const lead = d === 1
      const flat = lead ? 5.41 : 5.69
      const fall = deck - (lead ? 0.493 : 0.592)
      const taper = 1.59 - (lead ? 1.077 : 1.129)
      const point = (q: number, dz: number, rise: number): V => [
        d * (flat + (6.385 - flat) * q),
        deck - fall * q + rise,
        s * (1.59 - taper * q - dz),
      ]
      const corners = (q: number): V[] => [
        point(q, 0.136, -0.051),
        point(q, 0.136, 0.023),
        point(q, 0.289, 0.023),
        point(q, 0.289, -0.051),
      ]
      sweep(g, [corners(0.067), corners(0.913)], [aluminium, oil, iron, oil], rubber)
      const strip = (m: Coating, q: number, r: number, z: number, w: number, height: number) => {
        t.face(
          [point(q, z, height), point(q, z + w, height), point(r, z + w, height), point(r, z, height)],
          m,
          Y,
        )
      }
      strip(shuttle ? amber : lead ? head : stop, 0.119, 0.842, 0.171, 0.078, 0.026)
      strip(lens, 0.124, 0.84, 0.363, 0.316, 0.007)
      if (fine) {
        for (let i = 0; i < 5; i++) strip(iron, 0.16 + i * 0.132, 0.231 + i * 0.132, 0.39, 0.262, 0.011)
        for (const i of [0.219, 0.544, 0.76]) strip(oil, i, i + 0.021, 0.167, 0.093, 0.029)
      }
      face(amber, 4.731 * d, 0.526, (fine ? 1.611 : 1.593) * s, 0.791, 0.052, s)
      face(oil, d * 3.753, 0.457, 1.594 * s, 0.38, 0.199, s, 0.106)
      box(oil, d * 3.62, 0.258, s * 1.393, 3.69, 0.204, 0.418)
      box(oil, d * 5.322, 0.789, s * 1.404, 0.274, 0.035, 0.167)
      box(shuttle ? amber : d === 1 ? head : stop, d * 5.321, 0.806, s * 1.404, 0.233, 0.018, 0.09)
    }
  }
  for (const s of both) {
    face(iron, 0, 0.409, 1.593 * s, 5.898, 0.23, s)
    box(rubber, 0, 0.527, s * 1.575, 5.712, 0.192, 0.035)
    box(aluminium, 0, 0.612, s * 1.584, 5.758, 0.025, 0.031)
  }
  if (!fine) return
  for (const s of both) {
    // Eight removable coil cassettes per side. Their return bars and
    // orange high-voltage manifolds sit behind the crash rail.
    const z = s * 1.17
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 1.315
      box(oil, x, 0.123, z, 1.251, 0.235, 0.483)
      box(aluminium, x, 0.031, z, 1.184, 0.06, 0.201)
      box(copper, x, 0.115, 1.411 * s, 1.03, 0.102, 0.028)
      if (i === 0 || i === 7) continue
      box(oil, x, 0.518, s * 1.592, 0.648, 0.124, 0.026)
      for (let k = 0; k < 5; k++)
        face(iron, x - 0.225 + 0.107 * k, 0.514, 1.608 * s, 0.044, 0.098, s, 0.049)
    }
    box(copper, 0, 0.201, 1.462 * s, 4.11, 0.052, 0.055)
    for (const d of both) {
      const x = 3.621 * d
      box(iron, x, 0.259, s * 1.6, 3.471, 0.164, 0.032)
      box(rubber, x, 0.268, s * 1.614, 3.252, 0.107, 0.019)
      for (let i = -5; i <= 5; i++) face(p.rib, x + 0.273 * i, 0.268, 1.625 * s, 0.076, 0.089, s, 0.068)
      box(oil, x, 0.643, s * 1.579, 0.663, 0.08, 0.052)
      for (let i = -2; i <= 2; i++)
        face(d === 1 ? ivory : brass, x + 0.109 * i, 0.645, 1.608 * s, 0.068, 0.048, s, 0.022)
      box(rubber, 4.729 * d, 0.524, 1.577 * s, 0.892, 0.107, 0.054, 0.009)
      for (const q of both) {
        const u = d * 3.636 + q * 1.448
        box(iron, u, 0.4, 1.589 * s, 0.171, 0.107, 0.032)
        t.pipe(aluminium, [u, 0.402, 1.602 * s], [u, 0.402, 1.625 * s], 0.031, 6)
      }
      const v = s * 0.74
      // Two independent lamps. Narrow ducts sweep back over the shoulder.
      end(lens, d * 6.39, 0.394, v, 0.55, 0.146)
      if (!shuttle) end(d === 1 ? head : stop, d * 6.395, 0.394, v, 0.453, 0.073)
      end(oil, d * 6.4, 0.394, v, 0.032, 0.112)
      t.pipe(iron, [d * 6.38, 0.38, s * 0.157], [d * 6.398, 0.38, s * 0.157], 0.059, 12)
      t.pipe(
        shuttle || d > 0 ? pilot : stop,
        [d * 6.394, 0.38, s * 0.157],
        [d * 6.4, 0.38, s * 0.157],
        0.032,
        10,
      )
      g.roof(tile.checker, d * 4.721, 0.789, s * 1.422, 0.49, 0.116)
    }
  }
}

/** A reversing shuttle changes lenses at the gate while the asymmetric
 * skid, cargo and shoulder markers keep their original orientation. */
export function palletLamps(g: Works, theme: PortTheme) {
  const { end } = works(g, theme, 0)
  for (const d of both)
    for (const s of both) end(d > 0 ? head : stop, d * 6.395, 0.394, s * 0.74, 0.453, 0.073)
}

export function pallet(g: Works, theme: PortTheme, cargo: Level, lod: Level, shuttle = false) {
  const car = works(g, theme, lod)
  skid(car, shuttle)
  if (cargo === 0) reefer(car)
  else if (cargo === 1) tank(car)
  else cable(car)
}

// A cold-chain flask with fluted aluminium heat shields, three insulated
// straps and a short, self-powered condenser at the leading end.
function reefer(c: Car) {
  const { g, t, mid, fine, skin, box, face, end, print, lacquer } = c
  const enamel = metal.ceramic(0xcbcfc5)
  const section = (x: number, grow: number): V[] => {
    const a = 1.274 + grow,
      b = mid ? 0.858 - grow * 0.35 : 0.763,
      h = 3.322 + grow
    return [
      [x, b, -a + 0.137],
      [x, b, a - 0.137],
      [x, b + 0.125, a],
      [x, 2.919, a],
      [x, h, 0.896 + grow],
      [x, h, -0.896 - grow],
      [x, 2.919, -a],
      [x, b + 0.125, -a],
    ]
  }
  const straps = [-4.342, -2.005, 3.572]
  sweep(
    g,
    [section(-5.18, mid ? 0 : 0.098), section(4.128, mid ? 0 : 0.098)],
    [rubber, iron, enamel, aluminium, ivory, aluminium, enamel, iron],
    lacquer,
  )
  t.loft(lacquer, [
    [4.061, 1.086, 1.187, mid ? 0.173 : 0, 1.863],
    [5.323, 0.857, 1.026, mid ? 0.156 : 0, 1.617],
  ])
  if (!mid) return
  for (const s of both) {
    box(oil, -0.54, 0.833, 0.991 * s, 9.38, 0.154, 0.228)
    box(lacquer, -0.53, 1.097, 1.27 * s, 9.29, 0.218, 0.079)
    face(skin, -0.67, 2.636, s * 1.277, 8.55, 0.287, s, 0.156)
    face(iron, -0.624, 2.402, s * 1.277, 8.2, 0.039, s)
    face(lacquer, 0.696, 1.988, s * 1.277, 4.965, 0.515, s, 0.192)
    end(oil, -5.19, 2.022, s * 0.563, 1.097, 1.939)
    if (!fine) end(aluminium, -5.196, 2.035, s * 0.563, 0.945, 1.811)
  }
  for (const x of straps) {
    sweep(g, [section(x - 0.106, 0.098), section(x + 0.106, 0.098)], [skin], iron)
    for (const s of both) box(iron, x, 0.977, s * 1.371, 0.369, 0.419, 0.222)
  }
  box(oil, 4.612, 2.888, 0, 0.922, 0.64, 1.885)
  box(iron, 4.613, 3.178, 0, 0.985, 0.133, 2.033)
  g.face(tile.vent, 5.327, 1.662, 0, 1.646, 1.262, 1, 0xa9b3b3)
  // Louvred cooling head and an asymmetric high-pressure intake.
  for (const s of both) {
    box(oil, 4.572, 2.879, 0.965 * s, 0.81, 0.474, 0.177)
    for (let k = 0; k < 4; k++) box(aluminium, 4.548, 2.743 + 0.084 * k, 1.053 * s, 0.648, 0.026, 0.019)
    box(lacquer, -0.529, 2.925, s * 1.253, 9.204, 0.092, 0.125)
    for (const x of [-4.984, 3.946]) {
      box(iron, x, 1.956, s * 1.274, 0.173, 1.962, 0.109)
      face(skin, x, 2.655, s * 1.332, 0.124, 0.397, s)
    }
    if (!fine) {
      for (const a of both) end(oil, -5.202, 1.982, s * (0.569 + a * 0.258), 0.074, 1.762)
      t.pipe(iron, [4.62, 3.22, s * 0.482], [4.62, 3.29, s * 0.482], 0.391, 8)
      box(lacquer, 4.625, 3.29, s * 0.482, 0.689, 0.022, 0.076)
    }
  }
  if (!fine) return
  for (const s of both) {
    // Positive latches on the thermal shell, separate from the corner
    // twist locks. An upper card presents the dispatch seal to a scanner.
    for (const x of straps) {
      box(rubber, x, 1.296, s * 1.366, 0.271, 0.491, 0.113, 0.025)
      box(aluminium, x, 1.433, s * 1.425, 0.18, 0.192, 0.043)
      box(brass, x, 1.378, s * 1.451, 0.158, 0.034, 0.019)
      for (const k of both) {
        t.pipe(aluminium, [x + k * 0.13, 0.991, s * 1.464], [x + k * 0.13, 0.991, s * 1.507], 0.039, 6)
        face(ivory, x + k * 0.068, 2.462, s * 1.376, 0.021, 0.824, s)
      }
      box(iron, x, 1.075, s * 1.446, 0.262, 0.097, 0.092)
    }
    for (const x of [-4.817, -3.585, -2.679, -1.318, -0.404, 0.512, 1.429, 2.365, 3.113, 3.936]) {
      box(iron, x, 1.742, 1.27 * s, 0.044, 0.998, 0.024)
      box(aluminium, x + 0.003, 1.74, 1.282 * s, 0.027, 0.983, 0.012)
    }
    box(aluminium, 0.791, 1.978, 1.303 * s, 4.954, 0.539, 0.074, 0.024)
    face(lacquer, 0.692, 1.982, 1.344 * s, 4.617, 0.446, s, 0.196)
    print(ivory, 'COLD CHAIN', 0.808, 1.99, 1.349 * s, 3.03, 0.305)
    for (const x of [-1.31, 2.547]) {
      for (let i = 0; i < 3; i++) face(skin, x + 0.107 * i, 1.993, 1.35 * s, 0.065, 0.295, s, 0.136)
    }
    box(oil, -3.123, 2.132, 1.296 * s, 1.28, 0.812, 0.067, 0.023)
    face(iron, -3.121, 2.164, 1.333 * s, 1.159, 0.656, s)
    face(amber, -3.5, 2.161, 1.337 * s, 0.256, 0.516, s)
    face(lens, -3.02, 2.293, 1.337 * s, 0.613, 0.183, s)
    for (let j = 0; j < 13; j++)
      face(
        j % 5 ? ivory : pilot,
        -3.261 + j * 0.039,
        2.294,
        1.341 * s,
        0.021,
        j % 3 === 0 ? 0.106 : 0.079,
        s,
      )
    for (let j = 0; j < 5; j++)
      face(oil, -3.024, 2.169 - j * 0.048, 1.339 * s, 0.62 - 0.044 * j, 0.021, s)
    // Four sprung lifting lugs, rotated down for transport. The
    // embossed catches echo the brighter steel on the corner rails.
    for (const x of [-4.994, 3.948]) {
      box(iron, x, 3.302, s * 0.806, 0.286, 0.093, 0.308, 0.015)
      formedTube(
        t,
        aluminium,
        [
          [x - 0.092, 3.311, s * 0.8],
          [x - 0.092, 3.406, s * 0.8],
          [x + 0.092, 3.406, s * 0.8],
          [x + 0.092, 3.311, s * 0.8],
        ],
        0.014,
        0.056,
        6,
      )
      box(aluminium, x, 2.201, s * 1.328, 0.119, 0.323, 0.067)
      for (const q of both)
        t.pipe(iron, [x, 2.201 + q * 0.087, s * 1.351], [x, 2.201 + q * 0.087, s * 1.395], 0.034, 6)
    }
    // Side return panels and double cam rods on the rear doors.
    box(aluminium, -5.227, 2.01, 0.568 * s, 0.113, 1.81, 0.999, 0.032)
    end(iron, -5.287, 2.211, 0.566 * s, 0.824, 1.242)
    end(enamel, -5.292, 2.211, 0.566 * s, 0.745, 1.157)
    for (const i of both) {
      const z = s * (0.562 + i * 0.243)
      t.pipe(iron, [-5.326, 1.002, z], [-5.326, 2.987, z], 0.047, 10)
      for (const a of [1.221, 2.79]) box(lacquer, -5.335, a, z, 0.149, 0.121, 0.24, 0.021)
      box(rubber, -5.383, 1.524, z, 0.137, 0.156, 0.166)
      box(steelGrip, -5.462, 1.526, z + s * 0.108, 0.061, 0.061, 0.302, 0.014)
    }
    for (const j of [1.314, 2.017, 2.698]) box(lacquer, -5.251, j, s * 1.087, 0.154, 0.18, 0.278)
    box(skin, -5.198, 3.109, s * 0.387, 0.083, 0.089, 0.673)
    // Two-stage discharge on the leading service face. Stand the
    // protective strakes proud of the grille and return them to its rim.
    box(aluminium, 5.324, 1.657, 0.898 * s, 0.1, 1.255, 0.08, 0.017)
    if (s === 1)
      for (const y of [1.009, 1.951, 2.276]) box(oil, 5.369, y, 0, 0.097, 0.058, 1.871, 0.013)
    for (const y of [1.165, 1.845])
      t.pipe(steelGrip, [5.345, y, 0.9 * s], [5.401, y, 0.9 * s], 0.044, 6)
    formedTube(
      t,
      iron,
      [
        [5.286, 1.076, 0.742 * s],
        [5.46, 1.076, 0.742 * s],
        [5.46, 2.254, 0.742 * s],
        [5.276, 2.254, 0.742 * s],
      ],
      0.027,
      0.093,
      7,
    )
    box(iron, 5.091, 2.97, 0.465 * s, 0.085, 0.229, 0.862)
    end(lens, 5.138, 2.975, 0.464 * s, 0.79, 0.144)
    for (let j = 0; j < 6; j++)
      end(j === 4 ? pilot : aluminium, 5.142, 2.978, (0.199 + 0.111 * j) * s, 0.057, 0.077)
    // Intake hoods, protective rings and swept fans are legible from
    // the pedestrian deck and the overhead service road.
    const z = s * 0.484
    t.band(rubber, [4.632, 3.24, z], -0.026, 0.042, 0.416, 0, 0.014, 16, shaft)
    t.band(aluminium, [4.632, 3.24, z], 0.021, 0.056, 0.441, 0.389, 0.012, 20, shaft)
    t.pipe(iron, [4.632, 3.28, z], [4.632, 3.329, z], 0.118, 10)
    for (let i = 0; i < 7; i++) {
      const a = (tau * i) / 7
      const at = (r: number, b: number, h: number): V => [
        4.632 + Math.cos(a + b) * r,
        h,
        z + Math.sin(a + b) * r,
      ]
      t.face(
        [
          at(0.091, 0, 3.295),
          at(0.368, 0.185, 3.289),
          at(0.352, 0.544, 3.302),
          at(0.092, 0.577, 3.313),
        ],
        aluminium,
        Y,
      )
    }
    for (const j of [-2, -1, 0, 1, 2]) {
      const h = Math.sqrt(0.414 ** 2 - (j * 0.126) ** 2)
      box(steelGrip, 4.632 + 0.126 * j, 3.316, z, 0.013, 0.052, h * 2)
    }
    box(iron, 4.419, 1.91, 1.149 * s, 0.479, 1.302, 0.141, 0.033)
    for (let i = 0; i < 9; i++) box(aluminium, 4.42, 1.45 + i * 0.117, 1.226 * s, 0.376, 0.043, 0.056)
    formedTube(
      t,
      copper,
      [
        [4.32, 1.182, 1.08 * s],
        [4.32, 1.182, 1.333 * s],
        [4.927, 1.182, 1.333 * s],
        [4.927, 2.756, 1.333 * s],
        [4.927, 2.756, 0.896 * s],
      ],
      0.046,
      0.118,
      8,
    )
  }
  for (const [x, w] of [
    [-3.146, 1.787],
    [0.711, 4.764],
  ]) {
    box(lacquer, x, 3.337, 0, w, 0.047, 1.383)
    for (let i = -4; i <= 4; i++) box(aluminium, x, 3.367, 0.14 * i, w - 0.144, 0.024, 0.088)
  }
}

// Vacuum-jacketed vessel. The heads are spun and tangent to the barrel,
// leaving a sheltered bay for loading valves inside each crash hoop.
function tank(c: Car) {
  const { t, p, mid, fine, skin, box, face, print, lacquer } = c
  const m: V = [0, 2.073, 0]
  const frost = metal.satin(0x91b5b8)
  if (!mid) {
    t.turn(
      frost,
      m,
      [
        [-5, 0],
        [-4.243, 1.269],
        [4.243, 1.269],
        [5, 0],
      ],
      8,
    )
    box(lacquer, 0, 3.271, 0, 1.915, 0.298, 0.741)
    for (const x of both) box(oil, 3.36 * x, 0.972, 0, 0.56, 0.448, 2.174)
    return
  }
  t.turn(
    frost,
    m,
    fine
      ? [
          [-5.114, 0],
          [-5.114, 0.287],
          [-5.031, 0.551],
          [-4.879, 0.83],
          [-4.644, 1.052],
          [-4.358, 1.159],
          [-4.046, 1.196],
          [4.046, 1.196],
          [4.358, 1.159],
          [4.644, 1.052],
          [4.879, 0.83],
          [5.031, 0.551],
          [5.114, 0.287],
          [5.114, 0],
        ]
      : [
          [-5.082, 0],
          [-5.082, 0.44],
          [-4.69, 1.049],
          [-4.07, 1.196],
          [4.07, 1.196],
          [4.69, 1.049],
          [5.082, 0.44],
          [5.082, 0],
        ],
    fine ? 32 : 16,
  )
  const straps = [-3.536, -1.575, 3.321]
  for (const x of straps) {
    t.band(lacquer, m, x - 0.122, x + 0.122, 1.259, 1.175, fine ? 0.019 : 0, fine ? 32 : 12)
    if (fine) t.band(aluminium, m, x - 0.046, x + 0.046, 1.27, 1.245, 0, 32)
    box(iron, x, 0.945, 0, 0.46, 0.336, 2.329)
    for (const s of both) {
      t.beam(skin, [x, 1.042, 0.989 * s], [x, 1.795, 1.212 * s], 0.176, 0.237)
      if (!fine) continue
      box(oil, x, 0.864, 1.144 * s, 0.698, 0.191, 0.464)
      box(iron, x, 1.523, s * 1.225, 0.375, 0.245, 0.19, 0.039)
      box(lacquer, x, 1.524, s * 1.311, 0.316, 0.136, 0.06)
      for (const q of both) {
        const a = x + q * 0.104
        t.pipe(brass, [a, 1.524, 1.329 * s], [a, 1.524, 1.361 * s], 0.049, 6)
        t.pipe(
          aluminium,
          [x + q * 0.251, 0.948, s * 1.226],
          [x + q * 0.251, 1.002, s * 1.226],
          0.059,
          6,
        )
      }
    }
  }
  for (const s of both) {
    box(iron, 0.832, 2.051, 1.19 * s, 3.873, 0.587, 0.095)
    face(lacquer, 0.84, 2.06, 1.242 * s, 3.732, 0.487, s)
    face(skin, -0.718, 2.062, 1.245 * s, 0.462, 0.482, s, 0.114)
    box(oil, 0.192, 0.882, 1.38 * s, 9.088, 0.205, 0.137)
    if (!fine) continue
    print(ivory, 'ARGON', 0.751, 2.055, 1.247 * s, 1.601, 0.288)
    for (let i = 0; i < 5; i++)
      face(i === 0 ? pilot : aluminium, 1.956 + i * 0.107, 2.067, 1.251 * s, 0.057, 0.269, s, 0.043)
    face(ivory, -0.701, 2.054, 1.248 * s, 0.14, 0.14, s, 0.047)
    for (let i = 0; i < 2; i++) {
      const y = 1.131 + i * 0.127
      const z = s * (1.42 - i * 0.053)
      t.pipe(i ? iron : aluminium, [-4.372, y, z], [4.532, y, z], 0.041, 8)
      for (const x of [-4.201, -2.426, 0.914, 2.953, 4.379])
        t.pipe(i ? aluminium : brass, [x - 0.048, y, z], [x + 0.048, y, z], 0.066, 8)
    }
    for (const x of [-4.302, -2.311, 0.792, 2.828, 4.351]) {
      box(iron, x, 1.127, 1.396 * s, 0.086, 0.412, 0.154)
      box(skin, x, 1.118, 1.463 * s, 0.046, 0.281, 0.049)
    }
    const x = 4.94 * s,
      z = 1.42 * s
    formedTube(
      t,
      aluminium,
      [
        [4.242 * s, 1.131, z],
        [x, 1.131, z],
        [x, 1.131, 0],
        [x, 2.046, 0],
      ],
      0.044,
      0.22,
      8,
    )
    formedTube(
      t,
      iron,
      [
        [-4.28 * s, 1.255, z * 0.96],
        [-4.742 * s, 1.255, z * 0.96],
        [-4.742 * s, 1.255, 0.495 * s],
        [-4.742 * s, 1.754, 0.495 * s],
      ],
      0.053,
      0.135,
      8,
    )
    // Raised gauge dial and isolation wheel at each loading connection.
    const a = 4.926 * s
    box(lacquer, a, 1.154, 0.983 * s, 0.463, 0.771, 0.379, 0.047)
    t.pipe(iron, [a, 1.226, s * 1.15], [a, 1.226, s * 1.335], 0.181, 14)
    t.pipe(ivory, [a, 1.226, s * 1.33], [a, 1.226, s * 1.352], 0.137, 16)
    t.beam(oil, [a, 1.226, s * 1.357], [a - 0.067, 1.297, s * 1.357], 0.015, 0.014)
    t.pipe(brass, [a, 1.226, s * 1.346], [a, 1.226, s * 1.368], 0.035, 8)
    t.pipe(iron, [a, 1.525, s * 0.969], [a, 1.775, s * 0.969], 0.049, 8)
    t.band(skin, [a, 1.736, s * 0.969], -0.025, 0.025, 0.193, 0.151, 0.009, 14, shaft)
    for (let i = 0; i < 3; i++)
      t.beam(
        iron,
        [a + 0.034 * Math.sin((tau * i) / 3), 1.746, s * 0.969 + 0.034 * Math.cos((tau * i) / 3)],
        [a + 0.168 * Math.sin((tau * i) / 3), 1.746, s * 0.969 + 0.168 * Math.cos((tau * i) / 3)],
        0.029,
        0.03,
      )
    t.band(oil, m, 5.082 * s - 0.151, 5.082 * s + 0.151, 0.311, 0, 0.031, 16)
    t.band(brass, m, 5.239 * s - 0.043, 5.239 * s + 0.043, 0.207, 0, 0.015, 16)
    for (let i = 0; i < 8; i++) {
      const r = (tau * i) / 8
      t.pipe(
        aluminium,
        [s * 5.217, m[1] + 0.246 * Math.sin(r), 0.246 * Math.cos(r)],
        [s * 5.257, m[1] + 0.246 * Math.sin(r), 0.246 * Math.cos(r)],
        0.026,
        6,
      )
    }
    const b = s * 5.376
    formedTube(
      t,
      skin,
      [
        [b, 0.778, -0.856],
        [b, 2.492, -0.856],
        [b, 2.492, 0.856],
        [b, 0.778, 0.856],
      ],
      0.067,
      0.262,
      8,
    )
    box(iron, b, 1.579, 0, 0.102, 0.123, 1.722)
    box(oil, b, 1.574, s * 0.336, 0.137, 0.352, 0.57)
    box(p.flank, b, 1.596, s * 0.336, 0.153, 0.266, 0.483)
  }
  // Twin flush hatches top out below the freight door.
  for (const x of [-0.314, 0.724]) {
    t.pipe(iron, [x, 3.123, 0], [x, 3.362, 0], 0.409, fine ? 22 : 10)
    t.pipe(skin, [x, 3.361, 0], [x, 3.42, 0], 0.361, fine ? 22 : 10)
    if (!fine) continue
    t.band(aluminium, [x, 3.37, 0], -0.012, 0.031, 0.432, 0.355, 0.007, 22, shaft)
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8
      const u = x + 0.393 * Math.cos(a),
        v = 0.393 * Math.sin(a)
      t.pipe(oil, [u, 3.391, v], [u, 3.419, v], 0.027, 6)
    }
  }
}

// Three transverse cable reels. A common tension yoke passes through
// the drums' lifting eyes, independent of the replaceable rim chocks.
function cable(c: Car) {
  const { t, mid, fine, skin, box, face, lacquer } = c
  const enamel = metal.enamel(0x984232)
  const drums: [x: number, r: number, z: number, wire: Coating, rim: Coating][] = [
    [-3.641, 1.146, 1.058, metal.cord(0x374153), lacquer],
    [-0.327, 0.958, 0.877, copper, enamel],
    [3.017, 1.271, 1.139, metal.cord(0x353531), skin],
  ]
  if (!mid) box(iron, -0.261, 0.863, 0, 9.668, 0.189, 2.239)
  for (const [x, r, z, wire, rim] of drums) {
    const y = 0.878 + r,
      at: V = [x, y, 0]
    if (!mid) {
      const rimAt = (d: number): V[] =>
        Array.from({ length: 8 }, (_, i) => [
          x + r * Math.cos((tau * i) / 8),
          y + r * Math.sin((tau * i) / 8),
          d * z,
        ])
      sweep(c.g, [rimAt(-1), rimAt(1)], [wire], rim)

      continue
    }
    const n = fine ? 20 : 12
    t.pipe(wire, [x, y, -z], [x, y, z], r * 0.831, n)
    if (fine) {
      // Split the cable jacket into tight, shallow helical turns using
      // narrow highlights and real grooves along the exposed upper arc.
      for (let j = 1; j < 12; j++) {
        const a = z * (j / 6 - 1),
          d = z * 0.018
        const point = (i: number, v: number): V => {
          const b = (i * tau) / n
          return [x + 0.835 * r * Math.cos(b), y + 0.835 * r * Math.sin(b), a + v + 0.064 * Math.cos(b)]
        }
        for (let i = -3; i < 13; i++) {
          const b = ((i + 0.5) * tau) / n
          t.face(
            [point(i, -d), point(i + 1, -d), point(i + 1, d), point(i, d)],
            j % 4 === 2 ? iron : oil,
            [Math.cos(b), Math.sin(b), 0],
          )
        }
      }
      t.band(iron, at, -z - 0.266, z + 0.266, 0.199, 0.107, 0, 12, axle)
    }
    for (const s of both) {
      box(iron, x, 0.865, s * z, 2.213, 0.176, 0.374)
      const p = z * s
      if (!fine) {
        t.pipe(rim, [x, y, p - 0.064], [x, y, p + 0.064], r, n)
        t.pipe(aluminium, [x, y, p + 0.048 * s], [x, y, p + 0.227 * s], 0.244, 8)
        for (const d of both)
          t.beam(
            iron,
            [x + d * r, 0.842, p + s * 0.155],
            [x + d * 0.112, y - 0.103, p + s * 0.155],
            0.097,
            0.097,
          )
        continue
      }
      const hub: V = [x, y, p]
      t.band(rim, hub, -0.075, 0.075, r - 0.012, r * 0.776, 0.012, n, axle)
      t.band(aluminium, hub, -0.029, 0.029, r, r - 0.021, 0, n, axle)
      t.band(iron, hub, -0.078, 0.078, 0.352, 0.176, 0.019, 12, axle)
      t.band(brass, hub, -0.105, 0.105, 0.259, 0.163, 0, 12, axle)
      for (let i = 0; i < 6; i++) {
        const a = (tau * (i + 0.27)) / 6
        const ray = (d: number): V => [x + Math.cos(a) * d, y + Math.sin(a) * d, p]
        t.beam(rim, ray(0.328), ray(0.805 * r), 0.148, 0.104)
        const [u, v] = ray(0.88 * r)
        t.pipe(oil, [u, v, p + s * 0.058], [u, v, p + s * 0.099], 0.058, 8)
        t.pipe(aluminium, [u, v, p + s * 0.094], [u, v, p + s * 0.124], 0.031, 6)
        if (i % 2 === 1) continue
        const decal = (a: number, v: number): V => [
          x + Math.cos(a) * v * r,
          y + Math.sin(a) * v * r,
          p + s * 0.078,
        ]
        t.face(
          [
            decal(a + 0.102, 0.813),
            decal(a + 0.102, 0.94),
            decal(a + 0.353, 0.94),
            decal(a + 0.353, 0.813),
          ],
          ivory,
          [0, 0, s],
        )
      }
      for (const d of both) {
        const u = x + d * r * 0.666
        // Wedge up to the lower tangent. Leave the carrier shoe and
        // both flanges independently removable.
        const chock = (v: number): V[] => [
          [u - 0.31 * d, 0.93, v],
          [u + 0.203 * d, 0.93, v],
          [u + 0.203 * d, 1.448, v],
        ]
        sweep(c.g, [chock(p - 0.157), chock(p + 0.157)], [oil, rubber, rim], iron)
        const v = p + s * 0.204
        const toe = x + d * r * 0.871
        t.beam(iron, [toe, 0.937, v], [x + d * 0.108, y - 0.114, v], 0.103, 0.127)
        t.beam(
          skin,
          [toe, 0.969, v + s * 0.065],
          [x + d * 0.139, y - 0.144, v + s * 0.065],
          0.047,
          0.019,
        )
        box(lacquer, toe, 0.929, v, 0.257, 0.273, 0.197, 0.028)
        t.pipe(aluminium, [toe, 0.917, v + s * 0.081], [toe, 0.917, v + s * 0.13], 0.044, 6)
      }
      t.band(lacquer, hub, s * 0.242 - 0.045, s * 0.242 + 0.045, 0.261, 0.139, 0, 12, axle)
      t.band(steelGrip, hub, s * 0.289 - 0.021, s * 0.289 + 0.021, 0.162, 0.102, 0, 10, axle)
    }
  }
  if (!mid) return
  for (const s of both) {
    box(lacquer, -0.246, 0.864, s * 1.345, 9.281, 0.163, 0.134)
    if (!fine) continue
    for (const x of [-2.1, 1.218]) {
      if (s < 0) {
        box(iron, x, 1.033, 0, 0.284, 0.503, 2.82, 0.036)
        box(rubber, x, 1.34, 0, 0.315, 0.164, 2.822, 0.036)
        box(skin, x, 1.449, 0, 0.242, 0.067, 2.72)
      }
      box(oil, x, 1.117, s * 1.428, 0.178, 0.47, 0.078)
      face(brass, x, 1.267, s * 1.47, 0.109, 0.111, s)
    }
  }
}
