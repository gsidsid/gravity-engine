// Standalone structures for the kit parts that depend on an existing
// wall, landing or soffit. The whole building reserves one patch of
// paving. A detail change replaces the contents AND their host together.
import { pavilionSigns } from '../../citykit/tenants/streets'
import type { PortTheme } from '../../berths/reserve'
import { drawCityPlacement, type CityTransform } from '../../citykit'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import { inscription } from '../estates/front'
import type { Piece } from '../fittings'
import { stock } from '../terminal/profiles'

type Part = CityTransform & { id: string }
type Site = {
  name: string
  width: number
  depth: number
  height: number
  clear: number[]
  parts: Part[]
  shop?: boolean
}
type Stall = Site & { soffit: number; wall?: number; letter: number }
const place = (id: string, x = 0, y = 0, z = 0, yaw = 0): Part => ({ id, at: [x, y, z], yaw })
const quarters = (id: string, x = 0, y = 0, z = 0, yaw = 0) => place('life-foundry-' + id, x, y, z, yaw)
const hanger = (id: string, x = 0, y = 0, z = 0, yaw = 0) =>
  place('suspended-utility-' + id, x, y, z, yaw)
const hands = [-1, 1]
const steel = metal.turned(0x98a2a1)
const rubber = metal.elastic(0x161d20)
const cream = metal.ceramic(0xf8e7c3)

// Origins follow the foundry shop drawings. In particular the brushes
// and bell bolt to the entrance surround, not to its backing wall.
const stalls: Stall[] = [
  {
    name: 'BROTH',
    letter: 0xffbc64,
    shop: true,
    width: 5.16,
    depth: 3.06,
    height: 6.23,
    clear: [0.45, 0.38, 1.22, 0.51],
    wall: -1.09,
    soffit: 4.94,
    parts: [
      quarters('kitchen-bay'),
      quarters('hotplate', 0.87, 0.934, 0.44),
      hanger('smoke-pickup', 0.68, 0.34, 0.11),
    ],
  },
  {
    name: 'BATHS',
    letter: 0x77ddcf,
    shop: true,
    width: 4.86,
    depth: 4.33,
    height: 5.67,
    clear: [0.47, 0.52, 1.45, 0.45],
    wall: 0.17,
    soffit: 4.94,
    parts: [
      quarters('tenement-door', 0, 0, 1.06),
      quarters('door-chime', -1.16, 1.13, 1.6),
      quarters('brush-rack', 1.19, 0.19, 1.635),
      hanger('door-curtain', 0, 0.34, 1.34),
    ],
  },
  {
    name: 'STEAM PRESS',
    letter: 0xff9c80,
    shop: true,
    width: 10.41,
    depth: 3.48,
    height: 5.04,
    clear: [0.44, 0.32, 1.05, 0.59],
    wall: -1.185,
    soffit: 4.3,
    parts: [
      quarters('airing-balcony', -2.23),
      quarters('peg-tray', -0.95, 1.116, 0.711),
      quarters('press-table', 1.76, 0, 0.721),
      quarters('clothes-iron', 2.284, 0.899, 0.733),
      quarters('heat-bank', 4.329, 0.078, 0.684, -Math.PI / 2),
    ],
  },
  {
    name: 'CHARGE',
    letter: 0x97e5ad,
    width: 5.37,
    depth: 3.74,
    height: 6.61,
    clear: [0.42, 0.56, 1.37, 0.47],
    soffit: 5.88,
    parts: [
      place('utility-foundry-gantry-charge'),
      place('transit-foundry-plover-trike', 0.758, 0, 0.176),
    ],
  },
  {
    name: 'TOOL HIRE',
    letter: 0xffd882,
    shop: true,
    width: 9.24,
    depth: 3.53,
    height: 5.34,
    clear: [0.58, 0.34, 1.05, 0.42],
    soffit: 4.6,
    wall: -1.24,
    parts: [
      hanger('tool-balancer', -1.978, 0, 0.414),
      hanger('fume-arm', 1.49, 0, 0.041),
      place('daily-life-tool-cell-cradle', -3.418, 0.94, 0.313),
      place('construction-conduit-bender', 1.63, 0, 0.28),
    ],
  },
  {
    name: 'FLEET WASH',
    letter: 0x9edcf8,
    width: 8.56,
    depth: 10.04,
    height: 5.35,
    clear: [0.71, 0.61, 1.37, 0.46],
    soffit: 4.6,
    // The two spray bars join at a common flange above the roller lane.
    // Offset equipment keeps the low lance over the raised drain.
    parts: [
      hanger('height-limiter', -1.19, 0, 4.17),
      hanger('door-curtain', -1.19, 0, 1.65),
      hanger('deluge-head', -2.251, 0, -0.43),
      hanger('deluge-head', -0.129, 0, -0.43),
      hanger('inspection-pendant', -1.19, 0, -3.17),
      place('construction-twin-drum-roller', -1.19, 0, -3.17),
      hanger('wash-reel', 2.31, 0, -3.17, -Math.PI / 2),
      place('street-furniture-inspection-grille', 2.31, 0, -3.17),
    ],
  },
]
const gallery: Site = {
  name: 'ALLOCATION WALK',
  width: 10.62,
  depth: 5.22,
  height: 4.86,
  clear: [1.41, 0.83, 0.32, 0.51],
  parts: [
    place('public-foundry-gallery'),
    place('public-foundry-draft-monitor', 0, 0, 0.8),
    place('public-foundry-wage', -1.815, 0.6695, -0.8695),
    place('public-foundry-petition', 1.815, 1.003, -1.079),
  ],
}
const lookout: Site = {
  name: 'OVERLOOK',
  width: 20.18,
  depth: 5.99,
  height: 6.23,
  clear: [2, 0.68, 0.68, 0.72],
  // Horizontal alignment of the public gallery, walkway and stair.
  // The matched second-storey landings are at 3.24 m.
  parts: [
    place('public-space-balcony-lookout', -7.5675, 0, 0, Math.PI / 2),
    place('public-space-aerial-footbridge', -1.37, 0, 0, Math.PI / 2),
    place('public-space-service-stair', 6.163, 0, 0, Math.PI / 2),
  ],
}

