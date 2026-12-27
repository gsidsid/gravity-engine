import { secondary, rafter } from './lanterns'
import { facet, ridge } from './monitors'
import { entrance, race } from './galleries'
import { housing, kiln, recovery, filters, collar } from './services'
import { metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Site, face, deck, wall, left, sides, rear, bronze, green, nickel } from './site'

// Sections through the street's conservatories, pool vault, covered
// terraces and sawtooth workshops. Fractions of depth and total rise.
const profiles: Record<string, number[][]> = {
  light: [
    [-1, 0.66], [-0.84, 0.66], [-0.66, 1],
    [0.66, 1], [0.84, 0.66], [1, 0.66],
  ],
  barn: [
    [-1, 0.47], [-0.68, 0.47], [-0.6, 0.91], [-0.5, 1],
    [0.5, 1], [0.6, 0.91], [0.68, 0.47], [1, 0.47],
  ],
  terrace: [
    [-1, 0.82], [-0.858, 1], [0.858, 1], [1, 0.82],
  ],
  saw: [
    [-1, 0.51],
    [-0.618, 1],
    [-0.482, 0.35],
    [0.038, 0.963],
    [0.176, 0.353],
    [0.81, 0.9],
    [1, 0.24],
  ],
}
function folded(
  b: Site,
  section: number[][],
  x: number,
  z: number,
  u: number,
  v: number,
  y: number,
) {
  const { g, t, p, mid, fine, slab, ink, woodwork, h } = b
  const a = x - u,
    c = x + u
  const saw = section === profiles.saw,
    barn = section === profiles.barn
  const at = (s: number, k: number): V => [
    s,
    y + section[k][1] * (h - y - (mid ? 0.556 : 0)),
    z + section[k][0] * v,
  ]
  const head = at(x, section.length - 1),
    foot = at(x, 0)
  t.face(face(c, a, y, foot[1], foot[2]), b.shade, rear)
  const terrace = section === profiles.terrace
  const axis = x + (b.id === 8 ? -4.21 : 1.97)
  const door = b.id === 8 ? 1.272 : 0.776
  const south = (l: number, r: number, low: number) =>
    g.sheet(saw ? tile.rib : tile.glazing, 0xe4dfd4, face(l, r, low, head[1], head[2]), Z)
  if (terrace && mid) {
    south(a, axis - door, y)
    south(axis + door, c, y)
    south(axis - door, axis + door, y + 2.27)
  } else south(a, c, y)
  if (terrace) entrance(b, axis, door, y, head[2])
  if (saw) race(b, x, y, head[2], u, head[1])
  for (let k = 1; k < section.length; k++) {
    const high = at(a, k),
      low = at(a, k - 1)
    facet(b, k, low, high, c)
    for (const s of sides) {
      const d = x + s * u
      const q: V[] = [at(d, k - 1), at(d, k), [d, y, high[2]], [d, y, low[2]]]
      if (!saw && k > 1 && k < section.length - 1 && low[1] === high[1])
        g.sheet(tile.glazing, 0xe0e4de, q, s < 0 ? left : X)
      else t.face(q, k % 2 ? slab : b.shade, s < 0 ? left : X)
    }
    if (!mid) continue
    if (section[k][1] === 1 && section[k - 1][1] !== 1) ridge(b, a, c, high[2], high[1])
    else if (k === section.length - 1 || fine || saw) {
      t.beam(k % 2 ? ink : nickel, at(a - 0.08, k), at(c + 0.08, k), 0.242, 0.207)
    }
  }
  if (!mid) return
  const n = Math.max(2, Math.round((u * 2) / (fine ? 4.417 : 8.86)))
  for (let j = 0; j <= n; j++) {
    if (saw && !fine && j > 0 && j < n) continue
    const w = a + (2 * u * j) / n
    rafter(
      b,
      section.map((_, k) => at(w, k)),
      0.164,
      0.183,
      barn ? p.shell : woodwork,
    )
  }
  const rail = head[2] + 0.09
  b.box(ink, x, head[1] - 0.187, rail, u * 2 + 0.384, 0.264, 0.324)
  if (!fine) return
  for (const s of sides) {
    const l = x + s * (u - 0.28)
    t.pipe(nickel, [l, y + 0.162, rail], [l, head[1] - 0.153, rail], 0.104, 7)
    b.box(p.frame, l, y + 0.116, rail, 0.542, 0.252, 0.513)
  }
  // A roof light has separate metal mullions under the final gutter.
  const m = Math.max(2, Math.ceil(u * 0.58))
  for (let j = 1; j < m; j++) {
    const q = a + (2 * u * j) / m
    if (terrace && Math.abs(q - axis) < door + 0.25) continue
    b.box(p.frame, q, (head[1] + y) * 0.5, head[2] + 0.048, 0.122, head[1] - y, 0.172)
  }
}

