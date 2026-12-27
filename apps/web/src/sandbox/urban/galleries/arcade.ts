import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { metal, formedTube } from '../../port/metalwork'
import { legend, label } from '../../port/legends'
import { type V, type Coating, Y, Z } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import { vertical, walk } from './winter/setting'
import type { Line } from './program'

const zinc = metal.turned(0x9b9e96)
const gasket = metal.elastic(0x1c2224)
const pair = [-1, 1]

function finish(g: Works, theme: PortTheme, lod: number) {
  const p = stock[theme],
    t = g.g,
    fine = lod === 2
  const publicFinish =
    theme === 'ice' ? p.rib : theme === 'alpine' ? metal.grit(0x95714b) : metal.turned(0xad7553)
  const pilot = metal.optic(theme === 'ice' ? 0xffb265 : theme === 'alpine' ? 0x9ed7bf : 0x9bd6df)
  const box = (m: Coating, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) =>
    t.box(m, [x, y, z], [w, h, d], fine ? r : 0)
  return { g, t, p, fine, publicFinish, pilot, box }
}
type Place = ReturnType<typeof finish>

// A sloped reveal from the cast edge to the glazing. All four inner faces
// share the same arris, including the drain sill below the glass.
function reveal(b: Place, x: number, y: number, w: number, h: number, door: boolean) {
  const { p, t, box, pilot, g, fine, publicFinish } = b
  const front = -7.583,
    back = -7.831
  const outer = vertical(x, y, front, w, h),
    inner = vertical(x, y, back, w - 0.278, h - 0.243)
  const normal: V[] = [
    [0, -1, 0.58],
    [1, 0, 0.55],
    [0, 1, 0.58],
    [-1, 0, 0.55],
  ]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    t.face([outer[i], outer[j], inner[j], inner[i]], i === 2 ? zinc : p.frame, normal[i])
    const lo: V = [outer[i][0], outer[i][1], -8]
    const hi: V = [outer[j][0], outer[j][1], -8]
    const [a, b] = normal[i]
    t.face([outer[j], outer[i], lo, hi], i === 0 ? publicFinish : p.flank, [-a, -b, 0])
  }
  if (door) t.face(inner, p.dark, Z)
  else g.sheet(tile.glazing, 0xffe5c8, inner, Z)
  box(door ? p.trim : publicFinish, x, y + h / 2 + 0.038, -7.502, w + 0.15, 0.139, 0.806, 0.033)
  if (!fine) return
  box(p.dark, x, y + h / 2 - 0.052, -7.416, w - 0.247, 0.077, 0.331)
  box(pilot, x, y + h / 2 - 0.097, -7.371, w - 0.428, 0.03, 0.168)
  if (door) {
    // Two unequal leaves. The side panel carries the pressure interlock.
    const clear = w - 0.278,
      sash = clear * 0.34,
      a = x - clear * 0.142,
      z = back + 0.038
    box(zinc, x, walk + 0.014, -7.654, w - 0.031, 0.054, 0.55, 0.009)
    box(p.rib, a, y, z, 2 * sash, h - 0.324, 0.073, 0.018)
    const l = x + clear * 0.366
    box(p.frame, l, y, z - 0.009, clear * 0.233, h - 0.348, 0.084, 0.015)
    box(gasket, l, y + 0.139, z + 0.061, 0.299, 0.543, 0.089, 0.026)
    box(pilot, l, y + 0.222, z + 0.101, 0.189, 0.163, 0.029)
    box(gasket, a, y + 0.351, z + 0.049, w * 0.418, 0.518, 0.082, 0.028)
    box(p.glass, a, y + 0.351, z + 0.09, w * 0.368, 0.445, 0.017)
    const q = a + sash - 0.125
    formedTube(
      t,
      zinc,
      [
        [q, y + 0.021, z + 0.027],
        [q, y + 0.021, z + 0.179],
        [q, y - 0.377, z + 0.179],
        [q, y - 0.377, z + 0.018],
      ],
      0.023,
      0.078,
      6,
    )
    for (const side of pair)
      box(zinc, a - sash + 0.106, y + side * 0.61, z + 0.045, 0.111, 0.217, 0.069, 0.015)
    legend(t, label.door, [a, y - 0.24, z + 0.051], 0.486, 0.152, 0.23)
  } else {
    const parts = Math.max(2, Math.round(w / 1.91))
    for (let i = 1; i < parts; i++)
      box(p.flank, x + w * (i / parts - 0.5), y, -7.746, 0.073, h - 0.121, 0.22, 0.015)
    box(publicFinish, x, y - h * 0.493, -7.437, w + 0.103, 0.108, 0.639, 0.028)
    box(p.dark, x, y - h * 0.49 - 0.122, -7.573, w - 0.185, 0.165, 0.323)
    for (const side of pair)
      t.beam(
        p.frame,
        [x + side * w * 0.387, y - h * 0.5 - 0.422, -7.979],
        [x + side * w * 0.387, y - h * 0.5 - 0.083, -7.219],
        0.078,
        0.081,
      )
  }
}

