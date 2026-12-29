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
  rubber,
  bronze,
} from './site'
import { shop, service } from './shop'
import { arcade } from '../../citykit/fitout/supports.ts'
import { passageBeam, sideReturn } from '../../citykit/fitout/soffitPassage.ts'
import { traverse } from '../../citykit/fitout/traverse.ts'
import { porch } from '../../citykit/fitout/traversePorch.ts'

function hall(b: Site, front: number, back: number) {
  const { side, ceiling, t, box, p, light, ink, fine, v, id } = b
  traverse(b, front, back)
  porch(b)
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
    passageBeam(b, s)
    sideReturn(b, s)
    if (!fine) continue
    const d = midZ
    const h = base - gap * 0.681
    box(b.ink, s * (x - 0.059), h, d, 0.234, 0.234, length + 1.737)
    box(p.frame, s * midX, h, r + 0.044, width + 0.437, 0.231, 0.249)
  }
  hall(b, front, back)
}
