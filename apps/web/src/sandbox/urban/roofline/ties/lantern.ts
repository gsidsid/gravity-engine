import { type District, seal, zinc, bronze, milk, signs } from '../../commons/district'
import { X, Y, Z, type Coating, sub } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import type { Frame } from './survey'

export type Kind = 'aisle' | 'pitch' | 'ridge' | 'shade' | 'heat' | 'scoop'
const azure = metal.glass(0x355862)
const honey = metal.glass(0x6d5643)
const blue = metal.glass(0x435b73)
const ceramic = metal.ceramic(0xbeb499)
type Bend = [v: number, h: number, m: Coating]

// Cross-sections are followed by the glazing, the steel end plates,
// and all retaining clips. The thermal roof falls into a centre valley.
// The shed has a leeward slot and a rain hood over the hot face.
function profile(d: District, use: Kind): Bend[] {
  const { ice, dry, p } = d
  const glass = ice ? blue : dry ? honey : azure
  const cap = ice ? milk : dry ? ceramic : p.rib
  const sill = dry ? bronze : zinc
  const high = ice ? 0.413 : dry ? 0.367 : 0.394
  switch (use) {
    case 'pitch':
      return [
        [0, 0.193, cap],
        [0.621, high, glass],
        [0.722, high, sill],
        [1, 0.183, d.accent],
      ]
    case 'aisle':
      return [
        [0, 0.209, cap],
        [0.164, 0.303, d.shadow],
        [0.367, high, glass],
        [0.554, high, cap],
        [0.908, 0.27, glass],
        [1, 0.181, sill],
      ]
    case 'ridge':
      return [
        [0, 0.201, cap],
        [0.334, 0.339, cap],
        [0.708, 0.377, glass],
        [0.837, 0.337, sill],
        [1, 0.197, p.frame],
      ]
    case 'shade':
      return [
        [0, 0.184, cap],
        [0.089, 0.324, d.accent],
        [0.72, high, cap],
        [0.809, 0.231, glass],
        [1, 0.187, d.p.flank],
      ]
    case 'heat':
      return [
        [0, 0.269, cap],
        [0.386, 0.156, p.frame],
        [0.575, 0.156, seal],
        [1, 0.308, d.shadow],
      ]
    case 'scoop':
      return [
        [0, 0.197, cap],
        [0.194, 0.301, p.flank],
        [0.682, 0.352, seal],
        [0.769, high, sill],
        [1, 0.184, d.accent],
      ]
  }
}

