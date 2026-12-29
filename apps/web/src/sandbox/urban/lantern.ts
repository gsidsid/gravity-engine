import { bootWeather } from '../citykit/roadlights/bootWeather'
import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { label, legend } from '../port/legends'
import { metal, milled, captive, formedTube } from '../port/metalwork'
import { type V, type Coating, X, Y, Z } from '../vessel/geometry'
import { stock, sweep } from './terminal/profiles'

const alloy = metal.satin(0x969e9d),
  nickel = metal.turned(0xbdbfbb)
const graphite = metal.carbon(0x2a3136),
  bronze = metal.turned(0xaa6a3b)
const down: V = [0, -1, 0],
  sides = [-1, 1]
type Head = [x: number, drop: number, z: number, width: number, length: number]
type Section = [y: number, z: number, angle: number, halfWidth: number, halfThickness: number]
type Street = {
  crown: number
  walk: number
  street: number
  path: number
  lamps: Head[]
}
const schedules: Record<PortTheme, Street> = {
  alpine: {
    crown: 8.46,
    walk: 4.35,
    street: 0xe3fff6,
    path: 0xffdeab,
    lamps: [
      [-0.093, 0.33, 2.44, 0.42, 1.09],
      [0.061, 0.26, 3.83, 0.53, 1.22],
      [0, 0.24, -1.33, 0.45, 0.78],
    ],
  },
  badlands: {
    crown: 8.83,
    walk: 4.84,
    street: 0xffdeae,
    path: 0xffb469,
    lamps: [
      [0, 0.42, 2.27, 0.64, 1.1],
      [0, 0.29, 3.84, 0.71, 1.21],
      [0, 0.33, -1.26, 0.51, 0.92],
    ],
  },
  ice: {
    crown: 7.64,
    walk: 4.19,
    street: 0xffca79,
    path: 0xffdfb2,
    lamps: [
      [0, 0.47, 2.25, 0.58, 1.19],
      [0, 0.34, 3.77, 0.51, 1.13],
      [0, 0.25, -1.22, 0.44, 0.84],
    ],
  },
}

// All three drawings share the same stations and optic centres. The small
// version is also the one that first appears while streaming a new street.
const stem = {
  alpine: metal.enamel(0x365158),
  badlands: metal.grit(0x574038),
  ice: metal.carbon(0x405162),
}
const fillet = {
  alpine: metal.satin(0x8daba5),
  badlands: metal.turned(0xc78a54),
  ice: metal.satin(0x84929f),
}

// Drawn extrusion. The longer face is a replaceable anodised cheek, and
// both the back seam and power raceway turn through the bend continuously.
function crook(g: Works, theme: PortTheme, lod: number) {
  const p = stock[theme],
    h = schedules[theme].crown
  const pole = stem[theme],
    edge = fillet[theme]
  const rings: Section[] = [[1.06, 0, 0, 0.163, 0.176]]
  if (theme === 'alpine') {
    const r = 1.72
    const n = lod === 2 ? 18 : lod ? 10 : 5
    for (let i = 0; i <= n; i++) {
      const a = (i * Math.PI * 0.5) / n
      rings.push([h - r + r * Math.sin(a), r - r * Math.cos(a), a, 0.093, 0.121 - (i * 0.033) / n])
    }
  } else if (theme === 'ice') {
    rings.push([6.19, 0, 0, 0.141, 0.171], [6.69, 0.175, 0.63, 0.163, 0.204])
    rings.push([7.25, 0.72, 0.89, 0.177, 0.17], [h, 1.46, Math.PI / 2, 0.165, 0.111])
  } else {
    rings.push([6.49, 0, 0, 0.114, 0.128], [6.91, 0.16, 0.51, 0.093, 0.128])
    rings.push([8.32, 0.86, 0.69, 0.098, 0.123], [h, 1.59, Math.PI / 2, 0.128, 0.091])
  }
  rings.push([h, 4.52, Math.PI / 2, 0.069, 0.063])
  const skin = theme === 'badlands' ? p.flank : pole
  const colors = lod
    ? [graphite, edge, skin, p.trim, edge, pole, graphite, pole, edge, p.trim, skin, edge]
    : [graphite, skin, edge, graphite, edge, skin]
  sweep(
    g,
    rings.map(([y, z, a, w, r]) => {
      const row = lod
        ? [
            [-0.49, 1],
            [0.49, 1],
            [0.96, 0.61],
            [1, -0.24],
            [0.94, -0.48],
            [0.71, -0.72],
            [0.38, -1],
            [-0.38, -1],
            [-0.71, -0.72],
            [-0.94, -0.48],
            [-1, -0.24],
            [-0.96, 0.61],
          ]
        : [
            [-0.52, 1],
            [0.52, 1],
            [1, -0.35],
            [0.38, -1],
            [-0.38, -1],
            [-1, -0.35],
          ]
      return row.map(([x, q]): V => [x * w, y - q * r * Math.sin(a), z + q * r * Math.cos(a)])
    }),
    colors,
    graphite,
  )
  if (lod < 2) return
  // On either side a narrow rail stands proud of the body. Its ends
  // disappear into the lower boot and into the end plug above the lens.
  for (const s of sides) {
    sweep(
      g,
      rings.map(([y, z, a, w, r], i) => {
        const point = (x: number, q: number): V => [
          s * (w + x),
          y - q * r * Math.sin(a) + (i === 0 ? 0.024 : 0),
          z + q * r * Math.cos(a) - (i === rings.length - 1 ? 0.018 : 0),
        ]
        return [point(-0.009, 0.57), point(0.006, 0.48), point(0.007, 0.31), point(-0.009, 0.22)]
      }),
      [graphite, edge, p.trim, graphite],
      graphite,
    )
  }
}

