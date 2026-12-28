// A street ends at an island of level ground. +Z goes back down the
// surveyed street, -Z is the passenger walk. Only the ramp takes a pitch.
import type { PortTheme } from '../berths/reserve'
import { Inlay, octagon, type Plan } from '../frontage/inlay'
import { write, letters } from '../frontage/sign'
import { finish, stock } from '../frontage/stock'
import { skin, limbs, seam, warm, cool, zinc, loom, concrete, web } from '../headhouses/section'
import { parkedCab } from '../citykit/mobility/motor/parked'
import type { Pose, Yard } from '../port/fabrication'
import type { Works } from '../port/kit'
import { metal, formedTube, milled } from '../port/metalwork'
import type { UrbanCourt } from '../simulation/sites'
import { type V, X, Y } from '../vessel/geometry'

const throat = 1.5,
  mouth = 13.46,
  run = 14
const bay = -5.741
const boundary: Plan[] = [
  [-19.7, -20],
  [19.7, -20],
  [23, -16.7],
  [23, -0.95],
  [20.55, throat],
  [-20.55, throat],
  [-23, -0.95],
  [-23, -16.7],
]
const seal = { alpine: 0x525656, ice: 0x545d62, badlands: 0x625348 }
const chalk = 0xd4d0bf
const brass = 0xc9954b
const glass = metal.glass(0x30424b)
const grip = metal.grit(0x686b68)
const sill = metal.satin(0x737977)
const wood = metal.enamel(0x875a40)
const down: V = [0, -1, 0]

// The street end can be quite high on the downhill side. A separate
// manufactured skirt takes the whole vertical scale, never the pavement.
function retaining(g: Works) {
  const t = g.g
  for (let i = 0; i < boundary.length; i++) {
    const [x, z] = boundary[i],
      [u, v] = boundary[(i + 1) % boundary.length]
    const out: V = [v - z, 0, x - u]
    t.face(
      [
        [x, 0, z],
        [u, 0, v],
        [u, -1, v],
        [x, -1, z],
      ],
      grip,
      out,
    )
  }
  t.face(
    boundary.map(([x, z]): V => [x, -1, z]),
    loom,
    down,
  )
}

// The double centre line and the two edges match the street paint at
// the usual 9.84 m branch half-width. Leave the mouth of the fan open.
function approach(g: Works, theme: PortTheme) {
  const toe = 9.84,
    d = new Inlay(
      [
        [-mouth, 0],
        [mouth, 0],
        [toe, run],
        [-toe, run],
      ],
      seal[theme],
    )
  for (const s of limbs) {
    d.stroke([s * (mouth - 1.1), 0], [s * (toe - 1.1), run], 0.201, chalk)
    d.stroke([s * 0.31, 2.516], [s * 0.31, run], 0.209, brass)
    // The return tapers away with the fill. A square end would extend
    // below the surveyed footing at the maximum descending grade.
    g.g.face(
      [
        [s * mouth, 0, 0],
        [s * toe, 0, run],
        [s * mouth, -0.941, 0],
      ],
      grip,
      [s, 0, 0],
    )
  }
  d.render(g)
}

function arrow(d: Inlay, x: number, z: number, dx: number, dz: number) {
  const p = (a: number, b: number): Plan => [x + dx * a - dz * b, z + dz * a + dx * b]
  d.stroke(p(-1.624, 0), p(0.53, 0), 0.247, chalk)
  d.cut([p(0.53, -0.66), p(1.601, 0), p(0.53, 0.66)], chalk)
}

