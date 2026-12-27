import { formedTube, metal } from '../../../port/metalwork'
import { tile } from '../../../port/kit'
import { Y } from '../../../vessel/geometry'
import { type Deck, ends, copper, stainless, seal, vestibule, ferrule } from './deck'
import { batten } from './fixtures'

const reed = metal.grit(0x787647)
const sedum = metal.grit(0x527147)
const mist = metal.glass(0x415b62)

// Low wings which cannot carry another occupied room get a recovery
// line. One edge is the wet side and the other is a dry service aisle.
export function rain(d: Deck) {
  const { s, a, b, h, t, P, press, block, panel, edge } = d
  const mill = s.lease.use === 3
  const planted =
    !mill &&
    !s.cold &&
    (s.lease.use === 0 || s.lease.name === 'Pollen' || s.lease.name === 'Orchard')
  const portal = a > 12.3 && h > 3.29
  const l = 0.294 - a,
    r = a - (portal ? 5.277 : 0.365)
  const c = Math.min(mill ? 1.172 : 1.633, 0.409 * b)
  const rear = 0.229 - b,
    z = rear + c
  const half = mill ? 1.155 : 1.296
  const width = r - l - 2 * half
  const n = Math.max(1, Math.ceil(width / (mill ? 9.821 : 13.672)))
  const pitch = width / n
  const light = s.cold ? s.ceramic : s.p.rib
  const cover = mill ? s.p.frame : s.hot ? copper : stainless
  const high = mill ? 1.312 : s.cold ? 1.22 : 0.982
  if (portal) vestibule(d, a - 2.764, Math.max(-b + 1.714, z + 0.146))
  const front = z + c
  const lintel = planted ? 0.567 : high
  // The two header boxes compress the screen at each end. Keep the
  // plate facing the walk above the silt trap and its removal space.
  for (const sgn of ends) {
    const u = sgn < 0 ? l + half * 0.5 : r - half * 0.5
    press(
      u - half * 0.5,
      u + half * 0.5,
      [
        [rear, 0],
        [rear, high * 0.84],
        [rear + 0.231, high],
        [front - 0.308, high],
        [front, high - 0.258],
        [front, 0],
      ],
      [s.core, s.p.flank, cover, light, s.p.frame],
      s.p.flank,
    )
    if (!s.lod) continue
    panel(seal, u, high + 0.008, z - 0.054, half - 0.221, c * 0.868)
    panel(light, u, high + 0.017, z - 0.054, half - 0.37, c * 0.77)
    block(cover, u, high * 0.477, front + 0.017, half * 0.64, 0.268, 0.071)
    if (mill || s.cold) {
      block(s.p.frame, u, high - 0.286, front + 0.103, half - 0.033, 0.141, 0.487)
      batten(t, P, u, high - 0.356, front + 0.206, half - 0.312, true, s.near)
    }
    if (s.near) {
      for (const j of ends)
        block(ferrule, u + (half * 0.5 - 0.128) * j, high + 0.026, z - 0.053, 0.144, 0.094, 0.266)
      block(s.lining, u, high * 0.477, front + 0.059, half * 0.563, 0.169, 0.037)
    }
  }
  const lip = rear - 0.043
  if (s.lod) edge(light, (l + r) / 2, r - l, lip, 0.176, 0.224)
  for (let i = 0; i < n; i++) {
    const x = l + half + pitch * (i + 0.5),
      run = pitch - 0.126
    const g = mill ? c * 0.581 : planted ? c * 0.759 : c * 0.666
    const v = rear + c
    press(
      x - run / 2,
      x + run / 2,
      [
        [v - g, -0.016],
        [v - g, lintel - 0.163],
        [v + g, 0.429],
        [v + g, -0.016],
      ],
      [s.core, planted ? (s.hot ? reed : sedum) : mill ? s.p.rib : mist, cover],
      cover,
    )
    if (!s.lod) continue
    // Drain trough sits below the catchment. The shielded pipe
    // carries the filtrate back to a vertical shaft at the end.
    edge(s.p.frame, x, pitch - 0.037, v + g, 0.418, 0.117)
    edge(cover, x, pitch - 0.04, v - g, lintel - 0.142, 0.117)
    if (planted) {
      // Reeds follow the fall toward the riser. Offset intervening
      // rows so a clipped view never resolves into a single flat strip.
      const m = Math.floor(run / (s.near ? 0.823 : 1.61))
      for (let j = 0; j < m; j++) {
        const u = x + run * ((j + 0.5) / m - 0.5),
          q = v + g * (j % 2 ? 0.364 : -0.312)
        const root = P(u, 0.387, q)
        const color = j % 3 === 0 ? reed : sedum
        t.face([root, P(u - 0.32, 0.684, q - 0.214), P(u + 0.177, 0.866, q - 0.149)], color, Y)
        t.face([root, P(u - 0.159, 0.671, q + 0.277), P(u + 0.368, 0.713, q + 0.19)], color, Y)
        if (s.near)
          t.face([root, P(u - 0.227, 0.917, q - 0.037), P(u + 0.138, 0.803, q + 0.124)], sedum, Y)
      }
    } else {
      const m = Math.ceil(run / (s.near ? 1.423 : 3.072))
      for (let j = 0; j <= m; j++) {
        const u = x + (run - 0.158) * (j / m - 0.5)
        t.beam(
          j === 0 ? s.p.trim : stainless,
          P(u, lintel - 0.157, v - g),
          P(u, 0.447, v + g),
          0.092,
          0.093,
        )
      }
    }
    if (i > 0) block(cover, x - pitch * 0.5, lintel * 0.428, z, 0.115, lintel * 0.876, c * 1.75)
  }
  if (!s.lod) return
  const x = (l + r) / 2
  const run = width + 0.912
  const line = front + 0.202
  const leg = 0.338
  const a0 = x - run / 2,
    a1 = x + run / 2
  if (s.near) {
    formedTube(
      t,
      mill ? copper : stainless,
      [P(a0, -0.042, line), P(a0, leg, line), P(a1, leg, line), P(a1, -0.042, line)],
      0.087,
      0.189,
      8,
    )
    for (const u of [a0, a1]) {
      block(seal, u, 0.063, line, 0.327, 0.157, 0.363)
      t.pipe(ferrule, P(u, 0.121, line), P(u, 0.184, line), 0.133, 9)
    }
  } else edge(stainless, x, run, line, leg, 0.179)
  for (let j = 0; j <= n; j++) {
    const u = x + width * (j / n - 0.5)
    block(cover, u, 0.236, front + 0.148, 0.218, 0.483, 0.402)
    if (s.near) t.pipe(ferrule, P(u - 0.063, leg, line), P(u + 0.063, leg, line), 0.131, 8)
  }
  // A plankway and drain at the foot of the wet side, admitting the
  // worker without laying a strip over the inspection cover itself.
  const walk = front + 1.083
  d.floor(s.soffit, x, 0.049, walk, r - l, 1.097)
  if (s.near) {
    const step = Math.ceil((r - l) / 2.127)
    for (let i = 0; i < step; i++) {
      const a = l + ((r - l) * i) / step,
        b = l + ((r - l) * (i + 1)) / step
      s.g.sheet(
        tile.checker,
        0xafada5,
        [
          P(a, 0.056, walk - 0.518),
          P(b, 0.056, walk - 0.518),
          P(b, 0.056, walk + 0.512),
          P(a, 0.056, walk + 0.512),
        ],
        Y,
      )
    }
  }
}
