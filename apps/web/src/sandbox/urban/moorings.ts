// High city around the dry docks. X and Z are in the local plan of the
// excavation. Heights above sea level enter only in the parent's pose.
// All paving, including the guidance marks, is one partition at y = 0.
import type { PortTheme } from '../berths/reserve'
import { Inlay, octagon, type Plan } from '../frontage/inlay'
import { finish } from '../frontage/stock'
import { letters } from '../frontage/sign'
import { Works, tile } from '../port/kit'
import { metal, route, formedTube, gland } from '../port/metalwork'
import { type V, type Coating, Y } from '../vessel/geometry'
import { survey, steel, edge, iron, black, rock, brass, sides } from './lock/survey'
import basins from './basins.json' with { type: 'json' }

const gates = [
  [824, 4, 163, -156],
  [33, -309, 437, 272],
  [100.5, -176, -318, 337],
  [114, -309, -200.5, -159],
  [47.5, -108, 345, -239],
  [279, 110, -119, 123],
]
type Gate = [x: number, y: number, z: number, turn: number, halfWidth: number]

/** North, east, south, west. Local origin at the rim. Headings point
 * outwards, measured in quarter turns from +Z, like a Yard pose. */
export function mooringGates(id: number): Gate[] {
  const [u, v] = basins[id].site
  const [north, east, south, west] = gates[id]
  return [
    [north, 0, -v, 2, 9.8],
    [u, 0, east, 1, 9.8],
    [south, 0, v, 0, 9.8],
    [-u, 0, west, -1, 9.8],
  ]
}

// Service spurs have to pass between the commissioned buildings. Every
// last point is on the ring centreline or an actual through street.
// Both pavement edges follow the centreline through every bend.
const approaches: Plan[][][] = [
  [
    [
      [824, -103],
      [526.2, -103],
    ],
    [[526.2, 4]],
    [[163, 158.2]],
    [
      [-558, -156],
      [-558, -51],
      [-526.2, -51],
    ],
  ],
  [
    [[33, -135.2]],
    [[33, -309]],
    [
      [437, 48],
      [403.2, 48],
    ],
    [
      [-403.2, 272],
      [-403.2, 122],
    ],
  ],
  [
    [[100.5, -169.2]],
    [
      [371, -176],
      [371, -42],
      [326.2, -42],
    ],
    [
      [-318, 312],
      [-326.2, 253],
      [-326.2, 156],
    ],
    [[-318, 337]],
  ],
  [
    [[114, -131.2]],
    [[114, -309]],
    [[-200.5, 131.2]],
    [
      [-463, -159],
      [-463, -131.2],
    ],
  ],
  [
    [[47.5, -109.2]],
    [
      [344, -108],
      [344, -36],
      [312.2, -36],
    ],
    [
      [345, 38],
      [312.2, 38],
    ],
    [
      [-322, -239],
      [-322, -177],
      [-312.2, -129],
      [-312.2, -96],
    ],
  ],
  [
    [[279, -134.2]],
    [[298.2, 110]],
    [[-119, 134.2]],
    [
      [-420, 123],
      [-360, 110],
      [-298.2, 110],
    ],
  ],
]

const road = 0x373c3e,
  stone = 0x777978,
  paint = 0xded6be,
  amber = 0xd29b4b,
  drain = 0x252c2d
type Site = ReturnType<typeof survey> & { u: number; v: number }
function station(g: Works, theme: PortTheme, id: number, detail: boolean): Site {
  const [u, v] = basins[id].site
  return { ...survey(g, theme, id, detail), u, v }
}