function fittings(g: Works, theme: PortTheme) {
  const p = stock[theme],
    t = g.g
  const box = (m: Coating, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) =>
    t.box(m, [x, y, z], [w, h, d], r)
  return { t, p, box }
}

// Cut letters on the fascia and on the opposite, vehicle-facing side.
// Only the lettering vertices and normals turn to face passing traffic.
function lettering(
  g: Works,
  name: string,
  centre: V,
  w: number,
  h: number,
  ink: Coating,
  raised: boolean,
  reverse: boolean,
) {
  const t = g.g,
    start = t.pos.length
  inscription(g, name, centre, w, h, ink, raised, true)
  if (reverse)
    for (let i = start; i < t.pos.length; i += 3) {
      t.pos[i] = -t.pos[i]
      t.pos[i + 2] = -t.pos[i + 2]
      t.norm[i] = -t.norm[i]
      t.norm[i + 2] = -t.norm[i + 2]
    }
}

function coffer(g: Works, theme: PortTheme, stall: Stall, lod: number) {
  const { p, t, box } = fittings(g, theme)
  const { name, soffit: y, wall, letter } = stall
  const u = stall.width * 0.5,
    v = stall.depth * 0.5
  const ink = metal.optic(letter)
  const meal = name === 'BROTH',
    bath = name === 'BATHS',
    press = name === 'STEAM PRESS',
    shop = name === 'TOOL HIRE',
    wash = name === 'FLEET WASH'
  const trim = meal
    ? metal.enamel(0x87372c)
    : press
      ? metal.enamel(0x31516c)
      : bath
        ? metal.satin(0x466c66)
        : p.trim
  // Cantilevered eaves return over the top of the illuminated frieze.
  box(p.frame, 0, y + 0.124, 0, 2 * u - 0.14, 0.248, 2 * v - 0.16)
  box(p.rib, 0, y + 0.373, 0, 2 * u - 0.28, 0.31, 2 * v - 0.34)
  box(p.shell, 0, y + 0.579, 0, 2 * u - 0.08, 0.121, 2 * v - 0.04, lod ? 0.045 : 0)
  const limit = Math.min(5.26, u * 1.38)
  for (const s of hands) {
    const x = s * (u - 0.336)
    const front = v - 0.374
    for (const z of [-front, front]) {
      box(p.frame, x, y * 0.5, z, 0.162, y, 0.198)
      if (!lod) continue
      box(steel, x, 0.118, z, 0.236, 0.236, 0.274, 0.031)
      box(trim, x, 1.069, z, 0.184, 0.349, 0.229)
      box(p.rib, x, y - 0.215, z, 0.206, 0.394, 0.258)
      t.beam(p.frame, [x, y - 0.739, z], [x - s * 0.42, y + 0.018, z], 0.067, 0.086)
    }
    box(trim, 0, y + 0.281, s * (v - 0.136), 2 * u - 0.12, 0.472, 0.188)
    box(rubber, 0, y + 0.271, s * (v - 0.088), limit + 0.298, 0.422, 0.119)
    box(ink, s * (u - 0.271), y + 0.241, s * (v - 0.04), 0.204, 0.068, 0.046)
    if (lod) {
      lettering(
        g,
        name,
        [0, y + 0.273, v - (lod === 2 ? 0.006 : 0.017)],
        limit,
        0.383,
        ink,
        lod === 2,
        s < 0,
      )
      for (const r of hands) {
        const d = u - (limit + 0.298) * 0.5 - 0.436
        if (d > 0.05) box(ink, r * (u - 0.336 - d * 0.5), y + 0.26, s * (v - 0.036), d, 0.037, 0.022)
      }
      box(p.dark, x, y - 0.064, 0, 0.249, 0.162, 2 * v - 0.612)
      box(ink, x, y - 0.143, 0, 0.088, 0.032, 2 * v - 1.04)
    } else box(ink, 0, y + 0.279, s * (v - 0.024), limit * 0.58, 0.101, 0.018)
  }
  if (wall !== undefined) {
    const back = -v + 0.161
    // The bath has an enclosed changing room behind its threshold.
    box(p.frame, 0, y * 0.5, (wall + back) * 0.5, 2 * u - 0.72, y, wall - back)
    box(p.glass, 0, y * 0.479, back - 0.022, 2 * u - 0.889, y * 0.45, 0.069)
    box(p.dark, 0, 0.402, back - 0.041, 2 * u - 0.78, 0.804, 0.118)
    box(trim, 0, y * 0.72, back - 0.072, 2 * u - 0.824, 0.213, 0.111)
    box(ink, 0, y * 0.689, back - 0.089, 2 * u - 1.08, 0.026, 0.048)
    if (lod) {
      const n = Math.ceil((2 * u - 0.932) / 1.38)
      for (let j = 0; j <= n; j++) {
        const x = (2 * u - 0.932) * (j / n - 0.5)
        box(p.flank, x, y * 0.477, back - 0.073, 0.061, y * 0.464, 0.117)
        if (j === n) continue
        const mid = x + ((2 * u - 0.932) * 0.5) / n
        if (bath || j % 3 === 1) {
          for (let k = 0; k < (lod === 2 ? 13 : 4); k++)
            box(
              p.rib,
              mid,
              y * 0.3 + k * y * (lod === 2 ? 0.029 : 0.107),
              back - 0.08,
              (2 * u - 0.932) / n - 0.076,
              0.034,
              0.071,
            )
        } else box(ink, mid, y * 0.449, back - 0.059, (2 * u - 0.932) / n - 0.126, 0.039, 0.019)
      }
      for (const r of hands) {
        box(p.flank, r * (u - 0.416), y * 0.42, back - 0.082, 0.101, y * 0.83, 0.093)
        if (bath)
          box(trim, r * (u - 0.359), y * 0.62, (wall + back) * 0.5, 0.083, 0.137, wall - back - 0.11)
      }
    }
  }
  if (meal) {
    // A 506 mm riser exits the hood through the weathering course.
    t.pipe(steel, [0.68, y, 0.11], [0.68, y + 1.09, 0.11], 0.253, lod ? 12 : 5)
    t.pipe(p.frame, [0.68, y + 1.035, 0.11], [0.68, y + 1.19, 0.11], 0.353, lod ? 12 : 5)
    if (lod) t.pipe(trim, [0.68, y + 0.804, 0.11], [0.68, y + 0.89, 0.11], 0.278, 12)
  }
  if (press) {
    // Right return is exactly on the cleat of the radiant heat bank.
    box(p.rib, 4.75, y * 0.5, 0.152, 0.272, y, 2.875)
    if (lod)
      for (let i = 0; i < 5; i++) box(steel, 0.189 + 0.778 * i, y - 0.171, 0.23, 0.046, 0.331, 1.62)
  }
  if (shop) {
    // The suspended tool never descends over the aisle.
    box(p.dark, -2.543, 0.873, 0.302, 2.28, 0.134, 1.06)
    for (const x of [-3.446, -1.64]) box(p.flank, x, 0.421, 0.294, 0.144, 0.842, 0.924)
    box(trim, -2.543, 0.761, 0.612, 1.879, 0.118, 0.302)
    box(ink, -2.543, 0.82, 0.833, 1.868, 0.033, 0.012)
  }
  if (wash) {
    for (const x of [-3.246, 0.866]) {
      box(cream, x, 0.006, 0, 0.084, 0.012, 9.957)
      if (lod)
        for (let i = 0; i < 8; i++) box(trim, x + 0.142, 0.008, -4.481 + 1.265 * i, 0.109, 0.016, 0.491)
    }
    for (const s of hands) box(p.frame, s * (u - 0.336), y * 0.5, 0, 0.162, y, 0.198)
    if (lod)
      for (const s of hands) {
        const x = -1.19 + 2.122 * s
        t.pipe(steel, [x, 4.096, -0.43], [x + s * 0.214, 4.096, -0.43], 0.061, 9)
        t.pipe(steel, [x + s * 0.214, 4.096, -0.43], [x + s * 0.214, 4.612, -0.43], 0.06, 9)
      }
  }
  if (!shop && !wash && wall === undefined) {
    // Inductive parking lane. The offset trike lines up with the shoe.
    for (const x of [-0.131, 1.647]) box(cream, x, 0.006, 0.066, 0.056, 0.012, 3.49)
    box(trim, 0.758, 0.077, -1.493, 1.429, 0.154, 0.144)
    if (lod) for (const s of hands) box(ink, 0.758 + s * 0.563, 0.097, -1.414, 0.091, 0.049, 0.023)
  }
  if (meal && lod) {
    // A dropped cup and its folded order slip against the stall foot.
    const a: V = [1.984, 0.002, 1.21],
      b: V = [1.888, 0.002, 1.253],
      c: V = [2.037, 0.033, 1.336]
    t.face([a, b, c], cream, [0, 1, 0])
    t.face([b, c, [2.014, 0.002, 1.407]], p.rib, [0, 1, 0])
    t.pipe(cream, [-2.126, 0.034, 1.385], [-1.997, 0.044, 1.347], 0.033, 9, 0.044)
    t.pipe(trim, [-2.075, 0.04, 1.37], [-2.036, 0.042, 1.359], 0.041, 9, 0.044)
    t.pipe(rubber, [-1.998, 0.044, 1.347], [-1.995, 0.044, 1.346], 0.037, 9)
  }
  pavilionSigns(g, theme, name, lod)
  if (lod === 0) {
    if (meal || press || bath) {
      box(trim, press ? -2.23 : 0, 1.587, 0.079, press ? 4.17 : 3.651, 3.174, 1.948)
      box(p.glass, press ? -2.23 : 0, 1.692, 1.036, press ? 3.44 : 2.91, 1.298, 0.09)
      box(ink, press ? -2.23 : 0, 2.435, 1.065, 2.961, 0.091, 0.068)
      if (press) box(p.rib, 1.76, 0.439, 0.721, 1.684, 0.878, 0.848)
    } else {
      box(p.rib, wash ? -1.19 : shop ? 1.4 : 0.758, 0.557, wash ? -3.17 : 0, 1.12, 1.114, 1.81)
      box(trim, wash ? -1.19 : shop ? 1.4 : 0.758, y - 0.513, 0, 1.696, 1.026, 0.92)
    }
    return
  }
  g.lamp([-0.13, y - 0.117, v - 0.476], letter, 1.71)
  if (lod === 2) {
    // Rain chain, copper collars and a dark splash boot at each return.
    for (const s of hands) {
      const x = s * (u - 0.18)
      t.pipe(steel, [x, 0.123, -v + 0.299], [x, y + 0.163, -v + 0.299], 0.045, 9)
      t.pipe(p.frame, [x, 0, -v + 0.299], [x, 0.262, -v + 0.299], 0.074, 9)
      for (const h of [0.379, 1.963, 3.276])
        t.pipe(trim, [x, h, -v + 0.299], [x, h + 0.052, -v + 0.299], 0.065, 8)
    }
    box(p.frame, 0, y + 0.673, -0.71, 1.329, 0.084, 0.682)
    for (let i = 0; i < 8; i++) box(steel, -0.521 + i * 0.148, y + 0.718, -0.71, 0.072, 0.016, 0.614)
  }
}

