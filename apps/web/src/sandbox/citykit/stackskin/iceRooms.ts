import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { stud } from '../cladding/reveals'
import { galleryLevel } from './estateBays'
import type { WeatherFace, WeatherOpening } from './weather'

const iceGlass = metal.glass(0x385562)
const insulator = metal.ceramic(0xb3c2c6)
const nickel = metal.satin(0x7e919b)
const seal = metal.carbon(0x1e2932)
const down: V = [0, -1, 0]

// The roof holds a blanket of snow. The 45° breaks on the nose terminate
// the bright top face above a dark gasket. Both ends close right back to
// the insulated wall. The same section carries the floor below the walk.
function tray(f: WeatherFace, l: number, r: number, low: number, high: number,
  z: number, back: number, shell: Coating) {
  const { point, n, site } = f
  const t = site.g.g
  if (!site.lod) {
    f.ledge(shell, l, r, high, z, back, true)
    f.ledge(site.soffit, l, r, low, z, back, false)
    f.wall(shell, l, r, low, high, z)
    f.side(l, low, high, z, back, site.core, -1)
    f.side(r, low, high, z, back, site.core, 1)
    return
  }
  const c = Math.min(.174, (high - low) * .239, (back - z) * .227)
  const section = (x: number) => [
    point(x, high, back), point(x, high, z + c), point(x, high - c, z),
    point(x, low + c, z), point(x, low, z + c), point(x, low, back),
  ]
  const a = section(l), b = section(r)
  t.face(a, site.core, [-n[2], 0, n[0]])
  t.face(b, site.p.frame, [n[2], 0, -n[0]])
  const fold = (i: number, coat: Coating, normal: V) =>
    t.face([a[i], b[i], b[i + 1], a[i + 1]], coat, normal)
  fold(0, site.deck, Y)
  fold(1, nickel, n)
  fold(2, shell, n)
  fold(3, seal, n)
  fold(4, site.soffit, down)
}

// A vertical heat recovery duct sits on the two jambs of the wet wall.
// The duct has a continuous slot for the risers. Its mouth is stepped
// into the face of the casing so a flush shut-off panel can sit inside.
function jacket(f: WeatherFace, a: number, b: number, low: number, high: number, z: number) {
  const { point, n, site, wall } = f
  const { g, p, near } = site
  const t = g.g
  const w = b - a, x = (a + b) * .5
  const back = site.lod ? .219 : 0
  if (!site.lod) {
    tray(f, a, b, low, high, z, back, insulator)
    return
  }
  const turn = Math.min((back - z) * .271, w * .087, .264)
  const l = a + turn, r = b - turn
  const rim = (y: number) => [
    point(a, y, back), point(a, y, z + turn), point(l, y, z),
    point(r, y, z), point(b, y, z + turn), point(b, y, back),
  ]
  const A = rim(low), B = rim(high)
  t.face(A, site.soffit, down)
  t.face(B, insulator, Y)
  for (const j of [0, 1, 3, 4]) {
    const side = j === 0 || j === 4
    const s = j === 0 ? -1 : 1
    t.face([A[j], B[j], B[j + 1], A[j + 1]], side ? site.core : nickel,
      side ? [s * n[2], 0, -s * n[0]] : n)
  }
  const u = x - .248 * w, v = x + .248 * w
  const heel = low + .573, head = high - .454
  const coat = site.style.court ? p.rib : insulator
  wall(p.frame, l, r, low, heel, z)
  wall(coat, l, u, heel, head, z)
  wall(coat, v, r, heel, head, z)
  wall(insulator, l, r, head, high, z)
  const cut = Math.min(.201, .099 * w, (back - z) * .291)
  const d = z + cut, i = u + cut, j = v - cut, lower = heel + cut, top = head - cut
  const out = f.quad(u, v, heel, head, z), inside = f.quad(i, j, lower, top, d)
  for (let k = 0; k < 4; k++) {
    const q = (k + 1) % 4
    t.face([out[k], out[q], inside[q], inside[k]], k === 2 ? nickel : site.soffit, n)
  }
  if (!near) return wall(seal, i, j, lower, top, d)

  // A short louvred intake at the top, two insulated returns and a
  // single amber isolation light at the service panel below.
  const h = top - lower, mouth = top - Math.min(2.57, h * .391)
  const foot = lower + Math.min(1.37, h * .274)
  g.sheet(tile.equipment, 0x85969c, f.quad(i, j, lower, foot, d), n)
  wall(seal, i, j, foot, mouth, d)
  g.sheet(tile.rib, 0x4a5f67, f.quad(i, j, mouth, top, d), n)
  const depth = Math.min(cut * .76, .148)
  const rail = (y: number, m: Coating, height: number) =>
    t.beam(m, point(i - .023, y, d - depth * .439), point(j + .023, y, d - depth * .439),
      height, depth)
  rail(foot, site.style.lamp, .077)
  for (let k = 0; k < 5; k++) {
    const y = mouth + (top - mouth) * (.093 + k * .193)
    // Under each blade there is a real air gap. The edges bed into the
    // mitres of the opening and the heel lands on the ribbed backplate.
    const flap = (x: number) => [point(x, y, d - depth), point(x, y + depth, d)]
    const a = flap(i - .012), b = flap(j + .012)
    t.face([a[0], b[0], b[1], a[1]], nickel, n)
    wall(seal, i - .012, j + .012, y - .041, y, d - depth)
  }
  const dx = (j - i) * .237
  for (const side of [-1, 1]) {
    stud(f, x + dx * side, foot, mouth, dx * .817, d - depth, d, side < 0 ? nickel : p.frame, 0, true)
  }
  const stops = Math.min(4, Math.floor((mouth - foot) / 7.35))
  for (let k = 1; k <= stops; k++) rail(foot + (mouth - foot) * k / (stops + 1), site.concrete, .266)
}