function spur(d: Inlay, site: Site, j: number) {
  const [x, , z] = mooringGates(site.id)[j]
  const plan: V[] = [[x, 0, z], ...approaches[site.id][j].map(([x, z]): V => [x, 0, z])]
  const path = route(plan, 15.9, 6)
  const at = (i: number, offset: number): Plan => {
    const { p, tangent } = path[i]
    return [p[0] + offset * tangent[2], p[2] - offset * tangent[0]]
  }
  // Split the same stations at each change of finish. This leaves a true
  // 19.6 m carriageway joint at the district edge, with no buried stripes.
  const bands: [number, number, number][] = [
    [-9.8, drain, finish.drainage],
    [-9.24, stone, finish.plate],
    [-8.41, paint, finish.paint],
    [-8.25, road, finish.nonslip],
    [-4.2825, paint, finish.paint],
    [-4.1675, road, finish.nonslip],
    [-0.2, amber, finish.paint],
    [-0.065, road, finish.nonslip],
    [0.065, amber, finish.paint],
    [0.2, road, finish.nonslip],
    [4.1675, paint, finish.paint],
    [4.2825, road, finish.nonslip],
    [8.25, paint, finish.paint],
    [8.41, stone, finish.plate],
    [9.24, drain, finish.drainage],
    [9.8, drain, finish.drainage],
  ]
  for (let i = 1; i < path.length; i++) {
    for (let k = 1; k < bands.length; k++) {
      const [a, rgb, m] = bands[k - 1],
        b = bands[k][0]
      d.cut([at(i - 1, a), at(i, a), at(i, b), at(i - 1, b)], rgb, m)
    }
  }
  const last = path[path.length - 1],
    [dx, , dz] = last.tangent
  const cross = (s: number, t: number): Plan => [last.p[0] - dx * t + dz * s, last.p[2] - dz * t - dx * s]
  d.cut([cross(-9.8, 0), cross(-9.8, 9.8), cross(9.8, 9.8), cross(9.8, 0)], road, finish.nonslip)
  for (let n = -3; n <= 3; n++) {
    d.stroke(cross(n * 2.34, 11.15), cross(n * 2.34, 13.06), 0.69, paint)
  }
  d.stroke(cross(-7.68, 14.21), cross(-0.39, 14.21), 0.54, paint)
}

function entrance(d: Inlay, s: Site, row: number[]) {
  const [x, z, u, v, , role] = row,
    along = u > v
  const sign = along ? Math.sign(z) : Math.sign(x)
  const span = Math.max(u, v),
    width = Math.min(u, v)
  const front = (along ? Math.abs(z) : Math.abs(x)) - width
  const projection = front - (along ? s.b : s.a)
  const loading = role === 0 || role === 4
  const reach = Math.max(3, projection - 20.85)
  const at = (l: number, t: number): Plan =>
    along ? [x + l, sign * (front - t)] : [sign * (front - t), z + l]
  const panel = (w: number, h: number, rgb: number, m = finish.plate) => {
    d.cut([at(-w, 0), at(w, 0), at(w, h), at(-w, h)], rgb, m)
  }
  // Doors open into a marshalling apron or into the public forecourt.
  // Transverse paths meet the pedestrian band before any traffic stripe.
  const w = loading ? span * 0.8 : Math.min(span * 0.6, 73.1)
  panel(w, reach, s.counter[0], finish.nonslip)
  panel(w - 0.77, Math.max(1.3, reach - 0.77), loading ? 0x5a5c59 : 0x99988c, finish.nonslip)
  if (loading) {
    const count = Math.max(3, Math.floor((2 * w) / 37))
    for (let i = 0; i <= count; i++) {
      const q = ((2 * i) / count - 1) * (w - 2.1)
      d.stroke(at(q, 0.91), at(q, Math.max(1.69, reach - 1.12)), 0.203, amber)
    }
  } else {
    for (const side of sides) {
      d.stroke(at(side * 5.37, 0), at(side * 5.37, reach), 0.24, 0xe3d7b1)
      d.stroke(at(side * 6.82, 0), at(side * 6.82, reach), 0.294, s.lamp[0], finish.guide)
    }
  }
}

export type DockCut = Inlay['cells']

/** The cutout and paint are part of the fixed, level dock. A site's
 * altitude, orientation and retaining walls are applied separately. */
export function cutPromenades(theme: PortTheme) {
  const blank = new Works()
  return basins.map((_, id) => promenade(station(blank, theme, id, false)).cells)
}

