import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { galleryLevel } from './estateBays'
import type { WeatherFace, WeatherOpening } from './weather'

const zinc = metal.satin(0x98a095)
const copper = metal.enamel(0x426158)
const pitch = metal.carbon(0x253034)
const brass = metal.satin(0x977754)
const grille = metal.grate(0x394846)

// The inward-facing walk can look over a long court or just the gap
// between two lift towers. The slab needs an unbroken run under the
// canopy and room for the opposite wing's weather deck.
function landing(f: WeatherFace, o: WeatherOpening, reach: number, low: number, high: number) {
  const [x, , z] = f.point(0, low)
  const edge = Math.min((o.right - o.left) * .043, .887)
  let runs = [[o.left + edge, o.right - edge]]
  for (const [l, r, back, front, sill, roof, skin] of f.site.wings) {
    if (roof <= low || sill >= high || front <= z || back > z + reach + 2.26) continue
    const pad = skin === 'pier' ? .47 : 1.42
    const start = l - x - pad, stop = r - x + pad
    const next: number[][] = []
    for (const [a, b] of runs) {
      if (start > a) next.push([a, Math.min(start, b)])
      if (stop < b) next.push([Math.max(stop, a), b])
    }
    runs = next
  }
  let length = 8.24
  let longest: number[] | undefined
  for (const run of runs) {
    if (run[1] - run[0] <= length) continue
    longest = run
    length = run[1] - run[0]
  }
  return longest
}

// Extrude a convex folded section along the street. The last face
// beds in the wall. In close views the roof has a recessed gutter
// between the copper flashing and the standing seam field.
type Bend = [height: number, depth: number]
function slab(f: WeatherFace, a: number, b: number, shape: Bend[], skin: Coating[], gutter = false) {
  const { site, point } = f
  const t = site.g.g
  const section = (x: number) => shape.map(([y, d]) => point(x, y, d))
  const l = section(a), r = section(b)
  t.face(l, site.p.flank, [-1, 0, 0])
  t.face(r, site.p.flank, [1, 0, 0])
  for (let i = 0; i < skin.length; i++) {
    const [y, d] = shape[i], [h, z] = shape[i + 1]
    if (gutter && i === 0) {
      const lip = z + .078, back = lip + .366
      const bed = y - .064
      f.ledge(skin[i], a, b, y, back, d, true)
      f.ledge(zinc, a, b, y, z, lip, true)
      f.wall(pitch, a, b, bed, y, back)
      t.face(f.quad(a, b, bed, y, lip), copper, [0, 0, -1])
      f.ledge(grille, a, b, bed, lip, back, true)
      continue
    }
    t.face([l[i], r[i], r[i + 1], l[i + 1]], skin[i], [0, d - z, y - h])
  }
}