// Forged back arm curves into the transverse walk light. The shoe widens
// below the joint to take twisting loads without blocking the access hatch.
function footway(g: Works, theme: PortTheme, lod: number, y: number) {
  const t = g.g,
    p = stock[theme],
    pole = stem[theme],
    edge = fillet[theme]
  const run: Section[] = [
    [y - 0.5, -0.016, 0, 0.105, 0.151],
    [y - 0.231, -0.21, 0.8, 0.114, 0.131],
    [y - 0.056, -0.46, 1.28, 0.096, 0.087],
    [y, -0.756, Math.PI / 2, 0.091, 0.079],
    [y, -1.61, Math.PI / 2, 0.067, 0.061],
  ]
  sweep(
    g,
    run.map(([h, z, a, w, r]) => {
      const cross = lod
        ? [
            [-0.64, 1],
            [0.64, 1],
            [1, 0.46],
            [0.87, -0.6],
            [0.49, -1],
            [-0.49, -1],
            [-0.87, -0.6],
            [-1, 0.46],
          ]
        : [
            [-1, 1],
            [1, 1],
            [0.78, -1],
            [-0.78, -1],
          ]
      return cross.map(([x, q]): V => [x * w, h - q * r * Math.sin(a), z - q * r * Math.cos(a)])
    }),
    lod ? [pole, edge, pole, p.trim, edge, p.trim, pole, edge] : [graphite, pole, edge, pole],
    graphite,
  )
  if (!lod) return
  t.loft(
    pole,
    [
      [y - 0.66, 0.138, 0.151, 0.05],
      [y - 0.45, 0.189, 0.193, 0.062],
      [y - 0.073, 0.182, 0.179, 0.052],
      [y + 0.026, 0.154, 0.158, 0.049],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  t.loft(
    p.trim,
    [
      [y - 0.148, 0.187, 0.185, 0.055],
      [y - 0.093, 0.186, 0.184, 0.055],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  for (const s of sides) {
    t.pipe(edge, [s * 0.142, y - 0.312, -0.073], [s * 0.203, y - 0.312, -0.073], 0.077, lod === 2 ? 16 : 6)
    if (lod === 2) {
      t.pipe(graphite, [s * 0.2, y - 0.312, -0.073], [s * 0.213, y - 0.312, -0.073], 0.056, 12)
      t.pipe(nickel, [s * 0.211, y - 0.312, -0.073], [s * 0.224, y - 0.312, -0.073], 0.035, 6)
      t.pipe(graphite, [s * 0.223, y - 0.312, -0.073], [s * 0.225, y - 0.312, -0.073], 0.015, 6)
    }
  }
}

// The light cartridge slides out lengthwise below the hanger. Separate
// storm lips, insulated chases and sand screens close its two long sides.
// Keep the service hardware clear of the optical aperture and retain
// the exact lens centre and throw through every level change.
function cheeks(g: Works, theme: PortTheme, lod: number, x: number, y: number, z: number, a: number, c: number) {
  const t = g.g
  const polar = theme === 'ice', dry = theme === 'badlands'
  const casing = polar ? stem.ice : dry ? graphite : stem.alpine
  const face = polar ? fillet.ice : dry ? bronze : fillet.alpine
  const high = lod === 2
  const web = polar ? .061 : dry ? .052 : .044
  for (const s of sides) {
    const u = x + s * (a - .008)
    if (polar) {
      // Jacket over an insulated heater line. The folded eave runs
      // past the seam, so meltwater falls clear of the lens seal.
      const seat = (v: number, h: number) => [u + s * v, y + h, z] as V
      t.box(casing, seat(.001,.091), [.069, .101, c*1.625])
      t.box(face, seat(.011,.133), [web, .036, c*1.703])
      if (high) {
        t.box(graphite, seat(.034,.084), [.019, .038, c*1.458])
        t.box(bronze, seat(.043,.087), [.009, .009, c*1.302])
        for (const d of sides) {
          const v = z + d*c*.752
          t.box(alloy,[u+s*.035,y+.084,v],[.027,.079,.041])
          t.pipe(graphite,[u+s*.043,y+.086,v],[u+s*.059,y+.086,v],.013,6)
        }
      }
    } else if (dry) {
      // Two open cavities in a removable abrasion guard. The long
      // head is clamped to the support, the footway one is captive.
      t.box(casing,[u,y+.078,z],[web,.086,c*1.67])
      for (const d of sides) {
        const v = z+d*c*.387
        t.box(face,[u+s*.022,y+.118,v],[.047,.029,c*.694])
        if (high) {
          t.box(metal.grate(0x403934),[u+s*.026,y+.077,v],[.017,.057,c*.637])
          for (const j of [-1,0,1])
            t.box(alloy,[u+s*.034,y+.073,v+j*c*.215],[.023,.056,.028])
        }
      }
    } else {
      // Folded drip visor with an open underside and a turned hem.
      const point = (v: number,h: number,b: number): V => [u+s*v,y+h,z+b*c]
      const profile = (b: number) => [
        point(-.032,.117,b),point(.022,.117,b),
        point(web,.095,b),point(web,.047,b),
        point(.025,.047,b),point(-.032,.079,b),
      ]
      sweep(g,[profile(-.773),profile(.773)], [casing,face,face,graphite,casing,casing],casing)
      if (high) {
        t.box(alloy,[u+s*.044,y+.048,z],[.023,.017,c*1.607])
        for (const d of sides) t.pipe(graphite,
          [u+s*.037,y+.077,z+d*c*.629],[u+s*.053,y+.077,z+d*c*.629],.013,8)
      }
    }
  }
}

// An indexed emitting quad is the photometric aperture. The bezel, shield
// and baffles below it scatter light but are not additional light sources.
function head(g: Works, theme: PortTheme, lod: number, shell: Coating, m: Coating, axis: number, [x, d, z, w, l]: Head) {
  const t = g.g,
    y = axis - d,
    a = w * 0.5,
    c = l * 0.5
  const lens: V[] = [
    [x - 0.76 * a, y, z + 0.844 * c],
    [x + 0.76 * a, y, z + 0.844 * c],
    [x + 0.76 * a, y, z - 0.844 * c],
    [x - 0.76 * a, y, z - 0.844 * c],
  ]
  t.face(lens, m, down)
  // A rolled rim changes the square diffuser footprint to the clipped
  // casting without splitting the emitter into separately collected cells.
  const row = (h: number, u: number, v: number, k: number): V[] => {
    const p = u * a,
      q = v * c
    if (!lod)
      return [
        [x - p, h, z + q],
        [x + p, h, z + q],
        [x + p, h, z - q],
        [x - p, h, z - q],
      ]
    return [
      [x - p + k, h, z + q],
      [x + p - k, h, z + q],
      [x + p, h, z + q - k],
      [x + p, h, z - q + k],
      [x + p - k, h, z - q],
      [x - p + k, h, z - q],
      [x - p, h, z - q + k],
      [x - p, h, z + q - k],
    ]
  }
  const skirt = (q: V[], r: V[], finish: Coating, facing = 0) => {
    for (let i = 0; i < q.length; i++) {
      const j = (i + 1) % q.length
      const side: V = [q[i][0] + q[j][0] - 2 * x, 0, q[i][2] + q[j][2] - 2 * z]
      t.face([q[i], q[j], r[j], r[i]], finish, facing > 0 ? Y : facing < 0 ? down : side)
    }
  }
  const lip = row(y - 0.031, 1, 1, 0.058)
  if (lod) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      t.face([lens[i], lens[j], lip[2 * i + 1], lip[2 * i]], nickel, down)
      t.face([lens[j], lip[2 * j], lip[2 * i + 1]], graphite, down)
    }
  } else skirt(lens, lip, graphite, -1)
  const rim = row(y + 0.038, 1, 1, 0.058)
  const cap = row(axis - 0.042, 0.61, 0.78, 0.042)
  skirt(lip, rim, graphite)
  if (lod) {
    const step = row(y + 0.055, 0.977, 0.984, 0.064)
    const shoulder = row(y + 0.112, 0.943, 0.962, 0.072)
    skirt(rim, step, alloy)
    skirt(step, shoulder, shell)
    skirt(shoulder, cap, shell)
  } else {
    const ledge = row(y + .084, .967, .976, 0)
    skirt(rim, ledge, fillet[theme])
    skirt(ledge, cap, shell)
  }
  t.face(cap, shell, Y)
  if (lod) cheeks(g,theme,lod,x,y,z,a,c)
  // The rail bears on two shoes on the heat spreader. Withdrawal bolts
  // face outward, leaving room to slide the sealed cassette from below.
  if (lod) for (const s of sides) {
    const q = z + s * c * 0.484
    t.box(alloy, [x * 0.55, axis - 0.038, q], [w * 0.59, 0.112, 0.078], lod === 2 ? 0.015 : 0)
  }
  if (lod === 2) for (const s of sides) {
    t.box(graphite, [x + s * (a - 0.025), y - 0.042, z], [0.037, 0.081, l * 0.838], 0.009)
    for (const j of sides) {
      const q = z + j * c * 0.702
      t.pipe(graphite, [x + s * (a - 0.04), y + 0.004, q], [x + s * (a + 0.01), y + 0.004, q], 0.026, 12)
      t.pipe(nickel, [x + s * (a + 0.008), y + 0.004, q], [x + s * (a + 0.017), y + 0.004, q], 0.017, 6)
    }
    // Parallel fins finish either side of the mounting rail. A narrow
    // pad separates the heat sink from the painted outer shell.
    const f = x + s * 0.47 * a
    t.box(graphite, [f, axis - 0.039, z], [0.31 * a, 0.021, 0.92 * c])
    for (let i = 0; i < 6; i++) {
      const q = z + (-0.348 + i * 0.1392) * c
      t.box(alloy, [f, axis - 0.013, q], [0.267 * a, 0.044, 0.016], 0.003)
    }
  }
  const pitch = z < 0 ? -0.014 : z > 3 ? 0.012 : 0.004
  const count = lod === 2 ? (z < 0 ? 4 : 6) : lod ? (z < 0 ? 2 : 3) : 2
  for (let i = 0; i < count; i++) {
    const q = z + ((i - (count - 1) * 0.5) * l * 0.786) / count
    const fold = (s: number): V[] => {
      const u = x + s * (a - 0.022)
      return [
        [u, y - 0.009, q - 0.008],
        [u, y - 0.009, q + 0.008],
        [u, y - 0.072, q + 0.004 + pitch],
        [u, y - 0.072, q - 0.004 + pitch],
      ]
    }
    sweep(g, [fold(-1), fold(1)], [graphite, alloy, nickel, alloy], graphite)
  }
}

// In the pedestrian recess the driver can be replaced without exposing
// the power stalk. The ferrules sit on opposite sides of the split boot.
function service(g: Works, dry: boolean, ice: boolean) {
  const t = g.g
  const lead = dry ? bronze : alloy
  const seal = metal.elastic(0x171d1f)
  t.loft(
    seal,
    [
      [0.006, 0.389, 0.371, 0.112],
      [0.053, 0.389, 0.371, 0.112],
      [0.081, 0.374, 0.351, 0.107],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  t.loft(
    lead,
    [
      [0.177, 0.383, 0.364, 0.109],
      [0.195, 0.384, 0.363, 0.109],
      [0.226, 0.35, 0.339, 0.096],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  milled(t, seal, [0, 0.709, -0.262], 0.374, 0.603, 0.062, 0.047, 0.009, 3)
  milled(t, lead, [0, 0.709, -0.291], 0.34, 0.568, 0.032, 0.041, 0.005, 4)
  milled(t, graphite, [0, 0.647, -0.309], 0.286, 0.275, 0.028, 0.029, 0.006, 3)
  // Three circular sockets behind a downturned weather hood.
  t.box(lead, [0, 0.788, -0.332], [0.299, 0.032, 0.097], 0.009)
  for (const j of [-1, 0, 1]) {
    const x = j * 0.084
    t.pipe(nickel, [x, 0.676, -0.313], [x, 0.676, -0.341], 0.035, 16)
    t.pipe(seal, [x, 0.676, -0.337], [x, 0.676, -0.355], 0.028, 16)
    t.box(lead, [x, 0.676, -0.355], [0.032, 0.009, 0.009])
  }
  t.box(seal, [0, 0.895, -0.31], [0.202, 0.105, 0.019], 0.007)
  const status = metal.enamel(ice ? 0xff952d : dry ? 0x7ad9bd : 0xabe297)
  t.box(status, [-0.061, 0.895, -0.32], [0.044, 0.053, 0.017], 0.005)
  t.box(nickel, [0.04, 0.895, -0.319], [0.093, 0.016, 0.012])
  for (const s of sides) {
    t.pipe(lead, [s * 0.137, 0.55, -0.299], [s * 0.137, 0.55, -0.33], 0.014, 8)
    t.pipe(lead, [s * 0.137, 0.94, -0.302], [s * 0.137, 0.94, -0.329], 0.014, 8)
    t.box(lead, [s * 0.122, 0.427, -0.304], [0.028, 0.114, 0.052], 0.008)
    t.pipe(graphite, [s * 0.122, 0.404, -0.269], [s * 0.122, 0.404, -0.341], 0.016, 8)
  }
}

// Fold the bezel back to the actual sign face. The legend fills the
// opening itself; it never floats in front of a second, parallel label.
function wayfinding(g: Works, accent: Coating, y: number, s: number) {
  const t = g.g
  const front: V = [s, 0, 0]
  const ring = (x: number, h: number, w: number): V[] => [
    [x * s, y - h, w],
    [x * s, y + h, w],
    [x * s, y + h, -w],
    [x * s, y - h, -w],
  ]
  const back = ring(0.151, 0.138, 0.391),
    outer = ring(0.25, 0.138, 0.391)
  const edge = ring(0.257, 0.109, 0.378),
    inner = ring(0.244, 0.0905, 0.362)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    const outward = ([Z, Y, [0, 0, -1], down] as V[])[i]
    t.face([back[i], back[j], outer[j], outer[i]], accent, outward)
    t.face([outer[i], outer[j], edge[j], edge[i]], alloy, front)
    t.face([edge[i], edge[j], inner[j], inner[i]], graphite, front)
  }
  legend(t, s > 0 ? label.transit : label.wayOut, [s * 0.244, y, 0], 0.724, 0.181, 0.82, [0, 0, -s], Y)
}

// A light blade tied back to its post in Alpine, a snow-plough ridge on
// ice and a stayed, ventilated sun visor over the Badlands power rail.
function crown(g: Works, theme: PortTheme, lod: number, h: number) {
  const t = g.g,
    p = stock[theme],
    edge = fillet[theme],
    pole = stem[theme]
  if (theme === 'badlands') {
    t.loft(
      pole,
      [
        [6.54, 0.08, 0.104, lod ? 0.031 : 0],
        [8.71, 0.077, 0.089, lod ? 0.03 : 0, 0, 0.21],
        [10.23, 0.043, 0.059, lod ? 0.024 : 0, 0, 0.24],
      ],
      [0, 0, 0],
      [Y, X, Z],
    )
    for (const z of [1.91, 3.99]) {
      const x = z < 3 ? -0.044 : 0.044
      const stay: V = [x, 10.135, 0.24]
      const cleat: V = [x, h + 0.12, z]
      if (!lod) t.beam(graphite, stay, cleat, 0.044)
      else t.pipe(graphite, stay, cleat, 0.023, lod === 2 ? 10 : 5)
      t.box(bronze, [0, h + 0.113, z], [0.246, 0.204, 0.164], lod === 2 ? 0.022 : 0)
      if (lod === 2) {
        const point = (u: number): V => [x, stay[1] + (cleat[1] - stay[1]) * u, stay[2] + (z - stay[2]) * u]
        t.pipe(pole, point(0.644), point(0.859), 0.044, 12)
        for (const s of [0.64, 0.827]) t.pipe(edge, point(s), point(s + 0.036), 0.056, 12)
        for (const s of sides) t.pipe(nickel, [s * 0.096, h + 0.101, z], [s * 0.138, h + 0.101, z], 0.034, 6)
      }
    }
    t.loft(
      p.flank,
      [
        [1.55, 0.261, 0.046, lod ? 0.021 : 0],
        [2.41, 0.385, 0.048, lod ? 0.022 : 0],
        [4.54, 0.308, 0.041, lod ? 0.019 : 0],
      ],
      [0, h + 0.179, 0],
      [Z, X, Y],
    )
    if (lod) {
      t.pipe(bronze, [-0.087, 10.122, 0.24], [0.087, 10.122, 0.24], 0.081, lod === 2 ? 14 : 6)
      for (const s of sides) {
        t.loft(
          p.trim,
          [
            [1.57, 0.02, 0.025, 0.008, s * 0.249],
            [2.417, 0.02, 0.025, 0.008, s * 0.379],
            [4.53, 0.02, 0.025, 0.008, s * 0.302],
          ],
          [0, h + 0.162, 0],
          [Z, X, Y],
        )
      }
    }
  } else {
    const ice = theme === 'ice'
    // A brace with a stepped shoulder and an open sky slot. Each end
    // sinks inside its bearing rather than meeting it at a tangent.
    const stations: Section[] = ice
      ? [
          [h - 1.866, 0, 0.36, 0.122, 0.167],
          [h - 1.476, 0.24, 0.63, 0.115, 0.103],
          [h - 0.584, 1.153, 0.85, 0.102, 0.085],
          [h - 0.288, 1.482, 0.92, 0.115, 0.123],
          [h - 0.043, 1.769, 1.21, 0.128, 0.139],
        ]
      : [
          [h - 2.537, 0.037, 0.31, 0.083, 0.086],
          [h - 2.134, 0.215, 0.47, 0.076, 0.069],
          [h - 1.253, 0.899, 0.74, 0.047, 0.052],
          [h - 0.401, 1.54, 0.54, 0.072, 0.054],
          [h - 0.041, 1.821, 1.13, 0.094, 0.098],
        ]
    sweep(
      g,
      stations.map(([y, z, a, w, r]) => {
        const row = lod
          ? [
              [0.68, 1],
              [1, 0.41],
              [0.57, -1],
              [-0.57, -1],
              [-1, 0.41],
              [-0.68, 1],
            ]
          : [
              [0.69, 1],
              [0.8, -1],
              [-0.8, -1],
              [-0.69, 1],
            ]
        return row.map(([x, q]): V => [x * w, y - r * q * Math.sin(a), z + r * q * Math.cos(a)])
      }),
      lod ? [p.trim, edge, pole, edge, p.trim, graphite] : [edge, pole, edge, p.trim],
      graphite,
    )
    if (ice) {
      // Raised centre sheds ice to both sides, hemmed edges shield the
      // gasket. This ridge has two feet seated directly on the top rail.
      sweep(
        g,
        [
          [1.38, 0.217, 0.217],
          [2.2, 0.364, 0.331],
          [4.489, 0.294, 0.204],
        ].map(([z, w, y]): V[] => [
          [-w, h + 0.081, z],
          [0, h + y, z],
          [w, h + 0.081, z],
          [w * 0.71, h + 0.036, z],
          [-w * 0.71, h + 0.036, z],
        ]),
        [p.rib, p.rib, p.trim, graphite, p.trim],
        pole,
      )
      if (lod)
        for (const s of sides) {
          t.loft(
            p.trim,
            [
              [1.41, 0.026, 0.02, 0.008, s * 0.211],
              [2.204, 0.026, 0.02, 0.008, s * 0.36],
              [4.47, 0.026, 0.02, 0.008, s * 0.289],
            ],
            [0, h + 0.082, 0],
            [Z, X, Y],
          )
        }
    }
    if (!lod) return
    const y = stations[0][0]
    t.loft(
      pole,
      [
        [y - 0.21, 0.133, 0.156, 0.046],
        [y + 0.062, 0.155, 0.206, 0.047, 0, 0.041],
        [y + 0.193, 0.117, 0.157, 0.043],
      ],
      [0, 0, 0],
      [Y, X, Z],
    )
    for (const s of sides) {
      t.pipe(edge, [s * 0.096, y, 0.114], [s * 0.169, y, 0.114], 0.072, lod === 2 ? 18 : 7)
      if (lod === 2) {
        t.pipe(graphite, [s * 0.166, y, 0.114], [s * 0.18, y, 0.114], 0.056, 12)
        t.pipe(nickel, [s * 0.176, y, 0.114], [s * 0.192, y, 0.114], 0.039, 6)
        const trace = stations.map(([y, z, a, w, r]): V => [
          s * w * 0.64,
          y - 0.51 * r * Math.sin(a),
          z + 0.51 * r * Math.cos(a),
        ])
        formedTube(t, p.trim, trace, 0.014, 0.092, 7)
      }
    }
  }
  if (lod) {
    // Slip-fit weather cap also closes the two conduits running along
    // the neck. The open inner ends of the head trays face away from rain.
    t.loft(
      graphite,
      [
        [4.425, 0.102, 0.091, 0.036],
        [4.542, 0.093, 0.09, 0.034],
        [4.582, 0.059, 0.061, 0.025],
      ],
      [0, h, 0],
      [Z, X, Y],
    )
    if (lod === 2)
      for (const z of [1.668, 3.124, 4.424]) {
        t.loft(
          edge,
          [
            [z - 0.029, 0.133, 0.111, 0.034],
            [z + 0.029, 0.132, 0.11, 0.032],
          ],
          [0, h, 0],
          [Z, X, Y],
        )
        for (const s of sides) t.pipe(pole, [s * 0.127, h, z], [s * 0.145, h, z], 0.021, 6)
      }
  }
}

// A service chase is visible in profile from the street. It is on
// the side of the boot, clear of the kerb lock and rear supply door.
function distribution(g: Works, theme: PortTheme, lod: number) {
  const t = g.g, p = stock[theme]
  const dry = theme === 'badlands', ice = theme === 'ice'
  for (const hand of sides) {
    const at = (x: number, y: number, z: number): V => [hand*x,y,z]
    const back = ice ? p.frame : dry ? graphite : p.dark
    t.box(back,at(.252,.686,.009),[.052,.546,.29])
    if (!lod) continue
    if (ice) {
      // Insulated riser with a recessed heat strip behind guard fins.
      t.box(fillet.ice,at(.277,.717,-.056),[.066,.525,.107])
      t.box(p.flank,at(.271,.697,.112),[.049,.482,.047])
      t.box(bronze,at(.282,.704,.049),[.014,.408,.044])
      for (const y of [.504,.884]) {
        t.box(graphite,at(.299,y,.013),[.052,.066,.293])
        if (lod===2) for (const z of [-.076,.098])
          t.pipe(nickel,at(.319,y,z),at(.338,y,z),.014,6)
      }
    } else if (dry) {
      // Removable sediment jar drawer with an overhanging catch.
      t.box(p.rib,at(.292,.601,.01),[.084,.371,.253])
      t.box(bronze,at(.316,.784,.008),[.082,.054,.272])
      t.box(p.dark,at(.339,.642,.018),[.025,.082,.162])
      t.box(alloy,at(.359,.65,.014),[.022,.036,.156])
      if (lod===2) for (const z of [-.089,.101]) {
        t.box(graphite,at(.331,.522,z),[.028,.185,.044])
        t.pipe(nickel,at(.34,.471,z),at(.358,.471,z),.019,8)
      }
    } else {
      // Wet-climate shroud drains over the lower side of the casting.
      // End the shroud inside the drip line of the bottom louvre.
      t.box(stem.alpine,at(.276,.707,.009),[.034,.39,.241])
      const steps=lod===2?6:3
      for (let i=0;i<steps;i++) {
        const y=.574+.292*i/steps
        t.beam(fillet.alpine,at(.293,y,-.092),at(.299,y+.039,.11),lod===2?.027:.042,.055)
      }
      t.box(p.flank,at(.305,.887,.014),[.08,.051,.275])
    }
  }
}

export function lantern(g: Works, theme: PortTheme, lod: number) {
  const t = g.g,
    p = stock[theme],
    ice = theme === 'ice',
    dry = theme === 'badlands'
  const { crown: h, walk: y, lamps, street, path } = schedules[theme]
  const pole = stem[theme],
    edge = fillet[theme]
  crook(g, theme, lod)
  footway(g, theme, lod, y)
  crown(g, theme, lod, h)
  for (const lamp of lamps) {
    const rear = lamp[2] < 0
    head(
      g,
      theme,
      lod,
      ice ? stem.ice : dry ? p.flank : p.frame,
      metal.optic(rear ? path : street),
      rear ? y : h,
      lamp,
    )
  }
  // A low, draining base with a continuous side recess for the sockets.
  // Even the distance mesh carries the foundation, collar and marker:
  // those are what read from the opposite kerb behind passing traffic.
  t.loft(
    pole,
    [
      [0, 0.38, 0.36, 0.107],
      [0.19, 0.38, 0.36, 0.107],
      [0.33, 0.27, 0.277, 0.08],
      [1.09, 0.237, 0.258, 0.071],
      [1.24, 0.181, 0.19, 0.05],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  t.loft(
    p.trim,
    [
      [1.052, 0.246, 0.264, lod ? 0.079 : 0],
      [1.128, 0.242, 0.261, lod ? 0.076 : 0],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  distribution(g,theme,lod)
  if(theme==='alpine' && lod) bootWeather(g,lod)
  const sign = ice ? 2.73 : dry ? 2.38 : 2.57
  if (!lod) {
    // Carry the actual wayfinding aperture on the resident model.
    // A bare solid stripe here reads as an unlit hazard beacon.
    t.loft(
      graphite,
      [
        [sign - .238, .153, .188, 0],
        [sign - .146, .203, .409, 0],
        [sign + .151, .203, .409, 0],
        [sign + .214, .152, .181, 0],
      ],
      [0,0,0],
      [Y,X,Z],
    )
    for (const s of sides) wayfinding(g,p.trim,sign,s)
    t.box(p.dark,[0,.672,.262],[.303,.553,.075])
    t.box(graphite,[0,.709,-.262],[.374,.603,.069])
    return
  }
  // A two-sided direction finder hangs in a tapering die casting. The
  // legends are actual insets, with the gasket set behind the nickel edge.
  t.loft(
    graphite,
    [
      [sign - 0.248, 0.159, 0.191, 0.051],
      [sign - 0.172, 0.209, 0.408, 0.049],
      [sign + 0.156, 0.21, 0.413, 0.046],
      [sign + 0.237, 0.152, 0.176, 0.044],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  for (const s of sides) wayfinding(g, p.trim, sign, s)
  for (const s of sides) {
    t.loft(
      edge,
      [
        [sign + s * 0.248 - 0.029, 0.19, 0.2, 0.061],
        [sign + s * 0.248 + 0.029, 0.19, 0.2, 0.061],
      ],
      [0, 0, 0],
      [Y, X, Z],
    )
    t.pipe(p.frame, [s * 0.156, 1.16, -0.093], [s * 0.156, sign - 0.151, -0.093], 0.035, lod === 2 ? 12 : 5)
    if (lod === 2) {
      for (const k of [1.34, sign - 0.393]) {
        t.pipe(edge, [s * 0.156, k, -0.093], [s * 0.156, k + 0.054, -0.093], 0.047, 12)
        t.box(graphite, [s * 0.133, k + 0.027, -0.093], [0.046, 0.063, 0.089], 0.007)
      }
    }
  }
  if (lod < 2) {
    // Keep the service module as an inset shadow when the near hardware
    // is unloaded. The hinges stay on the pedestrian side of the pole.
    t.box(graphite, [0, 0.709, -0.262], [0.374, 0.603, 0.069])
    t.box(edge, [0, 0.709, -0.287], [0.333, 0.564, 0.044])
    t.box(p.dark, [0, 0.672, 0.262], [0.303, 0.553, 0.075])
    return
  }
  service(g, dry, ice)
  for (const s of sides) {
    for (const z of [-0.238, 0.238]) {
      t.pipe(graphite, [s * 0.268, 0.218, z], [s * 0.268, 0.278, z], 0.049, 12)
      t.pipe(nickel, [s * 0.268, 0.263, z], [s * 0.268, 0.319, z], 0.038, 6)
    }
    // Watertight cable glands terminate at the top of the footway arm.
    formedTube(
      t,
      dry ? bronze : edge,
      [
        [s * 0.072, y - 0.297, -0.183],
        [s * 0.072, y + 0.071, -0.424],
        [s * 0.072, y + 0.071, -0.814],
        [s * 0.072, y - 0.056, -1.113],
      ],
      0.022,
      0.082,
      8,
    )
  }
  for (const q of [-0.533, -0.769]) {
    t.box(graphite, [0, y + 0.029, q], [0.214, 0.127, 0.034], 0.007)
    t.box(alloy, [0, y + 0.095, q], [0.201, 0.017, 0.038], 0.004)
  }
  milled(t, graphite, [0, 0.68, 0.265], 0.316, 0.56, 0.076, 0.038, 0.009, 3)
  // A keyed disconnect faces the kerb. Leave clearance for the lock
  // barrel above the five ventilation slots.
  t.pipe(alloy, [0, 0.787, 0.299], [0, 0.787, 0.319], 0.075, 22)
  t.pipe(graphite, [0, 0.787, 0.316], [0, 0.787, 0.335], 0.062, 20)
  t.pipe(bronze, [0, 0.787, 0.333], [0, 0.787, 0.353], 0.036, 16)
  t.box(graphite, [0, 0.787, 0.353], [0.009, 0.044, 0.004])
  for (const x of [-0.122, 0.122])
    for (const d of [-0.221, 0.221]) captive(t, [x, 0.68 + d, 0.303], 0.038, false)
  for (let i = 0; i < 5; i++) t.box(alloy, [0, 0.526 + i * 0.028, 0.303], [0.213, 0.013, 0.022])
}