function platform(g: Works, theme: PortTheme, stand: boolean) {
  const d = new Inlay(boundary, theme === 'badlands' ? 0x9e8e77 : stock.cement)
  // A single continuous footpath goes behind both pull-ins. Boarding
  // and bridge thresholds have no step and no second layer of paint.
  d.cut(
    [
      [-14.08, -14.198],
      [14.08, -14.198],
      [18.106, -10.172],
      [18.106, -1.038],
      [mouth, throat],
      [-mouth, throat],
      [-18.106, -1.038],
      [-18.106, -10.172],
    ],
    seal[theme],
    finish.plate,
  )
  d.stroke([-14.62, -14.455], [14.62, -14.455], 0.221, stock.shell, finish.drainage)
  d.stroke([-13.77, -13.923], [13.77, -13.923], 0.164, brass)
  for (const s of limbs) {
    const x = 16.093 * s,
      z = bay
    d.cut(octagon(x, z, 1.861, 4.306, 0.508), theme === 'ice' ? 0x69767b : 0x636666, finish.nonslip)
    for (const end of limbs) {
      const reach = z + end * 4.034
      d.stroke([x - 1.518, reach], [x + 1.518, reach], 0.144, chalk)
      for (const side of limbs) {
        const u = x + 1.461 * side
        d.stroke([u, reach], [u, reach - end * 1.118], 0.132, chalk)
      }
    }
    d.stroke([18.39 * s, -10.011], [18.39 * s, -1.064], 0.214, stock.shell, finish.drainage)
    d.stroke([18.812 * s, -9.851], [18.812 * s, -1.246], 0.132, brass)
    d.stroke([13.772 * s, -13.926], [17.744 * s, -9.954], 0.147, brass)
    // Dropped kerb and the short crossing from the front of each taxi.
    for (let j = 0; j < 4; j++) {
      const u = 14.078 + j * 0.731
      d.stroke([u * s, -13.46 + j * 0.731], [(u - 1.255) * s, -12.205 + j * 0.731], 0.379, chalk)
    }
    arrow(d, 8.473 * s, -4.316, 0.344, s * 0.939)
    write(d, s > 0 ? 'A1' : 'B2', x, -9.27, 0.616, chalk, finish.paint, theme)
    // Split the coping at the walkway. No curb across a bridge joint.
    const inner = stand ? 5.08 : 0.016
    g.g.box(concrete, [s * (inner + 19.612) * 0.5, 0.075, -19.767], [19.612 - inner, 0.218, 0.436])
    g.g.box(concrete, [s * 22.789, 0.081, -8.836], [0.401, 0.242, 15.617])
    g.g.beam(concrete, [s * 19.577, 0.095, -19.782], [s * 22.771, 0.095, -16.588], 0.183, 0.38)
    g.g.box(grip, [s * (mouth + 20.443) * 0.5, 0.059, 1.291], [20.443 - mouth, 0.194, 0.376])
    if (stand) {
      const edge = theme === 'badlands' ? 2.462 : 2.602
      d.stroke([edge * s, -20], [edge * s, -17.44], 0.184, stock.quartz)
      d.stroke([edge * s, -17.44], [(edge + 1.555) * s, -16.061], 0.184, stock.quartz)
      d.stroke([(edge + 1.555) * s, -16.061], [14.541 * s, -16.061], 0.184, stock.quartz)
      d.stroke([14.541 * s, -16.061], [19.85 * s, -10.752], 0.184, stock.quartz)
      d.stroke([19.85 * s, -10.752], [19.85 * s, -8.987], 0.184, stock.quartz)
    }
  }
  arrow(d, 0, -10.447, 1, 0)
  d.render(g)
}

function bench(g: Works, x: number, z: number, theme: PortTheme, close: boolean) {
  const t = g.g,
    { dark, accent } = skin[theme]
  const seat = theme === 'ice' ? accent : wood
  for (const s of limbs) {
    const u = x + 0.926 * s
    t.box(dark, [u, 0.178, z], [0.153, 0.394, 0.448])
    if (!close) continue
    t.box(zinc, [u, 0.047, z], [0.241, 0.103, 0.571], 0.031)
    t.box(seam, [u, 0.385, z], [0.186, 0.094, 0.616])
    formedTube(
      t,
      zinc,
      [
        [u, 0.405, z + 0.207],
        [u, 0.672, z + 0.207],
        [u, 0.672, z - 0.233],
        [u, 0.377, z - 0.233],
      ],
      0.034,
      0.072,
      7,
    )
    t.box(dark, [u, 0.709, z - 0.009], [0.092, 0.046, 0.361])
  }
  if (!close) {
    t.box(seat, [x, 0.421, z], [2.665, 0.153, 0.596])
    t.beam(dark, [x, 0.406, z - 0.21], [x, 0.923, z - 0.349], 0.119, 2.628)
    return
  }
  t.box(loom, [x, 0.347, z], [2.551, 0.138, 0.278])
  for (let i = 0; i < 5; i++) t.box(seat, [x, 0.436, z - 0.241 + i * 0.12], [2.661, 0.061, 0.109])
  for (let i = 0; i < 4; i++)
    t.box(i === 3 ? accent : seat, [x, 0.521 + i * 0.126, z - 0.242 - i * 0.031], [2.66, 0.113, 0.069])
  for (const s of limbs)
    t.beam(sill, [x + s * 1.06, 0.342, z - 0.104], [x + s * 1.06, 0.95, z - 0.391], 0.089, 0.102)
}