function landings(g: Works, theme: PortTheme, lod: number) {
  const { p, t, box } = fittings(g, theme)
  if (!lod) {
    box(p.frame, 0, 0.209, 0, 8.595, 0.418, 5.18)
    box(p.dark, 0, 2.019, -1.879, 8.57, 3.212, 1.401)
    box(p.shell, 0, 4.275, 0, 8.59, 0.88, 5.18)
    for (const s of hands) {
      box(p.rib, 3.986 * s, 2.157, 2.292, 0.389, 3.489, 0.421)
      box(p.glass, 1.815 * s, 1.962, -1.123, 2.188, 2.149, 0.449)
      box(p.light, 1.815 * s, 3.132, -0.949, 1.964, 0.081, 0.298)
    }
  }
  for (const s of hands) {
    for (let j = 0; j < 3; j++) {
      const x = s * (4.466 + j * 0.332),
        height = 0.42 - 0.14 * j
      box(p.rib, x, height * 0.5, 0.8, 0.332, height, 2.269)
      if (lod) box(j ? p.flank : p.light, x + s * 0.12, height + 0.004, 0.8, 0.039, 0.008, 2.184)
    }
    for (const z of [-0.306, 1.906]) {
      for (const j of [0, 2]) {
        const h = 0.42 - 0.14 * j
        box(p.frame, s * (4.466 + j * 0.332), h + 0.45, z, 0.063, 0.9, 0.063)
      }
      t.beam(steel, [s * 4.41, 1.346, z], [s * 5.246, 0.993, z], 0.061, 0.056)
    }
  }
}

