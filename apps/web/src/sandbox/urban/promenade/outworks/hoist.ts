import { front, signs } from '../../../citykit/infrastructure/stock'
import { braid, chevrons, pinhead, tag } from '../../../citykit/infrastructure/precision'
import { formedTube, metal } from '../../../port/metalwork'
import { type V } from '../../../vessel/geometry'
import { type Court, body, dock, liner, step, strip } from './court'

const rope = metal.cord(0x403f38)
const wheel = metal.turned(0x89847b)

// Messenger loops shorten towards the towing eye under the side rail.
// At service distance the trolley and its two falls stay on the same axis.
function festoon(q: Court, x: number, z: number) {
  const { g, m } = q
  const seats = [-9.44, -8.694, -7.951, -6.71, -4.972, -3.06, -0.884, x - 0.711]
  g.beam(m.inlay, [seats[0] - 0.127, 6.819, z], [seats.at(-1)! + 0.245, 6.819, z], 0.097, 0.082)
  for (let i = 0; i < seats.length; i++) {
    const a = seats[i],
      b = seats[i + 1]
    g.box(m.trim, [a, 6.769, z], [0.182, 0.191, 0.196])
    if (i % 2 === 0) g.box(m.inlay, [a, 6.918, z + 0.186], [0.122, 0.146, 0.439])
    if (b === undefined) break
    const dy = Math.sqrt(Math.max(0.219, 2.405 ** 2 - (b - a) ** 2)) * 0.416
    braid(
      q,
      Array.from({ length: 14 }, (_, n): V => {
        const t = n / 13
        return [a + 0.051 + (b - a - 0.102) * t, 6.71 - dy * 4 * t * (1 - t), z]
      }),
      0.031,
      liner,
      6,
    )
  }
}

// Recessed sheaves on the lower block and a forged safety hook below.
// The standing part ends in the frame; the live part winds on the drum.
function block(q: Court, x: number, z: number) {
  const { g, m, fine } = q
  for (const j of signs) {
    const u = x + j * 0.264
    g.pipe(rope, [u, 4.077, z], [u, 6.311, z], 0.022, fine ? 8 : 4)
  }
  if (!fine) {
    g.box(m.accent, [x, 4.032, z], [0.733, 0.763, 0.39])
    return
  }
  g.band(wheel, [x, 4.058, z], -0.133, 0.133, 0.296, 0, 0.017, 16, front)
  for (const j of signs) {
    g.loft(
      m.accent,
      [
        [-0.453, 0.051, 0.161, 0.022],
        [-0.037, 0.054, 0.368, 0.021],
        [0.263, 0.044, 0.272, 0.018],
      ],
      [x, 4.059, z + j * 0.163],
      [
        [0, 1, 0],
        [0, 0, 1],
        [1, 0, 0],
      ],
    )
    g.pipe(dock, [x, 4.061, z + j * 0.167], [x, 4.061, z + j * 0.244], 0.083, 10)
    pinhead(q, [x + j * 0.146, 3.857, z + 0.217], front, 0.039)
  }
  g.band(body, [x, 3.763, z], -0.199, 0.094, 0.162, 0, 0.016, 12, [
    [0, 1, 0],
    [0, 0, 1],
    [1, 0, 0],
  ])
  const hook: V[] = [
    [x, 3.671, z],
    [x, 3.489, z],
  ]
  for (let i = 0; i <= 15; i++) {
    const a = (i * Math.PI) / 14
    hook.push([x + 0.142 * (1 - Math.cos(a)), 3.458 - 0.157 * Math.sin(a), z])
  }
  braid(q, hook, 0.052, step, 10)
  g.pipe(dock, hook.at(-1)!, [x + 0.219, 3.546, z], 0.055, 9, 0.018)
  g.pipe(body, [x + 0.013, 3.529, z], [x + 0.244, 3.419, z], 0.021, 8)
}

export function hoist(q: Court) {
  const { g, m, lod, fine } = q
  const z = 1.284
  const x = 1.614
  g.box(lod ? m.frame : m.accent, [0, 7.118, z], [20.655, 0.609, 0.622], fine ? 0.062 : 0)
  g.box(m.accent, [x, 6.371, z], [1.894, 0.947, 1.062], fine ? 0.117 : 0)
  if (!lod) return
  g.box(m.trim, [0, 6.848, z], [20.869, 0.152, 0.834], q.cut)
  g.box(m.accent, [0, 7.39, z], [20.782, 0.136, 0.761], q.cut)
  block(q, x, z)
  for (const k of signs) strip(q, 5.38 * k, 6.754, z + 0.184, 2.212, m.glow)
  if (!fine) return
  // Drum case and gearbox, keeper over both drive wheels and end stops.
  g.turn(
    m.inlay,
    [x, 5.951, z],
    [
      [-0.784, 0],
      [-0.783, 0.291],
      [-0.686, 0.366],
      [0.615, 0.365],
      [0.668, 0.302],
      [0.669, 0],
    ],
    16,
  )
  for (const k of signs) {
    const a = x + k * 0.759
    g.box(body, [a, 6.047, z], [0.231, 0.769, 0.946], 0.092)
    for (const j of signs) {
      g.box(m.panel, [x + k * 0.538, 6.798, z + j * 0.488], [0.408, 0.726, 0.107], 0.037)
      g.band(dock, [x + k * 0.538, 7.083, z + j * 0.422], -0.106, 0.103, 0.161, 0, 0.012, 12, front)
    }
    g.box(m.inlay, [k * 8.726, 6.802, z], [0.589, 0.574, 0.962], 0.047)
  }
  g.box(body, [x, 6.379, z + 0.524], [1.24, 0.472, 0.092], 0.021)
  tag(q, [x, 6.377, z + 0.574], front, 0.852, 'lift')
  chevrons(q, [8.726, 6.802, z + 0.482], front, 0.528, 0.181, 4)
  festoon(q, x, z - 0.622)
  formedTube(
    g,
    liner,
    [
      [x - 0.716, 6.729, z - 0.621],
      [x - 0.716, 6.382, z - 0.621],
      [x - 0.716, 6.382, z - 0.319],
    ],
    0.042,
    0.078,
  )
}
