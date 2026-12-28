import type { PortTheme } from '../berths/reserve'
import { tile, type Works } from '../port/kit'
import { metal, formedTube } from '../port/metalwork'
import { legend, label } from '../port/legends'
import { type V, type Coating, type Axes, Y } from '../vessel/geometry'
import { polygon } from '../frontage/stock'
import { letters } from '../frontage/sign'
import { stock } from './terminal/profiles'

// One shaft per street, at the same offsets as the inhabited floors in
// undercity.ts. Lifts and pressure risers share a foundation. The public
// opening is biased towards the longer section, clear of the lift shaft.
const plans = [
  {
    shaft: [0.48, -0.24, -0.61, 0.39],
    wing: 10.2,
    bevel: 1.62,
    throat: 1.46,
    lo: -47,
    hi: -19,
    d: 13,
    glass: tile.windows,
    code: 'C1',
  },
  {
    shaft: [-0.39, 0.55, 0.18, -0.42],
    wing: 14.7,
    bevel: 2.82,
    throat: 1.96,
    lo: -52,
    hi: -15,
    d: 15,
    glass: tile.glazing,
    code: 'A2',
  },
  {
    shaft: [0.27, -0.4, -0.55, 0.21],
    wing: 19,
    bevel: 3.71,
    throat: 0.52,
    lo: -43,
    hi: -12,
    d: 12,
    glass: tile.offices,
    code: 'F3',
  },
  {
    shaft: [-0.53, 0.35, 0.42, -0.26],
    wing: 22,
    bevel: 2.11,
    throat: 1.03,
    lo: -56,
    hi: -23,
    d: 15,
    glass: tile.vent,
    code: 'R1',
  },
]
const sides = [-1, 1]
const iron = metal.carbon(0x414b4d),
  alloy = metal.satin(0x798285),
  brass = metal.satin(0xb07a4a)
const low = [metal.grit(0x555a57), metal.grit(0x575352), metal.grit(0x55595a), metal.grit(0x5d554a)]
const tones = [metal.optic(0xb6f5cf), metal.optic(0xffba73), metal.optic(0x98dffc), metal.optic(0xe5ba83)]

// Local u faces to the right at street level and q goes into the
// building. The next wall closes the +u corner on the exact same line.
function elevation(g: Works, theme: PortTheme, use: number, lod: number, side: number) {
  const n = [0, 1, 0, -1][side],
    m = [1, 0, -1, 0][side]
  const half = n ? 102 : 168,
    radius = n ? 168 : 102
  const right: V = [m, 0, -n],
    out: V = [n, 0, m],
    axes: Axes = [right, Y, out]
  const at = (u: number, h: number, q: number): V => [m * u + n * (radius - q), h, -n * u + m * (radius - q)]
  const t = g.g
  const slab = (paint: Coating, u: number, h: number, q: number, w: number, height: number, depth: number) =>
    t.box(paint, at(u, h, q), [w, height, depth], 0, axes)
  const line = (paint: Coating, a: number, c: number, h: number, y: number, q: number) =>
    t.face([at(a, h, q), at(c, h, q), at(c, y, q), at(a, y, q)], paint, out)
  const sheet = (id: number, a: number, c: number, h: number, y: number, q: number, rgb = 0xffffff) =>
    g.sheet(id, rgb, [at(a, y, q), at(c, y, q), at(c, h, q), at(a, h, q)], out)
  const plan = plans[use]
  const x = half * plan.shaft[side]
  const stop = half - plan.d - 6
  // One civic opening on the long run. The other run has service rooms
  // and a blind abutment, not a sheet of glass around the entire ward.
  const a = x > 0 ? -stop : Math.min(stop - 1, x + plan.wing + 1.27)
  const c = x > 0 ? Math.max(-stop + 1, x - plan.wing - 1.27) : stop
  const start = a + (c - a) * (use === 2 ? 0.116 : 0.17)
  const end = c - (c - a) * (use === 3 ? 0.214 : 0.11)
  const cold = theme === 'ice',
    dry = theme === 'badlands'
  return {
    g,
    t,
    theme,
    use,
    side,
    half,
    right,
    out,
    at,
    slab,
    line,
    sheet,
    x,
    stop,
    a,
    c,
    start,
    end,
    cold,
    dry,
    near: lod >= 2,
    tone: cold ? stock.ice.light : tones[use],
    ...stock[theme],
    ...plan,
  }
}
type Wall = ReturnType<typeof elevation>