// A serviceable impeller sits below the lip of the collector. The
// stationary bridge is attached to the outer casting; its hub and
// curved blade tips have independent clearance to the grille above.
function impeller(b: Site, x: number, y: number, z: number, r: number) {
  const { t, p } = b
  const rim = r * 0.699
  for (let j = 0; j < 9; j++) {
    const theta = (j * Math.PI * 2) / 9
    const tip = (rho: number, q: number, h: number): V => [
      x + rim * rho * Math.cos(theta + q),
      y - h,
      z + rim * rho * Math.sin(theta + q),
    ]
    const a = tip(0.175, -0.031, 0.163),
      c = tip(0.202, 0.437, 0.104)
    const m = tip(0.599, 0.129, 0.158),
      n = tip(0.629, 0.501, 0.089)
    const d = tip(0.967, 0.407, 0.134),
      e = tip(0.939, 0.715, 0.092)
    t.face([a, c, m], p.flank, Y)
    t.face([m, c, n], p.rib, Y)
    t.face([m, n, d], p.flank, Y)
    t.face([d, n, e], p.rib, Y)
  }
  t.turn(
    nickel,
    [x, y, z],
    [
      [-0.18, rim * 0.232],
      [-0.078, rim * 0.223],
      [-0.063, rim * 0.176],
      [-0.063, 0],
    ],
    14,
    [Y, Z, X],
  )
  for (let k = -3; k <= 3; k++) {
    const dx = r * k * 0.187
    const span = Math.sqrt((0.773 * r) ** 2 - dx * dx)
    t.beam(p.frame, [x + dx, y - 0.041, z - span], [x + dx, y - 0.041, z + span], 0.053, 0.064)
  }
}

// A deep trough with an inset planting bed. In dry climates the rosette
// hugs the soil and the tougher silver foliage shields the centre.
function planter(b: Site, x: number, y: number, z: number, width: number) {
  const { t, p, slab, dry } = b
  const u = width * 0.5
  t.loft(
    slab,
    [
      [0.006, u - 0.113, 0.552, 0.084],
      [0.542, u, 0.665, 0.096],
      [0.611, u - 0.031, 0.641, 0.088],
    ],
    [x, y, z],
    [Y, X, Z],
  )
  const earth = metal.grit(dry ? 0x6f4931 : 0x41392d)
  b.box(earth, x, y + 0.613, z, width - 0.217, 0.037, 1.081, 0.017)
  const leaf = dry
    ? [metal.grit(0x777a4e), metal.grit(0x8b8b65), metal.grit(0x6c705b)]
    : [green, metal.grit(0x7f9653), metal.grit(0x405c44)]
  for (let i = 0; i < 4; i++) {
    const a = x + (i % 2 ? 0.43 : -0.43) * (u - 0.1),
      c = z + (i < 2 ? 0.271 : -0.271)
    const base: V = [a, y + 0.624, c]
    for (let k = 0; k < 9; k++) {
      const theta = 2.39996 * k + i * 1.77
      const reach = (0.22 + (8 - k) * 0.027) * Math.min(1, width * 0.68)
      const dx = Math.cos(theta),
        dz = Math.sin(theta)
      const height = (dry ? 0.262 : 0.351) + k * (dry ? 0.032 : 0.058) + i * 0.019
      const tip: V = [a + dx * reach, y + 0.622 + height, c + dz * reach]
      const arch: V = [a + dx * reach * 0.373, y + 0.632 + height * 0.767, c + dz * reach * 0.373]
      const w = 0.087 - k * 0.0052
      for (const side of sides) {
        const q: V = [arch[0] + side * dz * w, arch[1] - 0.08, arch[2] - side * dx * w]
        t.face([base, q, arch], leaf[k % 3], Y)
        t.face([arch, q, tip], leaf[(k + 1) % 3], Y)
      }
    }
  }
  for (const s of sides)
    b.box(p.frame, x + s * (u - 0.124), y + 0.057, z, 0.121, 0.112, 0.829, 0.026)
}

