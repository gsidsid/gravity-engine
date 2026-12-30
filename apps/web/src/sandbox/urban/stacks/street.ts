import { merchant } from '../../citykit/merchants/shops'
import { signature } from '../../citykit/merchants/lettering'
import { finishes } from '../../citykit/merchants/paint'
import { metal, press, milled, captive, formedTube } from '../../port/metalwork'
import { label, legend } from '../../port/legends'
import { type V, Z } from '../../vessel/geometry'
import { inscription } from '../estates/front'
import type { Address } from './frame'

const alloy = metal.turned(0xa3aba8)
const seal = metal.elastic()
const warm = metal.optic(0xf1b874)

// A folded canopy truss projects from the overhead transfer floor. Its
// translucent fascia carries the name above the pedestrian approach.
export function lantern(site: Address, w: number, lo: number, hi: number, wall: number) {
  const { g, p, accent, cheek, ice, copper, plan, v, fine } = site
  const t = g.g
  const h = Math.min((hi - lo) * 0.423, 2.148)
  const y = lo + 0.674 * h
  const z = v - 0.372
  const d = wall - z
  const deck = y + h
  const x = w * 0.868
  t.loft(
    copper ? p.flank : accent,
    [
      [-w, 0.496 * h, -d * 0.71, 0, 0.172 * h, d * 0.656],
      [-x, h, -d * 0.612, 0, 0, d * 0.612],
      [x, h, -d * 0.612, 0, 0, d * 0.612],
      [w, 0.496 * h, -d * 0.71, 0, 0.172 * h, d * 0.656],
    ],
    [0, y, z],
  )
  t.box(p.dark, [0, y, z + 0.029], [x * 1.915, 1.632 * h, 0.109])
  inscription(g, plan.name, [0, y, z + (fine ? 0.116 : 0.091)], x * 1.76, 1.214 * h, site.paper, fine)
  for (const s of [-1, 1]) {
    t.beam(
      ice ? site.rock : p.rib,
      [w * s, lo - 0.171, wall + 0.73],
      [s * x * 0.91, hi + 0.096, z - 0.239],
      0.616,
      0.934,
    )
    if (!fine) continue
    t.box(cheek, [s * (x - 0.546), y, z + 0.085], [0.186, 1.697 * h, 0.249])
    for (let i = 0; i < 4; i++)
      t.box(
        i === 0 ? site.paper : p.trim,
        [s * (x - 0.546), y + h * (0.579 - 0.389 * i), z + 0.224],
        [0.208, h * 0.227, 0.06],
      )
  }
  if (!fine) return
  const count = Math.ceil(x * 0.72)
  for (let i = 1; i < count; i++) {
    const q = x * ((2 * i) / count - 1)
    t.beam(p.flank, [q, deck - 0.093, z - 0.151], [q, hi + 0.031, wall + 0.086], 0.267, 0.215)
  }
}