// A single continuous lining, including every mitre and transition, is
// shared across all three views. The ceiling is the undercity's soffit.
function lining(b: Wall) {
  const { half, t, at, use, lo, hi, d, frame, flank, stop, start, end, dark, sheet, line, glass, tone } = b
  const levels = [
    [-100, 0],
    [-71, 3.17],
    [lo, d],
    [hi, d],
    [0, 0],
  ]
  for (let i = 1; i < levels.length; i++) {
    const [h, v] = levels[i - 1],
      [y, q] = levels[i]
    const a = half - v - 6,
      c = half - q - 6
    const M = i === 1 ? low[use] : i === 2 ? frame : i === 4 ? iron : dark
    const n: V = [b.out[0] * (y - h), q - v, b.out[2] * (y - h)]
    if (i === 3) {
      line(dark, -stop, start, h, y, d)
      sheet(glass, start, end, h, y, d, use === 3 ? 0x94979b : 0xe5eced)
      line(dark, end, stop, h, y, d)
      line(tone, start + 0.96, end - 0.96, y - 0.61, y - 0.32, d - 0.073)
    } else {
      t.face([at(-a, h, v), at(a, h, v), at(c, y, q), at(-c, y, q)], M, n)
    }
    t.face([at(a, h, v), at(a + 6, h, v + 6), at(c + 6, y, q + 6), at(c, y, q)], i === 1 ? M : flank, [
      n[0] + b.right[0] * (y - h),
      2 * (q - v),
      n[2] + b.right[2] * (y - h),
    ])
  }
}

// A half-section through a load-bearing spur. Both sloping cheeks close
// on the retaining face. Powered equipment occupies the recess at its
// waist, below the diagonal load line to the deck edge.
function spur(b: Wall, x: number, width: number, heavy: boolean) {
  const { lo, hi, d, at, t, out, right, frame, rib, line, tone, flank, dry, cold } = b
  const w = width,
    r = w * (heavy ? 0.76 : 0.48)
  const rows: [y: number, u: number, z: number, m: Coating][] = [
    [-86, w, 1.72, frame],
    [-71, w, 0.41, heavy ? rib : flank],
    [lo, r, 3.41, heavy ? frame : iron],
    [hi - 4, r, cold ? 3.11 : 5.61, heavy ? rib : flank],
    [-4, w * 1.09, 0.81, frame],
    [-0.1, w * 1.09, 0.17, frame],
  ]
  for (let i = 1; i < rows.length; i++) {
    const [y, a, u, m] = rows[i - 1],
      [z, c, v] = rows[i]
    t.face([at(x - a, y, u), at(x + a, y, u), at(x + c, z, v), at(x - c, z, v)], m, out)
    for (const s of sides) {
      t.face(
        [at(x + s * a, y, u), at(x + s * c, z, v), at(x + s * c, z, d + 0.3), at(x + s * a, y, d + 0.3)],
        iron,
        [s * right[0], 0, s * right[2]],
      )
    }
  }
  if (!b.near) return
  const v = cold ? 3.11 : 5.61
  const u = x + r * 0.53
  t.beam(steelCoat(b), at(u, lo - 1, 3.12), at(u, hi - 3, v - 0.33), 0.49, 0.71)
  if (heavy) {
    const q = at(x, lo + 1, 3.41)
    const p = at(x, hi - 5, v)
    t.beam(iron, q, p, 1.173, 1.473)
    t.beam(tone, at(x, lo + 2, 2.79), at(x, hi - 6, v - 0.59), 0.31, 0.21)
  }
  if (dry)
    for (const y of [-67, -63, -59]) {
      const q = 0.41 + (3 * (y + 71)) / (lo + 71)
      b.slab(b.trim, x, y, q, 2 * r, 0.62, 1.43)
    }
  line(tone, x - w * 0.63, x + w * 0.63, -3.9, -3.53, 0.69)
}
function steelCoat(b: Wall) {
  return b.dry ? brass : alloy
}

