import { signs, front, upright, hatch } from '../../../citykit/infrastructure/stock'
import { braid, flange, tag, vents } from '../../../citykit/infrastructure/precision'
import { formedTube, metal } from '../../../port/metalwork'
import { type V } from '../../../vessel/geometry'
import { type Court, body, brass, dock, liner, pale, step, strip } from './court'

const iron = metal.carbon(0x485359),
  ceramic = metal.ceramic(0x68848a)
const conductor = metal.turned(0x877258)
const left = -4.848,
  right = 4.984
const west = 4.398,
  east = 4.681
const beam = -0.686

// Three insulated runs, each on its own suspension saddle. The catenary
// ends, arrestor lugs and post centres share exact anchor coordinates.
function phase(q: Court, i: number) {
  const { fine, g, frost, m } = q
  const z = -3.16 + i * 1.316
  const y = 7.965 + i * 0.166
  const finish = frost ? pale : ceramic
  const support: V = [beam, y, z]
  if (!fine) g.pipe(m.trim, support, [beam, 9.757, z], 0.15, 5, 0.183)
  else {
    g.pipe(iron, support, [beam, 9.757, z], 0.121, 10)
    for (let k = 0; k < 6; k++) {
      const h = y + 0.249 + (k * (9.474 - y - 0.249)) / 5
      g.turn(
        finish,
        [beam, h, z],
        [
          [-0.082, 0.108],
          [-0.056, 0.285],
          [0.008, 0.292],
          [0.079, 0.165],
          [0.083, 0.109],
        ],
        10,
        upright,
      )
    }
    g.box(m.trim, support, [0.45, 0.206, 0.387], 0.061)
    g.box(m.inlay, [beam, 9.525, z], [0.421, 0.223, 0.429], 0.043)
  }
  for (const s of signs) {
    const x = s < 0 ? left : right
    const low = s < 0 ? west : east
    const terminal: V = [x, low + 1.583, z]
    const base: V = [x, low - 0.032, z]
    if (fine) {
      // One continuous porcelain sleeve between the two metal lands.
      const profile: [number, number][] = [
        [0.035, 0.157],
        [0.214, 0.157],
      ]
      for (let k = 0; k < 5; k++) {
        const h = 0.234 + k * 0.255
        const r = k % 2 ? 0.276 : 0.325
        profile.push(
          [h, r - 0.012],
          [h + 0.039, r],
          [h + 0.071, r - 0.017],
          [h + 0.145, 0.165],
          [h + 0.192, 0.135],
        )
      }
      profile.push([1.562, 0.131])
      g.turn(finish, base, profile, 10, upright)
    } else {
      g.turn(
        finish,
        base,
        [
          [0, 0.226],
          [0.28, 0.311],
          [0.578, 0.166],
          [1.054, 0.277],
          [1.229, 0.162],
          [1.658, 0.13],
          [1.658, 0],
        ],
        5,
        upright,
      )
    }
    // Gravity bow, with the low point just outboard of the cast terminal.
    const count = fine ? 18 : 5
    const points = Array.from({ length: count + 1 }, (_, j): V => {
      const t = j / count
      return [
        x + (beam - x) * t,
        terminal[1] + (y - terminal[1]) * t - (s > 0 ? 2.91 : 2.35) * t * (1 - t),
        z,
      ]
    })
    braid(q, points, 0.055, conductor, fine ? 8 : 4)
    if (!fine) continue
    g.turn(
      i === 0 ? brass : step,
      terminal,
      [
        [-0.087, 0.102],
        [-0.047, 0.178],
        [0.069, 0.164],
        [0.127, 0.098],
        [0.127, 0],
      ],
      10,
      upright,
    )
    g.band(body, [x, low, z], -0.016, 0.089, 0.357, 0, 0.014, 10, upright)
  }
}

// Fluted oil radiators, a separate header, and room at each side for
// release of the rail clamps. The brine unit is jacketed at cold sites.
function oil(q: Court) {
  const { g, m, fine, frost, dust } = q
  const w = 6.076
  const x = left
  g.loft(
    m.inlay,
    [
      [0.282, 2.192, w / 2, 0.316],
      [3.855, 2.192, w / 2, 0.316],
      [4.134, 1.995, 2.866, 0.223],
    ],
    [x, 0, -3.16],
    upright,
  )
  g.box(m.panel, [x, 4.202, -3.16], [6.154, 0.392, 4.376], fine ? 0.098 : 0)
  for (const s of signs) {
    const center = x + s * 1.238
    const bank = frost ? m.panel : dust ? m.trim : dock
    if (!fine) g.box(bank, [center, 2.123, -0.861], [2.107, 2.853, 0.792])
    else {
      g.box(m.frame, [center, 2.093, -0.999], [2.149, 2.824, 0.331], 0.057)
      const count = frost ? 7 : 13
      for (let j = 0; j < count; j++) {
        const a = center + 1.876 * (j / (count - 1) - 0.5)
        const h = frost ? 0.194 : 0.047
        g.loft(
          bank,
          [
            [-h / 2, 1.226, 0.326, 0.084],
            [h / 2, 1.226, 0.326, 0.084],
          ],
          [a, 2.098, -0.658],
        )
      }
      for (const y of [0.81, 3.375]) {
        g.pipe(m.frame, [center - 1.099, y, -0.639], [center + 1.099, y, -0.639], 0.147, 12)
        for (const j of signs)
          g.pipe(iron, [center + j * 0.831, y, -0.622], [center + j * 0.831, y, -1.231], 0.115, 9)
      }
    }
  }
  if (!fine) return
  const top = 3.149
  // Horizontal conservator behind the cooling banks, with a level glass
  // on its end and welded saddle straps rather than a floating cylinder.
  const z = -5.69
  g.turn(
    m.panel,
    [x, top, z],
    [
      [-2.787, 0],
      [-2.742, 0.229],
      [-2.547, 0.441],
      [-2.354, 0.509],
      [2.351, 0.509],
      [2.557, 0.441],
      [2.739, 0.229],
      [2.792, 0],
    ],
    16,
  )
  for (const k of signs) {
    g.box(body, [x + k * 1.723, top - 0.426, -5.462], [0.352, 0.362, 1.093], 0.059)
    g.band(dock, [x + k * 1.723, top, z], -0.084, 0.08, 0.542, 0.477, 0.009, 14)
    formedTube(
      g,
      brass,
      [
        [x + k * 1.942, top, z],
        [x + k * 1.942, 1.741, z],
        [x + k * 1.942, 1.741, -5.113],
      ],
      0.072,
      0.192,
      9,
    )
  }
  g.box(m.trim, [x, 1.785, -5.382], [1.187, 1.926, 0.148], 0.025)
  tag(
    q,
    [x, 1.799, -5.459],
    [
      [0, 0, -1],
      [-1, 0, 0],
      [0, 1, 0],
    ],
    0.845,
    'pressure',
  )
}

