import { X, Y, Z, sub, mul, tau, type Axes, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import { seal, sides, zinc } from './rooftop'
import type { Block } from './frame'

type Station = (x: number, y: number, z: number) => V
const vertical: Axes = [Y, Z, X]
const bronze = metal.satin(0xaa744c)
const blades = metal.satin(0x747d78)

// Bell mouth with a returned edge and a dark bore. The fan blades sit
// below the guard, so a low view across a roof sees the metal rim.
function impeller(b: Block, at: Station, x: number, rim: number) {
  const { p, g, copper, accent, fine } = b.site
  const t = g.g
  const c = at(x, 0, 0)
  const count = fine ? 16 : 8
  const floor = rim - 0.352
  t.turn(
    p.flank,
    c,
    [
      [0.918, 1.359],
      [rim - 0.073, 1.171],
      [rim, 1.204],
      [rim, 1.077],
    ],
    count,
    vertical,
  )
  t.turn(
    seal,
    c,
    [
      [rim, 1.077],
      [floor, 1.077],
      [floor, 0],
    ],
    count,
    vertical,
  )
  if (fine) {
    t.turn(
      copper ? bronze : zinc,
      c,
      [
        [rim - 0.132, 1.176],
        [rim - 0.082, 1.211],
        [rim - 0.037, 1.177],
      ],
      count,
      vertical,
    )
    for (let i = 0; i < 7; i++) {
      const phase = (i * tau) / 7
      const point = (u: number, r: number, y: number) =>
        at(x + r * Math.cos(phase + u), floor + y, r * Math.sin(phase + u))
      t.face(
        [
          point(0, 0.18, 0.065),
          point(0.173, 0.977, 0.081),
          point(0.505, 1.02, 0.157),
          point(0.698, 0.181, 0.168),
        ],
        blades,
        Y,
      )
    }
  }
  t.pipe(
    copper ? accent : zinc,
    at(x, floor - 0.019, 0),
    at(x, floor + 0.214, 0),
    0.265,
    count,
    0.192,
  )
  const bars = fine ? 4 : 1
  for (let i = -bars; i <= bars; i++) {
    const z = (i / (bars + 1)) * 1.061
    const r = Math.sqrt(1.303 - z * z)
    const thick = fine ? 0.054 : 0.084
    t.beam(
      i === 0 ? accent : p.rib,
      at(x - r, rim + 0.016, z),
      at(x + r, rim + 0.016, z),
      thick,
      thick,
    )
  }
}

// High Bank and the other glasshouses need a quiet return air path.
// Use low sloped fin packs instead of exposed exhaust fans. Close the
// steep end of each pack with a snow deflector on the ice leases.
function exchanger(b: Block, at: Station, frame: Axes, x: number, pitch: number, rim: number) {
  const { site } = b
  const { p, g, ice, fine, copper } = site
  const t = g.g
  const half = pitch * 0.5 - 0.171
  const end = ice ? 1.31 : 0.977
  const point = (k: number, u: number, h = 0) =>
    at(x + k * half, rim + (0.941 - rim) * u + h, end + (-1.246 - end) * u)
  const left = point(-1, 0),
    right = point(1, 0)
  const alley = (s: number) => at(x + s * half, 0.932, end)
  t.face([left, right, alley(1), alley(-1)], ice ? site.chalk : p.frame, frame[2])
  for (const s of sides) t.face([point(s, 0), point(s, 1), alley(s)], p.rib, mul(frame[0], s))
  g.sheet(tile.vent, ice ? 0x9ba6a8 : 0x778182, [left, right, point(1, 1), point(-1, 1)], Y)
  // Stop the weather strip short of the cheek. The end caps of the fin
  // rails and snow guard are set back independently where they cross.
  t.beam(copper ? bronze : site.accent, point(-0.993, 0), point(0.993, 0), 0.147, 0.221)
  if (!fine) return
  for (const s of sides) t.beam(zinc, point(0.984 * s, 0), point(0.984 * s, 1), 0.091, 0.119)
  for (const k of [0.311, 0.774])
    t.beam(p.flank, point(-0.982, k, 0.041), point(0.982, k, 0.041), 0.104, 0.119)
  if (ice) t.beam(site.chalk, point(-0.973, 0.081, 0.063), point(0.973, 0.081, 0.063), 0.148, 0.422)
}

// One independently isolated run per intake room. The central trunk
// enters that room below its sill. Its transverse profile fits even
// the 4.124 m service aisle, with space for the membrane upturn.
export function discharge(
  b: Block,
  position: Station,
  rooms: number,
  run: number,
  rack: number,
  wall: number,
  h: number,
) {
  const { site } = b
  const { g, p, hand, ice, fine, copper } = site
  const t = g.g
  const at: Station = (u, y, d) => position(u, y, rack + hand * d)
  const coil = ice || b.garden || b.housing
  const rim = Math.min(coil ? 1.974 : 2.308, h * 0.788)
  const duct = hand * (wall - rack)
  const origin = at(0, 0, 0)
  const frame: Axes = [sub(at(1, 0, 0), origin), Y, sub(at(0, 0, 1), origin)]
  for (let i = 0; i < rooms; i++) {
    const x = (i + 0.5) * run
    const half = 0.391 * run
    const left = x - half,
      right = x + half
    const count = Math.max(
      1,
      Math.min(rooms === 1 ? 5 : 3, Math.floor((2 * half) / (coil ? 5.394 : 4.256))),
    )
    const pitch = (2 * half) / count
    t.loft(
      site.cheek,
      [
        [-half, 0.423, 1.214, 0.098],
        [-half + 0.241, 0.483, 1.426, 0.116],
        [half - 0.241, 0.483, 1.426, 0.116],
        [half, 0.423, 1.214, 0.098],
      ],
      at(x, 0.477, 0),
      frame,
    )
    t.beam(p.frame, at(x, 0.463, -0.997), at(x, 0.463, duct), 0.604, 1.221)
    t.beam(
      copper ? bronze : zinc,
      at(left + 0.174, 0.772, 1.392),
      at(right - 0.174, 0.772, 1.392),
      0.129,
      0.139,
    )
    for (let j = 0; j < count; j++) {
      const u = left + (j + 0.5) * pitch
      if (coil) exchanger(b, at, frame, u, pitch, rim)
      else impeller(b, at, u, rim)
      if (!fine) continue
      const a = u - pitch * 0.5 + 0.347,
        c = u + pitch * 0.5 - 0.347
      g.sheet(
        tile.vent,
        0x858988,
        [at(a, 0.632, 1.436), at(c, 0.632, 1.436), at(c, 0.196, 1.436), at(a, 0.196, 1.436)],
        frame[2],
      )
      t.beam(site.accent, at(a, 0.449, 1.42), at(a, 0.862, 1.42), 0.109, 0.114)
      if (j === count - 1) t.beam(p.rib, at(c, 0.121, 1.417), at(c, 0.848, 1.417), 0.142, 0.126)
    }
    if (fine) {
      const gap = Math.abs(duct) - 1.338
      for (const side of sides) {
        const u = x + side * 0.817
        t.pipe(copper ? bronze : zinc, at(u, 0.442, -1.143), at(u, 0.442, duct), 0.097, 7)
        for (let j = 0; j < Math.floor(gap / 3.673); j++) {
          const d = -1.703 - j * 3.673
          t.beam(p.flank, at(u, -0.019, d), at(u, 0.534, d), 0.172, 0.255)
        }
      }
    }
  }
}