// Continue the lift casing directly under the throat of its upstairs
// counterpart. Four slanted returns are geometry, not painted bevels.
function shaft(b: Wall) {
  const { at, t, sheet, line, rib, frame, trim, dark, tone, use, x, wing, bevel, throat: q, right, out } = b
  const w = wing - bevel,
    h = -96
  const head = -4.2,
    pitch = use === 3 ? 13.1 : 9.47
  const rear = q + 2.3
  const a = x - w,
    c = x + w
  line(use === 3 ? frame : dark, a, c, h, 0, q)
  for (const s of sides) {
    const lo = at(x + s * w, h, q),
      hi = at(x + s * w, 0, q),
      heel = at(x + s * wing, h, rear),
      top = at(x + s * wing, 0, rear)
    const hint: V = [right[0] * s, 0, right[2] * s]
    t.face([lo, hi, top, heel], s < 0 ? rib : trim, [out[0] + hint[0], 0, out[2] + hint[2]])
    t.face([heel, top, at(x + s * wing, 0, b.d + 0.6), at(x + s * wing, h, b.d + 0.6)], frame, hint)
    const u = x + s * (w - 0.94)
    line(s < 0 ? b.flank : trim, u - 0.64, u + 0.64, -71, -1.93, q - 0.054)
    line(tone, u - 0.176, u + 0.176, -61, head, q - 0.116)
  }
  // A travelling cage and its guide rails are recessed a metre into
  // the wider head on the two long streets. The casing has the same
  // centre and throat as the exchange shaft above the soffit.
  const Y0 = b.lo + 1.31
  const high = use === 3 ? tile.vent : use === 0 ? tile.glazing : tile.transit
  sheet(high, a + 2.13, c - 2.13, Y0, head - pitch, q - 0.061)
  line(b.frame, a + 1.63, c - 1.63, head - pitch, head, q - 0.037)
  if (b.side === 0 || b.side === 2) {
    letters(
      b.g,
      b.code,
      at(x, head - pitch * 0.5, q - 0.096),
      right,
      [0, -1, 0],
      Math.min(pitch * 0.661, w * 0.72),
      tone[0],
      true,
      b.theme,
    )
  } else {
    line(tone, x - w * 0.53, x + w * 0.53, head - pitch * 0.52, head - pitch * 0.49, q - 0.084)
  }
  const seat = q + 0.37
  for (const y of [Y0 - 1, head - pitch - 0.21]) {
    b.slab(rib, x, y, seat, 2 * w - 2.12, 1.36, q * 2 + 0.43)
    line(tone, x - w * 0.43, x + w * 0.43, y + 0.19, y + 0.33, 0.113)
  }
  if (!b.near) return
  sheet(use === 3 ? tile.hangar : tile.shutter, a + 1.81, c - 1.81, -68, b.lo - 0.87, q - 0.04)
  const n = Math.max(2, Math.ceil((head - pitch - Y0) / 7.1))
  for (let i = 0; i <= n; i++) {
    const y = Y0 + ((head - pitch - Y0) * i) / n
    b.slab(i === n ? trim : rib, x, y, q - 0.16, 2 * w - 2.93, 0.47, 0.426)
    line(tone, x - 0.97, x + 0.97, y - 0.16, y - 0.057, q - 0.398)
  }
  for (const s of sides) {
    const u = x + s * (w - 1.12)
    b.slab(alloy, u, -37, q - 0.183, 0.292, 62, 0.278)
    for (let j = 0; j < 6; j++) b.slab(frame, u, -67 + j * 10.47, q - 0.241, 1.82, 0.81, 0.369)
  }
  const c0 = Y0 + (head - pitch - Y0) * (b.side % 2 ? 0.37 : 0.65)
  const face = Math.max(0.196, q - 0.98)
  const half = Math.min(5, w - 3)
  b.slab(frame, x, c0, (q + face) * 0.5 + 2, half * 2, 5.14, q - face + 4)
  sheet(
    use === 3 ? tile.armour : tile.transit,
    x - half + 0.14,
    x + half - 0.14,
    c0 - 1.27,
    c0 + 1.81,
    face - 0.06,
  )
  line(tone, x - half * 0.7, x + half * 0.7, c0 + 1.94, c0 + 2.19, face - 0.09)
  for (const s of sides) {
    const u = x + s * (half + 0.41)
    b.slab(alloy, u, (Y0 + head - pitch) * 0.5, q - 0.154, 0.517, head - pitch - Y0, 0.54)
    b.slab(trim, u, c0, face + 0.21, 1.13, 5.57, 0.567)
  }
  legend(t, use === 3 ? label.cargo : label.lift, at(x, b.lo + 0.21, 0.094), 3.63, 0.81, 0.86, right)
}