// The open strip below the pressed skirt drains blown rain. The zinc
// grab rail continues round both ends to the recessed room returns.
function guard(f: WeatherFace, a: number, b: number, y: number, d: number, heel: number) {
  const { site, wall, point } = f
  const { g, p, near } = site
  const t = g.g
  const top = y + 1.146
  const cap = near ? top - .17 : top
  const seat = near ? y + .044 : y - .023
  const inside = d + .076
  for (const [x, side] of [[a, -1], [b, 1]]) {
    const outer = near ? x + side * .056 : x
    const inner = x - side * (near ? .056 : .054)
    const join = inside + .042
    f.side(outer, seat, cap, near ? join : d, heel, p.flank, side)
    f.side(inner, seat, cap, near ? join : inside, heel, site.back, -side)
    if (near) {
      f.ledge(zinc, x - .056, x + .056, cap, join, heel, true)
      const start = d + .1045
      t.box(zinc, point(x, top - .044, (heel + start) * .5), [.129, .088, heel - start])
    }
  }
  if (!near) {
    wall(copper, a, b, seat, top - .127, d)
    wall(zinc, a, b, top - .127, top, d)
    t.face(f.quad(a, b, seat, top, inside), site.back, [0, 0, -1])
    f.ledge(zinc, a, b, top, d, inside, true)
    return
  }
  // Each grating terminates in the folded cheeks of the same post.
  const count = Math.max(3, Math.min(11, Math.ceil((b - a) / 2.94)))
  const step = (b - a) / count
  const at = (i: number) => a + step * i
  for (let i = 0; i <= count; i++) {
    const x = at(i), l = x - .056, r = x + .056
    const foot = y - .028, head = top - .064
    wall(p.frame, l, r, foot, head, d - .041)
    f.side(l, foot, head, d - .041, inside + .042, pitch, -1)
    f.side(r, foot, head, d - .041, inside + .042, p.flank, 1)
    if (i === count) continue
    const end = at(i + 1)
    g.sheet(tile.grating, 0x50665c, f.quad(x, end, seat, cap, d), f.n)
    t.face(f.quad(x, end, seat, cap, inside), pitch, [0, 0, -1])
    f.ledge(zinc, x, end, cap, d, inside, true)
  }
  t.box(zinc, point((a + b) * .5, top - .048, d + .019), [b - a + .205, .102, .171])
}

/** Alpine flats open to a common drying walk. The shorter canopy lets
 * light into the end room. Water from its outer trough drops through
 * a jacketed square leader and turns into the wet wall under the deck. */
