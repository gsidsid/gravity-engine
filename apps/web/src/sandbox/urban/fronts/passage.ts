import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { Y, Z, X } from '../../vessel/geometry'
import {
  type Site,
  down,
  wall,
  face,
  deck,
  turn,
  sides,
  left,
  rear,
  nickel,
  rubber,
  bronze,
} from './site'
import { shop, service } from './shop'

// Street arcade. Each column lands on the pavement beyond the door
// swings, with its head spreading beneath the outer transfer beam.
function arcade(b: Site, s: number, corner: boolean) {
  const { u, t, side, edge, ceiling, p, plan, box, front, id, ice, dry } = b
  const center = (corner ? edge - 0.706 : side + 0.821) * s
  const depth = plan.porch,
    z = front + depth * (corner ? 0.693 : 0.634)
  const stem = ice ? 0.541 : dry ? 0.316 : 0.426
  const drift = (corner ? -1 : 1) * s
  const head = corner ? 1.361 : 1.136
  const leg = id >= 9 || dry
  t.loft(
    leg ? p.flank : b.slab,
    [
      [0, 0.572, stem + 0.09, 0.103, 0],
      [ceiling * 0.54, 0.333, stem, 0.044, -0.293, drift * 0.157],
      [ceiling - 0.067, depth * 0.251, head, 0.162, -0.229, drift * 0.229],
    ],
    [center, 0, z],
    [Y, Z, X],
  )
  if (!b.fine) return
  box(p.frame, center, 0.316, z, 0.393 + stem * 2, 0.617, 1.321, 0.074)
  box(nickel, center, 0.689, z - 0.047, 0.311 + stem * 2, 0.137, 1.176)
  const q = center + drift * 0.096
  box(p.frame, q, 1.78, z + 0.386, 0.363, 2.223, 0.346)
  box(b.light, q, 2.21, z + 0.568, 0.168, 1.072, 0.048)
  if (ice) box(b.ink, q, 1.131, z + 0.58, 0.266, 0.242, 0.062)
  if (leg) {
    t.beam(
      p.trim,
      [center, 2.261, z - 0.133],
      [center + drift * 1.658, ceiling - 0.242, z + 0.261],
      0.172,
      0.263,
    )
    for (let i = 0; i < 2; i++) box(p.trim, center, 0.174 + 0.247 * i, z + 0.667, 0.682, 0.136, 0.051)
  } else {
    t.beam(
      b.woodwork,
      [center, 2.676, z - 0.126],
      [center, ceiling - 0.218, front + 0.083],
      0.265,
      0.322,
    )
  }
  if (corner) {
    box(p.dark, s * (u - 2.078), ceiling - 0.171, z - 0.614, 0.391, 0.277, 1.481)
  }
}

function hall(b: Site, front: number, back: number) {
  const { side, ceiling, t, box, p, g, ice, light, ink, fine, v, id } = b
  const length = front - back
  const count = 2 + Math.ceil(length / 12)
  const beam = ice ? p.flank : id >= 9 ? p.frame : b.woodwork
  for (const s of sides) {
    const x = s * 2.738
    box(p.dark, x, ceiling - 0.091, (front + back) * 0.5, 0.461, 0.196, length)
    if (fine) {
      const a = s * 3.413
      t.pipe(nickel, [a, ceiling - 0.143, back], [a, ceiling - 0.143, front], 0.117, 8)
      for (let k = 0; k < 2; k++) {
        const q = s * (2.163 + k * 0.221)
        t.pipe(k ? p.trim : p.rib, [q, ceiling - 0.102, back], [q, ceiling - 0.102, front], 0.056, 6)
      }
    }
  }
  for (let j = 0; j <= count; j++) {
    const z = back + (j / count) * length
    box(beam, 0, ceiling - 0.134, z, side * 2 + 0.13, 0.317, 0.268)
    if (!fine && j !== 0 && j !== count) continue
    const x = j % 2 ? -1.114 : 1.114
    box(light, x, ceiling - 0.298, z, 2.528, 0.057, 0.153)
    if (j % 2 && fine) g.lamp([x, ceiling - 0.396, z], light[0], 1.851, -1)
    if (!fine) continue
    for (const s of sides) {
      box(nickel, s * 3.413, ceiling - 0.121, z, 0.411, 0.35, 0.177)
      box(p.rib, s * 3.901, ceiling - 0.133, z, 0.336, 0.379, 0.35)
    }
  }
  for (const s of sides) {
    const d = s > 0 ? v - 0.415 : -v + 0.396
    // The sign is on the outward face of the header, above the walk.
    turn(b, 0, d, s, 0, () => {
      const y = ceiling + 0.183
      box(ink, 0, y, 0, 8.431, 0.973, 0.426)
      box(p.dark, 0, y, 0.212, 7.282, 0.729, 0.163)
      legend(
        t,
        s > 0 ? (id >= 9 ? label.cargo : label.transit) : label.wayOut,
        [0, y, 0.307],
        2.437,
        0.56,
        0.222,
      )
      for (const k of sides) box(light, 2.703 * k, y, 0.313, 1.561, 0.067, 0.074)
    })
  }
  if (!fine) return
  // Recessed hold bars at the approaches, clear of both the glass
  // doors and the 6.4 metre walk.
  for (const s of sides)
    for (const end of sides) {
      const x = s * (side - 0.464)
      const outer = end > 0 ? front - 0.419 : back + 0.419
      const inner = outer - end * 2.31
      t.pipe(bronze, [x, 1.036, outer], [x, 1.036, inner], 0.047, 7)
      for (const z of [outer, inner]) {
        t.pipe(p.frame, [x, 0, z], [x, 1.028, z], 0.064, 7)
        box(rubber, x, 0.055, z, 0.302, 0.085, 0.287)
      }
    }
}

