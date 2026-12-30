import { kilnCanopy } from '../../citykit/fitout/kilnCanopy.ts'
import { tile } from '../../port/kit'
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
import { porticoFloor } from '../../citykit/fitout/porticoFloor.ts'
import { porticoShoe } from '../../citykit/fitout/porticoShoe.ts'
import { passageBeam, sideReturn } from '../../citykit/fitout/soffitPassage.ts'
import { traverse } from '../../citykit/fitout/traverse.ts'
import { porch } from '../../citykit/fitout/traversePorch.ts'
import { headrail } from '../../citykit/fitout/traverseHeader.ts'
import { courtWalk } from '../../citykit/fitout/courtWalk.ts'
import { slipStreet } from '../../citykit/fitout/slipStreet.ts'
import { arcadeWall, arcadeStock } from '../../citykit/fitout/arcadeStock'
import { skyline } from '../../citykit/fitout/skyline.ts'

function hall(b: Site, front: number, back: number) {
  const { side, t, box, p, fine, v } = b
  traverse(b, front, back)
  if (b.id === 9 && (b.ice || b.dry)) kilnCanopy(b)
  porch(b)
  for (const s of sides) {
    const d = s > 0 ? v - 0.415 : -v + 0.396
    // The sign is on the outward face of the header, above the walk.
    turn(b, 0, d, s, 0, () => headrail(b, s))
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
  const lined = fine && (b.id === 2 || b.id === 9)
  const gap = base - ceiling
  for (const s of sides) {
    const j = s < 0 ? 0 : 1
    const width = edge - side,
      length = front - back
    const entry = plan.street[j],
      inner = plan.hall[j]
    turn(b, s * midX, front, 1, 0, () => shop(b, width, s, entry))
    turn(b, s * midX, back, -1, 0, () => service(b, width, -s, false))
    const lining = t.flats.length
    turn(b, s * side, midZ, 0, -s, () => shop(b, length, s, inner, true))
    if (lined) arcadeWall(b, lining)
    turn(b, s * edge, midZ, 0, s, () => service(b, length, s, true))
    for (const corner of [true, false]) {
      const first = t.flats.length
      const bearing = arcade(b, s, corner)
      if (b.id === 4) porticoShoe(bearing, first)
    }
    passageBeam(b, s)
    sideReturn(b, s)
    if (!fine) continue
    const d = midZ
    const h = base - gap * 0.681
    box(b.ink, s * (x - 0.059), h, d, 0.234, 0.234, length + 1.737)
    box(p.frame, s * midX, h, r + 0.044, width + 0.437, 0.231, 0.249)
  }
  hall(b, front, back)
  if (b.id === 4) porticoFloor(b)
  if (lined) {
    const paving = t.flats.length
    if (b.id === 9) slipStreet(b)
    else courtWalk(b)
    arcadeStock(b, paving)
  }
  skyline(b)
}
