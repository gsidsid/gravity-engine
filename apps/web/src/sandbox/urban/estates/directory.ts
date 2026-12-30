import { merchant } from '../../citykit/merchants/shops'
import { isStores, freightBrow } from '../../citykit/fitout/quayDock'
import { signature, impression } from '../../citykit/merchants/lettering'
import { finishes } from '../../citykit/merchants/paint'
import { flag } from '../../citykit/merchants/suspension'
import { exhibits } from './tenants/displays'
import { trade } from './tenants/traders'
import { vestibule } from './tenants/doors'
import { label } from '../../port/legends'
import { formedTube } from '../../port/metalwork'
import { type V, Y, Z } from '../../vessel/geometry'
import { inscription } from './front'
import {
  type Room,
  sides,
  pane,
  down,
  level,
  seal,
  pewter,
  latch,
  warm,
  pale,
  ivory,
} from './returns'

// A blade hung perpendicular to the shop catches the long view along the
// street. Its lantern and double-sided lettering clear the pedestrian line.
function blade(b: Room, x: number, y: number) {
  const { d, band, hot, market, stair, role, ink } = b
  const { g, t, p, fine } = d
  const z = -1.236
  if (market) {
    const tenant = trade(b)
    if (fine) flag(g, merchant(d.theme,tenant.name,tenant.stock), b.x+(x-b.x)*.589,y,b.cap+.031)
    return
  }
  if (!stair && !hot) return
  const name = hot
    ? 'BAY'
    : role === 'gallery'
      ? 'ART'
      : 'UP'
  if (!fine) return
  d.box(band, x, y, z, 0.209, 1.089, 1.847, 0.063)
  for (const s of sides) {
    const v = z + 0.584 * s
    t.beam(pewter, [x, y + 0.337, v], [x, b.cap + 0.031, v], 0.083, 0.116)
    d.box(p.frame, x, y + 0.521, v, 0.246, 0.13, 0.283)
    const q = x + s * 0.109
    t.face(
      [
        [q, y - 0.392, z - 0.739],
        [q, y - 0.392, z + 0.739],
        [q, y + 0.392, z + 0.739],
        [q, y + 0.392, z - 0.739],
      ],
      seal,
      [s, 0, 0],
    )
    const k = t.pos.length,
      edge = x + s * 0.118
    inscription(g, name, [0, y, 0], 1.391, 0.498, ink, false, true)
    for (let i = k; i < t.pos.length; i += 3) {
      const a = t.pos[i],
        n = t.norm[i]
      t.pos[i] = edge
      t.pos[i + 2] = z - s * a
      t.norm[i] = s * t.norm[i + 2]
      t.norm[i + 2] = -s * n
    }
  }
  d.box(p.dark, x, y, z + 0.924, 0.254, 0.94, 0.116)
  d.flat(pale, x, y, z + 0.991, 0.086, 0.789)
}

