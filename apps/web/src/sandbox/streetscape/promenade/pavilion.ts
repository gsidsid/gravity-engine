import { Shell, Y, type V, type Coating } from '../../vessel/geometry'
import {
  ash,
  basalt,
  both,
  bronze,
  cubic,
  enamel,
  gasket,
  lamp,
  nickel,
  pan,
  patch,
  slate,
  teak,
  tube,
  up,
} from './atelier'
import { basin, planter } from './edging'
import { takeup, access } from './tension'
import { plants } from './botanical'
import { radiant, shelter, windbreak } from './shelter'
import { cafe, cafeSize } from './furniture'
import type { Feature } from './survey'
import type { LandData } from '../../land/field'

export type Climate = LandData['theme']
export type Venue = Feature['use']

const sand: Coating = [0xada38d, 0.53, 11]
const paver: Coating = [0x8c8271, 0.64, 11]
const orchard: Coating = [0x154c52, 0.49, 0]
const wall: Coating = [0xc69365, 0.48, 0]
const waterfall: Coating = [0x78c5da, 0.17, 9]

function pendant(g: Shell, p: V, rim: Coating) {
  // Enamel reflector over a frosted glass diffuser on a woven flex.
  g.turn(
    rim,
    p,
    [
      [0.215, 0],
      [0.205, 0.063],
      [0.181, 0.088],
      [0.164, 0.093],
      [0.156, 0.131],
      [0.148, 0.154],
      [0.116, 0.19],
      [0.064, 0.209],
      [0.022, 0.234],
      [0.016, 0.238],
      [0.003, 0.237],
      [0, 0.219],
    ],
    26,
    up,
  )
  g.band(bronze, p, 0.168, 0.179, 0.106, 0, 0.003, 24, up)
  g.band(nickel, p, 0.216, 0.258, 0.037, 0, 0.004, 14, up)
  g.turn(
    lamp,
    p,
    [
      [0, 0.227],
      [-0.008, 0.184],
      [-0.021, 0.146],
      [-0.025, 0.069],
      [-0.026, 0],
    ],
    26,
    up,
  )
  g.band(bronze, p, -0.003, 0.007, 0.239, 0.221, 0.002, 30, up)
  g.band(gasket, p, 0.246, 0.318, 0.021, 0, 0.003, 14, up)
}