// The double leaves sit in a deep frost seal. Sightlines, opening bars
// and control heights are in metres and stay independent of hall height.
function doors(site: Address, x: number, z: number) {
  const { g, p, ice, accent, paper } = site
  const t = g.g
  const shell: V = [x, 1.718, z]
  press(
    t,
    p.rib,
    shell,
    [
      [-0.116, 4.673, 3.386, 0.327],
      [0.341, 4.731, 3.419, 0.327],
      [0.483, 4.572, 3.247, 0.223],
      [0.483, 4.226, 3.109, 0.184, p.frame],
      [0.239, 4.131, 3.003, 0.172, accent],
      [0.241, 4.05, 2.96, 0.136, seal],
      [0.11, 4.021, 2.938, 0.127, seal],
    ],
    3,
  )
  for (const s of [-1, 1]) {
    const u = x + s * 1.028
    const h: V = [u, 1.713, z]
    t.box(p.frame, [u, 1.713, z + 0.033], [2.049, 3.168, 0.202])
    press(
      t,
      metal.satin(),
      h,
      [
        [0.128, 1.637, 2.471, 0.194],
        [0.171, 1.634, 2.489, 0.227],
        [0.203, 1.583, 2.443, 0.203],
        [0.201, 1.381, 2.231, 0.173, seal],
        [0.177, 1.354, 2.191, 0.155, seal],
      ],
      2,
    )
    milled(t, p.glass, [u, 1.713, z + 0.154], 1.478, 2.387, 0.047, 0.176, 0.009, 2)
    t.box(p.trim, [u, 0.799, z + 0.193], [1.43, 0.083, 0.031])
    t.box(p.frame, [u, 1.317, z + 0.186], [1.854, 0.213, 0.066])
    t.box(paper, [u, 1.318, z + 0.221], [1.041, 0.022, 0.011])
    const cx = x + s * 0.171
    formedTube(
      t,
      alloy,
      [
        [cx, 0.932, z + 0.131],
        [cx, 0.932, z + 0.393],
        [cx, 1.609, z + 0.393],
        [cx, 1.609, z + 0.134],
      ],
      0.032,
      0.094,
      8,
    )
    for (const y of [0.932, 1.609]) t.pipe(p.flank, [cx, y, z + 0.118], [cx, y, z + 0.234], 0.079, 8)
    const post = x + s * 2.886
    t.box(p.rib, [post, 1.773, z + 0.223], [0.886, 3.542, 0.774], 0.063)
    if (s < 0) {
      t.box(accent, [post, 1.647, z + 0.616], [0.435, 1.897, 0.048])
      t.box(paper, [post, 2.348, z + 0.65], [0.151, 0.333, 0.032])
      continue
    }
    milled(t, metal.satin(), [post, 1.429, z + 0.643], 0.529, 0.948, 0.196, 0.093, 0.028, 2)
    milled(t, p.dark, [post, 1.556, z + 0.752], 0.391, 0.432, 0.064, 0.055, 0.012, 2)
    legend(t, ice ? label.pressure : label.warning, [post, 1.639, z + 0.79], 0.384, 0.108, 0.417)
    t.box(paper, [post, 1.431, z + 0.79], [0.293, 0.061, 0.024])
    t.pipe(chevron, [post, 1.161, z + 0.735], [post, 1.161, z + 0.784], 0.099, 12)
    t.pipe(p.trim, [post, 1.161, z + 0.781], [post, 1.161, z + 0.808], 0.076, 12)
    for (const dy of [-0.379, 0.379]) captive(t, [post + 0.183, 1.429 + dy, z + 0.741], 0.039, false)
  }
  t.box(alloy, [x, 0.118, z + 0.427], [4.241, 0.148, 0.851], 0.037)
}

