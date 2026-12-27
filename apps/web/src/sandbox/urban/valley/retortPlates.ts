import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z, mul } from '../../vessel/geometry'
import { type Site, both } from './frame'

export const soot = metal.carbon(0x232728)
export const ash = metal.grit(0x686962)
export const bare = metal.satin(0x878883)
export const mica = metal.ceramic(0xb9b09b)
export const wash = metal.enamel(0x3a4e4d)
export const scale = metal.enamel(0x75483a)

// Outside corners are clipped in plan. Both shoulders stay at the same
// level, so a separate press or hood can bear directly on the top plane.
export function casting(b: Site, m: Coating, l: number, r: number, y: number, head: number,
  back: number, front: number, cut: number) {
  const u = (r - l) / 2, v = (front - back) / 2
  b.t.loft(m, [[y, u, v, cut], [head, u, v, cut]], [l + u, 0, back + v], [Y, X, Z])
}

// Make the frame by folding the edge of the sheet back into the recess.
// The central field shares all four edges with the frame. No blind plate
// under the lettering, glass or vanes. The normal points out of the wall.
export function bezel(b: Site, x: number, y: number, z: number, w: number, h: number,
  face: number | 'pressure' | 'freight' | 'isolate', depth = 0.83, n: V = Z) {
  const { g, t, p, dry, ice } = b
  const side: V = [n[2], 0, -n[0]]
  const point = (u: number, v: number, d: number): V =>
    [x + side[0] * u + d * n[0], y + v, z + side[2] * u + d * n[2]]
  const width = Math.min(0.53, 0.081 * h, 0.087 * w)
  const ring = (delta: number, d: number) => {
    const a = w / 2 - delta, c = h / 2 - delta
    return [point(-a, c, d), point(a, c, d), point(a, -c, d), point(-a, -c, d)]
  }
  const out = [Y, side, mul(Y, -1), mul(side, -1)]
  let edge = ring(0, -0.18)
  function fold(v: V[], m: Coating, sign: number) {
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4
      t.face([edge[k], edge[j], v[j], v[k]], m, sign ? mul(out[k], sign) : n)
    }
    edge = v
  }
  const lip = Math.min(0.18, width * 0.6, depth * 0.38)
  fold(ring(0, depth - lip), p.frame, 1)
  if (b.mid) fold(ring(lip, depth), ice ? mica : bare, 0)
  fold(ring(width, depth), p.rib, 0)
  const setback = depth * 0.31
  fold(ring(width, setback), soot, -1)
  if (typeof face === 'number') {
    const tint = face === tile.vent ? 0xb0b6ad : dry ? 0xd3c2a6 : ice ? 0xc6d2d5 : 0xd6d8cd
    g.sheet(face, tint, edge, n)
  } else {
    const symbol = face === 'pressure' ? label.pressure : face === 'freight' ? label.cargo : label.isolation
    legend(t, symbol, point(0, 0, setback), w - 2 * width, h - 2 * width, 0.35, side, Y)
  }
}

// Main tread, knee rail and handrail are separate pieces. Angle brackets
// bear against the parent wall. On freestanding decks the truss takes
// their place, leaving the open space underneath free for the stock line.
export function walk(b: Site, l: number, r: number, y: number, z: number, freestanding = false) {
  const { p, t, fine } = b
  const x = (l + r) * 0.5, run = r - l
  t.box(p.frame, [x, y - 0.26, z], [run, 0.52, 3.15])
  if (!b.mid) return
  const lip = z + 1.471
  t.box(b.rail, [x, y + 0.071, lip], [run - 0.032, 0.247, 0.183])
  const count = Math.ceil(run / (fine ? 2.778 : 5.54))
  for (let i = 0; i <= count; i++) {
    const a = l + 0.131 + (run - 0.262) * i / count
    t.box(bare, [a, y + 0.626, lip], [0.117, 1.306, 0.122])
    if (i % 3 === 1) {
      t.box(soot, [a, y - 0.274, lip + 0.067], [1.472, 0.264, 0.279])
      t.box(b.lamp, [a, y - 0.319, lip + 0.218], [1.256, 0.121, 0.06])
    }
    if (!freestanding && i % 2 === 1)
      t.beam(p.frame, [a, y - 3.121, z - 1.493], [a, y - 0.387, z + 1.241], 0.354, 0.292)
  }
  t.box(b.rail, [x, y + 1.227, lip], [run - 0.085, 0.114, 0.116])
  if (fine) {
    t.box(p.rib, [x, y + 0.642, lip], [run - 0.16, 0.063, 0.076])
    for (const s of both) {
      const a = x + (run / 2 - 0.131) * s
      t.box(b.rail, [a, y + 1.236, z + 0.013], [0.106, 0.113, 2.996])
      t.box(bare, [a, y + 0.578, z - 1.414], [0.123, 1.242, 0.117])
    }
  }
}

// Wet freight is kept outside the furnace line. The folded jambs take
// the guide loads. Separate rubbing blocks protect them at bumper height.
export function shutter(b: Site, x: number, z: number, w: number, h: number) {
  const { p, t, fine, mid, ice } = b
  bezel(b, x, h * 0.5 + 0.08, z, w, h, tile.shutter, 1.337)
  t.box(p.frame, [x, h + 0.701, z + 1.279], [w + 2.19, 1.432, 3.023], mid ? 0.174 : 0)
  if (!mid) return
  t.box(b.lamp, [x, h + 0.445, z + 2.731], [w - 1.68, 0.193, 0.267])
  for (const s of both) {
    const u = x + (w * 0.5 + 0.454) * s
    casting(b, b.retaining, u - 0.644, u + 0.644, 0, h + 0.156, z - 0.39, z + 1.912, 0.294)
    t.box(soot, [u, 1.976, z + 2.163], [0.812, 3.708, 0.747])
    if (!fine) continue
    for (let i = 0; i < 3; i++)
      t.box(ice ? b.rail : p.trim, [u, 1.019 + i * 0.561, z + 2.563], [0.592, 0.236, 0.135])
    t.pipe(bare, [u - 1.12 * s, 0.15, z + 0.47], [u - 1.12 * s, h - 0.47, z + 0.47], 0.188, 10)
  }
  bezel(b, x, h * 0.517, z + 1.337 * 0.31, 4.451, 1.305, 'freight', 0.23)
}
