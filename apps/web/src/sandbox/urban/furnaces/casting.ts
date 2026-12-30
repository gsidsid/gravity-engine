import { tile } from '../../port/kit'
import { type V, type Coating, X, Y, Z, add, mul, sub, unit } from '../../vessel/geometry'
import { type Site, both, back, down, left, ribbon, mix } from '../valley/frame'
import { formedTube } from '../../port/metalwork'
import { base } from './foot'
import { shoulder } from './joint'
import { pier, type Shape, type Skin } from './pier'
import { daylight } from '../valley/daylight'

// Floor schedules carry the outline above each structural joint. They
// never loft an occupied room between two unequal slab plans. A change
// of footprint makes a horizontal walk or a recessed soffit.
type Cut = [height: number, left: number, right: number, rear: number, front: number, mitre: number]
export const panes = (edge: Coating, facing = tile.ribbon): Skin => ({ edge, facing })

export function cast(
  b: Site, walls: Skin[], sections: Cut[], roof: Coating,
  kind: Shape = 'workshop', monitors = false, crown?: (rim: V[]) => void,
) {
  const { t } = b
  function ring([y, l, r, a, c, k]: Cut): V[] {
    if (k <= 0 || r - l <= k * 2 || c - a <= k * 2) throw Error('Folded corner')
    return [
      [l + k, y, c],
      [r - k, y, c],
      [r, y, c - k],
      [r, y, a + k],
      [r - k, y, a],
      [l + k, y, a],
      [l, y, a + k],
      [l, y, c - k],
    ]
  }
  const outward: V[] = [Z, [1, 0, 1], X, [1, 0, -1], back, [-1, 0, -1], left, [-1, 0, 1]]
  let rim = ring(sections[0])
  if (sections[0][0] > 0) t.face(rim, b.p.dark, down)

  function lift(y: number, skin: Skin, last = false) {
    const top: V[] = rim.map(([x, , z]) => [x, y, z])
    if (b.mid && rim[0][1] === 0 && y > 3 && !('edge' in skin)) {
      base(b, rim, top, outward, skin)
    } else {
      for (let j = 0; j < top.length; j++) {
        const k = (j + 1) & 7
        const q = [top[j], top[k], rim[k], rim[j]]
        if (j & 1 || last) t.face(q, 'edge' in skin ? skin.edge : skin, outward[j])
        else pier(b, q, outward[j], skin, kind)
      }
    }
    rim = top
  }

  for (let i = 1; i < sections.length; i++) {
    const next = ring(sections[i]), y = sections[i][0]
    const step = next.some(([x, , z], j) => x !== rim[j][0] || z !== rim[j][2])
    const coping = step && i === sections.length - 1 ? Math.min(0.572, (y - rim[0][1]) / 3) : 0
    lift(y - coping, walls[i - 1])
    if (!step) continue
    for (const p of next) p[1] -= coping
    shoulder(b, rim, next, b.ice ? b.p.shell : b.zinc, true)
    shoulder(b, next, rim, b.p.dark, false)
    rim = next
    if (coping) lift(y, b.p.rib, true)
  }
  if (crown) crown(rim)
  else if (monitors && b.mid) {
    const [h, , , rear, front] = sections[sections.length - 1]
    const a = rim[0][0], c = rim[1][0]
    daylight(b, [[a,h,rear],[c,h,rear],[c,h,front],[a,h,front]], roof, true)
    t.face([rim[0], rim[5], rim[6], rim[7]], roof, Y)
    t.face([rim[1], rim[2], rim[3], rim[4]], roof, Y)
  } else t.face(rim, roof, Y)
}

// Pinned trusses live in vertical planes. The flanges carry both the
// diagonal and its pin at the exact same station, including on a slope.
export function girder(
  b: Site,
  a: V,
  c: V,
  h: number,
  d: number,
  count: number,
  paint: Coating = b.p.frame,
) {
  const { t, p } = b
  const head = (u: number, high: boolean) => add(mix(a, c, u), [0, high ? h : 0, 0])
  const along = unit(sub(c, a))
  if (!b.mid) {
    t.beam(paint, head(0, true), head(1, true), d, d * 1.17)
    t.beam(p.frame, a, c, d, d)
    return
  }
  for (const up of [true, false]) {
    t.beam(up ? paint : p.frame, head(0, up), head(1, up), d, d * 1.29)
    if (b.fine) {
      const off: V = [0, (up ? 1 : -1) * d * 0.45, 0]
      const trim = mul(along, d * 0.11)
      t.beam(
        b.zinc,
        add(add(head(0, up), off), trim),
        sub(add(head(1, up), off), trim),
        d * 0.16,
        d * 1.41,
      )
    }
  }
  const side = unit([along[2], 0, -along[0]])
  for (let j = 0; j <= count; j++) {
    const k = j / count
    const pin = head(k, !!(j % 2))
    // A narrow tension bar fits inside its compression shoe at each
    // turn. Equal gauges would leave overlapping faces beside the pin.
    if (j < count)
      t.beam(paint, pin, head((j + 1) / count, !(j % 2)), d * 0.78, d * (j % 2 ? 0.61 : 0.74))
    if (!j || j === count) t.beam(p.frame, head(k, false), head(k, true), d, d * 0.93)
    if (b.fine) {
      t.pipe(b.rail, add(pin, mul(side, -d * 0.76)), add(pin, mul(side, d * 0.76)), d * 0.58, 10)
      for (const s of both)
        t.pipe(
          p.dark,
          add(pin, mul(side, s * d * 0.73)),
          add(pin, mul(side, s * d * 0.89)),
          d * 0.297,
          7,
        )
    }
  }
}

