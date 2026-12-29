// Street-scale supports and utility fixtures. Small CityKit instruments
// keep their original mounting plane when moved onto a worktop.
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal, formedTube } from '../../port/metalwork'
import { type Coating, type V, add, Y } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import type { Piece } from '../fittings'
import { outline } from '../../citykit/finishing/outline.ts'
import { finishedWorks } from '../../citykit/surface.ts'
import { feeder } from '../../citykit/streetside/feeder.ts'
import { promenadeTree } from '../../citykit/arboretum/index.ts'
const dark = metal.elastic(0x1e2829)
const zinc = metal.turned(0x959fa0)
const warm = metal.optic(0xf4bb6c)
const rust = metal.enamel(0xa94c32)
const cream = metal.ceramic(0xf2e6c5)
const hands = [-1, 1]

function setup(g: Works, theme: PortTheme) {
  const t = g.g,
    p = stock[theme]
  const box = (m: Coating, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) =>
    t.box(m, [x, y, z], [w, h, d], r)
  return { p, t, box }
}

// Litter stays in the catch basin between the loading end and the
// sweep rail. Bent slips of paper catch light on a folded corner.
function refuse(g: Works, theme: PortTheme, fine: boolean, street: boolean) {
  const { t, p, box } = setup(g, theme)
  const d = street ? 0.388 : 0.271
  const w = street ? 0.594 : 0.448
  for (const s of hands) {
    const x = s * (w * 0.5 + 0.027),
      m = s === 1 ? p.trim : p.flank
    t.loft(
      p.frame,
      [
        [-w / 2, 0.405, d - 0.04, 0.051, 0.449],
        [w / 2, 0.405, d - 0.04, 0.051, 0.449],
      ],
      [x, 0, 0],
    )
    box(dark, x, 0.061, 0, w - 0.091, 0.122, d * 1.57)
    box(m, x, 0.893, 0, w + 0.028, 0.159, 2 * d, 0.038)
    box(dark, x, 0.822, d - 0.004, w * 0.712, 0.123, 0.035)
    box(s === 1 ? cream : warm, x, 0.662, d - 0.038, w * 0.55, 0.038, 0.022)
    if (!fine) continue
    box(p.dark, x, 0.443, d - 0.035, w - 0.09, 0.467, 0.017, 0.007)
    box(m, x, 0.466, d - 0.026, w - 0.13, 0.384, 0.023, 0.009)
    box(zinc, x, 0.588, d - 0.009, w * 0.32, 0.036, 0.024)
    // The raised return symbol follows the outer lip of the hopper.
    for (let i = 0; i < 3; i++) {
      const q = (2 * Math.PI * i) / 3 + 0.53
      const point = (a: number, k: number): V => [
        x + k * Math.cos(a),
        0.453 + k * Math.sin(a),
        d - 0.009,
      ]
      t.beam(cream, point(q, 0.087), point(q + 1.447, 0.087), 0.015, 0.014)
      t.face(
        [point(q + 1.26, 0.056), point(q + 1.26, 0.111), point(q + 1.829, 0.088)],
        cream,
        [0, 0, 1],
      )
    }
    for (let i = -2; i <= 2; i++) box(dark, x + 0.046 * i, 0.329, d - 0.008, 0.024, 0.031, 0.019)
    formedTube(
      t,
      zinc,
      [
        [x - 0.154, 0.957, 0],
        [x - 0.154, 1.049, 0],
        [x + 0.154, 1.049, 0],
        [x + 0.154, 0.957, 0],
      ],
      0.016,
      0.057,
      6,
    )
    for (const a of hands)
      t.pipe(
        dark,
        [x + a * (w * 0.5 - 0.089), 0.134, -d + 0.042],
        [x + a * (w * 0.5 - 0.089), 0.134, d - 0.046],
        0.024,
        6,
      )
  }
  if (!street) return
  const x = 0.85
  box(p.dark, x, 0.031, 0.012, 0.392, 0.062, 0.739)
  box(iron, x, 0.071, -0.333, 0.374, 0.083, 0.047)
  for (let i = 0; i < 3; i++) {
    const k = -0.134 + i * 0.121,
      m = i === 0 ? cream : i === 1 ? p.rib : rust
    const a: V = [x - 0.106, 0.063, k - 0.047],
      b: V = [x + 0.094, 0.067, k - 0.02]
    const f: V = [x + 0.034, 0.091, k + 0.053],
      j: V = [x - 0.11, 0.066, k + 0.031]
    t.face([a, b, f], m, Y)
    t.face([a, f, j], m, Y)
    t.face([b, f, [x + 0.115, 0.066, k + 0.069]], p.shell, Y)
  }
  if (!fine) return
  // A folded receipt caught against the tray, clear of the feet
  // on the customer side of the bin.
  const a: V = [x - 0.212, 0.001, 0.326],
    b: V = [x - 0.312, 0.003, 0.39],
    h: V = [x - 0.273, 0.035, 0.338]
  t.face([a, b, h], cream, Y)
  t.face([b, h, [x - 0.406, 0.001, 0.312]], p.rib, Y)
  t.pipe(cream, [x - 0.045, 0.098, 0.203], [x + 0.093, 0.102, 0.222], 0.037, 9, 0.043)
  t.pipe(p.trim, [x + 0.085, 0.102, 0.221], [x + 0.107, 0.102, 0.224], 0.044, 9)
}
const iron = metal.carbon(0x454d50)