// Store signs live between the brackets supporting their own awning.
// The retail and dispatch fronts share the port's lettering atlas.
function slabSign(b: Wall, x: number, h: number, q: number, width: number, index: number) {
  const w = width * 0.5,
    hh = Math.min(width * 0.25, 5.76) * 0.5
  b.slab(b.frame, x, h, q, width, 2 * hh, 0.69)
  b.g.sheet(
    tile.workshop,
    0xffffff,
    [
      b.at(x - w + 0.34, h + hh - 0.23, q - 0.397),
      b.at(x + w - 0.34, h + hh - 0.23, q - 0.397),
      b.at(x + w - 0.34, h - hh + 0.23, q - 0.397),
      b.at(x - w + 0.34, h - hh + 0.23, q - 0.397),
    ],
    b.out,
    (index + b.side) % 4,
  )
  for (const s of sides) {
    const u = x + s * w * 0.61
    b.t.beam(b.flank, b.at(u, h - 0.33, q), b.at(u, h - 0.33, b.d + 0.3), 0.36, 0.43)
    if (b.near) {
      b.t.beam(alloy, b.at(u, h - 0.73, q + 0.432), b.at(u, h - 4.27, b.d + 0.19), 0.22, 0.27)
      b.t.beam(b.trim, b.at(u, h + hh, q), b.at(u, h + hh, b.d + 0.29), 0.31, 0.43)
    }
  }
  b.line(b.tone, x - w + 0.59, x + w - 0.59, h - hh + 0.049, h - hh + 0.189, q - 0.414)
}

