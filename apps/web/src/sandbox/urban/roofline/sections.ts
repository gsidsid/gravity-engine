import { type Coating, type V, X, Z } from '../../vessel/geometry'
import { metal, formedTube } from '../../port/metalwork'
import { type House, left, plane, zinc, seal } from '../commons/district'
import { roofLight } from '../daylight/lamps'

// A roof drawing occupies the envelope left by the walls and adjacent
// parapets. Along the ridge +X is the service end, +Z the sunny eave.
// Preserve a real-height access bay on the return, even on a small roof.
export function section(b: House, w: number, r: number) {
  const { d, top, hi } = b
  const { fine, mid, ice, dry } = d
  const h = hi - top
  const entry = h >= 2.67 && w >= 7.62
  const a = -w + 0.41,
    c = w - (entry ? 4.48 : 0.56)
  const v = r - 0.56
  const glass = metal.glass(ice ? 0x41566d : dry ? 0x334c4b : 0x385866)
  const cap = ice ? metal.ceramic(0xd8d9d3) : dry ? metal.enamel(0xb56d47) : d.concrete
  const lip = ice ? d.p.trim : dry ? d.trellis : zinc
  const point = (x: number, y: number, z: number): V => [x, top + y, z]
  const beam = (m: Coating, p: V, q: V, u = 0.09, v = u) => d.t.beam(m, point(...p), point(...q), u, v)
  const pad = (
    m: Coating,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    k = 0,
  ) => d.box(m, x, top + y, z, dx, dy, dz, k)
  const pipe = (m: Coating, path: V[], dia: number, bend: number) =>
    formedTube(
      d.t,
      m,
      path.map((p) => point(...p)),
      dia * 0.5,
      bend,
      8,
    )
  return { b, d, w, r, v, h, fine, mid, ice, dry, a, c, entry, glass, cap, lip, point, beam, pad, pipe }
}
export type Section = ReturnType<typeof section>
export type Cut = [z: number, y: number]

// A folded, solid section with a different finish on each fold. The
// intermediate jambs are cut to the glazing pitch. The underside is
// omitted only when the first and last fold meet the roof deck.
export function channel(
  s: Section,
  x0: number,
  x1: number,
  profile: Cut[],
  materials: Coating[],
  cheek: Coating,
  occupied = false,
) {
  const {
    point,
    d: { t },
  } = s
  for (const x of [x0, x1])
    t.face(
      profile.map(([z, y]) => point(x, y, z)),
      cheek,
      x === x0 ? left : X,
    )
  for (let i = 0; i < profile.length; i++) {
    const [z, y] = profile[i],
      [v, h] = profile[(i + 1) % profile.length]
    if (i === profile.length - 1 && y <= 0 && h <= 0) continue
    const first = t.pos.length / 3
    const panel = materials[i] ?? cheek
    t.face(
      [point(x0, y, z), point(x1, y, z), point(x1, h, v), point(x0, h, v)],
      panel,
      [0, v - z, y - h],
    )
    if (occupied && panel[2] === 71) roofLight(t, first)
  }
}

// Split a run into complete, closed trusses. A roof light may carry one
// smooth profile or be divided at real expansion joints.
export function joints(a: number, c: number, pitch: number, apply: (x: number, i: number) => void) {
  const n = Math.max(1, Math.round((c - a) / pitch))
  for (let i = 0; i <= n; i++) apply(a + ((c - a) * i) / n, i)
}

// Lift head, weather shelter and electrical isolator occupy a fixed bay
// on the far end of the street. A folded kick plate and returns bury
// into the kerb, with a recessed opening instead of a door on a wall.
export function landing(s: Section) {
  const {
    d: { t, p, iron, signal },
    entry,
    point,
    mid,
    fine,
    ice,
    dry,
    h,
    c,
    pad,
    glass,
    cap,
    lip,
  } = s
  if (!entry || !mid) return
  const x = c + 2.558,
    z = -0.44,
    back = z - 2.08,
    front = z + 2.08
  const top = Math.min(3.05, h - 0.19),
    door = top - 0.423
  const left = x - 1.594,
    right = x + 1.594
  const at = (a: number, b: number, lo: number, hi: number, v: number, m: Coating) =>
    t.face(plane(a, b, s.b.top + lo, s.b.top + hi, v), m, Z)
  const face = ice ? p.rib : dry ? p.flank : p.frame
  for (const q of [left, right])
    t.face([point(q, 0, back), point(q, 0, front), point(q, top, front), point(q, top, back)], face, [
      q - x,
      0,
      0,
    ])
  t.face(plane(left, right, s.b.top, s.b.top + top, back), face, [0, 0, -1])
  at(left, x - 0.616, 0, door, front, face)
  at(x + 0.616, right, 0, door, front, face)
  at(left, right, door, top, front, iron)
  const z0 = front - 0.275
  at(x - 0.616, x + 0.616, 0, door, z0, p.trim)
  for (const q of [x - 0.616, x + 0.616])
    t.face([point(q, 0, z0), point(q, 0, front), point(q, door, front), point(q, door, z0)], iron, [
      x - q,
      0,
      0,
    ])
  t.face(
    [
      point(x - 0.616, door, z0),
      point(x + 0.616, door, z0),
      point(x + 0.616, door, front),
      point(x - 0.616, door, front),
    ],
    iron,
    [0, -1, 0],
  )
  channel(
    s,
    left - 0.143,
    right + 0.143,
    [
      [back - 0.09, top - 0.097],
      [back - 0.061, top + 0.046],
      [back + 0.19, top + 0.166],
      [front + 0.32, top + 0.166],
      [front + 0.52, top - 0.109],
    ],
    [iron, p.rib, cap, p.frame],
    p.rib,
  )
  // A shielded downlight behind the drip edge faces the stoop. A
  // separate narrow pilot identifies the door from beyond the pool.
  pad(iron, x, door + 0.181, front + 0.191, 1.594, 0.148, 0.427)
  t.face(
    [
      point(x - 0.618, door + 0.103, front + 0.053),
      point(x + 0.618, door + 0.103, front + 0.053),
      point(x + 0.618, door + 0.103, front + 0.343),
      point(x - 0.618, door + 0.103, front + 0.343),
    ],
    signal,
    [0, -1, 0],
  )
  at(x - 0.367, x + 0.367, door + 0.144, door + 0.196, front + 0.411, signal)
  if (!fine) return
  pad(iron, x, door * 0.714, z0, 0.91, 0.584, 0.065)
  pad(glass, x, door * 0.714, z0 + 0.033, 0.777, 0.485, 0.038)
  pad(lip, x + 0.378, door * 0.398, z0 + 0.055, 0.064, 0.383, 0.121)
  pad(iron, x - 0.93, 1.16, front, 0.218, 0.371, 0.141, 0.022)
  pad(signal, x - 0.93, 1.22, front + 0.073, 0.119, 0.053, 0.035)
  for (const q of [left + 0.053, right - 0.053]) pad(lip, q, top * 0.5, front, 0.088, top, 0.097)
  for (let j = 0; j < 4; j++) pad(seal, x + 1.127, 0.427 + j * 0.102, front, 0.679, 0.06, 0.065)
  for (const q of [left + 0.163, right - 0.163])
    pad(iron, q, top - 0.29, front + 0.169, 0.22, 0.265, 0.387, 0.033)
  pad(iron, x, 0.068, front + 0.117, 1.76, 0.146, 0.815, 0.019)
}
