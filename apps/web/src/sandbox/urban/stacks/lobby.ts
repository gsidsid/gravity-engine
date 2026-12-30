import { eaveLintel } from '../../citykit/fitout/eaveLintel'
import { arcade, arcadeFront, mezzanine } from '../../citykit/stackskin/arcade'
import { flank } from '../flanks'
import { stackBays } from '../promenade/openings'
import { rearLane } from '../estates/rear'
import { tile } from '../../port/kit'
import { type V, Y, Z } from '../../vessel/geometry'
import { type Address, down } from './frame'
import { vestibule, shop, lantern } from './street'

const rear: V = [0, 0, -1]
const pelmet = 5.383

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
  const grid = stackBays(index, x, site.theme)
  const { span, bays, width, shutter } = grid
  const hood = pelmet + (ice ? 1.771 : 1.384)
  const curb = base - (copper ? 1.73 : 1.245)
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
    arcadeFront(site, grid, lip, pelmet, hood, curb)
    return
  }
  const front = v - 4.337,
    window = v - (copper ? 2.97 : 1.885)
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
  mezzanine(site, grid, window, hood, curb)
  t.beam(
    p.trim,
    [-x + 0.417, curb + 0.28, lip - 0.122],
    [x - 0.417, curb + 0.28, lip - 0.122],
    0.414,
    0.452,
  )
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
      const service = shutter(s, k)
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
      else eaveLintel(site, center, front, width, service, s * (k + 1))
      arcade(site, column, false, pelmet)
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
    arcade(site, s * span, true, pelmet)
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