function skywalk(g: Works, theme: PortTheme) {
  // Keep the open space under the span even at the silhouette level.
  const { p, t, box } = fittings(g, theme)
  box(p.frame, -7.568, 2.961, 0, 4.82, 0.556, 5.908)
  for (const s of hands) {
    box(p.rib, -7.568, 1.386, s * 1.816, 2.67, 2.772, 0.405)
    box(p.glass, -7.568, 3.695, s * 2.849, 4.822, 1.036, 0.134)
    box(p.frame, -1.37, 3.451, s * 1.337, 7.614, 0.53, 0.19)
    box(p.light, -1.37, 3.42, s * 1.442, 7.595, 0.088, 0.03)
    t.beam(p.frame, [2.616, 4.38, s * 1.16], [9.614, 1.087, s * 1.16], 0.123, 0.136)
  }
  box(p.shell, -1.37, 5.814, 0, 7.613, 0.273, 2.964)
  box(p.frame, -1.37, 3.081, 0, 7.621, 0.318, 2.947)
  t.beam(p.frame, [2.373, 3.087, 0], [9.664, 0.143, 0], 0.242, 2.55)
  box(p.flank, 2.836, 3.121, 0, 0.922, 0.239, 2.42)
  for (let i = 0; i < 20; i++)
    box(p.rib, 3.47 + i * 0.329, 3.24 - 0.162 * i - 0.081, 0, 0.329, 0.162, 2.31)
  for (const z of [-1.309, 1.309]) {
    for (let i = 0; i < 5; i++) box(p.flank, -4.59 + i * 1.61, 4.463, z, 0.128, 2.53, 0.361)
    box(p.glass, -1.37, 4.637, z, 7.544, 1.883, 0.293)
  }
}