function gallery(b: Wall) {
  const { at, t, lo, hi, d, use, frame, trim, rib, shell, dry, cold, start: a, end: c } = b
  const lip = cold ? 6.94 : dry ? 2.41 : 4.26
  const ledge = lo + 1.31
  const y = hi - 0.21
  const levels: [number, number, Coating][] = [
    [lo - 5.47, d - 1.41, iron],
    [lo - 3.1, lip + 3.27, frame],
    [lo - 0.87, lip, rib],
    [ledge, lip, b.flank],
    [ledge, d + 0.13, iron],
  ]
  function section(rows: [number, number, Coating][]) {
    for (let i = 1; i < rows.length; i++) {
      const [h, q, m] = rows[i - 1],
        [H, Q] = rows[i]
      t.face([at(a, h, q), at(c, h, q), at(c, H, Q), at(a, H, Q)], m, [
        b.out[0] * (H - h),
        Q - q,
        b.out[2] * (H - h),
      ])
      if (H === h) continue
      for (const s of sides) {
        const x = s > 0 ? c : a
        const points = [at(x, h, q), at(x, H, Q), at(x, H, d + 0.27), at(x, h, d + 0.27)]
        t.face(points, frame, [s * b.right[0], 0, s * b.right[2]])
      }
    }
  }
  section(levels)
  const visor = cold ? 9.11 : dry ? 1.06 : 5.17
  section([
    [y, d + 0.13, b.dark],
    [y + 1.27, visor, shell],
    [y + 3.56, visor, frame],
    [y + 4.91, d - 2.11, frame],
  ])
  b.line(b.tone, a + 0.83, c - 0.83, lo - 0.66, lo - 0.39, lip - 0.061)
  const count = Math.max(2, Math.ceil((c - a) / (use === 0 ? 35 : use === 2 ? 53 : 42)))
  for (let i = 0; i <= count; i++) {
    const x = a + ((c - a) * i) / count
    t.beam(
      i % 2 ? frame : b.flank,
      at(x, ledge - 0.16, lip + 1.74),
      at(x, y + 1.51, cold ? 9.84 : visor + 1.79),
      0.91,
      1.47,
    )
  }
  // Suspended live edge. Discrete bridge landings avoid a continuous
  // outline across every facade at the same height.
  // Keep the first inhabited terrace on its actual floor line as the
  // remaining floors resolve. Ads occupy the upper half of the arcade,
  // clear of the gallery and of the door canopies below it.
  const mid = ledge + (y - ledge) * (use === 0 ? 1 / 3 : 0.75)
  const step = (c - a) / count
  for (let j = 0; j < count; j++) {
    const u = a + step * (j + 0.5)
    if (use === 3) {
      t.beam(
        b.rib,
        at(u - step * 0.5, ledge - 0.19, lip + 1.46),
        at(u + step * 0.5, y + 1.2, visor + 1.62),
        1.38,
        1.64,
      )
    } else if (use === 1) {
      const v = lip + 0.87
      slabSign(b, u, mid, v, step * 0.74, j)
    } else if (use === 2) {
      t.beam(b.flank, at(u, ledge - 0.41, lip + 1.83), at(u, y + 1.16, visor + 1.87), 1.89, 1.67)
    } else {
      b.slab(rib, u, mid - 0.785, (lip + d) * 0.5, step - 0.41, 1.57, d - lip + 0.62)
    }
  }
  if (!b.near) return
  // Each trade has a different working edge under the same superstructure.
  const slots = use === 0 ? 3 : use === 1 ? 2 : 1
  for (let i = 0; i < count; i++) {
    const x = a + ((c - a) * i) / count + 0.61,
      z = a + ((c - a) * (i + 1)) / count - 0.61
    const u = (x + z) / 2
    if (use === 3) {
      formedTube(
        t,
        dry ? brass : alloy,
        [
          at(x + 1.61, ledge + 8, d + 0.84),
          at(x + 1.61, ledge + 8, lip + 2.71),
          at(z - 1.61, ledge + 8, lip + 2.71),
          at(z - 1.61, ledge + 8, d + 0.84),
        ],
        0.81,
        2.41,
        8,
      )
      for (const k of sides)
        t.beam(
          b.frame,
          at(u + k * 4, ledge + 7.91, d + 0.23),
          at(u + k * 4, ledge + 7.91, lip + 2.71),
          0.85,
          1.27,
        )
      continue
    }
    const front = lip + 1.13
    for (let j = 0; j < slots; j++) {
      const h = ledge + ((y - ledge) * j) / slots
      if (j > 0 && !(use === 0 && j === 1))
        b.slab(b.frame, u, h - 0.235, (d + front) * 0.5, z - x, 0.47, d - front + 0.27)
      if (cold) b.sheet(tile.glazing, x, z, h + 0.3, h + (y - ledge) / slots - 0.24, front)
      b.slab(j === 0 ? frame : shell, u, h + 0.61, front, z - x, 1.21, 0.18)
      b.slab(alloy, u, h + 1.29, front, z - x, 0.137, 0.18)
      if (use === 2) b.slab(trim, u, h + 4.15, front + 0.62, 1.71, 8.53, 1.3)
      if (!cold && use !== 1) {
        const count = Math.ceil((z - x) / 6.1)
        for (let k = 0; k <= count; k++) {
          const v = x + ((z - x) * k) / count
          b.slab(alloy, v, h + 0.729, front, 0.184, 1.44, 0.182)
        }
      }
      if (slots === 2 && j === 0) {
        for (const s of sides) {
          const q = u + s * (z - x) * 0.31
          b.slab(iron, q, h + 1.96, d - 0.216, 4.37, 4.07, 0.593)
          b.sheet(tile.door, q - 1.81, q + 1.81, h + 0.05, h + 3.81, d - 0.551)
          b.slab(shell, q, h + 4.171, d - 1.76, 5.14, 0.57, 3.61)
          b.slab(b.tone, q, h + 3.844, d - 3.06, 4.61, 0.127, 0.18)
        }
      }
    }
  }
}

