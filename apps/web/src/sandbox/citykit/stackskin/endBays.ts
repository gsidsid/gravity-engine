import { bays as glassBays } from '../../port/fenestration'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Face, Opening } from '../../urban/estates/elevation'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { stud } from '../cladding/reveals'

const down: V = [0, -1, 0]
const copper = metal.enamel(0x45675d)
const zinc = metal.satin(0x909994)

// Only the two side walls carry end rooms. Both neighbours can claim a
// bay at the same height, so split the free run and leave an open joint.
// Allow for the opposite wing's street deck where it turns the corner.
function reach(f: Face, l: number, r: number, y: number, head: number) {
  const { casting, site, n, point } = f
  const { style, wings } = site
  let depth = Math.min(f.setback, casting ? 2.48 : style.court ? 4.77 : style.walk ? 3.16 : 3.84)
  const [x, , a] = point(l, y), b = point(r, y)[2]
  for (const [left, right, back, front, base, roof] of wings) {
    if (base >= head || roof <= y || back - 2.83 >= Math.max(a, b) || front + 3.06 <= Math.min(a, b)) continue
    if (n[0] > 0 ? right <= x : left >= x) continue
    const gap = n[0] > 0 ? left - x : x - right
    // Keep the same clearance for the fitted window hoods as on a
    // boundary wall (the side setback in drawing), on both sides.
    depth = Math.min(depth, gap / 2 - .726)
  }
  return depth
}

// The plates carry straight across both masonry returns. Only the two
// arrises of the exposed edge break at 45 degrees.
function plate(f: Face, a: number, b: number, y: number, head: number, z: number, skin: Coating) {
  const { site, n, point } = f
  const { g, deck, p, soffit } = site
  const c = Math.min(.112, (head - y) * .22)
  const end = (x: number) => [
    point(x, head, .133), point(x, head, z + c), point(x, head - c, z),
    point(x, y + c, z), point(x, y, z + c), point(x, y, .133),
  ]
  const l = end(a), r = end(b)
  g.g.face(l, skin, [-n[2], 0, n[0]])
  g.g.face(r, skin, [n[2], 0, -n[0]])
  const finish = [deck, p.rib, skin, p.frame, soffit]
  for (let i = 0; i < finish.length; i++) {
    g.g.face([l[i], r[i], r[i + 1], l[i + 1]], finish[i], i === 0 ? Y : i === 4 ? down : n)
  }
}

function weather(f: Face, l: number, r: number, low: number, top: number, glass: number, post: number, w: number) {
  const { site, point, facing } = f
  const { hot, cold, g, p, lining, style } = site
  const t = g.g
  if (hot) {
    // A suspended solar blade beds in both cheeks, well clear of the glass.
    const d = post + .33
    t.beam(p.flank, point(l - .07, top - .39, d), point(r + .07, top - .39, d), .096, .384)
    for (const x of [l + .18, r - .18]) {
      t.beam(lining, point(x, top - .39, d), point(x, top, d), .131, .118)
    }
  } else if (cold) {
    // Insulated sill, with a short heated terminal at the maintenance end.
    const x = facing ? l + .57 : r - .57
    t.beam(p.frame, point(l - .03, low + .122, glass - .108), point(r + .03, low + .122, glass - .108), .244, .216)
    t.beam(style.lamp, point(x - .29, low + .136, glass - .23), point(x + .29, low + .136, glass - .23), .066, .055)
  } else {
    // Folded copper leader, with a wider catch box under the roof edge.
    const x = facing ? l - w * .43 : r + w * .57
    stud(f, x, low, top - .381, .208, post - .115, post, copper)
    t.beam(zinc, point(x - .232, top - .195, post - .047), point(x + .232, top - .195, post - .047), .39, .173)
    t.beam(p.frame, point(x - .171, low + .54, post - .055), point(x + .171, low + .54, post - .055), .086, .164)
  }
}

export function endRoom(f: Face, o: Opening) {
  const { site, span, lo, cap, setback, casting, facing, n } = f
  if (f.front || f.corner || setback < 1.11 || setback > 9.31 || cap - lo < 40 || span < 13.15) return
  const { style, p, lod, g, soffit, deck, concrete, hot, cold } = site
  const { left, right, flare, storey, floors, sill } = o
  const a = left - flare - .117, b = right + flare + .123
  const rows = casting ? 1 : style.court || style.walk ? 2 : 3
  if (b - a < 6.4 || floors < rows + 2) return
  const position = facing ? style.station : .93 - style.station
  const idx = Math.min(floors - rows - 1, Math.floor(floors * (.545 + .338 * position)))
  const y = sill + storey * idx, head = y + rows * storey
  const depth = reach(f, a, b, y, head)
  if (depth < 1.04) return
  const z = -depth, w = Math.min((b - a) * .125, cold ? 1.624 : hot ? .896 : 1.148)
  const l = a + w, r = b - w
  const low = y + (cold ? .748 : .559), top = head - (hot ? .623 : .477)
  const post = z + .14, glass = lod ? z + Math.min(depth - .16, hot ? 1.13 : cold ? .558 : .681) : z
  if (lod) {
    plate(f, a, b, y, low, z, style.rail)
    plate(f, a, b, top, head, z, concrete)
    stud(f, a + w / 2, low, top, w, post, .133, concrete)
    stud(f, b - w / 2, low, top, w, post, .133, concrete)
    g.g.face(f.quad(a, b, y, head, .133), soffit, [-n[0], 0, -n[2]])
  } else {
    f.ledge(deck, a, b, head, z, 0, true)
    f.ledge(soffit, a, b, y, z, 0, false)
    f.side(a, y, head, z, 0, concrete, -1)
    f.side(b, y, head, z, 0, concrete, 1)
    f.wall(style.rail, a, b, y, low, z)
    f.wall(concrete, a, b, top, head, z)
    f.wall(concrete, a, l, low, top, z)
    f.wall(concrete, r, b, low, top, z)
  }

  // One opening per occupied level. Each transom lies on the actual
  // storey datum of the host wing, including the flat skyline version.
  const half = cold ? .217 : .154
  for (let j = 0; j < rows; j++) {
    const floor = y + j * storey
    const start = j ? floor + half : low
    const end = j === rows - 1 ? top : floor + storey - half
    g.sheet(casting ? tile.vent : tile.ribbon, style.shadow, f.quad(l, r, start, end, glass), n)
    if (!j) continue
    const front = lod ? glass - (hot ? .446 : .136) : glass
    f.wall(p.rib, l, r, floor - half, start, front)
    if (lod) {
      f.ledge(deck, l, r, start, front, glass, true)
      f.ledge(soffit, l, r, floor - half, front, glass, false)
    }
  }
  if (!lod) return
  // Put the heavy posts over the joints the close-range window fitter
  // will use. A centre post across an odd number of panes cuts a room.
  const bays = Math.min(4, Math.ceil((r - l) / (style.walk ? 5.3 : 7.47)))
  const panes = casting ? bays : glassBays(r - l, storey, tile.ribbon)[0]
  for (let i = 1; i < bays; i++) {
    const x = l + (r - l) * Math.round(panes * i / bays) / panes
    stud(f, x, low, top, cold ? .421 : .277, post + .097, glass, p.frame)
  }
  if (site.near) weather(f, l, r, low, top, glass, post, w)
}

