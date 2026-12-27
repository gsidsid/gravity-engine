import { flank } from '../flanks'
import { rearLane } from '../estates/rear'
import { tile } from '../../port/kit'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Address, down } from './frame'
import { vestibule, shop, lantern } from './street'

const rear: V = [0, 0, -1]
const pelmet = 5.383

// A single structural bay also sets out the doors below and the gallery
// above. The foot is kept behind a continuous pavement along the street.
function arcade(site: Address, x: number, w: number, end: boolean) {
  const { p, g, v, ice, copper, rock, cheek, accent, fine } = site
  const t = g.g
  const z = v - (copper ? 2.364 : ice ? 1.881 : 2.034)
  const shoulder = end ? 1.657 : ice ? 0.925 : copper ? 0.363 : 0.573
  const h = pelmet + 0.112
  t.loft(
    end ? rock : cheek,
    [
      [0, 0.714, shoulder, 0.126, 0.252],
      [3.316, 0.551, shoulder * 0.746, 0.089],
      [h, 1.379, shoulder + (end ? 0.697 : 0.392), 0.229],
    ],
    [x, 0, z],
    [Y, Z, X],
  )
  if (copper || end) {
    const dx = (x > 0 ? 1 : -1) * (end ? 1 : -1)
    t.beam(
      copper ? p.trim : accent,
      [x, 2.611, z + 0.209],
      [x + dx * w * 0.302, pelmet + 0.168, z + 0.318],
      0.456,
      0.781,
    )
  }
  if (!fine) return
  t.box(p.frame, [x, 0.374, z + 0.239], [shoulder * 2 + 0.127, 0.718, 1.566], 0.054)
  t.loft(
    copper ? p.flank : p.rib,
    [
      [0.647, 0.19, shoulder * 0.467, 0.043, 0.573],
      [3.195, 0.173, shoulder * 0.364, 0.035, 0.549],
      [5.462, 0.216, shoulder * 0.664, 0.051, 1.164],
    ],
    [x, 0, z],
    [Y, Z, X],
  )
  t.box(p.dark, [x, 1.762, z + 0.682], [0.263, 1.746, 0.203], 0.027)
  t.box(site.paper, [x, 2.164, z + 0.787], [0.123, 0.776, 0.028])
  if (!end) return
  for (const q of [-1, 1]) {
    const a = x + q * 0.976
    t.beam(p.flank, [a, 0.434, z + 0.615], [a, 3.277, z + 0.418], 0.236, 0.192)
    t.box(p.frame, [a, 1.431, z + 0.583], [0.314, 0.322, 0.216])
  }
}