// Access grating with folded nosing. The nosing terminates inside the
// end brackets and the upper rail turns back into the entrance wall.
export function stage(b: Site, l: number, r: number, y: number, z: number) {
  const { t, p } = b
  const edge = z + 2.31
  const x = (l + r) * 0.5
  t.loft(
    p.frame,
    [
      [l, 0.158, 0.92, 0.064, 0, -0.39],
      [l + 0.73, 0.23, 1.46, 0.093],
      [r - 0.73, 0.23, 1.46, 0.093],
      [r, 0.158, 0.92, 0.064, 0, -0.39],
    ],
    [0, y, z + 0.91],
  )
  t.box(b.zinc, [x, y + 0.19, edge], [r - l - 1.17, 0.29, 0.29])
  const n = Math.ceil((r - l) / 4.84)
  for (let j = 0; j <= n; j++) {
    const a = l + 0.88 + (j * (r - l - 1.76)) / n
    t.box(b.rail, [a, y + 0.78, edge], [0.166, 1.51, 0.18])
    if (j % 3 === 0 || j === n) {
      t.beam(p.frame, [a, y - 1.97, z - 0.29], [a, y - 0.17, edge - 0.13], 0.3, 0.37)
      t.box(b.lamp, [a, y - 0.17, edge], [1.19, 0.126, 0.21])
    }
  }
  for (const h of [0.83, 1.46]) {
    t.pipe(h > 1 ? p.trim : b.zinc, [l + 0.83, y + h, edge], [r - 0.83, y + h, edge], 0.074, 7)
    for (const u of [l + 0.88, r - 0.88])
      t.pipe(b.rail, [u, y + h, edge], [u, y + h, z - 0.27], 0.073, 7)
  }
}

// Continuous pressure lines follow the plant drawing, including the
// end sockets. A split flange sits on each straight return into a wall.
export function feed(b: Site, points: V[], radius: number, elbow: number, coat: Coating = b.zinc) {
  const { t } = b
  if (!b.mid) return
  formedTube(t, coat, points, radius, elbow, b.fine ? 12 : 6)
  if (!b.fine) return
  for (const k of [0, points.length - 1]) {
    const pt = points[k],
      other = points[k ? k - 1 : 1]
    const d = unit(sub(other, pt)),
      l = Math.hypot(...sub(other, pt)) - elbow
    const a = add(pt, mul(d, l * 0.46))
    t.pipe(b.p.frame, a, add(a, mul(d, Math.min(0.74, l * 0.23))), radius * 1.36, 14)
    t.pipe(b.p.trim, add(a, mul(d, 0.083)), add(a, mul(d, 0.221)), radius * 1.41, 14)
  }
}

// The front window, side return and soffit are part of a single climate
// hood. A dry-site fin has more throw. Snow country uses a sealed trace.
export function lookout(b: Site, l: number, r: number, y: number, z: number, h: number) {
  const { t, p, ice, dry } = b
  if (!b.mid) return
  const reach = ice ? 2.51 : dry ? 4.67 : 3.36
  ribbon(b, tile.offices, [l, y, z], [r, y, z], h, 1.62, 16.5)
  const x = (l + r) * 0.5
  t.loft(
    dry ? p.trim : p.rib,
    [
      [-0.37, (r - l) * 0.5 + 0.77, 0.87, 0.41],
      [1.79, (r - l) * 0.5 + 0.67, 0.77, 0.45],
      [reach, (r - l) * 0.5, 0.37, 0.17, 0, ice ? -0.71 : -0.29],
    ],
    [x, y + h + 0.39, z],
    [Z, X, Y],
  )
  t.box(
    ice ? b.fire : b.signal,
    [x, y + h + 0.115 - (ice ? 0.71 : 0.29), z + reach - 0.034],
    [(r - l) * 0.63, 0.158, 0.178],
  )
  if (!b.fine) return
  const count = Math.max(1, Math.round((r - l) / 9))
  for (let i = 0; i <= count; i++) {
    const q = l + 0.43 + (i * (r - l - 0.86)) / count
    t.beam(p.frame, [q, y + 0.21, z + 0.34], [q, y + h - 0.11, z + reach - 0.34], 0.47, 0.52, 0.081)
    t.box(b.rail, [q, y + 0.17, z + 0.41], [0.63, 0.76, 1.36])
    if (!ice && i < count)
      t.box(
        p.dark,
        [q + (r - l - 0.86) / (2 * count), y - 0.39, z + 0.31],
        [(r - l - 0.86) / count - 0.24, 0.86, 1.54],
      )
  }
}