export function lantern(d: District, b: Frame, use: Kind) {
  const { t, p, fine, ice, dry } = d
  const { at, width, depth } = b
  const section = profile(d, use)
  const l = section.length - 1
  const point = (u: number, j: number, h = 0) => at(u, section[j][0], section[j][1] + h)
  const basal = (u: number, j: number) => at(u, section[j][0], 0.073)
  for (let j = 1; j <= l; j++) {
    const a = j - 1
    t.face([point(0, a), point(1, a), point(1, j), point(0, j)], section[j][2], Y)
    for (const side of [0, 1]) {
      const n = sub(point(side, a), point(1 - side, a))
      t.face([basal(side, a), basal(side, j), point(side, j), point(side, a)], p.frame, n)
    }
  }
  for (const j of [0, l]) {
    t.face(
      [basal(0, j), basal(1, j), point(1, j), point(0, j)],
      d.iron,
      sub(point(0, j), point(0, l - j)),
    )
  }
  const trim = dry ? bronze : zinc
  // Each moving louvre lands on a pair of rails, both of which reach
  // the fixed end caps. A seal is visible between separate leaves.
  if (use === 'heat' || use === 'scoop') {
    const f = use === 'heat' ? 0 : 1,
      k = f + 1
    const interpolate = (u: number, v: number, h: number) =>
      at(
        u,
        section[f][0] * (1 - v) + section[k][0] * v,
        section[f][1] * (1 - v) + section[k][1] * v + h,
      )
    const count = fine ? Math.min(21, Math.ceil(width / 0.641)) : 5
    for (const z of [0.123, 0.878])
      t.beam(p.rib, interpolate(0, z, 0.026), interpolate(1, z, 0.026), 0.096, 0.131)
    for (let i = 0; i < count; i++) {
      const a = (i + 0.051) / count,
        c = (i + 0.827) / count
      const top = (u: number, v: number, h: number) => interpolate(u, v, h + 0.043)
      t.face(
        [top(a, 0.094, 0.012), top(c, 0.094, 0.068), top(c, 0.91, 0.068), top(a, 0.91, 0.012)],
        i === 0 ? d.accent : trim,
        Y,
      )
      if (fine) {
        t.face(
          [top(a, 0.094, -0.033), top(c, 0.094, 0.024), top(c, 0.91, 0.024), top(a, 0.91, -0.033)],
          d.iron,
          [0, -1, 0],
        )
        t.face(
          [top(c, 0.094, 0.068), top(c, 0.91, 0.068), top(c, 0.91, 0.024), top(c, 0.094, 0.024)],
          p.frame,
          sub(point(1, k), point(0, k)),
        )
        for (const v of [0.104, 0.896])
          t.face(
            [top(a, v, 0.012), top(c, v, 0.068), top(c, v, 0.024), top(a, v, -0.033)],
            p.frame,
            sub(point(0, v > 0.5 ? k : f), point(0, v > 0.5 ? f : k)),
          )
      }
    }
    if (!fine) return
  }
  const rib = use === 'heat' || use === 'scoop' ? 2 : use === 'aisle' ? 3 : 1
  t.beam(ice ? d.p.shell : trim, point(0, rib, 0.014), point(1, rib, 0.014), 0.101, 0.133)
  if (!fine) return
  const n = Math.min(12, Math.ceil(width / (ice ? 3.774 : 5.137)))
  for (let i = 0; i <= n; i++) {
    const u = (0.111 + (i * (width - 0.222)) / n) / width
    for (let j = 1; j < section.length; j++) {
      if ((use === 'scoop' && j === 2) || (use === 'heat' && j === 1)) continue
      const m = i === 0 || i === n ? p.frame : j === l ? d.trellis : trim
      t.beam(m, point(u, j - 1, -0.013), point(u, j, -0.013), 0.124, 0.134)
    }
    // Stainless saddle at each locked edge. This hardware follows
    // the sun screen, so it never hovers above a different roof rake.
    for (const v of [0, l]) {
      const pos = point(u, v)
      t.turn(
        p.trim,
        pos,
        [
          [-0.034, 0.093],
          [0.081, 0.093],
          [0.081, 0],
        ],
        7,
        [Y, Z, X],
      )
    }
  }
  if (use === 'heat' || use === 'scoop') return
  const ends = [0.082, 1 - 0.151 / width]
  for (const j of [1, l - 1]) {
    if (j === rib) continue
    t.beam(p.frame, point(0, j, 0.001), point(1, j, 0.001), 0.063, 0.088)
  }
  if (!dry || use === 'shade') return
  // Solar control fins are restricted to the light-bearing slope.
  const m = use === 'pitch' ? 0 : 1
  const pins = (x: number, t: number, h: number) =>
    at(
      x,
      section[m][0] * (1 - t) + section[m + 1][0] * t,
      section[m][1] * (1 - t) + section[m + 1][1] * t + h,
    )
  const span = depth * (section[m + 1][0] - section[m][0])
  const count = Math.min(9, Math.ceil(span / 0.714))
  for (const k of signs) {
    const u = k < 0 ? ends[0] : ends[1]
    t.beam(p.trim, pins(u, 0, 0.016), pins(u, 1, 0.016), 0.103, 0.107)
  }
  for (let i = 0; i < count; i++) {
    const v = (i + 0.5) / count
    t.beam(d.trellis, pins(0.018, v, 0.053), pins(0.989, v, 0.053), 0.072, 0.149)
  }
}
