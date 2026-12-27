import { tile } from '../../port/kit'
import { type Axes, type V, type Coating, add, mul, unit, sub, cross } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { type Bay, type Vault, type Basis, alloy, bronze, cable, down, signs } from './station'

// Axial fan viewed from the service lane below the floor. The return of
// the spun duct surrounds a recessed set of blades and a conical hub.
function condenser(b: Vault, f: Basis, x: number, y: number, z: number, r: number) {
  const { t, p, g } = b
  const { at } = f
  if (!b.fine) {
    g.sheet(
      tile.turbine,
      0xd2cabd,
      [
        at(x - r, y - 0.009, z + r),
        at(x + r, y - 0.009, z + r),
        at(x + r, y - 0.009, z - r),
        at(x - r, y - 0.009, z - r),
      ],
      down,
    )
    return
  }
  const c = at(x, y, z)
  const axes: Axes = [down, f.right, f.normal]
  t.turn(
    p.flank,
    c,
    [
      [-0.122, r],
      [0.174, r],
      [0.274, r * 0.901],
      [0.267, r * 0.817],
      [0.179, r * 0.784],
      [0.027, r * 0.786],
    ],
    12,
    axes,
  )
  t.turn(
    b.iron,
    c,
    [
      [0.036, r * 0.803],
      [0.036, 0],
    ],
    12,
    axes,
  )
  t.turn(
    alloy,
    c,
    [
      [0.027, r * 0.218],
      [0.197, r * 0.236],
      [0.294, r * 0.167],
      [0.341, 0],
    ],
    10,
    axes,
  )
  const point = (k: number, r: number, h: number) => at(x + r * Math.cos(k), y - h, z + r * Math.sin(k))
  for (let i = 0; i < 9; i++) {
    const q = (i * 2 * Math.PI) / 9
    const end = q + 0.531
    t.face(
      [
        point(q, 0.182 * r, 0.123),
        point(end, 0.814 * r, 0.134),
        point(end + 0.287, 0.808 * r, 0.182),
        point(q + 0.416, 0.178 * r, 0.192),
      ],
      p.rib,
      down,
    )
  }
}

function hazard(r: Bay, x: number, y: number, z: number) {
  const { at } = r.face
  r.b.g.sheet(
    tile.checker,
    0xd7c989,
    [
      at(x - 0.856, y, z + 0.344),
      at(x + 0.856, y, z + 0.344),
      at(x + 0.856, y, z - 0.344),
      at(x - 0.856, y, z - 0.344),
    ],
    down,
  )
}

function battery(r: Bay, x: number, z: number, w: number, d: number) {
  const { b, lo, face, hot } = r
  const { t, p, dry, fine } = b
  const { at, box, axes } = face
  const height = Math.min(lo + 63.311, hot ? 3.815 : 2.123)
  const y = lo - height
  const corner = w * 0.386
  t.loft(
    hot ? p.frame : b.ash,
    [
      [-w / 2, height * 0.327, d * 0.32, 0, 0.196 * height],
      [-corner, height * 0.538, d * 0.474, 0, 0.038 * height],
      [corner, height * 0.538, d * 0.474, 0, 0.038 * height],
      [w / 2, height * 0.329, d * 0.32, 0, 0.194 * height],
    ],
    at(x, lo - height * 0.5, z),
    axes,
  )
  const radius = Math.min(d * 0.369, w * 0.157)
  if (hot || w > 16.113) {
    for (const s of signs) condenser(b, face, x + s * corner * 0.513, y, z, radius)
  } else condenser(b, face, x, y, z, radius)
  if (hot) {
    const u = x + corner * 0.043,
      v = z - d * 0.336
    hazard(r, u, y - 0.008, v)
  }
  if (!fine) return
  for (const s of signs) {
    const u = x + s * corner
    t.pipe(alloy, at(u, y + 0.304, z - d * 0.294), at(u, y + 0.304, z + d * 0.28), 0.416, 7)
    box(b.iron, u, lo - 0.344, z, 0.567, 0.758, d * 0.984)
    box(b.warm, u, y + 0.132, z + d * 0.396, 0.514, 0.242, 0.192)
  }
  const d0 = z + d * 0.478
  box(p.dark, x, lo - height * 0.389, d0, w * 0.711, 0.761, 0.116)
  const n = Math.min(16, Math.floor(w * 0.577))
  for (let i = 0; i < n; i++) {
    const u = x + corner * 1.722 * ((i + 0.5) / n - 0.5)
    box(dry ? b.red : p.rib, u, lo - height * 0.391, d0 + 0.089, 0.147, 0.649, 0.143)
  }
  const a = x - w * 0.32,
    c = x + w * 0.24
  const h = y + 0.379
  formedTube(
    t,
    hot ? bronze : p.flank,
    [
      at(a, y + 0.767, d0 - 0.431),
      at(a, y + 0.767, d0 + 0.367),
      at(a + 0.632, h, d0 + 0.367),
      at(c, h, d0 + 0.367),
      at(c, h, d0 - 0.372),
    ],
    0.081,
    0.178,
    7,
  )
}