export function fascia(b: Room) {
  if (isStores(b)) return freightBrow(b)
  const { d, x, z, l, r, w, cap, words, stair, hot, garden, market, band, s } = b
  const { t, g, p, box, fine, ice, dry } = d
  const raised = words.length > 0
  const y = stair ? 4.511 : hot ? cap - 0.471 : market ? 3.713 : garden ? 3.851 : 4.018
  const depth = market ? -0.836 : garden ? -1.086 : hot ? -0.453 : stair ? -0.44 : -0.692
  const width = w - (hot ? 0.223 : 0.562)
  const end = depth + 0.321
  if (!fine && !raised && !market) {
    t.face(level(x - width * 0.5, x + width * 0.5, y + 0.156, z, depth), p.rib, Y)
    t.face(level(x - width * 0.5, x + width * 0.5, y - 0.141, z, depth), p.dark, down)
    d.flat(band, x, y, depth, width, 0.298)
    d.flat(hot ? warm : pale, x + s * width * 0.131, y - 0.051, depth + 0.017, width * 0.583, 0.056)
    return
  }
  const roof = y + 0.267
  t.face(level(x - width * 0.5, x + width * 0.5, roof, z, depth), p.rib, Y)
  t.face(level(x - width * 0.5, x + width * 0.5, y - 0.237, z, depth), p.dark, down)
  for (const q of sides) {
    const u = x + q * width * 0.5
    t.face(
      [
        [u, y - 0.237, z],
        [u, roof, z],
        [u, roof, depth],
        [u, y - 0.237, depth],
      ],
      p.flank,
      [q, 0, 0],
    )
  }
  t.face(pane(x - width * 0.5, x + width * 0.5, y - 0.237, roof, depth), band, Z)
  const dest = raised
    ? words
    : stair
      ? 'STAIRS'
      : market
        ? trade(b).name
        : garden
          ? 'GARDEN'
          : hot
            ? b.service
              ? ice
                ? 'HEAT'
                : 'RETURN'
              : b.host === 'PUMP ROOM'
                ? 'SPARES'
                : 'STORES'
            : b.role === 'hall'
              ? 'ENTRY'
              : 'GALLERY'
  const maker = market ? merchant(d.theme,trade(b).name,trade(b).stock) : undefined
  const text = maker?.device === 'cross' || !raised ? 'signature' : 'name'
  const span = Math.min(width - 0.422, maker ?
    impression(maker,width-.712,.664,text).width + .411 : dest.length * .791 + .821)
  const height = stair ? 0.808 : 0.811
  const q = (width - span) * 0.265 * s
  if (raised || fine || market) {
    const paint = maker && finishes(maker)
    box(paint?.wall ?? band, x + q, y, end - 0.226, span + 0.343, height + 0.142, 0.31)
    if (fine) d.flat(paint?.field ?? p.dark, x + q, y, end - 0.063, span + 0.132, height)
    else
      t.face(
        pane(x + q - span * 0.5, x + q + span * 0.5, y - 0.316, y + 0.316, end - 0.063),
        paint?.field ?? p.dark,
        Z,
      )
    if (maker) {
      signature(g,maker,[x+q,y,end+(fine?-.029:-.042)],span-.171,fine?.664:.603,
        fine?.048:.034,fine?2:0,text)
    } else inscription(
      g,
      dest,
      [x + q, y, end + (fine && raised ? -0.029 : -0.055)],
      span - 0.171,
      0.727,
      b.ink,
      fine && raised,
      true,
    )
    // The flag beyond the sign reads down the block. Run a gauge down
    // the pressure header or point out the working bay with chevrons.
    if (hot && raised && width - span >= 2.612) {
      const u = x - s * (width * 0.5 - 0.92)
      const face = depth + 0.019
      const line = y + 0.067
      d.flat(p.dark, u, line, face, 1.553, 0.309)
      if (b.service) {
        d.flat(pewter, u, line + 0.094, face + 0.006, 1.364, 0.047)
        for (let i = 0; i < 6; i++) {
          d.flat(
            i < 4 ? b.ink : p.flank,
            u + (i - 2.5) * 0.222,
            line - 0.052,
            face + 0.009,
            0.178,
            0.126,
          )
        }
      } else {
        for (const k of [-1, 0, 1]) {
          const c = u + k * 0.384
          for (const e of sides) {
            const h = line + 0.117 * e
            t.face(
              [
                [c, line, face + 0.008],
                [c + s * 0.141, line, face + 0.008],
                [c + s * 0.017, h, face + 0.008],
                [c - s * 0.124, h, face + 0.008],
              ],
              b.ink,
              Z,
            )
          }
        }
      }
    }
  }
  if (raised && !hot) {
    const edge = depth - 0.219
    box(p.frame, x, y - 0.241, edge, width - 0.316, 0.141, 0.524)
    t.face(level(l + 0.45, r - 0.45, y - 0.319, z + 0.237, edge + 0.042), band, down)
    const v = z + (depth - z) * 0.574
    const count = stair || b.role === 'hall' ? 3 : 2
    for (let i = 0; i < count; i++) {
      const a = x + ((i - (count - 1) * 0.5) * (width - 0.62)) / count
      const span = ((width - 1.22) / count) * 0.709
      t.face(
        level(a - span / 2, a + span / 2, y - 0.338, v - 0.171, v + 0.159),
        ice ? warm : pale,
        down,
      )
      if (i === 0 || fine) g.lamp([a, y - 0.402, v], (ice ? warm : pale)[0], 2.477, -1)
    }
    for (const e of sides) {
      const a = x + e * (width * 0.5 - 0.146)
      t.beam(band, [a, 0.092, edge + 0.558], [a, y - 0.252, edge + 0.35], 0.195, 0.224)
      if (fine) box(p.rib, a, 0.342, edge + 0.55, 0.323, 0.671, 0.343)
    }
  }
  if (!fine) return
  box(ice ? p.shell : p.frame, x, roof + 0.039, depth - 0.117, width + 0.182, 0.118, 0.372)
  box(p.rib, x, y - 0.19, depth - 0.056, width + 0.067, 0.164, 0.221)
  for (const side of sides) {
    const u = side === 1 ? r - 0.982 : l + 0.982
    if (raised)
      t.beam(p.flank, [u, y + 0.194, depth - 0.341], [u, y + 0.079, z - 0.047], 0.218, 0.171)
    t.beam(band, [u, y - 0.64, z + 0.242], [u, y - 0.136, depth - 0.968], 0.189, 0.134)
    const v = z + (side < 0 ? 0.445 : 0.793)
    if (!hot)
      t.face(level(u - 0.091, u + 0.091, y - 0.245, v, depth - 0.119), ice ? warm : pale, down)
  }
  if (raised && !hot) blade(b, s > 0 ? l + 0.85 : r - 0.85, market ? 2.822 : 3.043)
  if (!market && !garden) return
  // Folded canopy, each seam follows the actual fall to the drip edge.
  const n = Math.max(4, Math.round((w - 0.81) / (ice ? 2.311 : dry ? 0.979 : 1.462)))
  const back = z + 0.046,
    front = depth - 0.341
  for (let i = 0; i < n; i++) {
    const a = l + 0.405 + ((w - 0.81) * i) / n,
      c = l + 0.405 + ((w - 0.81) * (i + 1)) / n
    const top = Math.min(cap - 0.123, roof + (dry ? 0.347 : 0.514))
    const m = i % 3 === 0 && !ice ? ivory : ice ? p.rib : band
    const q: V[] = [
      [a, top, back],
      [c, top, back],
      [c, roof, front],
      [a, roof, front],
    ]
    t.face(q, m, Y)
    if (i % 2 === 0) t.beam(pewter, [a, top, back], [a, roof, front], 0.066, 0.055)
  }
}