// A shallow planter protects the back of the second waiting bench. In
// the ice fields it becomes a sealed wind screen on the same low plinth.
function garden(g: Works, theme: PortTheme, close: boolean) {
  const t = g.g,
    { white, dark, accent } = skin[theme]
  // The opposite queue uses a short post instead of a roof fascia.
  t.box(loom, [0, 0.821, -0.078], [0.199, 1.668, 0.191])
  t.box(dark, [0, 1.784, -0.047], [1.31, 0.552, 0.164])
  t.box(accent, [0, 2.047, -0.047], [1.322, 0.088, 0.223])
  letters(g, 'B2', [0, 1.784, 0.056], X, down, 0.286, stock.quartz, true, theme)
  if (close) {
    t.box(zinc, [0, 0.121, -0.078], [0.372, 0.257, 0.347])
    t.box(cool, [0, 1.487, -0.059], [0.798, 0.073, 0.135])
  }
  for (const s of limbs) bench(g, 2.154 * s, 0.451, theme, close)
  t.box(white, [0, 0.254, -0.918], [9.076, 0.544, 1.316])
  t.box(dark, [0, 0.528, -0.918], [8.788, 0.067, 1.139])
  if (theme === 'ice') {
    for (const s of limbs) {
      t.box(glass, [s * 2.134, 1.309, -0.963], [4.19, 1.523, 0.123])
      t.box(accent, [s * 4.326, 1.291, -0.963], [0.216, 1.722, 0.342])
      if (close) t.box(cool, [s * 2.144, 1.781, -0.883], [4.132, 0.061, 0.058])
    }
    t.box(zinc, [0, 1.304, -0.969], [0.143, 1.579, 0.206])
    t.box(white, [0, 2.103, -0.957], [8.821, 0.122, 0.261])
    return
  }
  const dry = theme === 'badlands'
  const leaves = (dry ? [0x737754, 0x617264, 0xaa8c51] : [0x687e44, 0x849650, 0x557245]).map(metal.grit)
  const count = dry ? 7 : 11
  for (let i = 0; i < count; i++) {
    const x = 8.018 * (i / (count - 1) - 0.5),
      z = -0.937 + 0.126 * Math.sin(i * 1.931)
    for (let j = 0; j < (close ? 13 : 4); j++) {
      const a = i * 0.852 + j * 2.4,
        s = Math.sin(a),
        c = Math.cos(a)
      const reach = 0.186 + 0.239 * Math.sin(1.733 * a) ** 2
      const h = (dry ? 0.368 : 0.523) + 0.251 * Math.cos(a * 1.022)
      const width = close ? 0.055 : 0.108
      const root: V = [x, 0.536, z]
      const l: V = [
        x + c * reach * 0.447 - s * width,
        0.553 + 0.63 * h,
        z + s * reach * 0.447 + c * width,
      ]
      const r: V = [
        x + c * reach * 0.447 + s * width,
        0.553 + 0.63 * h,
        z + s * reach * 0.447 - c * width,
      ]
      const tip: V = [x + c * reach, 0.553 + h, z + s * reach]
      const m = leaves[(i + j) % 3]
      t.face([root, l, tip], m, [-s, 0.2, c])
      t.face([root, r, tip], m, [s, 0.2, -c])
      t.face([l, r, tip], m, Y)
    }
  }
}