// Compression posts carry an upswept cantilever over the tables. Span and
// throat scale with the measured frontage. The same chair, stool and lamp
// tooling remains at human dimensions on both lengths of terrace.
function sail(g: Shell, place: Venue, weather: Climate) {
  const { x, w, l, height: h, tables } = cafeSize(place)
  const winter = weather === 'ice',
    desert = weather === 'badlands'
  const stock = winter ? enamel : desert ? wall : orchard
  const membrane: Coating = [winter ? 0x95b2c1 : desert ? 0xeaba86 : 0xe4d7ba, 0.656, 6]
  const postX = x - w + 0.6
  const zPost = l - 0.64
  const head = place === 'porch' ? 3.09 : 3.477
  const roof = (u: number, v: number, depth = 0): V => {
    const angle = v * 2 - 1
    const k = Math.cos(u * Math.PI)
    const y = head + 0.236 * (u - 0.5) + 0.41 * Math.abs(angle) ** 2 - 0.34 * Math.sin(Math.PI * u)
    return [
      x + w * (u * 2 - 1) + 0.33 * u * (1 - angle * angle),
      y + depth + (desert ? 0.22 * angle * k : 0.178 * angle * k),
      angle * (l - 0.343 * Math.sin(u * Math.PI)),
    ]
  }
  takeup(g, stock, x, w, l, h, roof)
  patch(g, membrane, 17, 17, (u, v) => roof(u, v), true)
  patch(g, membrane, 17, 17, (u, v) => roof(u, v, -0.036))
  for (const side of [0, 1]) {
    tube(
      g,
      nickel,
      16,
      9,
      (u) => roof(u, side, -0.036),
      () => 0.053,
    )
    tube(
      g,
      stock,
      17,
      10,
      (v) => roof(side, v, -0.058),
      () => 0.079,
    )
  }
  const root = 0.6 / (w * 2)
  for (const side of both) {
    const v = ((side * zPost) / l + 1) / 2,
      k = roof(root, v, -0.089)
    const pier: V = [postX, h, side * zPost]
    pan(g, slate, pier, 0.238, 0.243, 0.073, 0.066)
    pan(g, nickel, [postX, h + 0.071, pier[2]], 0.188, 0.193, 0.026, 0.039, 0.006)
    g.loft(
      stock,
      [
        [0.092, 0.144, 0.153, 0.042],
        [0.211, 0.122, 0.129, 0.037],
        [1.168, 0.088, 0.092, 0.023, 0.062],
        [k[1] - h - 0.46, 0.121, 0.11, 0.029, 0.044],
        [k[1] - h, 0.243, 0.087, 0.019],
      ],
      pier,
      up,
    )
    g.box(bronze, [postX - 0.074, h + 0.414, pier[2]], [0.038, 0.364, 0.237], 0.009)
    for (const s of both) {
      const x = postX + s * 0.177
      for (const z of both)
        g.band(nickel, [x, h, pier[2] + z * 0.162], 0.072, 0.102, 0.024, 0, 0.002, 6, up)
      const attachment = roof(0.294, v + s * 0.041, -0.136)
      tube(
        g,
        stock,
        7,
        10,
        cubic(
          [postX + 0.088, h + 1.91, pier[2]],
          [postX + 0.082, h + 2.443, pier[2]],
          [postX + 0.441, attachment[1] - 0.069, pier[2]],
          attachment,
        ),
        (u) => 0.076 - 0.026 * u,
      )
      g.pipe(nickel, [postX + 0.007, h + 2.027, pier[2]], roof(0.673, v + s * 0.029, -0.047), 0.024, 8)
    }
  }
  const sections = place === 'porch' ? 6 : 10
  for (let j = 0; j <= sections; j++) {
    const v = j / sections
    // Profiled laminated rafters follow the cloth instead of cutting it.
    tube(
      g,
      j % 2 ? teak : ash,
      13,
      9,
      (u) => roof(u, v, -0.111),
      (u) => 0.04 + 0.051 * (1 - u),
    )
    if (j > 0 && j < sections && j % 2 === 0) {
      tube(
        g,
        bronze,
        11,
        7,
        (u) => roof(0.287 + u * 0.608, v, -0.168),
        () => 0.0156,
      )
      tube(
        g,
        lamp,
        11,
        7,
        (u) => roof(0.293 + u * 0.591, v, -0.179),
        () => 0.0094,
      )
    }
  }
  tube(
    g,
    slate,
    21,
    12,
    (v) => roof(root, v, -0.131),
    () => 0.108,
  )
  tube(
    g,
    stock,
    21,
    12,
    (v) => roof(0.486, v, -0.124),
    () => 0.093,
  )
  for (const z of tables) {
    const v = 0.5 + z / (2 * (l - 0.343))
    const pt = roof(0.486, v, -0.104)
    const anchor: V = [pt[0], h + 2.112, pt[2]]
    g.pipe(gasket, [anchor[0], anchor[1] + 0.311, anchor[2]], pt, 0.008, 8)
    g.band(bronze, pt, -0.123, -0.073, 0.058, 0, 0.007, 14, up)
    pendant(g, anchor, stock)
  }
  if (winter) for (const z of tables) radiant(g, postX, z, roof, root)
  for (const height of [h + 0.093, 1.09])
    g.beam(stock, [postX, height, -zPost], [postX, height, zPost], 0.064, 0.079, 0.01)
  const n = Math.round((zPost * 2) / (desert ? 0.148 : 0.159))
  for (let j = 1; j < n; j++) {
    const z = zPost * ((j * 2) / n - 1)
    const top = desert ? 2.421 + 0.21 * Math.sin(j * 0.227) : 1.074
    const riser = winter ? stock : j % 4 === 1 ? teak : ash
    g.beam(riser, [postX - 0.066, 0.219, z], [postX - 0.066, top, z], 0.139, 0.069, 0.012)
  }
  g.beam(ash, [postX - 0.029, 1.167, -zPost], [postX - 0.029, 1.167, zPost], 0.194, 0.094, 0.016)
  g.beam(lamp, [postX + 0.046, 1.122, -zPost], [postX + 0.046, 1.122, zPost], 0.023, 0.016, 0.004)
  if (winter) windbreak(g, postX, zPost)
}