// The pocket doors park outside the walking line. A smaller opening
// on the upper landing leaves room for the two handrail returns.
export function entrance(b: Room, x: number, y: number) {
  const { d, z, band, stair, words } = b
  const entry = stair ? 1.536 : b.hot ? 0.849 : b.market ? 1.281 : 1.654
  const width = Math.min(3.842, b.w - 0.29)
  vestibule(
    d,
    x,
    y,
    z,
    entry,
    width,
    stair ? 2.927 : 3.024,
    band,
    1,
    stair ? label.stairs : label.wayOut,
    !!words,
  )
}

export function stoop(b: Room) {
  const { d, z, x, sill, w, band } = b
  const { t, p, fine, box } = d
  const h = sill + 0.891,
    y = h - 0.124
  const end = z + 1.852
  const span = Math.min(w - 0.554, 6.687)
  const outer = span * 0.5
  box(p.flank, x, (h + sill) / 2 - 0.011, (z + end) * 0.5, span, h - sill + 0.056, end - z + 0.189)
  if (!fine) {
    for (let k = 0; k < 6; k++) {
      const a = end + 0.318 * k
      const high = h - k * 0.1485
      t.face(
        level(x - outer, x + outer, high, a, a + 0.318),
        k === 0 || k === 5 ? d.stone : pewter,
        Y,
      )
      t.face(
        pane(x - outer, x + outer, high - 0.1485, high, a + 0.318),
        k === 5 ? band : p.frame,
        Z,
      )
    }
    for (const q of sides) {
      const x0 = x + q * (outer - 0.102)
      const bottom = end + 1.832
      const q0 = x + q * outer
      t.face(
        [
          [q0, sill, end],
          [q0, h, end],
          [q0, sill, end + 1.91],
        ],
        d.deep,
        [q, 0, 0],
      )
      t.beam(latch, [x0, h + 1.018, end], [x0, sill + 1.041, bottom], 0.092, 0.112)
      t.beam(p.frame, [x0, h, end], [x0, h + 1.018, end], 0.097, 0.093)
      t.beam(p.frame, [x0, sill, bottom], [x0, sill + 1.041, bottom], 0.107, 0.098)
    }
  } else {
    for (let k = 0; k < 6; k++) {
      const top = h - k * 0.1485
      const a = end + 0.147 + k * 0.318
      box(
        d.stone,
        x,
        (top + sill) * 0.5 - 0.009,
        a,
        span - 0.016 * (k + 1),
        top - sill + 0.019,
        0.318,
      )
      box(k === 0 || k === 5 ? band : pewter, x, top - 0.019, a + 0.163, span - 0.255, 0.061, 0.079)
      if (k === 0 || k === 5) d.flat(pale, x, top - 0.026, a + 0.21, span - 0.422, 0.026)
    }
    for (const q of sides) {
      const u = x + q * (outer - 0.141)
      const v = end + 1.785
      box(p.frame, u, y - 0.281, end - 0.697, 0.203, 0.975, 1.533)
      for (const [j, k] of [
        [end + 0.15, h],
        [v, sill],
      ])
        t.pipe(pewter, [u, Math.max(0.026, k - 0.127), j], [u, k + 1.096, j], 0.061, 6)
      formedTube(
        t,
        latch,
        [
          [u, h + 0.078, z + 0.632],
          [u, h + 1.086, z + 0.632],
          [u, h + 1.086, end + 0.089],
          [u, sill + 1.11, v],
          [u, sill + 1.102, v + 0.269],
          [u, sill + 0.884, v + 0.27],
        ],
        0.058,
        0.097,
        6,
      )
      t.beam(p.frame, [u, h + 0.604, end + 0.119], [u, sill + 0.63, v], 0.094, 0.104)
      t.beam(band, [u, h - 0.174, end + 0.095], [u, sill + 0.129, v], 0.156, 0.183)
    }
  }
  exhibits(b, span)
  entrance(b, x, h)
}