function promenade(s: Site, cut?: DockCut) {
  const { u, v, id, a, b } = s
  const deck = s.theme === 'badlands' ? 0x897766 : s.theme === 'ice' ? 0x778187 : 0x82847c
  const d = new Inlay(octagon(0, 0, u, v, 0), s.counter[0])
  if (cut) {
    d.cells = cut
    return d
  }
  d.cut(octagon(0, 0, u - 2.58, v - 2.58, 1.62), deck, finish.nonslip)
  d.cut(octagon(0, 0, u - 3.73, v - 3.73, 0.97), drain, finish.drainage)
  d.cut(octagon(0, 0, u - 4.22, v - 4.22, 0.43), deck, finish.nonslip)
  for (const row of basins[id].wings) entrance(d, s, row)
  // Two cargo halls have a staff door offset from the assembly opening.
  // The lighted path lands on the nearest road, clear of the loading bay.
  if (id === 2 || id === 3) {
    const [x, start, end] = id === 2 ? [172, 192, 167.3] : [-901, -191, -168.8]
    d.stroke([x, start], [x, end], 12.73, stone, finish.nonslip)
    for (const sign of sides) {
      const u = x + sign * 5.84
      d.stroke([u, start], [u, end], 0.167, s.lamp[0], finish.guide)
    }
  }
  // The curved transitway has continuous radii around the four corners
  // of the rectangular shaft. A raised footpath would reduce the landing
  // clearance; use a change of aggregate and inset, heated rails instead.
  function course(r: number, rgb: number, m: number) {
    const points: Plan[] = []
    for (let i = 0; i < 4; i++)
      for (let j = 0; j <= 8; j++) {
        const theta = ((i + j / 8) * Math.PI) / 2
        points.push([
          (i === 0 || i === 3 ? a : -a) + r * Math.cos(theta),
          (i < 2 ? b : -b) + r * Math.sin(theta),
        ])
      }
    d.cut(points, rgb, m)
  }
  course(22.3, drain, finish.drainage)
  course(21.84, stone, finish.plate)
  course(21.4, road, finish.nonslip)
  for (const r of [20.77, 14.11, 12.29, 5.81]) {
    course(r, r > 15 || r < 10 ? paint : edge[0], r > 15 || r < 10 ? finish.paint : finish.machined)
    course(r - 0.16, road, finish.nonslip)
  }
  course(5.03, s.livery[0], finish.paint)
  course(4.66, stone, finish.plate)
  course(1.71, drain, finish.drainage)
  course(1.37, s.lamp[0], finish.guide)
  course(1.19, s.counter[0], finish.plate)
  for (let i = 0; i < 4; i++) spur(d, s, i)
  // The centre is a real void, including the underside. All painted
  // regions are clipped before emitting a single vertex.
  d.cut(octagon(0, 0, a, b, 0), null)
  return d
}

// A wall station is measured from the district centre along its local
// tangent. Positive inset travels into the retaining structure. The same
// section is mitred into the next side at a shared corner.
type Row = [height: number, inset: number, finish: Coating]
class Wall {
  readonly half: number
  readonly wall: number
  readonly x: number
  readonly z: number
  readonly site: Site
  readonly right: V
  readonly normal: V
  constructor(site: Site, i: number, rim = false) {
    this.site = site
    const u = rim ? site.a : site.u,
      v = rim ? site.b : site.v
    this.wall = i % 2 ? u : v
    this.half = i % 2 ? v : u
    this.x = [0, 1, 0, -1][i]
    this.z = [-1, 0, 1, 0][i]
    this.right = [this.z, 0, -this.x]
    this.normal = [this.x, 0, this.z]
  }
  at(q: number, h: number, d: number): V {
    return [q * this.z + (this.wall - d) * this.x, h, -q * this.x + (this.wall - d) * this.z]
  }
  beam(m: Coating, a: V, b: V, w: number, h = w, cut = 0) {
    this.site.g.g.beam(m, this.at(...a), this.at(...b), w, h, cut)
  }
  pipe(m: Coating, a: V, b: V, r: number, n = 8, tip = r) {
    this.site.g.g.pipe(m, this.at(...a), this.at(...b), r, n, tip)
  }
  line(rows: Row[]) {
    const t = this.site.g.g
    for (let i = 1; i < rows.length; i++) {
      const [h, d, m] = rows[i - 1],
        [y, p] = rows[i]
      const l = this.half - d,
        r = this.half - p
      t.face([this.at(-l, h, d), this.at(l, h, d), this.at(r, y, p), this.at(-r, y, p)], m, [
        (h - y) * this.x,
        d - p,
        (h - y) * this.z,
      ])
    }
  }
  // The web disappears into the wall. Each return is an actual side face
  // and both corner folds carry through the changes of batter.
  pier(
    q: number,
    rows: [h: number, d: number, width: number, seat: number][],
    paint: Coating,
    returnCoat: Coating,
  ) {
    const t = this.site.g.g
    const cut = ([h, d, r, a]: number[]) => [
      this.at(q - r, h, a),
      this.at(q - r, h, d),
      this.at(q + r, h, d),
      this.at(q + r, h, a),
    ]
    let last = cut(rows[0])
    for (let j = 1; j < rows.length; j++) {
      const next = cut(rows[j])
      const normals: V[] = [[-this.z, 0, this.x], this.normal, this.right]
      for (let i = 0; i < 3; i++)
        t.face([last[i], last[i + 1], next[i + 1], next[i]], i === 1 ? paint : returnCoat, normals[i])
      last = next
    }
  }
}