// Only occupiable bays get winter walks. The middle pair of bearings
// straddle the service hatch. All other bearings belong to the party
// walls and the two deeper end returns. The gallery shares those posts.
export function iceRooms(f: WeatherFace, o: WeatherOpening, bearings: number[]): boolean {
  const { site, point, setback, facing } = f
  const { lod, near, style, p } = site
  const { sill, storey, floors, high, left, depth } = o
  const last = bearings.length - 1
  if (last < 3 || setback < .31 || storey < 2.69) return false
  const bank = last >= 5 && site.lease.line !== 'portico' ? 2 : 1
  const core = facing ? bank : last - bank - 1
  const a = bearings[core] - .124, b = bearings[core + 1] + .124
  const end = Math.min(.654, (bearings[0] - left) * 1.26)
  const l = bearings[0] - end * .619, r = bearings[last] + end * .619
  const [x, , z] = point(l, sill)
  const length = r - l
  const level = galleryLevel(f, floors)
  const floor = sill + level * storey
  const cap = floor + storey - .023
  let base = Math.min(floor - .24, f.lo + 4.47), crown = high + .371
  // In a courtyard the opposite wing may be just across a narrow slot.
  // Leave room for its rear winter box, or for the face of a solid pier.
  // On towers a bridge over the walk can carry the duct at its soffit.
  let reach = Math.min(2.291, setback * .937)
  for (const [u, v, back, front, low, top, skin] of site.wings) {
    if (front <= z || u >= x + length || v <= x || top <= base || low >= crown) continue
    const room = back - z - (skin === 'pier' || skin === 'lift' ? .163 : 1.49)
    if (room >= reach) continue
    if (low > cap + .43) crown = Math.min(crown, low - .411)
    else if (top < floor - .971) base = Math.max(base, top + .437)
    else reach = room
  }
  if (reach < .31) return false

  // The snow hood and gallery meet the adjacent floorplates, keeping
  // the full-height bay between them free for daylight and the exit.
  const lip = floor + .278, head = floor + storey - .469
  const rear = lod ? depth + .026 : 0
  const edge = -reach * .816, hood = -reach * .862
  jacket(f, a, b, base, crown, -reach)
  tray(f, l, r, floor - .47, lip, edge, rear, style.court ? site.concrete : p.frame)
  tray(f, l + .041, r - .041, head, cap, hood, rear, style.hoist ? p.rib : insulator)
  if (!lod) return true

  const rail = edge * .759
  f.wall(iceGlass, bearings[0], bearings[last], lip, lip + .953, rail)
  f.wall(nickel, bearings[0], bearings[last], lip + .953, lip + 1.076, rail)
  f.ledge(insulator, bearings[0], bearings[last], lip + 1.076, rail, rail + .125, true)
  for (let k = 0; k <= last; k++) {
    if (core === k || core + 1 === k) continue
    const jamb = !k || k === last
    if (!jamb && !near) continue
    stud(f, bearings[k], lip, head, jamb ? end : .219, edge + .038,
      jamb ? rear : .217, jamb ? p.rib : nickel)
  }
  if (!near) return true

  // Vertical snow baffles keep blown snow off the outside doors.
  // At a covered court the deep cheek is on the sheltered side. At a
  // hoist it protects the opposite door, leaving a clear loading end.
  const sign = facing !== style.hoist ? 1 : -1
  const start = sign === 1 ? bearings[0] : bearings[last]
  const room = sign === 1 ? bearings[1] - start : start - bearings[last - 1]
  const count = style.walk ? 2 : style.court ? 4 : 3
  const pitch = Math.min((room - end) * .382 / count, .514)
  for (let k = 1; k <= count; k++)
    stud(f, start + sign * (end / 2 + pitch * k), lip, head, pitch * .448,
      edge + .057, rail + .293, site.concrete)
  const t = site.g.g
  const light = (u: number, v: number) => {
    const y = head - .038, d = hood + .244
    t.beam(site.style.lamp, point(u, y, d), point(v, y, d), .093, .147)
  }
  light(a - 2.224, a - .153)
  light(b + .153, b + 1.241)
  return true
}
