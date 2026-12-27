// Street-scale supports and utility fixtures. Small CityKit instruments
// keep their original mounting plane when moved onto a worktop.
import type { PortTheme } from '../../berths/reserve'
import { type Works, tile } from '../../port/kit'
import { metal, formedTube } from '../../port/metalwork'
import { type Coating, type V, add, Y } from '../../vessel/geometry'
import { stock, sweep } from '../terminal/profiles'
import type { Piece } from '../fittings'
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

// A matched pole pair supports its own conductors. No wires leave the
// measured service volume, even on the shortest loading frontage.
function substation(g: Works, theme: PortTheme, fine: boolean) {
  const { t, p, box } = setup(g, theme)
  for (const s of hands) {
    const x = 4.83 * s
    t.pipe(iron, [x, 0.033, -0.116], [x, 6.37, -0.116], 0.129, fine ? 12 : 6, 0.091)
    box(p.frame, x, 0.391, -0.116, 0.41, 0.782, 0.409, 0.055)
    box(p.trim, x, 0.734, -0.116, 0.453, 0.136, 0.453)
    box(iron, x, 6.14, -0.116, 0.228, 0.133, 1.256)
    for (const j of [-1, 0, 1]) {
      const z = -0.116 + j * 0.473
      t.pipe(p.flank, [x, 6.19, z], [x, 6.495, z], 0.071, fine ? 9 : 5)
      if (fine)
        for (const y of [6.258, 6.338, 6.428]) t.pipe(p.shell, [x, y, z], [x, y + 0.04, z], 0.104, 9)
    }
    if (fine) {
      t.beam(zinc, [x, 5.58, -0.168], [x, 6.101, -0.677], 0.049, 0.061)
      t.beam(zinc, [x, 5.58, -0.066], [x, 6.101, 0.453], 0.049, 0.061)
      for (const y of [2.56, 3.172, 4.082, 4.976])
        t.pipe(zinc, [x, y, -0.116], [x, y + 0.052, -0.116], 0.133, 9)
    }
  }
  for (const j of [-1, 0, 1]) {
    const at = (v: number): V => [
      4.83 * v,
      6.474 - (0.947 + 0.133 * j) * (1 - v * v),
      -0.116 + j * 0.473,
    ]
    const n = fine ? 16 : 6
    const section = Array.from({ length: n + 1 }, (_, i) => {
      const centre = at((2 * i) / n - 1)
      return Array.from({ length: fine ? 7 : 4 }, (_, k) => {
        const a = (k * Math.PI * 2) / (fine ? 7 : 4)
        return add(centre, [0, 0.019 * Math.sin(a), 0.019 * Math.cos(a)])
      })
    })
    sweep(g, section, [dark], zinc)
  }
  box(p.dark, -3.36, 0.129, 0.009, 2.311, 0.258, 1.418)
  box(p.frame, -3.36, 1.078, 0.011, 2.246, 1.768, 1.23, 0.091)
  box(p.trim, -3.36, 1.97, 0.011, 2.358, 0.144, 1.34, 0.042)
  for (const s of hands) {
    const x = -3.36 + s * 0.531
    box(p.flank, x, 1.074, 0.653, 1.016, 1.467, 0.092, 0.029)
    box(iron, x, 1.411, 0.719, 0.638, 0.32, 0.051)
    box(warm, x, 1.418, 0.749, 0.474, 0.048, 0.021)
    if (fine) {
      for (let i = 0; i < 8; i++) box(dark, x, 0.522 + 0.051 * i, 0.702, 0.633, 0.027, 0.016)
      box(zinc, x - s * 0.377, 1.218, 0.723, 0.061, 0.243, 0.083, 0.017)
    }
  }
  box(iron, -4.756, 3.546, -0.103, 1.036, 0.115, 1.052)
  for (const j of [-1, 1]) {
    const z = -0.126 + j * 0.237
    t.pipe(p.rib, [-4.486, 3.579, z], [-4.486, 4.607, z], 0.203, fine ? 14 : 7)
    t.pipe(zinc, [-4.486, 4.586, z], [-4.486, 4.79, z], 0.106, fine ? 12 : 6)
    formedTube(
      t,
      dark,
      [
        [-4.486, 4.732, z],
        [-4.486, 5.12, z],
        [-4.742, 5.12, z],
        [-4.742, 6.183, z],
      ],
      0.033,
      0.112,
      6,
    )
    if (fine)
      for (let i = 0; i < 7; i++)
        t.pipe(iron, [-4.486, 3.629 + i * 0.139, z], [-4.486, 3.677 + i * 0.139, z], 0.221, 12)
  }
  formedTube(
    t,
    dark,
    [
      [-4.472, 3.59, -0.118],
      [-4.472, 2.849, -0.118],
      [-3.861, 2.849, -0.118],
      [-3.861, 1.944, -0.118],
    ],
    0.063,
    0.157,
    7,
  )
  if (fine) g.roof(tile.checker, -3.331, 2.047, 0.311, 1.389, 0.224)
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

// A long stone seat joined to a raised street tree bed. Branch crowns
// bow toward the pavement. The skirt fits inside the furnishing strip.
function grove(g: Works, theme: PortTheme, fine: boolean, variant: number) {
  const { t, p, box } = setup(g, theme)
  const dry = theme === 'badlands',
    snow = theme === 'ice'
  const twig = metal.grit(0x655140),
    leaf = metal.grit(dry ? 0x8d864e : snow ? 0x506e65 : 0x407245)
  const darkLeaf = metal.grit(dry ? 0x565a39 : snow ? 0x344f47 : 0x2a5331)
  const tips = metal.grit(dry ? 0xb4a666 : snow ? 0xb0bfad : variant ? 0xaa8031 : 0x78a64e)
  box(iron, 0, 0.109, 0, 4.32, 0.218, 1.334, 0.031)
  box(p.rib, -0.874, 0.319, -0.044, 2.627, 0.449, 1.287, 0.088)
  box(dark, -0.899, 0.543, -0.05, 2.436, 0.078, 1.128)
  box(p.frame, 1.241, 0.353, 0, 1.976, 0.216, 1.124)
  for (let j = 0; j < 5; j++) box(twig, 1.294, 0.467, 0.417 - j * 0.199, 1.859, 0.049, 0.164)
  box(iron, 1.299, 0.731, -0.516, 1.794, 0.594, 0.106)
  box(warm, 1.291, 0.412, 0.546, 1.431, 0.027, 0.049)
  if (fine) {
    for (const q of hands) {
      const x = 1.294 + q * 0.867
      formedTube(
        t,
        zinc,
        [
          [x, 0.426, 0.363],
          [x, 0.681, 0.363],
          [x, 0.681, -0.372],
          [x, 0.456, -0.372],
        ],
        0.026,
        0.113,
        7,
      )
      box(twig, x, 0.681, -0.078, 0.084, 0.059, 0.457, 0.018)
    }
  }
  for (let j = 0; j < 3; j++) box(twig, 1.299, 0.639 + j * 0.144, -0.459, 1.813, 0.131, 0.071)
  const x = -0.81,
    z = -0.012
  t.pipe(twig, [x, 0.569, z], [x + 0.103, 2.093, z + 0.047], 0.134, fine ? 9 : 6, 0.094)
  const limbs = dry ? 6 : 8
  for (let i = 0; i < limbs; i++) {
    const a = i * 2.4 + variant * 1.837
    const b: V = [x + 0.103, 1.44 + 0.153 * i, z + 0.043]
    const end: V = [x + 0.13 + 0.651 * Math.cos(a), 2.53 + 0.179 * i, 0.367 * Math.sin(a)]
    const radius = 0.548 - 0.014 * i
    if (i > 4) t.pipe(twig, [x + 0.102, 1.44 + 0.153 * (i - 1), z + 0.047], b, 0.073, 5, 0.057)
    t.pipe(twig, b, end, 0.067, 6, 0.037)
    if (!fine) {
      t.loft(
        i % 3 === 0 ? tips : leaf,
        [
          [-radius, 0.164, 0.203, 0.095],
          [0, snow ? 0.51 : 0.371, 0.446, 0.22],
          [radius, 0.156, 0.158, 0.093],
        ],
        end,
      )
      continue
    }
    for (let j = 0; j < 7; j++) {
      const th = j * 2.399 + i
      const pivot = add(end, [0.227 * Math.cos(th), 0.148 * Math.cos(a + th), 0.152 * Math.sin(th)])
      t.pipe(twig, end, pivot, 0.03, 5, 0.011)
      for (let k = 0; k < 8; k++) {
        const q = k * 2.399 + j * 0.214
        const m = k === 1 ? tips : k % 2 ? leaf : darkLeaf
        const point = (s: number, h: number, r: number): V =>
          add(pivot, [r * Math.cos(q) - s * Math.sin(q), h, r * Math.sin(q) + s * Math.cos(q)])
        const rise = (dry ? 0.16 : snow ? -0.12 : 0.072) + 0.214 * Math.sin(th + q)
        const top = point(0, rise, 0.301)
        for (const s of hands) {
          const rim = point(s * 0.087, rise * 0.54 - 0.025, 0.148)
          const mid = point(0, rise * 0.55 + 0.086, 0.139)
          t.face([pivot, rim, mid], m, [Math.cos(q), 1, Math.sin(q)])
          t.face([top, rim, mid], m, [Math.cos(q), 0.46, Math.sin(q)])
          t.face([top, rim, pivot], darkLeaf, [0, -1, 0])
        }
      }
    }
  }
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
