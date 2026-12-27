import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { type Coating, Y } from '../../vessel/geometry'
import { type Vault, type Basis, signs, down, alloy, black } from '../vaults/station'
import { casing } from '../bearing/frame'

// Main elevations of the stepped rooms. Keep the cladding and glass on
// different faces of the mesh, including in the middle-distance drawing.
const panes = [tile.windows, tile.transit, tile.offices, tile.shutter, tile.vent]
const mullions = [6.8, 10.6, 8.1, 13.1, 7.8]
const signsAt = [label.lift, label.transit, label.stairs, label.cargo, label.regulator]
const spacing = [22, 29, 34, 22, 19]

function recess(
  b: Vault,
  f: Basis,
  a: number,
  c: number,
  y: number,
  h: number,
  z: number,
  depth: number,
  m: Coating,
) {
  const { t } = b
  const { at, opposite, right } = f
  const back = z - depth
  for (const [x, n] of [
    [a, right],
    [c, opposite],
  ] as const)
    t.face([at(x, y, z), at(x, y + h, z), at(x, y + h, back), at(x, y, back)], m, n)
  for (const [q, n] of [
    [y, Y],
    [y + h, down],
  ] as const)
    t.face([at(a, q, z), at(c, q, z), at(c, q, back), at(a, q, back)], m, n)
}

function glazing(
  b: Vault,
  f: Basis,
  left: number,
  right: number,
  low: number,
  high: number,
  z: number,
  role: number,
) {
  const { p, g, t, fine } = b
  const { normal, plate, box } = f
  const span = right - left,
    x = (left + right) * 0.5
  const margin = fine ? 0.92 : 1.02
  const panel = span - margin * 2
  const r = role === 3 ? 0.77 : role === 4 ? 0.54 : 1.43
  const m = role === 0 ? b.stone : role === 1 ? p.flank : role === 2 ? p.frame : b.ash
  const base = low + 0.81,
    top = high - 1.05
  const h = top - base
  t.face(plate(x, low + 0.405, z, span, 0.81), m, normal)
  t.face(plate(x, high - 0.525, z, span, 1.05), m, normal)
  for (const s of signs)
    t.face(plate(x + s * (panel + margin) * 0.5, (base + top) * 0.5, z, margin, h), m, normal)
  recess(b, f, left + margin, right - margin, base, h, z, r, b.iron)

  const n = Math.max(1, Math.ceil(panel / spacing[role]))
  const step = panel / n
  const floors =
    role === 2 ? Math.max(1, Math.round(h / 31)) : role === 0 ? Math.max(1, Math.round(h / 14)) : 1
  const id = role === 2 && h < 14 ? tile.ribbon : panes[role]
  for (let j = 0; j < n; j++) {
    const u = left + margin + (j + 0.5) * step
    for (let k = 0; k < floors; k++) {
      g.sheet(id, 0xd7e0d9, plate(u, base + ((k + 0.5) * h) / floors, z - r, step, h / floors), normal)
    }
    if (j && fine) box(m, u - step * 0.5, (base + top) * 0.5, z - 0.36, 0.467, h + 0.27, 2.75)
  }
  if (!fine) return
  // Wide shadow at the outer reveal. The lintel returns into the cast
  // cheeks, with a local pool of warm light over the access end only.
  box(p.frame, x, top - 0.11, z - 0.27, panel + 0.71, 0.69, 2.33)
  box(alloy, x, base + 0.17, z - 0.31, panel + 0.26, 0.39, 2.46)
  box(p.rib, x, base + 0.29, z + 0.91, panel + 0.56, 0.18, 0.29)
  const lamps = role < 2 ? b.warm : b.cool
  const bars = Math.max(1, Math.floor(panel / mullions[role]))
  for (let j = 1; j < bars; j++) {
    const u = left + margin + (j * panel) / bars
    box(p.frame, u, (base + top) * 0.5, z - 0.63, 0.26, h, 1.77)
    if (role !== 4) box(alloy, u, (base + top) * 0.5, z + 0.197, 0.154, h - 0.43, 0.321)
  }
  const w = Math.min(panel * 0.66, 17.73)
  box(lamps, x + (panel - w) * 0.29, top - 0.481, z + 0.65, w, 0.145, 0.282)
  if (role === 4) {
    for (let y = base + 0.76; y < top - 0.76; y += 1.64)
      box(p.rib, x, y, z - 0.137, panel, 0.203, 0.864)
  } else if (role === 0 || role === 2) {
    const count = Math.round(h / 4.13)
    for (let j = 1; j < count; j++) box(p.frame, x, base + (j * h) / count, z - 0.83, panel, 0.31, 1.42)
  }
}