// Keep the centre and both bearing lines fixed from podium to roof.
// The shoe and head thicken only in depth, each on a short 1:1 shoulder.
export function buttress(f: Face, x: number, s: number, depth: number) {
  const { site, lo, top, point, span, n } = f
  const { g, p, cold, hot, lining, back, concrete, near } = site
  const t = g.g
  const w = Math.min(span * .061, cold ? 1.834 : hot ? .988 : 1.248)
  const cut = .236 * w, step = Math.min(depth * .23, w * .386)
  const toe = lo + Math.min(2.91, (top - lo) * .186)
  const head = top - .516, neck = head - (cold ? 1.74 : 1.142)
  const y = toe + step, high = neck - step, d = -depth + step
  const row = (level: number, z: number) => [
    point(x - w, level, .148), point(x - w, level, z + cut), point(x - w + cut, level, z),
    point(x + w - cut, level, z), point(x + w, level, z + cut), point(x + w, level, .148),
  ]
  const rings = [
    row(lo - .063, -depth), row(toe, -depth), row(y, d),
    row(high, d), row(neck, -depth), row(head, -depth),
  ]
  const left: V = [-n[2], 0, n[0]], right: V = [n[2], 0, -n[0]]
  t.face(rings[0], back, down)
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1], b = rings[i]
    const face = (k: number, material: Coating, out = n) =>
      t.face([a[k], a[k + 1], b[k + 1], b[k]], material, out)
    face(0, back, left)
    face(1, p.flank)
    if (i !== 3) face(2, i === 1 ? p.frame : i === 2 ? site.deck : i === 4 ? site.soffit : lining)
    face(3, p.rib)
    face(4, back, right)
  }
  t.face(rings[5], p.rib, Y)
  // Where the pier crosses a deep window reveal its rear is exposed.
  t.face(f.quad(x - w, x + w, lo - .063, head, .148), back, [-n[0], 0, -n[2]])

  // A protected service recess faces the street. Its back is narrow
  // enough to leave an unbroken web down both sides of the pier.
  const centre = x + s * w * .074
  const half = w * (hot ? .492 : cold ? .427 : .362)
  const l = centre - half, r = centre + half, rebate = .162 * w
  const z = d + rebate, a = l + rebate, b = r - rebate
  const finish = cold ? p.shell : hot ? p.flank : concrete
  f.wall(finish, x - w + cut, l, y, high, d)
  f.wall(finish, r, x + w - cut, y, high, d)
  f.side(l, y, high, d, z, back, 1, rebate)
  f.side(r, y, high, d, z, back, -1, -rebate)
  f.ledge(p.frame, l, r, y, d, z, true, rebate)
  f.ledge(site.soffit, l, r, high, d, z, false, rebate)
  if (hot) {
    const intake = Math.max(y + 1.32, high - 3.65)
    f.wall(site.core, a, b, y, intake, z)
    g.sheet(tile.vent, 0x806958, f.quad(a, b, intake, high, z), n)
  } else {
    f.wall(site.core, a, b, y, high, z)
    stud(f, centre, y, high, (b - a) * (cold ? .884 : .622), d + .024, z, cold ? lining : copper)
  }
  if (!near) return
  // Clamp the insulated line, shield the air intake or retain the
  // downpipe. Each clip beds in the two concrete shoulders.
  const clip = (level: number, height: number, m: Coating) =>
    t.beam(m, point(l - .048, level, d - .018), point(r + .048, level, d - .018), height, .124)
  if (hot) {
    clip(high - .24, .22, lining)
    clip(high - .66, .104, p.frame)
  } else if (cold) {
    clip(y + .54, .376, p.frame)
    t.beam(site.style.lamp, point(a, y + .622, d - .094), point(b, y + .622, d - .094), .064, .052)
    clip(high - .345, .197, zinc)
  } else {
    clip(high - .41, .428, zinc)
    clip(y + .473, .128, p.frame)
  }
}