// A dark runnel occupies the corner away from the entrance to the garden.
// One continuous weir crosses its end. A step-free route remains to the path.
function rill(g: Shell) {
  const x = 5.651,
    z = -4.817
  basin(g, [x, 0, z])
  const back = x + 1.946
  g.loft(
    ash,
    [
      [0.416, 0.271, 0.631, 0.068],
      [0.697, 0.248, 0.631, 0.067],
      [1.194, 0.282, 0.641, 0.081],
      [1.246, 0.294, 0.64, 0.081],
      [1.263, 0.264, 0.626, 0.061],
    ],
    [back, 0, z],
    up,
  )
  g.box(basalt, [back - 0.326, 1.181, z], [0.244, 0.146, 1.124], 0.033)
  g.box(nickel, [back - 0.398, 1.197, z], [0.128, 0.081, 1.063], 0.012)
  g.box(gasket, [back - 0.459, 1.197, z], [0.03, 0.042, 0.998], 0.007)
  // A folded stainless hood and clamping cheek plates keep the weir
  // cleanable. The removable strainer screws clear the falling sheet.
  for (const side of both) {
    const cap: V = [back - 0.294, 1.177, z + side * 0.563]
    g.box(slate, cap, [0.282, 0.144, 0.047], 0.021)
    for (const dx of [-0.081, 0.083]) {
      g.band(bronze, [cap[0] + dx, cap[1], cap[2]], 0.069, 0.083, 0.024, 0, 0.004, 12, up)
      g.band(nickel, [cap[0] + dx, cap[1], cap[2]], 0.082, 0.089, 0.012, 0, 0.001, 6, up)
    }
    const edge = z + 0.622 * side
    g.beam(nickel, [back - 0.263, 0.491, edge], [back - 0.274, 1.219, edge], 0.052, 0.033, 0.009)
  }
  g.box(bronze, [back - 0.413, 1.228, z], [0.113, 0.026, 1.06], 0.009)
  g.box(nickel, [back - 0.464, 1.224, z], [0.027, 0.027, 1.034], 0.007)
  const sheet = (u: number, v: number): V => [
    back - 0.456 - 0.342 * v,
    1.202 - 0.821 * v * v,
    z + (u - 0.5) * (1 - v * 0.134),
  ]
  patch(g, waterfall, 13, 19, sheet)
  patch(
    g,
    waterfall,
    13,
    19,
    (u, v) => {
      const q = sheet(u, v)
      q[0] += 0.009
      return q
    },
    true,
  )
  for (const sign of both) g.box(bronze, [back, 1.04, z + sign * 0.633], [0.261, 0.372, 0.027], 0.009)
}

export function pavilion(place: Venue, weather: Climate, g: Shell = new Shell(true)) {
  const { x, w, l, height: h, tables } = cafeSize(place)
  const garden = place === 'garden'
  pan(g, basalt, [x, -0.016, 0], w - 0.031, l - 0.031, h * 0.62, 0.508, 0.017)
  pan(g, lamp, [x, h * 0.45, 0], w - 0.026, l - 0.026, 0.024, 0.512, 0.004)
  pan(g, paver, [x, h * 0.45 + 0.021, 0], w, l, h * 0.55 - 0.021, 0.513, 0.011)
  // A broad running slope at the entry, with flush brass nosings.
  const ramp = garden ? 2.037 : 1.43
  const x0 = x + w - 0.034,
    x1 = x0 + ramp
  g.face(
    [
      [x0, h, -1.077],
      [x1, 0.003, -1.064],
      [x1, 0.003, 1.064],
      [x0, h, 1.077],
    ],
    sand,
    Y,
  )
  for (const sign of both) {
    const z = sign * 1.077
    g.face(
      [
        [x0, h, z],
        [x1, 0.003, sign * 1.064],
        [x0, -0.001, z],
      ],
      paver,
      [0, 0, sign],
    )
    g.beam(bronze, [x0, h, z * 0.968], [x1, 0.006, z * 0.968], 0.009, 0.029, 0.002)
  }
  if (garden) access(g, x0, h, ramp)
  for (const z of tables) cafe(g, [x, h, z], -Math.sign(z), weather !== 'alpine')
  sail(g, place, weather)
  const alpine = weather === 'alpine'
  if (weather === 'ice') shelter(g, garden)
  else if (garden) {
    for (const sign of both) planter(g, [x + 0.212, 0, sign * 5.141], 2.491, 0.662, 0.496)
    planter(g, [8.776, 0, 0.193], 1.073, 4.229, 0.544)
    planter(g, [x - w - 0.536, 0, 0.014], 0.437, 3.852, 0.454)
    if (alpine) rill(g)
  } else planter(g, [4.749, 0, -0.274], 1.034, 2.391, 0.531)
  plants(g, place, weather)
  return g
}
