import { portTheme } from '../../berths/reserve'
import { specify } from '../../citykit/letterpress/measure'
// Bidirectional curb shuttles. The low centre well and opposed sliding
// doors fit between four steerable motors. The end seats are above the
// bogies, with a windscreen and route display facing each way.
import type { Motion, Yard } from '../../port/fabrication'
import type { Works } from '../../port/kit'
import { metal, formedTube, milled } from '../../port/metalwork'
import { letters, outlines } from '../../frontage/sign'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { Rig, brake, diode, fore, signal } from '../../motorpool/shop'
import { frames, offset } from '../../motorpool/chassis'
import { traction } from '../../motorpool/traction'
import { cast, finish as m, signs, stack } from '../concourse/section'
import type { RegionTransit } from './region'
import type { service } from './service'
import { axle, shuttleDuty } from './feeder'

const dark = metal.carbon(0x162022),
  tread = metal.elastic(0x1d2224)
const nickel = metal.turned(0x9dadae),
  window = metal.glass(0x213745)
const amber = metal.enamel(0xe09439),
  velour = metal.grit(0x51706e)
const track = offset('service', 'range'),
  rim = frames.service.wheel
const pane = metal.clear(0x517888)

// Each row follows the battery fairing, shoulder and roof respectively.
// Return the glass onto the end in a single folded piece. No glass (or
// opaque side panel) extends across the seats towards the open lobby.
function windscreen(w: Works) {
  const g = w.g
  for (const s of signs) {
    const rows = [
      [1.36, 1.179, 2.462, 0.201],
      [1.532, 1.205, 2.488, 0.234],
      [2.341, 1.124, 2.415, 0.242],
    ].map(([y, x, z, cut]): V[] => [
      [-x, y, s * 0.796],
      [-x, y, s * (z - cut)],
      [cut - x, y, s * z],
      [x - cut, y, s * z],
      [x, y, s * (z - cut)],
      [x, y, s * 0.796],
    ])
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1],
        b = rows[i]
      for (let k = 1; k < a.length; k++)
        g.face([a[k - 1], a[k], b[k], b[k - 1]], pane, [k - 3, 0, k === 5 || k === 1 ? 0 : s])
    }
  }
}

function wheel(w: Works, s: number, z: number, near: boolean) {
  const g = w.g,
    x = s * track,
    p: V = [x, rim, z]
  // The material spins the tyre first, then steers around its kingpin.
  w.articulated(
    -32 - z,
    () => {
      g.turn(
        tread,
        p,
        [
          [-0.154, 0],
          [-0.154, 0.493],
          [-0.107, rim],
          [0.107, rim],
          [0.154, 0.493],
          [0.154, 0],
        ],
        near ? 32 : 12,
        [X, Y, Z],
      )
      g.pipe(m.iron, [x + s * 0.147, rim, z], [x + s * 0.178, rim, z], 0.39, near ? 24 : 10)
      g.pipe(nickel, [x + s * 0.176, rim, z], [x + s * 0.208, rim, z], 0.208, near ? 20 : 8)
      if (!near) return
      for (const y of [-0.067, 0.067])
        g.turn(
          m.graphite,
          p,
          [
            [y - 0.01, rim + 0.002],
            [y + 0.01, rim + 0.002],
          ],
          32,
          [X, Y, Z],
        )
      for (let i = 0; i < 9; i++) {
        const a = (i * 2 * Math.PI) / 9
        const at = (r: number, t: number, d: number): V => [
          x + s * d,
          rim + r * Math.sin(t),
          z + r * Math.cos(t),
        ]
        g.beam(m.zinc, at(0.184, a, 0.187), at(0.369, a + 0.18, 0.185), 0.045, 0.032)
        g.pipe(dark, at(0.145, a, 0.204), at(0.145, a, 0.221), 0.025, 6)
      }
    },
    rim * 0.25,
  )
  g.pipe(m.iron, [0, rim, z], [s * 0.948, rim, z], 0.122, 10)
}