export function passage(b: Site) {
  const { t, p, u, v, g, base, side, ceiling, edge, back, front, box, fine, mid, plan } = b
  const x = u - 0.148,
    r = -v + 0.171,
    z = v - 0.214
  const midX = (edge + side) * 0.5,
    midZ = (front + back) * 0.5
  t.face(deck(-x, x, base, r, z), b.floor, Y)
  t.face(deck(-x, x, ceiling, r, z), p.dark, down)
  t.face(face(-x, x, ceiling, base, z), b.slab, Z)
  t.face(face(x, -x, ceiling, base, r), b.shade, rear)
  for (const s of sides) t.face(wall(s * x, ceiling, base, r, z), p.rib, s < 0 ? left : X)
  if (!mid) {
    for (const s of sides) {
      g.sheet(tile.glazing, 0xd8d6ca, face(s * side, s * edge, 0, ceiling, front), Z)
      t.face(face(s * side, s * edge, 0, ceiling, back), b.shade, rear)
      g.sheet(tile.ribbon, 0xbec6c4, wall(s * edge, 0, ceiling, back, front), s < 0 ? left : X)
      t.face(wall(s * side, 0, ceiling, back, front), p.frame, s < 0 ? X : left)
    }
    return
  }
  const gap = base - ceiling
  for (const s of sides) {
    const j = s < 0 ? 0 : 1
    const width = edge - side,
      length = front - back
    const entry = plan.street[j],
      inner = plan.hall[j]
    turn(b, s * midX, front, 1, 0, () => shop(b, width, s, entry))
    turn(b, s * midX, back, -1, 0, () => service(b, width, -s, false))
    turn(b, s * side, midZ, 0, -s, () => shop(b, length, s, inner, true))
    turn(b, s * edge, midZ, 0, s, () => service(b, length, s, true))
    arcade(b, s, true)
    arcade(b, s, false)
    const width0 = x - 5.367
    const a = (x - width0 * 0.5 - 0.231) * s
    const top = base - 0.326
    box(b.ink, a, top, z - 0.037, width0, 0.223, 0.264)
    if (!fine) continue
    const n = Math.max(2, Math.floor(width0 / 5.421))
    for (let k = 0; k < n; k++) {
      const q = s * (5.427 + ((k + 0.5) * width0) / n)
      const m = width0 / n - 0.212
      g.sheet(
        b.ice ? tile.rib : tile.vent,
        0x949895,
        face(q - m * 0.5, q + m * 0.5, ceiling + 0.136, top - 0.174, z + 0.014),
        Z,
      )
      box(p.frame, q, ceiling + 0.111, z + 0.026, m + 0.148, 0.159, 0.19)
      box(p.flank, q, ceiling - 0.144, front + plan.porch * 0.391, 0.218, 0.331, plan.porch * 0.812)
    }
    const d = midZ
    const h = base - gap * 0.681
    box(b.ink, s * (x - 0.059), h, d, 0.234, 0.234, length + 1.737)
    box(p.frame, s * midX, h, r + 0.044, width + 0.437, 0.231, 0.249)
  }
  hall(b, front, back)
}