export function lobby(site: Address) {
  const { g, p, base, u, v, lod, ice, copper, eaves, cheek, rock, deck, index } = site
  const t = g.g
  const x = u - 0.398,
    back = 0.284 - v,
    lip = v - 0.193
  const top = (y: number, z: number, d: number): V[] => [
    [-x, y, z],
    [x, y, z],
    [x, y, d],
    [-x, y, d],
  ]
  t.face(top(base, back, lip), deck, Y)
  if (!lod) {
    t.face(
      [
        [-x, base, back],
        [x, base, back],
        [x, 0, back],
        [-x, 0, back],
      ],
      cheek,
      rear,
    )
    for (const s of [-1, 1])
      t.face(
        [
          [s * x, base, back],
          [s * x, base, lip],
          [s * x, 0, lip],
          [s * x, 0, back],
        ],
        rock,
        [s, 0, 0],
      )
    g.sheet(
      tile.transit,
      site.style.frame,
      [
        [-x, base, lip],
        [x, base, lip],
        [x, 0, lip],
        [-x, 0, lip],
      ],
      Z,
    )
    return
  }
  const front = v - 4.337,
    window = v - (copper ? 2.97 : 1.885)
  const hood = pelmet + (ice ? 1.771 : 1.384)
  const curb = base - (copper ? 1.73 : 1.245)
  const glass = site.masses[0][0] === 'mill' ? tile.ribbon : tile.glazing
  t.face(top(pelmet, front, lip), eaves, down)
  t.face(top(hood, window, lip), deck, Y)
  t.face(top(curb, window, lip), eaves, down)
  t.face(
    [
      [-x, hood, lip],
      [x, hood, lip],
      [x, pelmet, lip],
      [-x, pelmet, lip],
    ],
    ice ? p.rib : p.frame,
    Z,
  )
  t.face(
    [
      [-x, base, lip],
      [x, base, lip],
      [x, curb, lip],
      [-x, curb, lip],
    ],
    rock,
    Z,
  )
  g.sheet(
    glass,
    site.style.frame,
    [
      [-x, curb, window],
      [x, curb, window],
      [x, hood, window],
      [-x, hood, window],
    ],
    Z,
  )
  t.beam(
    p.trim,
    [-x + 0.417, curb + 0.28, lip - 0.122],
    [x - 0.417, curb + 0.28, lip - 0.122],
    0.414,
    0.452,
  )
  const span = 9.734 + (index % 3) * 1.357
  const bays = Math.min(
    5,
    Math.max(2, Math.round((x - span) / (copper ? 16.647 : ice ? 14.416 : 18.373))),
  )
  const width = (x - span) / bays
  // Full-depth returns keep the overhead deck solid at both ends.
  for (const s of [-1, 1]) {
    const a = x * s
    const side = (lo: number, hi: number, z: number): V[] => [
      [a, hi, back],
      [a, hi, z],
      [a, lo, z],
      [a, lo, back],
    ]
    const out: V = [s, 0, 0]
    flank(g, site.theme, lod, site.plan.name, s, x, back, front, pelmet)
    t.face(side(pelmet, hood, lip), p.frame, out)
    // From the right-hand wall the across vector is -Z. A winding hint
    // alone cannot fix the room basis, which the light pass reads from UVs.
    const [a0, b0, c0, d0] = side(hood, curb, window)
    g.sheet(tile.ribbon, site.style.shadow, s > 0 ? [b0, a0, d0, c0] : [a0, b0, c0, d0], out)
    t.face(side(curb, base, lip), rock, out)
    for (let k = 0; k < bays; k++) {
      const inner = span + width * k,
        outer = inner + width
      const center = s * (inner + width / 2)
      const column = s * (k === bays - 1 ? x - 1.467 : outer)
      const service =
        (k === bays - 1 && s === site.hand) ||
        (k === 0 && s !== site.hand && site.masses[0][0] === 'mill') ||
        (bays === 5 && k === 3 && s !== site.hand) ||
        (bays === 5 && k === 1 && s === site.hand && site.copper)
      const id = service ? tile.shutter : k === 1 && ice ? tile.glazing : tile.transit
      const a = center - width * 0.5,
        c = center + width * 0.5
      g.sheet(
        id,
        service ? 0x98998f : site.style.frame,
        [
          [a, pelmet, front],
          [c, pelmet, front],
          [c, 0, front],
          [a, 0, front],
        ],
        Z,
      )
      if (site.fine) shop(site, center, front, width, service, s * (k + 1))
      arcade(site, column, width, false)
      const r = ice ? 1.233 : copper ? 0.485 : 0.768
      t.box(
        k % 2 ? rock : p.flank,
        [column, (hood + curb) * 0.5, (window + lip) * 0.5 - 0.208],
        [r, curb - hood + 0.274, lip - window + 0.726],
        site.fine ? 0.067 : 0,
      )
      if (!site.fine) continue
      t.beam(
        site.paper,
        [a + 0.674, 5.318, front + 1.948],
        [c - 0.674, 5.318, front + 1.948],
        0.141,
        0.19,
      )
      t.beam(
        p.rib,
        [a + 0.082, hood + 0.632, window + 0.846],
        [c - 0.082, hood + 0.632, window + 0.846],
        0.972,
        0.153,
      )
      t.beam(
        p.frame,
        [a + 0.032, hood + 1.178, window + 0.857],
        [c - 0.032, hood + 1.178, window + 0.857],
        0.173,
        0.184,
      )
      const n = Math.ceil(width / 3.157)
      for (let j = 0; j < n; j++) {
        const q = a + 0.147 + ((width - 0.361) * j) / n
        t.beam(
          p.frame,
          [q, hood - 0.074, window + 0.821],
          [q, hood + 1.246, window + 0.821],
          0.124,
          0.141,
        )
      }
    }
    arcade(site, s * span, width, true)
  }
  const serviceHead = 5.127
  rearLane(g, site.theme, lod, site.plan.name, x, back, serviceHead)
  const backRun = bays * 2 + 1
  for (let k = 0; k < backRun; k++) {
    const x0 = x * ((2 * k) / backRun - 1),
      x1 = x * ((2 * (k + 1)) / backRun - 1)
    const color = k % 3 === 0 ? 0xaf9e84 : 0xc2c3c1
    const y = base * 0.536
    g.sheet(
      k % 2 ? tile.rib : tile.vent,
      color,
      [
        [x1, y, back],
        [x0, y, back],
        [x0, serviceHead, back],
        [x1, serviceHead, back],
      ],
      rear,
    )
    t.face(
      [
        [x1, base, back],
        [x0, base, back],
        [x0, y, back],
        [x1, y, back],
      ],
      k % 2 === 0 ? cheek : rock,
      rear,
    )
    if (k > 0)
      t.box(
        p.frame,
        [x0, (base + serviceHead) * 0.5, back + 0.516],
        [0.657, base - serviceHead - 0.398, 1.468],
      )
  }
  const lobby = front - (ice ? 1.391 : 2.673)
  const wall = span - 1.622
  for (const s of [-1, 1])
    t.face(
      [
        [s * span, pelmet, front],
        [s * wall, pelmet, lobby],
        [s * wall, 0, lobby],
        [s * span, 0, front],
      ],
      p.rib,
      [-s, 0, 0],
    )
  t.face(
    [
      [-span, pelmet, front],
      [span, pelmet, front],
      [wall, pelmet, lobby],
      [-wall, pelmet, lobby],
    ],
    eaves,
    down,
  )
  g.sheet(
    tile.glazing,
    0xffffff,
    [
      [-wall, pelmet, lobby],
      [wall, pelmet, lobby],
      [wall, 0, lobby],
      [-wall, 0, lobby],
    ],
    Z,
  )
  vestibule(site, wall, lobby)
  lantern(site, span, hood, curb, window)
}