function drains(b: Wall, x: number, h: number, depth: number) {
  const { g, edge: accent } = b.site
  const anchor = (y: number, d: number) => b.at(x, y, d)
  const top = anchor(h - 0.39, depth)
  const low = anchor(h - 8.3, depth)
  formedTube(
    g.g,
    steel,
    [
      anchor(h, depth + 2.097),
      anchor(h, depth),
      top,
      low,
      anchor(h - 8.9, depth),
      anchor(h - 8.9, depth + 1.98),
    ],
    0.142,
    0.32,
    10,
  )
  for (const k of [1.14, 4.1, 7.79]) {
    const y = h - k
    b.beam(iron, [x, y, depth], [x, y, depth + 1.91], 0.192, 0.186)
    b.pipe(accent, [x, y - 0.136, depth], [x, y + 0.136, depth], 0.213, 10)
  }
  gland(g.g, anchor(h - 6.934, depth), Y, 0.142, 10)
}

// Steel-lined maintenance access opens off the recessed dry gallery.
// No shutter or pipe projects into a road connector above.
function access(b: Wall, x: number) {
  const { g, detail, route: code, skin, lamp, livery } = b.site
  if (!detail) {
    for (const s of sides) {
      const u = x + s * 5.59
      b.beam(livery, [u, -12.88, 3.291], [u, -4.99, 3.291], 0.948, 1.542)
    }
    g.sheet(
      tile.shutter,
      0xffffff,
      [
        b.at(x - 5.139, -5.29, 3.762),
        b.at(x + 5.139, -5.29, 3.762),
        b.at(x + 5.139, -12.79, 3.762),
        b.at(x - 5.139, -12.79, 3.762),
      ],
      b.normal,
    )
    b.beam(skin, [x - 6.821, -5.41, 3.128], [x + 6.821, -5.41, 3.128], 0.886, 1.726)
    b.beam(steel, [x - 6.832, -12.914, 2.614], [x + 6.832, -12.914, 2.614], 0.621, 2.931)
    b.beam(lamp, [x - 4.79, -5.913, 2.593], [x + 4.79, -5.913, 2.593], 0.126, 0.178)
    g.lamp(b.at(x, -6.013, 2.461), lamp[0], 2.273, -1)
    return
  }
  for (const s of sides) {
    const u = x + s * 5.59
    b.beam(iron, [u, -12.56, 1.519], [u, -11.49, 1.519], 0.143, 0.129)
    b.pipe(edge, [u, -11.49, 1.519], [x + s * 6.73, -11.49, 1.519], 0.066, 8)
    b.beam(iron, [x + s * 6.69, -12.56, 1.519], [x + s * 6.69, -11.49, 1.519], 0.143, 0.129)
    drains(b, x + s * 7.27, -3.286, 2.462)
  }
  b.beam(black, [x - 1.631, -5.381, 2.273], [x + 1.631, -5.381, 2.273], 0.612, 0.192, 0.04)
  letters(g, code, b.at(x, -5.381, 2.147), b.right, [0, -1, 0], 0.462, 0xedce8e, true)
}

