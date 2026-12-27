import { type Coating, add, mul, sub, type V, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import {
  base,
  type Drawing,
  type Use,
  type Section,
  roof,
  mix,
  lift,
  metre,
  down,
  light,
} from './drawing'
import { elevation } from './elevation'

const trunk = metal.grit(0x574536)
const dark = metal.grit(0x2d5143)
const sun = metal.grit(0x738b53)

// A roof orchard is seen against its own substrate. Each cluster grows
// clear of the roof slab but below the parapet height in the survey.
function orchard(d: Drawing, at: V, h: number, seed: number) {
  const { t, leaf, dry, ice } = d
  const r = Math.min(1.66, h * (dry ? 0.72 : 0.48))
  const top = lift(at, h),
    joint = lift(at, h * 0.37)
  if (d.fine) t.pipe(trunk, lift(at, -0.13), joint, 0.152, 5, 0.096)
  const n = d.fine ? 7 : 5
  const ring = Array.from({ length: n }, (_, j): V => {
    const a = (j * 2 * Math.PI) / n + seed
    const w = r * (1 + 0.21 * Math.sin(5.37 * j + seed))
    return add(at, [Math.cos(a) * w, h * (0.43 + 0.17 * Math.sin(a * 3)), Math.sin(a) * w])
  })
  for (let i = 0; i < n; i++) {
    const a = ring[i],
      b = ring[(i + 1) % n]
    const out = sub(mix(a, b, 0.5), joint)
    t.face([a, b, top], i % 3 ? leaf : ice ? dark : sun, out)
    t.face([b, a, lift(at, d.fine ? h * 0.26 : -0.06)], dark, out)
  }
}

type Fold = [edge: number, rise: number, skin: Coating]
function section(d: Drawing, use: Use): Fold[] {
  const { shell, p, accent, rib, edge, shade, leaf, ice, dry, deck } = d
  // These roofs close an occupied wing. Use backed solar glazing in
  // the roof batch. Only see-through panes have their own optical draw.
  const glass = ice ? p.glass : metal.glass(dry ? 0x36525e : 0x356568)
  if (use === 'park' && !ice)
    return [
      [0, 0.9, edge],
      [0.068, 1, shell],
      [0.096, 0.18, shade],
      [0.248, 0.18, leaf],
      [0.466, 0.18, deck],
      [0.689, 0.18, leaf],
      [0.916, 0.18, deck],
      [0.94, 0.81, rib],
      [1, 0.7, accent],
    ]
  if (use === 'pier')
    return [
      [0, 1, accent],
      [0.091, 1, shell],
      [0.117, 0.32, p.dark],
      [0.521, 0.32, shade],
      [0.571, 0.69, rib],
      [0.88, 0.69, p.flank],
      [0.922, 0.92, shade],
      [1, 0.92, shell],
    ]
  if (ice)
    return [
      [0, 0.32, edge],
      [0.17, 0.32, p.rib],
      [0.21, 0.46, accent],
      [0.35, 0.95, glass],
      [0.371, 1, rib],
      [0.405, 1, p.shell],
      [0.68, 0.38, glass],
      [0.862, 0.31, p.shell],
      [0.899, 0.45, p.frame],
      [1, 0.45, rib],
    ]
  if (dry)
    return [
      [0, 0.79, edge],
      [0.105, 0.79, rib],
      [0.13, 0.35, shade],
      [0.406, 0.67, shell],
      [0.435, 0.23, glass],
      [0.74, 1, edge],
      [0.812, 0.19, glass],
      [0.925, 0.19, deck],
      [1, 0.52, accent],
    ]
  if (use === 'homes' || use === 'atelier')
    return [
      [0, 1, shell],
      [0.094, 1, rib],
      [0.116, 0.27, shade],
      [0.342, 0.27, deck],
      [0.429, 0.86, rib],
      [0.624, 0.86, glass],
      [0.71, 0.27, p.frame],
      [0.916, 0.27, deck],
      [0.94, 0.67, rib],
      [1, 0.67, shell],
    ]
  return [
    [0, 0.33, shell],
    [0.13, 0.33, edge],
    [0.33, 0.79, glass],
    [0.396, 0.88, accent],
    [0.644, 1, rib],
    [0.694, 0.92, shade],
    [0.913, 0.32, glass],
    [1, 0.24, shell],
  ]
}

const heightOf = ([, , , h, y = 0, , k = h]: Section) => Math.min(h, k) - y

/** Extrude an inhabited wing along its own succession of cross sections.
 * The line of a roof fold continues across the next bay, including a bend
 * or a change in pitch. Caps are only closed at the two actual ends. */
export function wing(d: Drawing, use: Use, rows: Section[]) {
  const { mid, fine, p, t, quad, ice, dry } = d
  const park = use === 'park',
    bridge = use === 'span' || use === 'vault'
  const folds = section(d, use)
  // Keep the signature broken ridge even in the survey-scale model.
  // The windward glass of a snow shed is steep. An open orchard uses
  // lower parapets, while a desert roof conceals a deep return air path.
  const main = rows.some((r) => r[3] === d.h)
  const headline = ice ? 16.7 : dry ? 12.9 : park ? 5.35 : 8.94
  const ordinary = ice ? 6.95 : dry ? 5.96 : 4.66
  const max = main ? headline : park ? 5.35 : bridge ? 3.29 : ordinary
  const spring = (r: Section) => Math.min(max, heightOf(r) * (main ? 0.394 : 0.236))
  const crest = ice ? 0.362 : dry ? 0.744 : park ? 0.154 : use === 'pier' ? 0.13 : 0.579
  const node = (r: Section, f: number, k = 0) => {
    const lower = mid ? 1 - k : main ? (f === 0 ? 1 - folds[0][1] : 1 - folds[folds.length - 1][1]) : 0
    return lift(roof(r, f), -spring(r) * lower)
  }
  const front = (i: number) => base(rows[i], 0)
  const back = (i: number) => base(rows[i], 1)
  const panels = rows.length - 1
  for (let i = 0; i < panels; i++) {
    const r = rows[i],
      s = rows[i + 1]
    const a = front(i),
      b = front(i + 1),
      c = back(i + 1),
      e = back(i)
    const A = node(r, 0),
      B = node(s, 0),
      C = node(s, 1),
      E = node(r, 1)
    elevation(d, use, a, b, B, A, mix(e, c, 0.5), i)
    elevation(d, use, c, e, E, C, mix(a, b, 0.5), i + panels)
    if (a[1] > 0 || b[1] > 0) quad(d.shade, a, b, c, e, down)
    if (!mid) {
      if (main) {
        const l = roof(r, crest),
          v = roof(s, crest)
        quad(park && !ice ? d.leaf : dry ? d.edge : d.shell, A, B, v, l, Y)
        quad(ice ? p.glass : d.accent, l, v, C, E, Y)
      } else
        quad(
          park && !ice ? d.leaf : bridge ? d.accent : use === 'atrium' ? p.flank : d.edge,
          A,
          B,
          C,
          E,
          Y,
        )
      continue
    }
    const at = (q: number, f: number, k: number) => mix(node(r, f, k), node(s, f, k), q)
    for (let j = 1; j < folds.length; j++) {
      const [l, h] = folds[j - 1],
        [v, w, m] = folds[j]
      quad(m, node(r, l, h), node(s, l, h), node(s, v, w), node(r, v, w), Y)
    }
    for (const [f, h, m] of [folds[0], folds[folds.length - 1]]) {
      const out = sub(mix(base(r, f), base(s, f), 0.5), mix(base(r, 1 - f), base(s, 1 - f), 0.5))
      const l = node(r, f),
        v = node(s, f),
        top = node(s, f, h),
        end = node(r, f, h)
      quad(park ? d.accent : m, l, v, top, end, out)
      if (fine && h > 0.47 && metre(l, v) > 6) {
        const x = mix(l, end, 0.44),
          z = mix(v, top, 0.44)
        t.beam(d.rib, mix(x, z, 0.036), mix(x, z, 0.964), 0.124, 0.125)
      }
    }
    const width = Math.min(metre(a, b), metre(c, e))
    const depth = Math.min(metre(a, e), metre(b, c))
    if (park && !ice && depth > 7 && width > 5) {
      const n = Math.min(fine ? 13 : 5, Math.max(2, Math.floor(width / 4.1)))
      for (let j = 0; j < n; j++) {
        const q = (j + 0.5) / n,
          f = j % 3 ? 0.56 : 0.181
        const step = spring(r) * (1 - q) + spring(s) * q
        const height = step * (0.48 + 0.21 * Math.sin(j + 1.3 * i))
        // A curving ramp is made of two planar triangles, not a bilinear
        // patch. Plant on the same diagonal that carries the roof surface.
        const l = f < 0.3 ? 0.096 : 0.466,
          v = f < 0.3 ? 0.248 : 0.689,
          u = (f - l) / (v - l)
        const a = node(r, l, 0.18),
          b = node(s, l, 0.18),
          c = node(s, v, 0.18),
          e = node(r, v, 0.18)
        const root = add(
          add(mul(a, 1 - Math.max(q, u)), mul(c, Math.min(q, u))),
          mul(q >= u ? b : e, Math.abs(q - u)),
        )
        orchard(d, root, height, i + j * 1.72)
      }
    } else if (width > 3 && depth > 4) {
      // Snow guards on cold roofs, north light and opaque photovoltaic
      // faces on desert sheds. The crest of a rib stays below the survey.
      const n = Math.min(fine ? 12 : 4, Math.max(1, Math.ceil(width / (fine ? 5.8 : 17))))
      for (let k = 0; k < n; k++) {
        const q = (k + 0.56) / n,
          w = Math.min(0.04 / n, (ice ? 0.318 : 0.163) / width)
        for (let j = 1; j < folds.length; j++) {
          const [l, h] = folds[j - 1],
            [v, y, m] = folds[j]
          if (v - l < 0.095 || h === 1 || y === 1 || (!fine && m[2] !== 71 && m[2] !== 75)) continue
          const rise = 0.043
          // A standing seam returns into the weather skin on both sides.
          for (const z of [q - w, q + w]) {
            const m = z < q ? p.frame : ice ? p.shell : dry ? p.dark : d.rib
            quad(m, at(z, l, h - 0.005), at(z, v, y - 0.005), at(q, v, y + rise), at(q, l, h + rise), Y)
          }
        }
      }
    }
    if (a[1] > 6 && b[1] > 6 && width > 6 && depth > 4) {
      // Tension flanges and warm ceiling slots beneath suspended floors.
      const count = Math.min(fine ? 8 : 3, Math.max(1, Math.ceil(width / (fine ? 5 : 20))))
      for (let k = 0; k < count; k++) {
        const q = (k + 0.5) / count
        const start = mix(a, b, q),
          end = mix(e, c, q)
        const l = mix(start, end, 0.054),
          r = mix(start, end, 0.946)
        t.beam(d.rib, l, r, 0.526, 0.86)
        if (fine)
          t.beam(light, lift(mix(l, r, 0.106), -0.274), lift(mix(l, r, 0.873), -0.274), 0.172, 0.056)
      }
    }
  }
  for (const i of [0, panels]) {
    const row = rows[i],
      near = rows[i ? i - 1 : i + 1]
    const a = front(i),
      b = back(i),
      c = node(row, 1),
      e = node(row, 0)
    const inside = base(near, 0.5),
      out = sub(mix(a, b, 0.5), inside)
    elevation(d, use, a, b, c, e, inside, i + 2 * panels, true)
    if (!mid) {
      if (main) t.face([e, c, roof(row, crest)], d.edge, out)
      continue
    }
    for (let j = 1; j < folds.length; j++) {
      const [l, h] = folds[j - 1],
        [v, w, m] = folds[j]
      quad(
        m[2] === 75 ? p.frame : d.edge,
        node(row, l),
        node(row, v),
        node(row, v, w),
        node(row, l, h),
        out,
      )
    }
  }
}
