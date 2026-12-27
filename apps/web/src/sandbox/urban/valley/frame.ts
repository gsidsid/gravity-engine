import { daylight, skylight } from './daylight'
import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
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

// Wall-mounted works. The shell closes the back. Four returns fold around a
// single aperture so that nothing draws across the opening or its shadow.
// Endpoints lie on the host wall, looking from the yard or opposing track.
export function serviceBay(
  b: Site,
  job: 'filter' | 'assay' | 'rigging' | 'relay' | 'signal',
  from: V,
  to: V,
  h: number,
  depth: number,
) {
  const { t, g, p, fine, ice, dry } = b
  if (!b.mid) return
  const run = sub(to, from), width = Math.hypot(...run)
  const right = unit(run), n = cross(right, Y)
  const at = (x: number, y: number, d: number): V =>
    add(add(from, mul(right, x)), add(mul(n, d), [0, y, 0]))
  const panel = (a: number, c: number, low: number, high: number, d: number): Strip =>
    [at(a, high, d), at(c, high, d), at(c, low, d), at(a, low, d)]
  const edges = [Y, right, down, mul(right, -1)]
  function fold(a: Strip, c: Strip, m: Coating, side: number, omit = -1) {
    for (let i = 0; i < 4; i++) {
      if (i === omit) continue
      const j = (i + 1) & 3
      t.face([a[i], a[j], c[j], c[i]], m, side ? mul(edges[i], side) : n)
    }
  }
  const signal = job === 'signal', assay = job === 'assay'
  const lip = fine ? 0.096 : 0
  const l = ice ? 0.57 : 0.371, r = width - l
  const low = signal ? 1.473 : assay ? 1.29 : ice ? 0.788 : 0.437
  const high = h - (signal ? 2.384 : assay ? 1.88 : dry ? 0.942 : 0.651)
  const k = depth * (ice ? 0.518 : dry ? 0.228 : 0.354)
  const rim = panel(0, width, 0, h, depth - lip)
  const edge = panel(lip, width - lip, lip, h - lip, depth)
  const mouth = panel(l, r, low, high, depth)
  fold(panel(0, width, 0, h, 0), rim, p.frame, 1)
  if (fine) fold(rim, edge, b.zinc, 0)
  const stock = assay ? b.brick : ice ? p.shell : b.retaining
  fold(edge, mouth, stock, 0, fine ? (dry ? 0 : 2) : -1)
  fold(mouth, panel(l, r, low, high, k), p.dark, -1)
  const skin = (id: number, tint: number, a: number, c: number) =>
    g.sheet(id, tint, panel(a, c, low, high, k), n)
  // Standing ribs return to the backing on both sides. The sill and
  // soffit already close their ends. Keep the two end jambs unobstructed.
  function mullion(a: number, c: number, m: Coating, d: number) {
    t.face(panel(a, c, low, high, d), m, n)
    for (const x of [a, c])
      t.face(
        [at(x, low, k), at(x, high, k), at(x, high, d), at(x, low, d)],
        p.frame, x === a ? edges[3] : right,
      )
  }
  if (job === 'filter' || job === 'relay') {
    // Intake screens slide up independently. Each relay bank has two
    // louvred returns flanking a central set of draw-out switchgear.
    const bank = job === 'relay', count = bank ? 3 : dry ? 5 : ice ? 2 : 3
    const gap = ice ? 0.418 : 0.213, pitch = (r - l + gap) / count
    for (let i = 0; i < count; i++) {
      const a = l + pitch * i, c = a + pitch - gap
      const switches = bank && i === 1
      skin(switches ? tile.equipment : dry ? tile.grating : tile.vent, 0xb4bfc4, a, c)
      if (i) mullion(a - gap, a, ice ? p.flank : b.zinc, depth * 0.834)
      if (!fine || switches) continue
      const blades = dry ? 5 : ice ? 2 : 3
      for (let j = 1; j <= blades; j++) {
        const y = low + (high - low) * j / (blades + 1), front = depth * 0.793
        const top = [at(a, y, k), at(c, y, k), at(c, y, front), at(a, y, front)]
        t.face(top, b.zinc, Y)
        t.face(panel(a, c, y - 0.091, y, front), p.rib, n)
        t.face([top[0], top[1], at(c, y - 0.091, front), at(a, y - 0.091, front)], p.dark, down)
      }
    }
  } else if (assay) {
    // Dark heat shield, split into replaceable refractory sections.
    // A narrow pyrometer slot lets the operator read the live furnace.
    const y = low + 0.931, pitch = (r - l) / 4
    for (let i = 0; i < 4; i++) {
      const a = l + pitch * i, c = a + pitch
      if (i === 0 || i === 3) skin(tile.armour, 0x9b8671, a, c)
      else {
        t.face(panel(a, c, low, y, k), p.rib, n)
        t.face(panel(a, c, y, y + 0.124, k), b.fire, n)
        t.face(panel(a, c, y + 0.124, high, k), p.frame, n)
      }
      if (i) mullion(a - 0.103, a + 0.103, b.rail, depth * 0.885)
    }
  } else {
    // The track inspector needs sight in both directions. At the slip,
    // only the test desk is glazed. The outer panels lock the tackle away.
    const wing = (r - l) * (signal ? 0.147 : 0.292)
    const a = l + wing, c = r - wing
    const finish = signal ? tile.vent : tile.armour
    skin(finish, 0x9da9aa, l, a)
    skin(tile.glazing, signal ? 0xe4d6b8 : 0xdce3cf, a, c)
    skin(finish, 0x8a979c, c, r)
    for (const x of [a, c]) mullion(x - 0.113, x + 0.113, b.brick, depth * 0.852)
    if (fine) mullion(width / 2 - 0.057, width / 2 + 0.057, p.rib, k + 0.164)
  }
  if (!fine) return
  // Replace the top or bottom rail with a perforated one. Keep the slots
  // behind the bevel, including the heating elements on the snow sill.
  const outer = dry ? h - lip : lip, inner = dry ? high : low
  const mid = (outer + inner) / 2, slot = dry ? 0.138 : ice ? 0.033 : 0.056
  t.face([at(lip, outer, depth), at(l, outer, depth), at(l, inner, depth)], stock, n)
  t.face([at(width - lip, outer, depth), at(r, outer, depth), at(r, inner, depth)], stock, n)
  t.face(panel(l, r, Math.min(outer, inner), mid - slot, depth), stock, n)
  t.face(panel(l, r, mid + slot, Math.max(outer, inner), depth), stock, n)
  const drains = dry ? 4 : 2, pitch = (r - l) / drains
  for (let i = 0; i < drains; i++) {
    const x = l + i * pitch, a = x + pitch * 0.179, c = x + pitch * 0.821
    const cut = (u: number, v: number, d: number) => panel(u, v, mid - slot, mid + slot, d)
    t.face(cut(x, a, depth), stock, n)
    t.face(cut(c, x + pitch, depth), stock, n)
    const back = cut(a, c, depth - (ice ? 0.036 : 0.092))
    fold(cut(a, c, depth), back, p.frame, -1)
    if (dry) g.sheet(tile.grating, 0xbb9475, back, n)
    else t.face(back, ice ? b.lamp : p.dark, n)
  }
}