const damp = metal.grit(0x454a48)
function retaining(b: Wall, foot: boolean) {
  const { detail, skin, edge: accent, lamp, counter, spacing } = b.site
  if (!detail) {
    if (foot) {
      b.line([
        [0, 0, steel],
        [-1.74, 0, iron],
        [-2.09, 0.34, rock],
        [-15.6, 4.91, rock],
        [-33.46, 9.29, damp],
        [-64.41, 11.72, damp],
        [-71.73, 11.72, iron],
        [-72.04, 9.3, rock],
        [-90.13, 7.41, damp],
        [-100, 7.41, iron],
      ])
    } else {
      b.line([
        [0, 0, edge],
        [-0.592, 0, counter],
        [-0.97, 0.31, black],
        [-1.39, 0.31, steel],
        [-1.51, 0.389, lamp],
        [-1.693, 0.389, iron],
        [-2.88, 1.88, steel],
        [-3.03, 2.113, damp],
        [-3.212, 3.9, rock],
        [-12.52, 3.9, damp],
        [-13.08, 3.49, iron],
        [-13.11, 2.77, steel],
        [-14.09, 2.67, skin],
        [-16.67, 0.74, counter],
        [-18.58, 0.39, iron],
        [-19.134, 0, rock],
        [-20, 0, damp],
      ])
    }
  }
  const n = Math.ceil((2 * b.half - 54) / (spacing * 0.583))
  const pitch = (2 * b.half - 54) / n
  for (let i = 0; i <= n; i++) {
    const x = i * pitch - b.half + 27
    if (foot) {
      b.pier(
        x,
        [
          [-2.5, 0.81, 4.12, 2.73],
          [-14.5, 0.36, 3.23, 6.79],
          [-37, 2.84, 2.673, 11.82],
          [-71.87, 4.15, 4.61, 13.71],
          [-80.57, 5.31, 5.867, 11.24],
          [-89.78, 7.81, 6.18, 10.38],
        ],
        rock,
        damp,
      )
      if (i % 3 === 1)
        for (const s of sides)
          b.pier(
            x + s * 7.447,
            [
              [-3.8, 1.28, 1.04, 3.78],
              [-36.21, 5.34, 1.046, 12.74],
              [-75.2, 9.58, 1.594, 11.41],
            ],
            counter,
            iron,
          )
      continue
    }
    if (!detail) {
      b.pier(
        x,
        [
          [-1.87, 0.886, 4.74, 4.37],
          [-4.69, 0.47, 3.23, 4.37],
          [-12.99, 0.52, 3.23, 4.37],
          [-16.43, 0.98, 4.44, 4.37],
        ],
        i % 3 === 1 ? accent : skin,
        counter,
      )
      // Expansion recesses align with the buttress, not the centre of
      // each opening. Recessed dark steel catches the wall's runoff.
      b.beam(black, [x, -4.76, 0.493], [x, -13.12, 0.493], 0.378, 0.324)
      if (i % 2 === 0) b.site.g.lamp(b.at(x, -1.565, 0.37), lamp[0], 2.881, -1)
    } else {
      for (const s of sides) {
        const u = x + 2.713 * s
        b.beam(steel, [u, -4.93, 0.421], [u, -12.94, 0.421], 0.244, 0.163)
        for (const h of [-5.34, -12.41]) b.pipe(edge, [u, h, 0.427], [u, h, 0.212], 0.124, 8)
      }
    }
    if (i < n && i % 3 === 1) access(b, x + pitch * 0.5)
  }
}