// Square ventilator plinths carry the cast nose of a condenser, a bank
// of silencers or the larger heat-recovery drums over the stage house.
function plant(b: Site, x: number, z: number, u: number, v: number, y: number) {
  const { box, t, g, p, mid, fine, h, ink, shade, plan } = b
  const flue = plan.cap[0] === 'flue',
    fan = plan.cap[0] === 'fan'
  const rise = h - y,
    top = y + rise * (fan ? 0.688 : flue ? 0.41 : 0.527)
  const x0 = x - u,
    x1 = x + u,
    z0 = z - v,
    z1 = z + v
  t.face(deck(x0, x1, top, z0, z1), b.floor, Y)
  t.face(wall(x0, y, top, z0, z1), p.frame, left)
  t.face(wall(x1, y, top, z0, z1), p.flank, X)
  t.face(face(x1, x0, y, top, z0), shade, rear)
  g.sheet(flue ? tile.rib : tile.vent, 0xcec6b3, face(x0, x1, y, top, z1), Z)
  const n = flue ? 3 : Math.max(2, Math.round(u / 5.9))
  const radius = Math.min(v * 0.74, (u * 0.803) / n),
    step = (u * 1.87) / n
  housing(b, x, z, u, v, y, top)
  if (flue) kiln(b, x, z, u, top, h, radius * 0.698, step)
  else if (fan) filters(b, x, z, u, v, top)
  else recovery(b, x, z, u, v, top, radius, n, step)
  for (let j = 0; j < n; j++) {
    const a = x + (j - (n - 1) * 0.5) * step
    const H = j === 0 ? h : flue ? h - j * 0.844 : h - 0.361
    const end = H - top
    const r = radius * (flue ? 0.698 : 1)
    if (!mid) {
      // Carry the actual number and throw of the stacks into the skyline.
      t.turn(
        p.rib,
        [a, top, z],
        [
          [0, r],
          [end, r * 0.84],
        ],
        6,
        [Y, Z, X],
      )
      t.turn(
        p.dark,
        [a, H, z],
        [
          [0, r * 0.84],
          [0, 0],
        ],
        6,
        [Y, Z, X],
      )
      continue
    }
    const k = fine ? 20 : 9
    t.turn(
      flue ? bronze : p.rib,
      [a, top, z],
      [
        [0, r],
        [end * 0.15, r],
        [end * 0.314, r * 0.772],
        [end * 0.872, r * 0.766],
        [end * 0.891, r * 0.84],
        [end, r * 0.84],
      ],
      k,
      [Y, Z, X],
    )
    t.turn(
      p.dark,
      [a, H, z],
      [
        [0, r * 0.84],
        [0, r * 0.748],
        [-0.171, r * 0.741],
        [-0.171, 0],
      ],
      k,
      [Y, Z, X],
    )
    collar(b, a, z, top, H, r, k)
    if (!fine) continue
    t.turn(
      ink,
      [a, top, z],
      [
        [end * 0.59, r * 0.758],
        [end * 0.59, r * 0.788],
        [end * 0.692, r * 0.788],
        [end * 0.692, r * 0.754],
      ],
      k,
      [Y, Z, X],
    )
    if (fan) impeller(b, a, H, z, r)
    else
      for (let i = -2; i <= 2; i++) {
        const dz = r * i * 0.252
        const w = 2 * Math.sqrt((r * 0.712) ** 2 - dz * dz)
        box(p.flank, a, H - 0.052, z + dz, w, 0.098, 0.105)
      }
    if (!fan) {
      const d = z + r * 1.123
      t.pipe(nickel, [a, top - 0.117, d], [a, H - 0.527, d], 0.148, 7)
      t.pipe(nickel, [a, H - 0.525, d + 0.099], [a, H - 0.525, z + r * 0.69], 0.146, 7)
    }
  }
  if (fine)
    for (let i = 0; i <= n; i++) {
      const q = x0 + 0.282 + (i * (2 * u - 0.564)) / n
      box(p.frame, q, (top + y) * 0.5, z1 + 0.071, 0.163, top - y - 0.184, 0.213)
    }
}