export function services(r: Bay) {
  const { b, lo, from, to, depth, back, bevel, face } = r
  const { at, box } = face
  const a = from(lo) + bevel + 0.444,
    c = to(lo) - bevel - 0.631
  const width = c - a
  const front = depth(lo)
  const d = front - back
  const x = (a + c) * 0.5
  // Cabinets and fan wells occupy the forward half of the rib spacing.
  const wide = Math.min(width * 0.758, 22.36)
  battery(r, x + (r.hot ? 0.042 : -0.073) * width, back + d * 0.567, wide, d * 0.537)
  if (!b.fine) return
  const z = back + d * 0.178
  const y = lo - 0.297
  const { t, p } = b
  for (const s of signs) {
    const q = z + s * 0.274
    t.pipe(s > 0 ? b.iron : alloy, at(a, y, q), at(c, y, q), 0.216, 7)
    for (const u of [a + 0.473, c - 0.473]) t.pipe(p.frame, at(u, y, q), at(u, lo + 0.242, q), 0.255, 6)
  }
  const n = Math.max(1, Math.floor(width / 4.166))
  for (let i = 0; i < n; i++) {
    const u = a + ((i + 0.5) * width) / n
    box(p.flank, u, lo - 0.229, z, 0.224, 0.681, 1.268)
  }
}

// The loom already follows a continuous bend. Sweep a shared hexagonal
// section perpendicular to the cable instead of filleting every sample.
function loom(b: Vault, f: Basis, path: V[], material: Coating, radius: number) {
  const { t } = b
  const sides = 6
  const start = t.pos.length / 3
  for (let i = 0; i < path.length; i++) {
    const v = sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)])
    const up = unit(cross(f.normal, v))
    const base = start + i * sides
    for (let j = 0; j < sides; j++) {
      const a = (j * Math.PI * 2) / sides
      const n = add(mul(up, Math.cos(a)), mul(f.normal, Math.sin(a)))
      t.vertex(add(path[i], mul(n, radius)), n, material)
      if (!i) continue
      const k = base + j,
        l = base + ((j + 1) % sides)
      t.idx.push(k - sides, k, l, k - sides, l, l - sides)
    }
  }
}

// Catenary through two soffit cleats. The bearing points are fixed in
// metres. Check the low point against the next suspended neighbourhood.
export function mains(b: Vault, f: Basis, a: number, c: number, y: number, z: number, drop: number) {
  const { p, ice, dry, fine } = b
  const { box, at } = f
  const n = fine ? 13 : 4
  const safe = Math.min(drop, y + 63.517)
  for (let row = 0; row < (fine ? 3 : 1); row++) {
    const d = z - row * 0.548
    const k = row === 2 ? 1.843 : 1.339
    const scale = (safe * (1 - 0.174 * row)) / (Math.cosh(k) - 1)
    const path: V[] = []
    for (let i = 0; i <= n; i++) {
      const q = i / n
      const h = y - scale * (Math.cosh(k) - Math.cosh((2 * q - 1) * k))
      path.push(at(a + (c - a) * q, h, d))
    }
    const paint = row === 0 ? cable : row === 1 ? p.flank : dry ? bronze : alloy
    loom(b, f, path, paint, !fine ? 0.319 : row === 0 ? 0.236 : 0.154)
  }
  for (const x of [a, c]) {
    box(ice ? p.trim : b.ash, x, y + 0.221, z - 0.46, 1.153, 1.322, 1.811)
    if (fine) box(b.red, x, y - 0.232, z - 0.462, 1.222, 0.207, 1.923)
  }
}