// The weather side is a solid crash parapet. The top and two arrowed
// marker shoes meet the outside edge short of the exact road joint.
function boundary(b: Wall, i: number) {
  const { id, detail, skin, lamp, edge: accent, g } = b.site
  const [x, , z] = mooringGates(id)[i]
  const centre = x * b.z - z * b.x
  for (const side of sides) {
    const q = centre + side * 10.61
    const l = side < 0 ? -b.half : centre + 10.38,
      r = side < 0 ? centre - 10.38 : b.half
    if (!detail) {
      b.beam(iron, [l, 0.32, 0.571], [r, 0.32, 0.571], 0.648, 0.716)
      b.beam(skin, [l, 0.802, 0.571], [r, 0.802, 0.571], 0.342, 0.558)
      b.beam(accent, [l, 0.978, 0.571], [r, 0.978, 0.571], 0.077, 0.493)
      b.beam(steel, [q, 0.031, 0.796], [q, 1.244, 0.796], 0.901, 0.934)
      b.beam(lamp, [q, 0.814, 0.279], [q, 1.168, 0.279], 0.46, 0.156)
      g.lamp(b.at(q, 1.071, 0.167), lamp[0], 1.97, -1)
    } else {
      const n = Math.ceil((r - l) / 17.27)
      for (let j = 0; j < n; j++) {
        const u = l + ((r - l) * (j + 0.5)) / n
        b.beam(steel, [u, 0.02, 0.572], [u, 1.079, 0.572], 0.976, 0.261)
        b.beam(lamp, [u - 0.136, 0.631, 1.075], [u + 0.136, 0.631, 1.075], 0.081, 0.077)
      }
      for (const k of [2.36, 4.96]) {
        b.pipe(iron, [q, -0.017, k], [q, 0.926, k], 0.174, 10)
        b.pipe(accent, [q, 0.43, k], [q, 0.747, k], 0.179, 10)
        b.pipe(lamp, [q, 0.919, k], [q, 0.973, k], 0.155, 10)
      }
    }
  }
}

// Repeated plate sections follow a true seat/back bend. The end cheek
// and two foot bearers bolt to a reinforced strip in the public walk.
function rest(b: Wall, x: number, detail: boolean) {
  const { g, skin, edge: accent, lamp, theme } = b.site
  const t = g.g,
    coating = theme === 'alpine' ? metal.grit(0x8e6d4a) : skin
  const left = x - 1.842,
    right = x + 1.842
  if (!detail) {
    const section: Row[] = [
      [0.297, -2.76, iron],
      [0.41, -2.644, coating],
      [0.486, -2.725, coating],
      [0.419, -3.159, coating],
      [0.495, -3.247, coating],
      [0.914, -3.375, coating],
      [0.96, -3.458, accent],
      [0.901, -3.526, iron],
      [0.357, -3.373, iron],
      [0.297, -2.76, iron],
    ]
    for (let j = 1; j < section.length; j++) {
      const [h, u, m] = section[j - 1],
        [v, w] = section[j]
      t.face([b.at(left, h, u), b.at(right, h, u), b.at(right, v, w), b.at(left, v, w)], m, [
        b.x * (h - v),
        u - w,
        b.z * (h - v),
      ])
    }
    for (const side of sides) {
      const cheek = section.map(([h,d]) => b.at(side < 0 ? left : right, h,d))
      for (const cut of [[0,1,2,3,8],[3,4,8],[4,5,6,7,8]]) {
        t.face(cut.map(k=>cheek[k]),iron,[side*b.z,0,-side*b.x])
      }
      const q = x + side * 1.279
      b.beam(iron, [q, 0.043, -3.189], [q, 0.391, -2.916], 0.284, 0.144)
      b.beam(steel, [q - 0.192, 0.032, -3.175], [q + 0.192, 0.032, -3.175], 0.063, 0.43)
    }
    b.beam(black, [left, 0.286, -3.262], [right, 0.286, -3.262], 0.159, 0.158)
    b.beam(lamp, [x - 0.89, 0.235, -3.154], [x + 0.89, 0.235, -3.154], 0.035, 0.084)
    return
  }
  for (const side of sides) {
    for (const q of [x + side * 1.851, x + side * 0.592]) {
      const at = (h: number, v: number) => b.at(q, h, v)
      formedTube(
        t,
        steel,
        [at(0.281, -3.24), at(0.398, -2.768), at(0.662, -2.768), at(0.662, -3.359)],
        0.031,
        0.058,
        9,
      )
      b.pipe(accent, [q, 0.662, -2.877], [q, 0.662, -3.247], 0.041, 9)
    }
    const q = x + side * 1.841
    b.beam(iron, [q, 0.423, -3.292], [q, 0.914, -3.441], 0.119, 0.076, 0.024)
    b.beam(steel, [q, 0.377, -2.716], [q, 0.377, -3.332], 0.148, 0.075, 0.019)
  }
}