export function pavilions(theme: PortTheme, entries: Map<string, Piece>) {
  function mount(site: Site, host: (g: Works, level: number) => void) {
    const { name, width, depth, height, clear, parts, shop } = site
    // A reduced catalogue (or a climate without one attachment) must
    // never silently produce an empty stand or shape without its host.
    if (!parts.every((part) => entries.has(part.id))) return
    const id = 'pavilion ' + name
    entries.set(id, {
      id,
      width,
      depth,
      height,
      clear,
      shop,
      floor: true,
      stock: parts.map((p) => p.id),
      radius: Math.min(280, 135 + 12 * width),
      // The covered skywalk already costs as much as several shops.
      // Keep the joined stairs but avoid a second full high-detail copy.
      inspect: site !== lookout,
      far: (g) => host(g, 0),
      build(g, near) {
        host(g, near ? 2 : 1)
        // Hero hardware is concentrated at eye level and within reach.
        // A complete large foundry drawing can exceed 200k triangles.
        for (const part of parts) {
          const fine =
            near &&
            /hotplate|door-chime|brush-rack|peg-tray|clothes-iron|tool-cell-cradle|inspection-grille|draft-monitor/.test(
              part.id,
            )
          drawCityPlacement(g, part, theme, fine)
        }
      },
    })
  }
  for (const s of stalls) mount(s, (g, lod) => coffer(g, theme, s, lod))
  mount(gallery, (g, lod) => landings(g, theme, lod))
  mount(lookout, (g, lod) => {
    if (!lod) skywalk(g, theme)
  })
}
