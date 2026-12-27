import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Prototype, Streets } from '../batches'
import { divide } from './gussets'
import { section, type Section, web, edge } from './sections'

type Anchor = {
  x: number
  z: number
  c: number
  s: number
}
type Bank = {
  x: number
  y: number
  z: number
  c: number
  s: number
  top: number
  upper: { first: Float32Array; second?: Float32Array }
}
const shadow = metal.elastic(0x252a2b)

// The receiving wall can stand back by 15/168 or 15/102 of the
// foundation depth. Cast into the structural concrete beyond the
// deepest reveal, with a 320 mm exposed shoulder at the outer face.
function spine(g: Works, p: Section, lod: number) {
  const t = g.g
  t.box(p.frame, [0, 50, -15.49], [6.82, 100, 31.62], lod ? 0.157 : 0)
  if (!lod) return
  t.box(web, [0, 49.95, 0.272], [4.173, 99.74, 0.451])
  for (const side of [-1, 1]) {
    t.box(p.skin, [side * 2.756, 50, 0.104], [1.017, 99.67, 0.848], 0.094)
    t.box(p.trim, [side * 2.777, 51.38, 0.527], [0.214, 96.033, 0.106])
    t.box(edge, [side * 1.387, 50, 0.421], [0.294, 99.24, 0.27])
    if (lod > 1)
      for (const k of [0, 0.547]) {
        const x = side * (k + 0.231)
        t.pipe(k ? shadow : edge, [x, 0.4, 0.569], [x, 99.6, 0.569], k ? 0.14 : 0.109, 10)
      }
  }
}

// A welded box girder between sockets. The actual wall and tower are
// usually skew. The two halves are cut on the same diagonal as the gallery.
function tie(g: Works, p: Section, lod: number) {
  const t = g.g
  t.box(p.frame, [0, 0, 0], [4.437, 1.289, 100])
  if (!lod) return
  for (const side of [-1, 1]) {
    const x = side * 2.254
    t.box(shadow, [x, 0, 0], [0.142, 1.059, 99.83])
    for (const k of [-1, 1]) t.box(k > 0 ? p.skin : p.trim, [x, k * 0.556, 0], [0.467, 0.236, 99.91])
    // Lapped anchor cheeks and the recessed service rail.
    for (const end of [-1, 1]) t.box(p.frame, [x, -0.036, end * 45.43], [0.598, 1.881, 8.54])
    t.box(edge, [x, -0.041, 0], [0.247, 0.162, 84.57])
    if (lod < 2) continue
    for (let j = -4; j <= 4; j++) {
      const z = j * 8.68
      t.box(p.frame, [x, 0.024, z], [0.296, 1.027, 1.218])
      if (Math.abs(j) === 4) t.box(p.glow, [x + side * 0.152, 0.113, z], [0.044, 0.107, 0.839])
    }
  }
}

function shoe(g: Works, p: Section, lod: number) {
  const t = g.g
  t.box(web, [0, 0.043, 2.628], [5.704, 2.28, 0.932], lod ? 0.149 : 0)
  if (!lod) return
  for (const k of [-1, 1]) {
    t.box(p.skin, [k * 2.884, 0.021, 2.627], [0.559, 2.97, 1.219], 0.113)
    t.box(p.trim, [k * 2.887, 0.024, 3.22], [0.305, 2.732, 0.122])
    t.box(edge, [k * 3.211, 0.024, 2.727], [0.291, 0.583, 0.626], 0.052)
    t.box(p.glow, [k * 3.328, 0.007, 2.741], [0.096, 0.171, 0.401])
    if (lod < 2) continue
    for (const y of [-0.85, 0.89]) {
      t.pipe(web, [k * 3.088, y, 2.768], [k * 3.237, y, 2.768], 0.238, 12)
      t.pipe(edge, [k * 3.207, y, 2.768], [k * 3.267, y, 2.768], 0.172, 12)
    }
  }
}

export function cliffTies(streets: Streets, theme: PortTheme) {
  const w = 4.55,
    p = section(w, 1, theme)
  const make = (lod: number) => {
    const part = (name: string, f: (g: Works) => void) => streets.part('cliff lift ' + lod + ' ' + name, f)
    const cut = (far: boolean) =>
      part(far ? 'front' : 'rear', (g) => {
        tie(g, p, lod)
        divide(g, w, far)
      })
    return {
      post: part('post', (g) => spine(g, p, lod)),
      shoe: part('shoe', (g) => shoe(g, p, lod)),
      solid: part('tie', (g) => tie(g, p, lod)),
      a: cut(false),
      b: cut(true),
    }
  }
  const stock = [make(0)]
  const pose = new Float32Array(16)
  function at(prototype: Prototype, source: Float32Array, h: number) {
    pose.set(source)
    pose[13] = h
    streets.add(prototype, pose)
  }
  return (bank: Bank, wall: Anchor, distance: number) => {
    let parts = stock[0]
    const lod = distance < 126 ? 2 : distance < 865 ? 1 : 0
    for (let j = 1; j <= lod; j++) {
      const set = (stock[j] ??= make(j))
      if (!streets.request(set.post, distance) || !streets.request(set.shoe, distance)) continue
      if (
        bank.upper.second
          ? !streets.request(set.a, distance) || !streets.request(set.b, distance)
          : !streets.request(set.solid, distance)
      )
        continue
      parts = set
    }
    const { x, y, z, c, s, top, upper } = bank
    const bottom = y + 8,
      run = top - 31 - bottom
    streets.stand(parts.post, wall.x, bottom, wall.z, wall.c, wall.s, 1, run / 100, 1)
    const levels = Math.ceil(run / 53)
    for (let i = 0; i < levels; i++) {
      const h = bottom + (run * (i + 0.5)) / levels
      if (upper.second) {
        at(parts.a, upper.first, h)
        at(parts.b, upper.second, h)
      } else at(parts.solid, upper.first, h)
      streets.stand(parts.shoe, x, h, z, c, s)
    }
  }
}