function cabin(w: Works, theme: string, near: boolean) {
  const g = w.g
  const standard = portTheme(theme)
  const cold = theme === 'ice'
  const paint = theme === 'badlands' ? m.copper : cold ? m.linen : m.reed
  const line = cold ? amber : theme === 'badlands' ? m.ivory : m.brass
  // A continuous underfloor and roof carry the end shells. The lobby
  // between them is genuinely open when the two door leaves withdraw.
  cast(w, dark, [0, 0.332, 0], 1.204, 0.192, 0.866, 0.093)
  cast(w, m.ground, [0, 0.456, 0], 1.246, 0.097, 0.818, 0.047)
  stack(
    w,
    paint,
    [0, 0, 0],
    [2.31, 1.18, 2.426, 0.343],
    [2.393, 1.23, 2.485, 0.391],
    [2.564, 1.137, 2.289, 0.292],
  )
  cast(w, m.iron, [0, 2.596, 0], 0.788, 0.098, 1.657, 0.238)
  for (const s of signs) {
    wheel(w, s, axle, near)
    wheel(w, s, -axle, near)
    // The axle recess leaves a full steering sweep for the inside wheel.
    cast(w, dark, [0, 0.736, s * 1.551], 0.562, 0.846, 0.849, 0.13)
    cast(w, m.iron, [0, 0.778, s * 2.348], 1.09, 0.69, 0.192, 0.161)
    cast(w, paint, [0, 1.226, s * 1.838], 1.224, 0.176, 0.626, 0.137)
    cast(w, line, [0, 1.344, s * 1.845], 1.206, 0.076, 0.634, 0.225)
    cast(w, m.graphite, [0, 0.562, s * 2.541], 1.058, 0.215, 0.076, 0.064)
    cast(w, m.jet, [0, 1.04, s * 2.482], 1.036, 0.226, 0.073, 0.064)
    // A pair of raised transverse seats and two handrails face the
    // centre aisle. No interior faces extend across the exit.
    cast(w, velour, [0, 0.932, s * 0.913], 0.654, 0.146, 0.189, 0.053)
    g.beam(velour, [0, 1.001, s * 1.036], [0, 1.461, s * 1.136], 0.121, 1.282)
    g.box(m.graphite, [0, 2.255, s * 2.415], [1.582, 0.216, 0.116])
    for (const k of signs) {
      cast(w, paint, [k * 0.934, 1.227, s * 1.114], 0.289, 0.174, 0.306, 0.055)
      g.box(line, [k * 0.929, 1.344, s * 1.032], [0.555, 0.076, 0.439])
      g.beam(m.graphite, [0.962 * k, 1.362, s * 2.394], [0.878 * k, 2.378, s * 2.314], 0.179, 0.197)
      g.beam(m.jet, [k * 1.149, 1.329, s * 0.85], [k * 1.103, 2.382, s * 0.85], 0.131, 0.144)
      g.beam(paint, [1.164 * k, 1.322, s * 1.971], [1.09 * k, 2.39, s * 1.912], 0.123, 0.107)
      g.box(m.zinc, [k * 1.196, 1.4, s * 0.791], [0.055, 1.87, 0.087])
    }
    g.box(line, [s * 1.219, 2.409, 0], [0.038, 0.089, 3.875])
    g.box(nickel, [s * 1.233, 0.476, 0], [0.067, 0.072, 1.501])
    g.box(m.cloud, [s * 0.647, 2.301, 0], [0.066, 0.047, 1.361])
    if (!near) continue
    for (const k of signs) {
      formedTube(
        g,
        nickel,
        [
          [k * 0.673, 1.199, s * 0.97],
          [k * 0.673, 1.372, s * 0.737],
          [k * 0.673, 2.25, s * 0.742],
          [k * 0.673, 2.369, s * 1.023],
        ],
        0.023,
        0.083,
        8,
      )
      formedTube(
        g,
        m.graphite,
        [
          [k * 0.671, 2.354, s * 2.019],
          [k * 0.671, 2.009, s * 2.019],
          [k * 0.429, 2.009, s * 2.019],
          [k * 0.429, 2.354, s * 2.019],
        ],
        0.019,
        0.074,
        8,
      )
      g.beam(line, [k * 1.202, 1.832, s * 0.851], [k * 1.177, 2.286, s * 0.851], 0.046, 0.052)
      milled(g, dark, [k * 0.725, 0.802, s * 2.537], 0.51, 0.131, 0.048, 0.046, 0.009, 4)
      g.pipe(m.iron, [k * 0.72, 0.488, s * 2.497], [k * 0.72, 0.488, s * 2.649], 0.044, 10)
      for (let j = -3; j <= 3; j++) {
        const v = j * 0.053
        g.box(nickel, [k * 0.745 + v, 0.802, s * 2.567], [0.013, 0.098, 0.019])
      }
    }
    // A single measured destination, centred in its 1.582 m housing.
    // Reverse the baseline with the end wall, keeping the text readable.
    const h = Math.min(.147, 1.384 / outlines('RAIL CAB', standard).width)
    letters(w, 'RAIL CAB', [0, 2.253, s * 2.481], [s, 0, 0], [0, -1, 0],
      h, (cold ? m.honey : m.cloud)[0], true, standard)
    for (let i = 0; i < (cold ? 3 : 7); i++)
      g.box(m.zinc, [0, 2.658, s * (0.591 + i * 0.131)], [1.331, 0.051, 0.062])
    g.box(nickel, [s * 0.916, 2.501, 0], [0.054, 0.181, 3.814])
    for (let j = 0; j < 4; j++) g.box(m.honey, [s * 1.266, 0.461, -0.472 + j * 0.314], [0.024, 0.029, 0.184])
    for (const k of signs) {
      g.box(m.graphite, [s * 1.142, 2.362, k * 1.779], [0.138, 0.031, 0.682])
      for (let i = 0; i < 4; i++)
        g.box(m.zinc, [s * (1.169 - i * 0.0065), 1.862 + i * 0.065, k * 1.189], [0.039, 0.013, 0.646])
    }
  }
  if (near) {
    cast(w, m.zinc, [0, 2.701, 0], 0.742, 0.141, 0.458, 0.152)
    cast(w, window, [0, 2.815, 0], 0.688, 0.094, 0.384, 0.121)
    for (let j = -6; j <= 6; j++) g.box(m.zinc, [j * 0.143, 0.506, 0], [0.102, 0.011, 1.304])
  }
}