function court(b: Site, x: number, z: number, y: number, run: number) {
  const { g, t, p, box, woodwork, ink, ice, dry, fine } = b
  const q = z + 1.487
  box(b.shade, x, y + 0.237, q, run, 0.472, 0.561)
  box(ink, x, y + 1.142, q, run + 0.132, 0.118, 0.196)
  for (const s of sides) {
    const a = x + s * (run * 0.5 - 0.114)
    box(p.frame, a, y + 0.803, q, 0.142, 0.742, 0.138)
    box(p.rib, a, y + 0.549, z, 0.178, 1.093, 2.732)
  }
  if (!fine) return
  const count = Math.max(2, Math.round(run / 3.124))
  for (let j = 1; j < count; j++) {
    box(nickel, x - run * 0.5 + (j * run) / count, y + 0.799, q, 0.065, 0.673, 0.086)
  }
  // Protected bench behind the parapet. In the cold city a glazed hood
  // keeps blowing snow out. Dry districts carry a ribbed sun shade.
  const w = run * 0.341
  box(woodwork, x, y + 0.511, z - 0.217, w * 2, 0.143, 0.587)
  box(woodwork, x, y + 0.797, z - 0.491, w * 2 - 0.182, 0.483, 0.116)
  for (const side of sides) {
    const a = x + side * (w - 0.228)
    box(p.frame, a, y + 0.216, z - 0.219, 0.16, 0.463, 0.421)
    if (ice || dry) box(p.rib, a, y + 1.196, z - 0.891, 0.172, 2.463, 0.211)
    if (!ice) {
      const l = x + side * run * 0.421
      planter(b, l, y, z, run * 0.106)
    }
  }
  if (ice || dry) {
    const h = y + 2.449
    box(ink, x, h, z - 0.206, 2 * w + 0.36, 0.182, 2.213)
    if (ice) g.sheet(tile.glazing, 0xe8e2de, face(x - w, x + w, y + 0.394, h, z - 0.961), Z)
    else
      for (let j = 0; j < 4; j++)
        box(p.frame, x, h + 0.112, z - 0.981 + j * 0.506, 2 * w + 0.17, 0.111, 0.132)
  } else t.beam(p.frame, [x - w, y + 0.797, z - 0.556], [x + w, y + 0.797, z - 0.557], 0.067)
}

export function roof(b: Site) {
  const [kind, x, z, u, v] = b.plan.cap
  const y = Math.max(...b.plan.courses.map((m) => m[6]))
  const section = profiles[kind]
  if (section) folded(b, section, x, z, u, v, y)
  else plant(b, x, z, u, v, y)
  secondary(b)
  if (b.mid) for (const q of b.plan.courts ?? []) court(b, ...q)
}