// The front eave clears a taxi and shelters its sliding door. All of the
// rainwater drops into the back channel, outside the boarding path.
function shelter(g: Works, theme: PortTheme, close: boolean) {
  const t = g.g,
    { accent, white, dark } = skin[theme]
  const ice = theme === 'ice',
    dry = theme === 'badlands'
  const edge = dry ? 5.338 : ice ? 4.331 : 4.717
  const top = ice ? 4.041 : dry ? 3.821 : 3.963
  web(g, dark, 0, 10.386, [
    [3.035, -1.818],
    [3.136, edge - 0.216],
    [top - 0.186, edge - 0.216],
    [3.413, -1.818],
  ])
  web(g, white, 0, 10.574, [
    [3.369, -1.871],
    [top - 0.219, edge],
    [top, edge],
    [3.579, -1.871],
  ])
  t.box(accent, [0, top - 0.291, edge - 0.158], [10.513, 0.218, 0.351])
  // Follow the folded roof with one inset solar water heater and an
  // exposed collection trough. Keep every seam below the high eave.
  const height = (z: number) => 3.579 + ((top - 3.579) * (z + 1.871)) / (edge + 1.871)
  const a = -1.19,
    b = edge - 2.183
  t.beam(sill, [0, height(a) + 0.017, a], [0, height(b) + 0.017, b], 0.097, 7.973)
  const low = height(a + 0.135) + 0.081,
    high = height(b - 0.135) + 0.081
  t.face(
    [
      [-3.838, low, a + 0.135],
      [3.838, low, a + 0.135],
      [3.838, high, b - 0.135],
      [-3.838, high, b - 0.135],
    ],
    glass,
    Y,
  )
  if (close) {
    t.box(zinc, [0, 3.542, -1.86], [10.515, 0.169, 0.204])
    for (let i = -2; i <= 2; i++) {
      const x = i * 1.319
      t.beam(sill, [x, height(a) + 0.072, a + 0.056], [x, height(b) + 0.072, b - 0.056], 0.056, 0.072)
    }
    for (const s of limbs) {
      t.beam(
        sill,
        [s * 4.81, height(-1.814) + 0.023, -1.814],
        [s * 4.81, height(edge - 0.513) + 0.023, edge - 0.513],
        0.064,
        0.123,
      )
    }
  }
  t.box(loom, [0, 2.978, edge - 0.313], [2.474, 0.739, 0.314])
  letters(g, 'A1', [0, 2.974, edge - 0.139], X, down, 0.467, stock.quartz, true, theme)
  t.box(dark, [0, 0.402, -1.257], [9.232, 0.833, 0.521])
  for (const s of limbs) {
    const x = s * 4.626
    bench(g, s * 2.376, -0.104, theme, close)
    web(g, accent, x, 0.358, [
      [0, -1.718],
      [0, -0.83],
      [3.244, 0.339],
      [3.244, -1.278],
    ])
    t.beam(loom, [x, 1.624, -0.521], [x, 3.279, edge - 1.056], 0.248, 0.236)
    t.box(glass, [s * 2.348, 1.921, -1.193], [4.479, 2.322, 0.136])
    t.box(ice ? warm : cool, [s * 2.971, 3.105, edge - 0.746], [2.793, 0.104, 0.214])
    g.lamp([s * 2.971, 3.014, edge - 0.743], ice ? 0xffd495 : 0xbbdff3, 1.379, -1)
    if (ice)
      web(g, white, x, 0.268, [
        [0.017, -1.381],
        [0.017, 0.452],
        [1.31, 0.876],
        [3.135, 0.099],
        [3.135, -1.381],
      ])
    if (!close) continue
    t.box(sill, [x, 0.167, -1.214], [0.679, 0.359, 1.131])
    t.box(zinc, [x, 3.138, 1.179], [0.442, 0.267, 5.681])
    t.box(dark, [s * 2.971, 3.183, edge - 0.746], [2.969, 0.18, 0.344])
    t.box(zinc, [s * 2.323, 1.604, -1.088], [4.536, 0.082, 0.166])
    t.box(accent, [s * 2.304, 2.184, -1.11], [4.51, 0.046, 0.136])
    t.box(loom, [s * 2.369, 0.751, -0.983], [4.378, 0.212, 0.219])
    t.box(warm, [s * 2.369, 0.726, -0.851], [4.216, 0.063, 0.059])
    formedTube(
      t,
      zinc,
      [
        [x, 0.204, -1.641],
        [x, 2.876, -1.51],
        [x, 3.114, 0.137],
      ],
      0.061,
      0.154,
      8,
    )
    if (dry)
      for (let j = 0; j < 3; j++) {
        t.box(accent, [x, 2.299 + j * 0.291, 0.244], [0.118, 0.144, 2.639])
      }
  }
  // A recess for route enquiries in between the benches.
  t.box(white, [0, 1.858, -1.078], [1.501, 2.463, 0.338])
  t.box(loom, [0, 1.842, -0.895], [1.324, 1.849, 0.145])
  if (!close) return
  milled(t, zinc, [0, 1.966, -0.779], 1.177, 1.257, 0.142, 0.066, 0.021, 2)
  t.box(glass, [0, 1.964, -0.71], [1.073, 1.157, 0.067])
  for (const s of limbs) {
    const y = 1.953 + s * 0.219
    letters(g, s > 0 ? 'A1' : 'B2', [-0.269, y, -0.662], X, down, 0.14, stock.quartz, true, theme)
    const m = s > 0 ? warm : cool
    t.box(m, [0.184, y, -0.657], [0.491, 0.026, 0.046])
    for (let i = 0; i < 3; i++)
      t.box(zinc, [i * 0.173 + 0.023, y - 0.092, -0.651], [0.123, 0.044, 0.063])
  }
  t.box(seam, [0, 1.133, -0.758], [0.527, 0.153, 0.164])
  t.box(cool, [0, 1.147, -0.667], [0.261, 0.03, 0.04])
}