// One half of a recessed sliding door. The same manufactured module is
// fitted to both sides, and slides over the adjacent saloon glass.
function leaf(w: Works, hand: number, near: boolean) {
  const g = w.g,
    z = hand * 0.371
  g.box(m.hull, [1.248, 0.82, z], [0.057, 0.628, 0.734])
  g.box(m.graphite, [1.251, 2.295, z], [0.059, 0.063, 0.739])
  for (const k of signs) g.box(m.graphite, [1.248, 1.423, z + k * 0.349], [0.074, 1.823, 0.035])
  g.box(m.zinc, [1.281, 1.139, z], [0.032, 0.059, 0.656])
  if (!near) return
  for (const y of [0.673, 0.734, 0.795]) g.box(m.iron, [1.282, y, z], [0.026, 0.019, 0.56])
  g.box(nickel, [1.267, 1.691, z], [0.023, 0.055, 0.647])
  g.box(m.green, [1.286, 2.295, z], [0.028, 0.034, 0.546])
  g.box(m.ivory, [1.288, 0.98, z], [0.024, 0.108, 0.258])
  formedTube(
    g,
    m.zinc,
    [
      [1.235, 0.803, z],
      [1.168, 0.803, z],
      [1.168, 1.113, z],
      [1.243, 1.113, z],
    ],
    0.012,
    0.03,
    7,
  )
}

function markers(w: Works) {
  const r = new Rig(w, 'service', { detail: 'road' })
  for (const side of signs) {
    r.strip([side * 0.44, 1.047, 2.559], [side * 0.922, 1.047, 2.559], fore, 0.062, diode)
    r.strip([side * 0.47, 1.033, -2.559], [side * 0.91, 1.033, -2.559], [0, 0, -1], 0.071, brake)
    for (const k of signs)
      r.strip([side * 0.976, 0.99, k * 2.557], [side * 0.976, 1.097, k * 2.557], [0, 0, k], 0.045, signal)
    w.lamp([side * 0.69, 1.049, 2.587], 0xdff2ff, 0.77)
    w.lamp([side * 0.69, 1.032, -2.587], 0xe94a2a, 0.46)
  }
}

// Each court has a single vehicle. Sharing one batch for all regions
// keeps distant shuttles on a model with spinning wheels and real lamps.
export function transferFleet(
  yard: Yard,
  region: RegionTransit,
  runs: ReturnType<typeof service>[],
  theme: string,
) {
  const duties = region.access.courts.flatMap((court) => {
    const i = region.stations.indexOf(court.site)
    const stop = region.network.stations[i]
    if (!stop) return []
    const run = runs[stop.line * 2 + (court.site.seed & 1)]
    return [shuttleDuty(court, run, stop.stop)]
  })
  if (!duties.length) return
  const body: Motion[] = [],
    signals: Motion[] = []
  for (const duty of duties) {
    const host: Motion = (t) => duty.at(t).body
    traction(host, 'service', (t) => {
      const state = duty.at(t)
      return [state.meters, state.turn]
    })
    body.push(host)
    const lamps: Motion = (t) => duty.at(t).lights
    traction(lamps, 'service', (t) => {
      const state = duty.at(t)
      return [state.meters, state.turn]
    })
    signals.push(lamps)
  }
  const id = 'Intercity • city shuttle'
  yard.motion(id, (w) => cabin(w, theme, false), ...body)
  yard.detail(id, (w) => cabin(specify(w, portTheme(theme)), theme, true), 70)
  // Port glass is translucent and has a separate draw order.
  yard.motion(id + ' canopy', windscreen, ...body)
  yard.motion(id + ' lamps', markers, ...signals)
  for (const hand of signs) {
    const name = id + ' leaf ' + hand
    const tracks = duties.flatMap((duty) => signs.map((side) => duty.leaf(side, hand)))
    yard.motion(name, (w) => leaf(w, hand, false), ...tracks)
    yard.detail(name, (w) => leaf(w, hand, true), 52)
    yard.motion(
      name + ' glass',
      (w) => {
        const z = hand * 0.371
        w.g.face(
          [
            [1.246, 1.118, z - 0.344],
            [1.246, 2.29, z - 0.344],
            [1.246, 2.29, z + 0.344],
            [1.246, 1.118, z + 0.344],
          ],
          pane,
          X,
        )
      },
      ...tracks,
    )
  }
}