function publicWalk(b: Place, kind: number) {
  // These bays are between the nine-metre lighting piers. The existing
  // projecting sign and landing title keep a clear wall at each stair.
  const { t, p, fine, box, publicFinish } = b
  for (const x of [-22.5, 22.5]) {
    const e = Math.sign(x)
    reveal(b, x + 2.426 * e, -3.541, 2.011, 2.477, true)
    reveal(b, x - 1.212 * e, -3.128, 4.858, 1.433, false)
    if (!fine) continue
    // Draw the bollard rail along the glass, with a break at the lift leaf.
    const q = x - 1.212 * e
    formedTube(
      t,
      publicFinish,
      [
        [q - 2.26, -3.949, -7.919],
        [q - 2.26, -3.949, -7.108],
        [q + 2.26, -3.949, -7.108],
        [q + 2.26, -3.949, -7.919],
      ],
      0.044,
      0.145,
      7,
    )
    for (const s of pair) {
      box(p.frame, q + s * 1.69, -4.369, -7.123, 0.092, 0.932, 0.099)
      box(zinc, q + s * 1.69, -4.726, -7.123, 0.188, 0.194, 0.211, 0.021)
    }
  }
  const x = kind === 1 ? -13.5 : 13.5
  reveal(b, x, -3.211, 6.194, 1.612, false)
  if (!fine) return
  for (const q of [x - 2.48, x + 2.48]) {
    box(p.trim, q, -2.213, -7.13, 0.161, 0.402, 0.973, 0.029)
    for (const s of pair)
      legend(
        t,
        kind === 1 ? label.stairs : label.transit,
        [q + s * 0.09, -2.214, -7.111],
        0.831,
        0.257,
        0.452,
        [0, 0, -s],
        Y,
      )
  }
}

// The cable chase and junction boxes stay overhead on the narrowest
// return channels. A light hood covers the crossing at each service door.
function electrical(b: Place, kind: number, hot: boolean) {
  const { t, p, fine, pilot, box } = b
  const x = hot ? (kind === 0 ? 24.81 : -24.79) : kind === 0 ? 23.41 : kind === 1 ? -0.93 : 17.83
  reveal(b, x, -3.547, 2.287, 2.459, true)
  if (hot) return
  const tubes: [number, number, Coating][] = [
    [-1.243, 0.196, p.flank],
    [-1.574, 0.093, zinc],
    [-1.836, 0.103, p.trim],
  ]
  for (const [y, r, m] of tubes)
    t.turn(
      m,
      [0, y, -7.36],
      [
        [-32, r],
        [32, r],
      ],
      fine ? 9 : 5,
    )
  for (const q of [-29, -14, 3, 14, 27]) {
    box(p.dark, q, -1.566, -7.696, 0.36, 1.341, 0.607, 0.045)
    if (!fine) continue
    for (const [y, r] of tubes) {
      t.turn(
        zinc,
        [q, y, -7.36],
        [
          [-0.117, r * 0.9],
          [-0.095, r + 0.047],
          [0.095, r + 0.047],
          [0.118, r * 0.9],
        ],
        8,
      )
      box(p.rib, q, y, -7.518, 0.132, 0.127, 0.254)
    }
  }
  if (!fine) return
  // Two independent fused branches land in the existing switchgear.
  const panels = kind === 0 ? [-22, 10] : kind === 1 ? [-12, 20] : [-2]
  for (const a of panels) {
    const q = a + 1.548
    box(p.dark, q, -2.601, -7.868, 0.428, 1.339, 0.221, 0.057)
    box(p.flank, q, -2.342, -7.723, 0.382, 0.576, 0.159, 0.033)
    box(pilot, q, -2.194, -7.637, 0.206, 0.054, 0.041)
    formedTube(
      t,
      zinc,
      [
        [q, -2.218, -7.733],
        [q, -1.825, -7.733],
        [q, -1.825, -7.388],
      ],
      0.041,
      0.134,
      7,
    )
    const row = (d: number): V => [q + d, -3.173, -7.749]
    formedTube(t, p.trim, [row(0.035), row(-0.52), [q - 0.52, -3.571, -7.749]], 0.048, 0.134, 7)
    for (const s of pair) box(zinc, a + s * 1.31, -2.156, -7.837, 0.173, 0.284, 0.249, 0.026)
  }
  for (const a of [-25.733, 1.86, 25.948]) {
    box(p.frame, a, -2.036, -7.157, 3.183, 0.091, 1.122, 0.018)
    box(pilot, a, -2.079, -6.854, 2.862, 0.043, 0.327)
    for (const s of pair) box(zinc, a + s * 1.364, -1.938, -7.365, 0.143, 0.19, 0.193)
  }
  // Support the three return cables on the four surveyed pipe saddles.
  for (const x of [-24, -8, 8, 24]) {
    box(p.frame, x, -4.741, 7.446, 0.383, 0.812, 0.826)
    box(zinc, x, -4.451, 7.45, 0.512, 0.168, 1.016, 0.026)
    box(gasket, x, -4.216, 7.45, 0.437, 0.122, 1.027)
    for (const z of [7.15, 7.451, 7.752])
      t.turn(
        p.rib,
        [x, -4.33, z],
        [
          [-0.133, 0.098],
          [-0.122, 0.133],
          [0.116, 0.133],
          [0.128, 0.098],
        ],
        8,
      )
  }
}