function information(b: Wall, x: number) {
  const { g, detail, lamp, skin, route: code } = b.site
  if (!detail) {
    for (const s of sides) {
      const q = x + s * 0.403
      b.beam(steel, [q, 0.007, -3.029], [q, 0.931, -3.238], 0.136, 0.123)
    }
    b.beam(iron, [x - 0.94, 1.016, -3.216], [x + 0.94, 1.016, -3.216], 0.581, 0.296)
    b.beam(lamp, [x - 0.74, 1.283, -3.373], [x + 0.74, 1.283, -3.373], 0.048, 0.051)
    return
  }
  const normal = b.normal
  letters(g, code, b.at(x, 1.044, -3.386), b.right, [0, -1, 0], 0.294, 0xeadeb9, true)
  for (const side of sides) {
    const u = x + 0.81 * side
    b.beam(skin, [u, 0.77, -3.224], [u, 1.238, -3.224], 0.14, 0.341, 0.019)
    const p = b.at(u, 1.14, -3.416)
    g.g.pipe(brass, p, [p[0] + normal[0] * 0.013, p[1], p[2] + normal[2] * 0.013], 0.043, 8)
  }
}

// The handrail turns around the viewing well with a continuous low
// retaining sill. Access to the pedestrian walkway is never gated.
function inner(b: Wall) {
  const { detail, lamp, skin, edge: accent, g, spacing } = b.site
  const half = b.half + 0.39
  if (!detail) {
    b.beam(iron, [-half, 0.102, -0.412], [half, 0.102, -0.412], 0.226, 0.489)
    b.beam(skin, [-half, 0.321, -0.416], [half, 0.321, -0.416], 0.206, 0.301)
    b.beam(lamp, [-half, 0.241, -0.241], [half, 0.241, -0.241], 0.042, 0.104)
    b.beam(steel, [-half, 1.169, -0.412], [half, 1.169, -0.412], 0.124, 0.14)
    b.beam(accent, [-half, 0.836, -0.412], [half, 0.836, -0.412], 0.062, 0.079)
    const n = Math.ceil((2 * half) / 7.2)
    for (let i = 0; i < n; i++) {
      const q = -half + (2 * half * i) / n
      b.beam(iron, [q, 0.298, -0.406], [q, 1.203, -0.406], 0.178, 0.169)
      if (i % 7 === 0) {
        b.beam(lamp, [q - 0.088, 1.236, -0.408], [q + 0.088, 1.236, -0.408], 0.067, 0.15)
        g.lamp(b.at(q, 1.213, -0.411), lamp[0], 1.718, -1)
      }
    }
  } else {
    const n = Math.ceil((2 * half) / 7.2)
    for (let j = 0; j < n; j++) {
      const q = -half + (2 * half * (j + 0.5)) / n
      b.beam(steel, [q, 0.42, -0.417], [q, 1.176, -0.417], 0.083, 0.071)
    }
    b.pipe(steel, [-half, 0.608, -0.409], [half, 0.608, -0.409], 0.031)
    b.pipe(edge, [-half, 1.218, -0.427], [half, 1.218, -0.427], 0.042)
  }
  const bays = Math.max(1, Math.round((2 * b.half) / (spacing * 1.21)))
  for (let j = 0; j < bays; j++) {
    const x = -b.half + (2 * b.half * (j + 0.5)) / bays
    rest(b, x - 3.41, detail)
    information(b, x + 2.67)
  }
}

export function roots(g: Works, theme: PortTheme, id: number) {
  const s = station(g, theme, id, false)
  for (let i = 0; i < 4; i++) retaining(new Wall(s, i), true)
}

export function moorings(g: Works, theme: PortTheme, id: number, detail: boolean, cut?: DockCut) {
  const s = station(g, theme, id, detail)
  if (!detail) promenade(s, cut).render(s.g)
  for (let i = 0; i < 4; i++) {
    const b = new Wall(s, i)
    retaining(b, false)
    boundary(b, i)
    inner(new Wall(s, i, true))
  }
}
