import { specify } from '../../citykit/letterpress/measure'
import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { along, type V, type Coating } from '../../vessel/geometry'
import { streets } from './plan'
import basins from '../basins.json' with { type: 'json' }

export const steel = metal.satin(0x677074),
  edge = metal.turned(0xa4a6a1),
  black = metal.elastic(0x1f2428),
  iron = metal.carbon(0x3e474a),
  rock = metal.grit(0x585955),
  brass = metal.satin(0xac8056),
  warm = metal.optic(0xffcd83),
  cold = metal.optic(0x9ae9f4),
  red = metal.optic(0xff583a)
const climate = {
  alpine: {
    skin: metal.ceramic(0xc7c8bc),
    edge: metal.enamel(0x346f73),
    counter: metal.satin(0x596a6c),
    lamp: cold,
  },
  ice: {
    skin: metal.ceramic(0x9fadb2),
    edge: metal.amber(0xd36431),
    counter: metal.satin(0x465767),
    lamp: warm,
  },
  badlands: {
    skin: metal.ceramic(0xc39972),
    edge: metal.enamel(0x92452e),
    counter: metal.satin(0x625147),
    lamp: metal.optic(0xffecb0),
  },
}
type Programme = {
  spacing: number // Longitudinal pitch of a complete lift neighbourhood.
  rail: number // Height of the interchange, as a fraction of the cut.
  glass: number
  livery: Coating
  route: string
}
const programmes: Programme[] = [
  { spacing: 126, rail: 0.44, glass: tile.glazing, livery: metal.enamel(0x28687c), route: 'CA' },
  { spacing: 111, rail: 0.51, glass: tile.offices, livery: metal.amber(0xbe5c2c), route: 'F1' },
  { spacing: 94, rail: 0.405, glass: tile.windows, livery: metal.enamel(0x527d85), route: 'IC' },
  { spacing: 152, rail: 0.47, glass: tile.ribbon, livery: metal.enamel(0x884536), route: 'B1' },
  { spacing: 83, rail: 0.43, glass: tile.offices, livery: metal.enamel(0x534f7e), route: 'R1' },
  { spacing: 105, rail: 0.49, glass: tile.windows, livery: metal.enamel(0x387261), route: 'A2' },
]

export function survey(g: Works, theme: PortTheme, id: number, detail: boolean) {
  const [, , a, b, depth] = basins[id].site
  const code = programmes[id]
  return {
    g: specify(g, theme),
    a,
    b,
    depth,
    detail,
    id,
    theme,
    ...climate[theme],
    ...code,
    lower: Math.round(depth * 0.152),
    interchange: Math.round(depth * code.rail),
    upper: Math.round(depth * 0.766),
  }
}
export type Survey = ReturnType<typeof survey>
export type Finish = Coating | number
export type Cut = [height: number, inset: number, finish: Finish]
export const sides = [-1, 1]
export const corner = 31.7

// +u follows a continuous circuit of the cavity. +v always faces the ship,
// h is measured from the landing floor. No mirroring of signs or windows.
export class Bank {
  readonly half: number
  readonly stop: number
  readonly count: number
  readonly right: V
  readonly forward: V
  readonly site: Survey
  readonly index: number
  readonly wall: number
  constructor(site: Survey, index: number) {
    this.site = site
    this.index = index
    this.half = index % 2 === 0 ? site.a : site.b
    this.wall = index % 2 === 0 ? site.b : site.a
    this.stop = this.half - corner
    this.count = streets[site.id][index].length
    const x = [1, 0, -1, 0][index],
      z = [0, 1, 0, -1][index]
    this.right = [x, 0, z]
    this.forward = [-z, 0, x]
  }
  at(u: number, h: number, v: number): V {
    const [x, , z] = this.right
    return [u * x - (v - this.wall) * z, h - this.site.depth, u * z + (v - this.wall) * x]
  }
  n(u: number, h: number, v: number): V {
    const [x, , z] = this.right
    return [u * x - v * z, h, u * z + v * x]
  }
  // Use the same metre-based windows as the high city. Only upright
  // rectangles enter the window survey. Battered returns stay solid.
  panel(id: number, l: number, r: number, h: number, top: number, v: number) {
    this.site.g.sheet(
      id,
      0xffffff,
      [this.at(l, top, v), this.at(r, top, v), this.at(r, h, v), this.at(l, h, v)],
      this.forward,
    )
  }
  // Flush light inserts and cut vinyl. The supplied depth is the outer
  // surface of a return, not a world-space offset or a hidden back plane.
  stripe(m: Coating, l: number, r: number, h: number, head: number, v: number) {
    this.site.g.g.face(
      [this.at(l, h, v), this.at(r, h, v), this.at(r, head, v), this.at(l, head, v)],
      m,
      this.forward,
    )
  }
  // A battered concrete or steel support can change width, rake and
  // projection at each landing. Close the two side cheeks to the seat.
  pier(back: number, rows: [y: number, left: number, right: number, v: number, coat: Coating][]) {
    const t = this.site.g.g
    for (let i = 1; i < rows.length; i++) {
      const [h, l, r, v, m] = rows[i - 1],
        [y, a, c, z] = rows[i]
      t.face(
        [this.at(l, h, v), this.at(r, h, v), this.at(c, y, z), this.at(a, y, z)],
        m,
        this.n(0, v - z, y - h),
      )
      if (h === y) continue
      for (const s of sides) {
        const x = s < 0 ? l : r,
          q = s < 0 ? a : c
        const points = [this.at(x, h, v), this.at(q, y, z)]
        if (z !== back) points.push(this.at(q, y, back))
        if (v !== back) points.push(this.at(x, h, back))
        if (points.length >= 3) t.face(points, m === black ? black : iron, this.n(s, 0, 0))
      }
    }
  }
  beam(m: Coating, a: V, b: V, height: number, width = height, bevel = 0) {
    // Keep the local section when turning the bank. World-space beam()
    // uses Z as its vertical fallback, swapping depth and width at the ends.
    const [x, y, z] = along(a, b)
    this.site.g.g.box(
      m,
      this.at((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5),
      [Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), height, width],
      bevel,
      [this.n(...x), this.n(...y), this.n(...z)],
    )
  }
  pipe(m: Coating, a: V, b: V, r: number, n = 8, r1 = r) {
    this.site.g.g.pipe(m, this.at(...a), this.at(...b), r, n, r1)
  }
  lamp(u: number, h: number, v: number, coat: Coating, size = 2.8, mode = -1) {
    this.site.g.lamp(this.at(u, h, v), coat[0], size, mode)
  }
  // Sweep a folded profile along a street. Caps close against a common
  // lining. Slabs use identical sections around all four corners.
  cut(l: number, r: number, rows: Cut[], cap?: number) {
    const t = this.site.g.g
    for (let i = 1; i < rows.length; i++) {
      const [h, v, m] = rows[i - 1],
        [y, d] = rows[i]
      if (typeof m === 'number') this.panel(m, l, r, h, y, v)
      else
        t.face(
          [this.at(l, y, d), this.at(r, y, d), this.at(r, h, v), this.at(l, h, v)],
          m,
          this.n(0, v - d, y - h),
        )
      if (cap !== undefined && y !== h)
        for (const s of sides) {
          const u = s < 0 ? l : r
          const points: V[] = [this.at(u, h, v), this.at(u, y, d)]
          if (d !== cap) points.push(this.at(u, y, cap))
          if (v !== cap) points.push(this.at(u, h, cap))
          if (points.length >= 3) t.face(points, iron, this.n(s, 0, 0))
        }
    }
  }
}