// The spare run forms a dark utility canyon. Combined supply and
// exhaust trunking is sized for maintenance clearance at both ends.
function utilities(b: Wall) {
  const { x, wing, stop, hi, lo, d, near, at, t, use, side, frame, slab, flank } = b
  const start = x > 0 ? x + wing + 0.9 : -stop,
    end = x > 0 ? stop : x - wing - 0.9
  const span = end - start
  if (span < 14.71) return
  const u = (start + end) / 2
  const half = span * 0.386
  const q = b.dry ? 5.47 : b.cold ? 9.31 : 7.12
  slab(frame, u, (hi + lo) * 0.5, (q + d) * 0.5, half * 2, hi - lo, d - q + 0.41)
  b.sheet(
    use === 3 ? tile.armour : tile.vent,
    u - half + 1.07,
    u + half - 1.07,
    lo + 1.36,
    hi - 1.86,
    q - 0.257,
  )
  for (const s of sides) {
    const x = u + s * (half - 1.53)
    t.beam(flank, at(x, lo + 0.23, q - 0.29), at(x + s * 1.38, hi + 0.14, q - 0.29), 1.46, 1.67)
  }
  if (!near) return
  const n = Math.max(2, Math.round(span / 8.94))
  for (let i = 0; i <= n; i++) {
    const a = u + half * ((2 * i) / n - 1)
    // Keep each blade within the reveal. The solid lintel and sill
    // retain their uninterrupted upper and lower faces.
    slab(i % 3 === 1 ? b.rib : iron, a, (hi + lo) * 0.5, q - 0.46, 0.39, hi - lo - 0.72, 0.76)
  }
  for (let j = 0; j < 2; j++) {
    const h = lo + 3.89 + j * 5.71
    formedTube(
      t,
      j ? steelCoat(b) : b.trim,
      [
        at(u - half + 1.43, h, q + 0.21),
        at(u - half + 1.43, h, q - 3.1),
        at(u + half - 1.43, h, q - 3.1),
        at(u + half - 1.43, h, q + 0.21),
      ],
      0.49,
      0.96,
      7,
    )
  }
  const c = u + (side % 2 ? 1 : -1) * half * 0.38
  slab(frame, c, hi - 3.89, q - 0.64, half * 0.89, 6, 2.69)
  b.sheet(tile.service, c - half * 0.411, c + half * 0.411, hi - 6.41, hi - 1.61, q - 2.051)
  for (const h of [lo + 3.89, lo + 9.6]) {
    for (const s of sides) {
      const pos = u + s * half * 0.551
      t.beam(iron, at(pos, h, q + 0.34), at(pos, h, q - 3.19), 0.493, 0.661)
      t.pipe(alloy, at(pos - 0.233, h, q - 3.1), at(pos + 0.233, h, q - 3.1), 0.641, 7)
    }
  }
}

export function bastion(g: Works, theme: PortTheme, use: number, lod: number) {
  g.g.face(polygon(0, 0, [168, 102, 6, -100]), low[use], [0, -1, 0])
  for (let i = 0; i < 4; i++) {
    const b = elevation(g, theme, use, lod, i)
    lining(b)
    if (lod === 0) continue
    shaft(b)
    gallery(b)
    utilities(b)
    const s = b.x < 0 ? -1 : 1
    const a = s > 0 ? -b.stop : b.stop
    const gap = Math.abs(a - (s > 0 ? b.start : b.end))
    spur(b, a + s * gap * 0.5, Math.min(8.71, gap * 0.416), true)
    const edge = s > 0 ? b.x - b.wing : b.x + b.wing
    const span = Math.abs(edge - (s > 0 ? b.end : b.start))
    spur(b, edge - s * span * 0.5, Math.min(9.21, span * 0.41), false)
    if (b.near && b.use !== 3) {
      for (const f of [0.227, 0.794]) {
        const u = b.start + (b.end - b.start) * f
        g.g.beam(b.frame, b.at(u, b.lo - 16, b.d - 4.91), b.at(u, b.lo - 0.76, 7.34), 1.77, 2.3)
      }
    }
  }
}
