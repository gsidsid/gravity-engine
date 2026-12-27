import { daylight, skylight } from './daylight'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z, add, mul, sub, unit, cross } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'

// Metres from finished yard level. All sites use the same foundry catalogue.
// Maritime and frost districts insulate the same frames differently.
export function site(g: Works, theme: PortTheme, lod: number) {
  const dry = theme === 'badlands',
    ice = theme === 'ice'
  return {
    g,
    t: g.g,
    p: stock[theme],
    dry,
    ice,
    mid: lod > 0,
    fine: lod > 1,
    retaining: metal.grit(dry ? 0x87634e : ice ? 0x737e87 : 0x747d75),
    rail: metal.turned(dry ? 0xa38770 : 0xa6a9a6),
    zinc: metal.satin(ice ? 0x818c96 : dry ? 0x88756a : 0x788889),
    brick: metal.enamel(dry ? 0x81392c : ice ? 0x465971 : 0x3c6665),
    fire: metal.optic(0xff6f2c),
    lamp: metal.optic(0xffcd89),
    signal: metal.optic(ice ? 0xffaf6c : dry ? 0xa0e0f3 : 0x9cebd4),
  }
}
export type Site = ReturnType<typeof site>
export const left: V = [-1, 0, 0],
  down: V = [0, -1, 0],
  back: V = [0, 0, -1]
export const both = [-1, 1] as const
type Cut = [x: number, foot: number, crown: number, back: number, front: number]
type Strip = [V, V, V, V]
type Finish = [roof: Coating, wall: Coating, verge?: Coating]
export const mix = (a: V, b: V, k: number) => add(a, mul(sub(b, a), k))

// Shape-preserving cubic tangents. Peaks and flats stay on their survey
// marks at every distance. The depth breaks are hard folds in plan.
function bend(row: Cut[], steps: number) {
  function slope(i: number, k: number) {
    const a = row[i - 1],
      c = row[i + 1],
      p = row[i]
    if (!a || !c) return 0
    const l = (p[k] - a[k]) / (p[0] - a[0]),
      r = (c[k] - p[k]) / (c[0] - p[0])
    return l * r > 0 ? (2 * l * r) / (l + r) : 0
  }
  const dense: Cut[] = [row[0]]
  for (let i = 1; i < row.length; i++) {
    const a = row[i - 1],
      c = row[i],
      dx = c[0] - a[0]
    if (a[1] !== c[1] || a[2] !== c[2])
      for (let j = 1; j < steps; j++) {
        const r = j / steps,
          u = 1 - r
        const h = (k: number) =>
          a[k] * u * u * (1 + 2 * r) +
          c[k] * r * r * (1 + 2 * u) +
          dx * u * r * (slope(i - 1, k) * u - slope(i, k) * r)
        dense.push([a[0] + dx * r, h(1), h(2), a[3] * u + c[3] * r, a[4] * u + c[4] * r])
      }
    dense.push(c)
  }
  return dense
}

// Cross cuts are shared by the weather roof, deep folded fascia and
// clerestory. Below an opening the full soffit is present on the shell.
export function hall(b: Site, mat: Finish, row: Cut[], curved = false, lip = 0) {
  const { t, p, fine, mid } = b
  const stations = curved && mid ? bend(row, fine ? 6 : 3) : row
  const ring = ([x, y, h, a, c]: Cut): Strip => [
    [x, h, c],
    [x, h, a],
    [x, y, a],
    [x, y, c],
  ]
  let [a, d, e, f] = ring(stations[0])
  t.face([a, d, e, f], mat[1], left)
  for (let i = 1; i < stations.length; i++) {
    const [A, D, E, F] = ring(stations[i])
    daylight(b, [d, D, A, a], mat[0], curved)
    t.face([d, D, E, e], mat[1], back)
    if (f[1] || F[1]) t.face([e, E, F, f], p.dark, down)
    if (mid && lip && Math.min(a[1] - f[1], A[1] - F[1]) > lip * 1.1) {
      const l = add(a, [0, -lip, 0]),
        r = add(A, [0, -lip, 0])
      t.face([l, r, F, f], mat[1], Z)
      t.face([a, A, r, l], mat[2] ?? p.trim, Z)
    } else t.face([a, A, F, f], mat[1], Z)
    a = A
    d = D
    e = E
    f = F
  }
  t.face([a, d, e, f], mat[1], X)
  return stations
}

// Full height changes of section, e.g. intake hoppers, kilns and
// buttresses. Each face is planar even where both offsets change.
export function battered(
  b: Site,
  m: Coating[],
  row: [y: number, l: number, r: number, a: number, c: number][],
) {
  const ring = ([y, l, r, a, c]: number[]): Strip => [
    [l, y, c],
    [r, y, c],
    [r, y, a],
    [l, y, a],
  ]
  const outward = [Z, X, back, left]
  let lower = ring(row[0])
  if (row[0][0] > 0) b.t.face(lower, b.p.dark, down)
  for (let i = 1; i < row.length; i++) {
    const head = ring(row[i])
    for (let j = 0; j < 4; j++) {
      const q = (j + 1) % 4
      b.t.face([head[j], head[q], lower[q], lower[j]], m[(i - 1) % m.length], outward[j])
    }
    lower = head
  }
  skylight(b, [lower[3], lower[2], lower[1], lower[0]], m[m.length - 1])
}

// Recessed unitised curtain walls attached on any vertical face. Width
// and bay pitch are measured in metres, independent of the site footprint.
export function ribbon(b: Site, id: number, from: V, to: V, h: number, depth: number, pitch = 14) {
  const { t, p, g, mid, fine } = b
  if (!mid) return
  const v = sub(to, from),
    n = unit(cross(v, Y)),
    out = mul(n, depth),
    into = mul(n, -0.17)
  const at = (r: number, y: number, d: V): V => add(add(mix(from, to, r), [0, y, 0]), d)
  const l = at(0, 0, out),
    r = at(1, 0, out),
    u = at(0, h, out),
    w = at(1, h, out)
  t.face([l, r, at(1, 0, into), at(0, 0, into)], p.dark, down)
  t.face([u, w, at(1, h, into), at(0, h, into)], b.zinc, Y)
  t.face([l, u, at(0, h, into), at(0, 0, into)], p.frame, mul(v, -1))
  t.face([r, w, at(1, h, into), at(1, 0, into)], p.frame, v)
  const count = Math.max(1, Math.round(Math.hypot(...v) / pitch))
  const sill = mul(n, depth * 0.58),
    dy = Math.min(0.46, h * 0.16)
  for (const y of [0, h]) {
    const k = y ? h - dy : dy
    t.face([at(0, y, out), at(1, y, out), at(1, k, sill), at(0, k, sill)], y ? p.frame : b.zinc, n)
  }
  for (let i = 0; i < count; i++) {
    const a = i / count,
      d = (i + 1) / count
    g.sheet(
      id,
      0xe7eaee,
      [at(a, h - dy, sill), at(d, h - dy, sill), at(d, dy, sill), at(a, dy, sill)],
      n,
    )
    if (fine) {
      const post = mul(n, depth * 0.48)
      t.beam(p.frame, at(a, 0.08, post), at(a, h - 0.08, post), depth * 1.1, 0.27)
    }
  }
}