export function room(
  b: Vault,
  f: Basis,
  l: number,
  r: number,
  lo: number,
  hi: number,
  back: number,
  out: number,
  role: number,
) {
  const { p, ice, dry } = b
  const thick = out - back
  const cut = Math.min(2.21, thick * 0.15, (r - l) * 0.071)
  const trim = role === 0 ? b.blue : role === 1 ? p.trim : role === 3 ? b.red : b.ash
  const fascia = role === 3 ? p.flank : role === 2 ? p.frame : ice ? p.rib : b.stone
  const apron = Math.min(2.42, thick * 0.19),
    rake = Math.min((r - l) * 0.09, 3.29)
  casing(
    b,
    f,
    back,
    [
      [lo - 3.38, l + rake, r - rake * 0.51, out - apron, cut * 0.63],
      [lo, l, r, out, cut],
      [hi, l, r, out, cut],
      [hi + 1.53, l + rake * 0.19, r - rake * 0.72, out - apron * 0.65, cut * 0.81],
    ],
    [trim, fascia, p.frame],
  )
  const width = r - l
  glazing(b, f, l + (b.fine ? cut : 0), r - (b.fine ? cut : 0), lo, hi, out, role)
  if (!b.fine) return
  const over = ice ? 1.18 : dry ? 2.43 : 1.72
  f.box(fascia, (l + r) * 0.5, hi - 0.514, out + over * 0.34, width - 2 * cut, 0.667, over + 0.55)
  if (dry) {
    const ledge = lo > -18
    for (const u of [l + cut + 1.42, r - cut - 1.42])
      f.box(
        p.flank,
        u,
        (lo + hi) * 0.5,
        out + (ledge ? 0.14 : 0.69),
        0.426,
        hi - lo,
        ledge ? 0.97 : 2.61,
      )
  }
}

// Segmented edges let the approach enter a lit vestibule instead of a
// guardrail. The end of the walk always reaches the corresponding bank.
export function landing(b: Vault, f: Basis, x: number, y: number, z: number, role: number) {
  const { t, p, g } = b
  const { at, box, plate, normal, right } = f
  const m = role === 3 ? b.red : role === 1 ? p.trim : b.blue
  box(p.frame, x, y + 2.66, z - 0.84, 7.13, 5.39, 3.42)
  box(m, x, y + 4.71, z + 0.68, 7.61, 1.376, 1.3)
  if (!b.fine) return
  g.sheet(
    role === 3 ? tile.shutter : tile.door,
    0xdfdfd8,
    plate(x, y + 2, z + 0.918, role === 3 ? 5.31 : 3.75, 3.82),
    normal,
  )
  legend(t, signsAt[role], at(x, y + 4.69, z + 1.355), 4.11, 1.03, 0.4, right)
  for (const s of signs) {
    box(black, x + s * 3.252, y + 2.27, z + 0.859, 0.462, 4.61, 0.521)
    box(b.cool, x + s * 3.252, y + 2.26, z + 1.143, 0.101, 3.67, 0.119)
  }
  box(p.flank, x, y + 5.482, z + 1.31, 7.96, 0.389, 3.08, 0.073)
  box(b.warm, x, y + 5.278, z + 2.461, 6.02, 0.079, 0.192)
}