const chevron = metal.carbon(0x443c35)
export function vestibule(site: Address, w: number, z: number) {
  const { g, p, ice, paper, copper, rock, hand, fine, eaves } = site
  const t = g.g
  const a = 3.613
  t.box(p.frame, [0, 3.733, z + 0.187], [a * 2.081, 0.636, 0.822])
  t.box(p.trim, [0, 4.286, z + 0.522], [w * 1.871, 0.653, 1.362])
  t.box(eaves, [0, 4.164, z + 1.136], [w * 1.697, 0.292, 0.391])
  t.box(paper, [0, 4.182, z + 1.344], [w * 1.603, 0.147, 0.059])
  for (const s of [-1, 1]) {
    t.loft(
      ice ? rock : p.flank,
      [
        [0, 0.661, 0.241, 0],
        [2.892, 0.472, 0.271, 0, 0, -s * 0.078],
        [4.293, 0.837, 0.506, 0, 0.163, s * 0.529],
      ],
      [s * a, 0, z + 0.317],
      [[0, 1, 0], Z, [1, 0, 0]],
    )
    const x = (s * (w + a)) / 2,
      r = (w - a) * 0.5
    t.box(copper ? p.rib : rock, [x, 0.529, z + 0.105], [r * 1.88, 1.047, 0.607])
    t.box(p.frame, [x, 3.258, z + 0.123], [r * 1.851, 0.317, 0.519])
    if (!fine) continue
    const n = ice ? 2 : 3
    for (let i = 0; i < n; i++) {
      const q = x + r * ((2 * i) / n - 1) * s
      t.beam(p.frame, [q, 0.862, z + 0.143], [q, 4.119, z + 0.143], 0.233, 0.379)
    }
    const graph = x + s * 0.179
    const treatment = s === hand ? label.transit : label.wayOut
    milled(t, p.dark, [graph, 2.348, z + 0.302], 3.219, 0.956, 0.281, 0.097, 0.023, 2)
    legend(t, treatment, [graph, 2.348, z + 0.45], 3.061, 0.782, 0.58)
    for (const dx of [-1.221, 1.221])
      t.beam(p.flank, [graph + dx, 2.67, z + 0.266], [graph + dx, 3.248, z + 0.261], 0.172)
    t.beam(p.rib, [x - r * 0.941, 0.933, z + 0.294], [x + r * 0.941, 0.933, z + 0.294], 0.264, 0.611)
    for (let i = 1; i < 8; i++) {
      const q = x + r * (i * 0.25 - 1) * 0.812
      t.box(i === 6 ? paper : p.flank, [q, 0.554, z + 0.419], [0.093, 0.414, 0.087])
    }
  }
  if (fine) doors(site, 0, z)
  else t.box(p.glass, [0, 1.726, z + 0.134], [5.602, 3.452, 0.547])
}