function tracks(b: Place, end: boolean) {
  const { t, p, box, fine, pilot } = b
  // Leave the moving gauge unobstructed. Top and middle tubes run into
  // the portal posts, with their sleeves on the platform side of the rail.
  for (const s of pair) {
    const z = s * 5.786
    for (const y of [-3.474, -3.996]) {
      if (!fine && y < -3.8) continue
      t.turn(
        y < -3.8 ? zinc : p.trim,
        [0, y, z],
        [
          [-32, 0.051],
          [32, 0.051],
        ],
        fine ? 8 : 5,
      )
    }
    for (let i = 0; i < 16; i++) {
      const q = 4 * i - 30
      if ((!fine && i % 3 !== 0) || (end && Math.abs(Math.abs(q) - 19) < 1.1)) continue
      box(p.rib, q, -4.048, z, 0.093, 1.191, 0.112)
      if (!fine) continue
      box(p.frame, q, -4.517, z, 0.232, 0.237, 0.211)
      if (i % 4 === 2) {
        box(p.dark, q, -3.782, z, 0.511, 0.329, 0.19, 0.029)
        box(pilot, q, -3.782, z - 0.096 * s, 0.371, 0.063, 0.032)
      }
    }
    if (!fine) continue
    for (const y of [-3.762, -4.274])
      t.turn(
        gasket,
        [0, y, z],
        [
          [-32, 0.016],
          [32, 0.016],
        ],
        5,
      )
    if (end)
      for (const q of [-19, 19]) {
        box(p.flank, q, -4.207, z, 0.849, 0.134, 0.39, 0.017)
        box(gasket, q, -2.918, 5.863 * s, 0.351, 0.732, 0.214, 0.031)
        legend(t, label.cargo, [q, -2.918, 5.982 * s], 0.277, 0.145, 0.269, [s, 0, 0], Y)
      }
  }
}

export function arcade(g: Works, theme: PortTheme, trade: Line['trade'], kind: number, lod: 0 | 1 | 2) {
  const t = g.g
  if (trade === 'cargo') {
    if (lod) tracks(finish(g, theme, lod), kind === 1)
    else {
      // Match the reaction plate on a fine bay even while that model loads.
      const p = stock[theme]
      g.roof(tile.rib, 0, -7.74, 0, 64, 12, 0x252c2f)
      for (const s of pair) {
        t.box(p.frame, [0, -6.29, 2.92 * s], [64, 2.92, 2.6])
        t.box(p.dark, [0, -6.181, s * 5.57], [64, 3.172, 0.77])
      }
    }
    return
  }
  // The shopfronts face away from the railway. Close the back of their
  // lining and return the retaining wall below its raised edge.
  const wall = stock[theme].dark,
    head = trade === 'garden' ? -1.793 : -5.197
  t.face(vertical(0, (head - 7.8) / 2, 7.969, 64, head + 7.8), wall, [0, 0, -1])
  t.face(vertical(0, (head - 7.8) / 2, 7.984, 64, head + 7.8), wall, Z)
  t.face(
    [
      [-32, head, 7.969],
      [32, head, 7.969],
      [32, head, 7.984],
      [-32, head, 7.984],
    ],
    stock[theme].frame,
    Y,
  )
  if (!lod && trade === 'conduit') {
    t.face(
      [
        [-32, walk, -8],
        [32, walk, -8],
        [32, walk, -3.24],
        [-32, walk, -3.24],
      ],
      stock[theme].frame,
      Y,
    )
  }
  if (!lod) return
  const b = finish(g, theme, lod)
  if (trade === 'garden') publicWalk(b, kind)
  else electrical(b, kind, trade === 'exchange')
}