// The resistance cans, entry bushings and the cabinet share the
// same seats in the resident supply profile and both working parts.
function substation(g: Works, theme: PortTheme, fine: boolean) {
  const bed = outline(finishedWorks(g, theme, 'street-supply'), theme, stock[theme])
  feeder(bed, fine ? 2 : 1)
}

function counter(g: Works, theme: PortTheme, fine: boolean, item: Piece, service: boolean) {
  const { t, p, box } = setup(g, theme)
  const high = service ? 0.798 : 0.939
  const w = 1.833
  const depth = service ? 1.107 : 0.933
  for (const s of hands) {
    const x = s * 0.645
    box(iron, x, high * 0.5, 0, 0.101, high, 0.406)
    box(p.frame, x, 0.055, 0, 0.213, 0.11, 0.734)
    box(p.trim, x, high - 0.132, 0, 0.169, 0.19, 0.721)
  }
  box(iron, 0, 0.276, -0.086, 1.312, 0.088, 0.146)
  box(service ? p.dark : p.flank, 0, high - 0.046, 0, w, 0.092, depth, 0.031)
  box(warm, 0, high - 0.052, depth * 0.5 - 0.002, 1.512, 0.017, 0.009)
  if (service) {
    box(p.frame, 0, 0.503, 0, 1.278, 0.577, 0.727)
    for (const q of hands) {
      box(p.flank, 0.296 * q, 0.521, 0.361, 0.567, 0.403, 0.058)
      box(zinc, 0.108 * q, 0.569, 0.406, 0.053, 0.12, 0.054)
    }
  }
  const at = t.pos.length,
    lamps = g.lamps.length,
    faces = g.faces.length,
    rings = t.rounds.length
  item.build(g, fine)
  for (let i = at + 1; i < t.pos.length; i += 3) t.pos[i] += high
  for (let j = lamps; j < g.lamps.length; j++) g.lamps[j].at = add(g.lamps[j].at, [0, high, 0])
  for (let j = rings; j < t.rounds.length; j++) t.rounds[j].at = add(t.rounds[j].at, [0, high, 0])
  for (let j = faces; j < g.faces.length; j++)
    g.faces[j].p = g.faces[j].p.map((q) => add(q, [0, high, 0]))
}

// Both the permanent street silhouette and the inspection piece are
// cut from the same measured planting bed and branch drawing.
function grove(g: Works, theme: PortTheme, fine: boolean, variant: number) {
  const bed = outline(finishedWorks(g, theme, 'shade bench ' + variant), theme, stock[theme])
  promenadeTree(bed, variant, fine ? 2 : 1)
}

export function additions(theme: PortTheme, entries: Map<string, Piece>) {
  const stock: Piece[] = []
  function make(
    id: string,
    w: number,
    d: number,
    h: number,
    clear: number[],
    radius: number,
    build: Piece['build'],
  ) {
    const p = { id, width: w, depth: d, height: h, clear, radius, build, floor: true }
    stock.push(p)
    entries.set(id, p)
  }
  make('litter bin', 1.02, 0.652, 1.09, [0.176, 0.087, 0.751, 0.33], 91, (g, f) =>
    refuse(g, theme, f, false),
  )
  make('return bin', 2.121, 0.813, 1.09, [0.181, 0.175, 0.819, 0.36], 108, (g, f) =>
    refuse(g, theme, f, true),
  )
  make('transformer pair', 10.608, 1.58, 6.62, [0.431, 0.31, 1.141, 0.68], 235, (g, f) =>
    substation(g, theme, f),
  )
  for (const i of [0, 1])
    make('shade bench ' + i, 4.57, 1.84, 4.636, [0.22, 0.191, 0.978, 0.85], 192, (g, f) =>
      grove(g, theme, f, i),
    )
  for (const item of [...entries.values()]) {
    const service =
      /kiosk-(brass-change|indent-press|tag-spindle)|shop-foundry-(trial-lenses|toric-lap|soap-cutter|assay-balance|tracking-rig)|life-foundry-(wage-tin|rent-reckoner|ledger-lamp)|daily-life-(maintenance-binders|traffic-receiver|field-folio|tool-cell-cradle|dispatch-capsule)/.test(
        item.id,
      )
    const lunch =
      /daily-life-(shift-supper|daybread-basket|broth-bail|shift-flask|spice-carrier|coffee-cup-press)|life-foundry-(hotplate|water-pot|pickle-press|peg-tray)/.test(
        item.id,
      )
    if (!service && !lunch) continue
    const h = service ? 0.798 : 0.939
    make(
      (service ? 'counter ' : 'cafe ') + item.id,
      1.875,
      service ? 1.114 : 0.94,
      h + item.height + 0.02,
      [0.359, 0.328, 1.099, 0.322],
      89,
      (g, f) => counter(g, theme, f, item, service),
    )
  }
  return stock
}