export function shop(site: Address, x: number, z: number, w: number, service: boolean, bay: number) {
  const { g, p, ice, copper, paper, rock, eaves, index } = site
  const t = g.g
  const u = w * 0.5
  const plinth = ice ? 0.848 : copper ? 0.364 : 0.637
  const s = bay > 0 ? 1 : -1
  // The receiving bay has a cassette, shutter guides and a chafing bar
  // across the sill. No raised threshold on the pedestrian side.
  if (service) {
    t.box(eaves, [x, 4.692, z + 0.191], [w - 0.657, 1.214, 0.853])
    t.box(p.flank, [x, 4.523, z + 0.624], [w - 2.074, 0.374, 0.213])
    for (let y = 0.196; y < 4.098; y += 0.324) t.box(p.rib, [x, y, z + 0.058], [w - 1.244, 0.12, 0.183])
    for (const r of [-1, 1]) {
      const q = x + r * (u - 1.048)
      t.box(p.frame, [q, 2.363, z + 0.142], [0.652, 4.726, 0.741])
      t.box(p.trim, [q, 1.086, z + 0.543], [0.443, 1.726, 0.127])
      for (let i = 0; i < 3; i++) t.box(eaves, [q, 0.454 + i * 0.572, z + 0.611], [0.456, 0.235, 0.073])
      t.box(paper, [q, 3.738, z + 0.529], [0.323, 0.113, 0.093])
    }
    t.box(rock, [x, 0.151, z + 0.151], [w - 1.018, 0.274, 0.496])
    t.box(p.dark, [x, 4.727, z + 0.732], [3.928, 1.013, 0.157])
    legend(t, label.cargo, [x, 4.726, z + 0.816], 3.551, 0.893, 0.12)
    return
  }
  const side = (index + bay) % 2 === 0 ? 1 : -1
  const finish = [p.trim, p.flank, site.accent, p.frame][(index + Math.abs(bay)) % 4]
  const a = x + side * (u - 2.617)
  const center = x - side * 1.736
  const run = w - 4.415
  t.box(rock, [center, plinth * 0.5, z + 0.183], [run, plinth, 0.514])
  t.box(p.flank, [center, plinth + 0.079, z + 0.355], [run + 0.221, 0.213, 0.498])
  t.box(eaves, [x, 4.164, z + 0.196], [w - 0.493, 1.083, 0.773])
  t.box(finish, [x, 4.298, z + 0.596], [w - 0.943, 0.738, 0.301])
  t.box(p.frame, [x, 3.638, z + 0.513], [w - 1.323, 0.324, 1.428])
  t.box(paper, [x, 3.642, z + 1.226], [w - 1.987, 0.142, 0.048])
  const glass = copper ? metal.glass(0x384349) : ice ? metal.glass(0x452c23) : p.glass
  t.box(glass, [a, 1.556, z + 0.039], [2.387, 3.112, 0.196])
  for (const r of [-1, 1]) {
    t.box(p.flank, [a + r * 1.262, 1.772, z + 0.103], [0.215, 3.534, 0.417])
    t.box(p.rib, [a + r * 0.528, 0.418, z + 0.157], [0.959, 0.553, 0.129])
    t.pipe(alloy, [a + r * 0.174, 0.829, z + 0.222], [a + r * 0.174, 1.53, z + 0.222], 0.038, 6)
    for (const y of [0.936, 1.41])
      t.pipe(p.frame, [a + r * 0.174, y, z + 0.083], [a + r * 0.174, y, z + 0.24], 0.067, 6)
  }
  t.box(p.frame, [a, 1.487, z + 0.156], [0.156, 2.963, 0.144])
  t.box(finish, [a, 3.244, z + 0.207], [2.657, 0.582, 0.496])
  const count = Math.ceil(run / (ice ? 2.339 : 3.297))
  for (let i = 0; i <= count; i++) {
    const q = center + run * (i / count - 0.5)
    t.beam(p.frame, [q, plinth - 0.113, z + 0.149], [q, 3.881, z + 0.149], 0.199, 0.411)
    if (copper) t.beam(p.trim, [q, 2.816, z + 0.231], [q, 3.64, z + 0.956], 0.113, 0.096)
  }
  const sign = shops[(index + Math.abs(bay) * 3 + (s > 0 ? 4 : 0)) % shops.length]
  // The ferry is a public route. Leave the residential passage blank.
  // Three smaller services are identified by their emblems alone.
  if (sign === 'FERRY')
    inscription(g, sign, [center, 4.333, z + 0.779], run * 0.856, 0.536, site.chalk, true)
  else if (sign !== 'HABITAT' && sign !== 'GARDENS') {
    const maker = merchant(ice ? 'ice' : copper ? 'badlands' : 'alpine', sign)
    const icon = sign === 'RADIO' || sign === 'PARCELS' || sign === 'REPAIRS'
    const die = icon ? 'seal' : sign === 'CLINIC' || sign === 'BATHS' ? 'signature' : 'name'
    const { field, bead } = finishes(maker)
    const u = center + side * run * (icon ? .342 : .058)
    const width = icon ? .744 : Math.min(4.728, run * .743)
    if (icon) {
      t.box(field, [u,4.302,z+.739],[width,.665,.084])
      t.box(bead, [u,4.621,z+.723],[width+.113,.049,.143])
    }
    signature(g, maker, [u,4.335,z+(icon?.802:.779)], width-.091,.513,icon?.028:.039,site.fine?1:0,die)
  }
  t.box(p.dark, [a, 3.284, z + 0.452], [0.991, 0.231, 0.171])
  t.box(warm, [a, 3.284, z + 0.557], [0.796, 0.093, 0.047])
}
const shops = [
  'PARCELS',
  'BREAD',
  'CLINIC',
  'FERRY',
  'GARDENS',
  'SUPPLY',
  'OPTICS',
  'HABITAT',
  'TEA',
  'EXCHANGE',
  'FITNESS',
  'GRILL',
  'WORKS',
  'REPAIRS',
  'RADIO',
  'BATHS',
  'COFFEE',
]