// Transfer breaker. The desert double roof turns dust out of the vents,
// the wet bank has exposed cooling slots and the ice plant has deep seals.
function isolator(q: Court) {
  const { g, fine, m, dust, frost } = q
  const x = right
  const z = -2.887
  g.loft(
    m.panel,
    [
      [0.299, 2.695, 2.806, 0.317],
      [4.257, 2.695, 2.806, 0.317],
      [4.482, 2.431, 2.621, 0.252],
    ],
    [x, 0, z],
    upright,
  )
  g.box(body, [x, 4.514, -3.109], [5.638, 0.334, 4.824], fine ? 0.087 : 0)
  g.box(m.trim, [x, 3.791, -0.202], [5.271, 0.287, dust ? 1.455 : 0.938], fine ? 0.081 : 0)
  for (const k of signs) {
    const d = x + k * 1.077
    g.box(m.inlay, [d, 1.996, -0.161], [1.94, 3.034, 0.224], fine ? 0.067 : 0)
    if (!fine) continue
    g.box(m.frame, [d, 1.998, -0.032], [1.786, 2.907, 0.117], 0.05)
    g.box(m.panel, [d, 2.157, 0.03], [1.714, 2.51, 0.081], 0.039)
    hatch(q, [d, 1.748, 0.065], 1.217, 1.214)
    vents(q, [d, 2.831, 0.07], front, 1.416, 0.439, frost ? 3 : 6, m.inlay)
    tag(q, [d, 2.464, 0.074], front, 0.591, k < 0 ? 'isolation' : 'warning')
    strip(q, d, 3.636, 0.129, 1.319, m.glow)
    formedTube(
      g,
      step,
      [
        [d + k * 0.813, 1.081, 0.061],
        [d + k * 0.813, 1.081, 0.193],
        [d + k * 0.813, 1.746, 0.193],
        [d + k * 0.813, 1.746, 0.062],
      ],
      0.025,
      0.067,
    )
  }
  if (!fine) return
  for (const k of signs) {
    const a = x + k * 1.995
    const pipe: V = [a, 2.617, -5.559]
    g.pipe(body, [a, 2.617, -5.414], [a, 2.617, -5.921], 0.296, 12)
    flange(
      q,
      pipe,
      [
        [0, 0, -1],
        [-1, 0, 0],
        [0, 1, 0],
      ],
      0.426,
      m.trim,
      6,
    )
    formedTube(
      g,
      liner,
      [
        [a, 2.617, -5.682],
        [a, 2.617, -6.073],
        [a, 0.011, -6.073],
      ],
      0.147,
      0.317,
      10,
    )
    g.band(m.trim, [a, 0.072, -6.073], -0.044, 0.157, 0.302, 0, 0.023, 10, upright)
  }
}

export function receiving(q: Court) {
  const { g, m, lod, fine } = q
  if (!lod) {
    g.box(m.inlay, [left, 2.21, -2.92], [6.176, 4.376, 4.998])
    g.box(m.panel, [right, 2.351, -2.89], [5.71, 4.66, 5.44])
    // At distance the phase lines merge into a single run. Keep its
    // attachment to the arch visible through the opening in the frame.
    braid(
      q,
      [
        [left, west - 0.136, -3.16],
        [left, 6.042, -3.16],
        [beam, 9.983, -3.16],
        [right, 6.291, -3.16],
        [right, east - 0.127, -3.16],
      ],
      0.145,
      iron,
      3,
    )
    return
  }
  g.box(m.tread, [left, 0.218, -3.093], [6.64, 0.399, 5.791], fine ? 0.104 : 0)
  g.box(m.tread, [right, 0.223, -2.883], [6.194, 0.397, 5.979], fine ? 0.105 : 0)
  oil(q)
  isolator(q)
  for (const i of [-1, 0, 1]) phase(q, i)
}