export function rainRooms(f: WeatherFace, o: WeatherOpening, bearings: number[]): boolean {
  const { site, point } = f
  const { g, p, lod, near, concrete, lining, soffit } = site
  const { floors, storey, depth } = o
  const reach = Math.min(2.213, f.setback * .65)
  if (reach < 1.23 || floors < 2) return false
  const floor = galleryLevel(f, floors)
  const y = o.sill + storey * floor
  const deck = y + (storey < 3.04 ? .274 : .476)
  const base = y - .193, crest = y + storey - .103
  const ceiling = crest - .324
  if (ceiling - deck < 2.086) return false
  const range = landing(f, o, reach, base - .84, crest)
  if (!range) return false
  const [a, b] = range
  // The two shoulders of the service shaft are the only closely paired
  // bearings. In a cropped courtyard the closest available upright
  // carries the return back to that shaft within the floor void.
  let shaft = 1
  for (let i = 2; i < bearings.length - 2; i++) {
    if (bearings[i + 1] - bearings[i] < bearings[shaft + 1] - bearings[shaft]) shaft = i
  }
  const target = bearings[shaft + (f.facing ? 0 : 1)]
  let x: number | undefined
  for (const post of bearings) {
    if (post < a + .61 || post > b - .61) continue
    if (x === undefined || Math.abs(target - post) < Math.abs(target - x)) x = post
  }
  if (x === undefined) return false
  const open = Math.min(site.style.court ? 8.6 : 4.86, (b - a) * (site.style.hoist ? .09 : .222))
  const west = x > (a + b) * .5
  const l = a + (west ? open : .079), r = b - (west ? .079 : open)
  const nose = -reach + .139, drip = -reach + .063
  const heel = lod ? depth + .116 : .021
  const t = g.g
  if (!lod) {
    const lintel = (u: number, v: number, low: number, high: number, d: number, paint: Coating) =>
      slab(f, u, v, [[high, heel], [high, d], [low, d], [low, heel]], [site.deck, paint, soffit])
    lintel(a, b, base, deck + .76, nose, copper)
    lintel(l, r, ceiling, crest, drip, concrete)
    const front = drip + .114, rear = drip + .329
    f.wall(lining, x - .279, x + .279, deck + .76, ceiling, front)
    t.face(f.quad(x - .279, x + .279, deck + .76, ceiling, rear), pitch, [0, 0, -1])
    for (const sign of [-1, 1])
      f.side(x + sign * .279, deck + .76, ceiling, front, rear, p.flank, sign)
    return true
  }
  slab(f, a, b, [
    [deck, heel], [deck, nose + .139], [deck - .139, nose],
    [base + .12, nose], [base, nose + .12], [base, heel],
  ], [site.deck, zinc, concrete, p.frame, soffit])
  slab(f, l, r, [
    [crest, heel], [crest, drip + .056], [crest - .056, drip],
    [ceiling + .089, drip], [ceiling, drip + .089], [ceiling, heel],
  ], [p.rib, zinc, copper, lining, soffit], near)
  guard(f, a + .161, b - .161, deck, nose + .226, heel - .014)

  // Where towers interrupt the walk, close the remaining inset balconies
  // against its end posts. Only the upstand overlaps the full-depth slab.
  const parapet = (jamb: number, edge: number, side: number) => {
    if (Math.abs(jamb - edge) < 1.04) return
    const post = edge - side * (near ? .105 : .161)
    const outer = .291, inner = .478, top = deck + 1.105
    const u = Math.min(jamb, edge), v = Math.max(jamb, edge)
    const l = Math.min(jamb, post), r = Math.max(jamb, post)
    f.ledge(site.deck, u, v, deck, inner, heel, true)
    f.ledge(soffit, u, v, base, outer, heel, false)
    f.wall(concrete, l, r, base, top - .117, outer)
    f.wall(lining, l, r, top - .117, top, outer)
    t.face(f.quad(l, r, deck, top, inner), p.frame, [0, 0, -1])
    f.ledge(zinc, l, r, top, outer, inner, true)
    f.side(jamb, base, deck, outer, heel, p.flank, side)
    f.side(jamb, deck, top, outer, inner, p.flank, side)
    f.side(post, deck, top, outer, inner, p.flank, -side)
  }
  parapet(o.left + .087, a, -1)
  parapet(o.right - .087, b, 1)

  // A single hollow casting carries the drain through the leading
  // edge, across the knee and into the bearing. Its clipped toe
  // remains visible from the pavement below.
  const foot = base - .773
  const knee = (at: number, width: number, front: number) => slab(f, at - width, at + width, [
    [base + .037, heel], [base + .037, front], [foot + .614, front],
    [foot, front + .614], [foot, heel],
  ], [pitch, p.frame, p.flank, soffit])
  knee(x, .362, nose + .038)
  const low = base - .112, high = crest - .032
  t.box(lining, point(x, (low + high) / 2, -reach + .164), [.498, high - low, .234])
  // An edge post takes the canopy at the open end of the walk.
  const end = west ? l + .262 : r - .262
  t.box(p.flank, point(end, (deck + ceiling) / 2, nose + .386),
    [.265, ceiling - deck + .113, .628])
  if (!near) return true

  // Separate outlet shoe, removable brass clips and an enamelled
  // inspection spine, all below the channel mouth.
  t.box(copper, point(x, (low + high) / 2, -reach + .046), [.236, high - low - .058, .058])
  for (const level of [base + .145, deck + 1.036, ceiling + .111]) {
    t.box(brass, point(x, level, -reach + .152), [.534, .114, .302])
  }
  t.box(pitch, point(x, foot + .183, nose + .514), [.747, .122, .264])
  for (const post of bearings) {
    if (post > a + .26 && post < b - .26 && Math.abs(post - x) > .77)
      knee(post, .178, nose + .421)
  }
  // Keep both ends of the luminaire under cover on short court spans.
  const lit = Math.min(4.52, (r - l) * .42, Math.abs(x - end) - .67)
  const centre = x + (west ? -1 : 1) * (.41 + lit / 2)
  t.box(pitch, point(centre, ceiling - .047, drip + .612), [lit, .119, .258])
  t.box(site.style.lamp, point(centre, ceiling - .107, drip + .612), [lit - .192, .048, .144])
  return true
}