export function turnaround(
  yard: Yard,
  row: UrbanCourt,
  theme: PortTheme,
  stand: boolean,
  id: number,
): void {
  const [x, z, c, s, level, embed, grade] = row
  const heading = (Math.atan2(s, c) * 2) / Math.PI
  const place = (u: number, v: number, turn = 0): Pose => [
    x + c * u + s * v,
    level,
    z - s * u + c * v,
    heading + turn,
  ]
  const name = 'Street end • ' + theme + ' • '
  yard.order('Street end • footing', retaining, [x, level, z, heading, 1, embed, 1])
  yard.order(name + (stand ? 'bridge' : 'walk'), (g) => platform(g, theme, stand), place(0, 0))

  // At maximum uphill grade use a short fan so its far end stays under
  // the surveyed 220 mm clearance. On descents spread the fall over 17.5 m.
  // Bury the final edge just inside the asphalt to prevent a bright seam.
  const toe = grade > 0 ? Math.min(19, 0.618 / grade) : 19
  const length = toe - throat,
    rise = grade * toe - 0.44 - 0.022
  const slope = rise / length
  const [east, , south] = place(0, throat)
  yard.order(name + 'fan', (g) => approach(g, theme), [
    east,
    level,
    south,
    heading,
    1,
    1,
    Math.hypot(length, rise) / run,
    0,
    slope,
  ])

  // The two 9 × 14 m edge strips carry all of the furniture above
  // curb height. A new stop adds instances, never a per-address model.
  yard.order(name + 'porch', (g) => shelter(g, theme, false), place(20.48, bay, -1))
  yard.detail(name + 'porch', (g) => shelter(g, theme, true), 76)
  yard.order(name + 'seats', (g) => garden(g, theme, false), place(-20.517, bay, 1))
  yard.detail(name + 'seats', (g) => garden(g, theme, true), 63)
  if (stand || id % 3 === 1) {
    const side = stand || id % 2 === 0 ? 1 : -1,
      paint = (id >>> 1) % 2
    const vehicle = name + 'local taxi ' + paint
    yard.order(vehicle, (g) => parkedCab(g, paint, false, theme), place(16.082 * side, bay, side > 0 ? 0 : 2))
    yard.detail(vehicle, (g) => parkedCab(g, paint, true, theme), 57)
  }
}
