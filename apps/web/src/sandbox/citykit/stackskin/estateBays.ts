import { pressureBar } from '../cladding/pressureJoint'
import { intake } from './serviceIntake'
import { type Works, tile } from '../../port/kit'
import type { Coating } from '../../vessel/geometry'
import { type Elevation, stud } from '../cladding/reveals'

type Run = {
  left: number
  right: number
  sill: number
  high: number
  depth: number
  id: number
  floors: number
}
type Pier = { left: number; right: number; rail: number }

// The guard built into a projecting weather deck replaces the railing
// on the recessed wall. Both drawings must agree on the transfer floor.
export function galleryLevel(f: Elevation, floors: number) {
  const fraction = f.site.cold ? f.site.style.station : .388
  return Math.min(floors - 1, Math.max(1, Math.floor(floors * fraction)))
}

// Pair the smaller bedrooms with a wider living room. A shared wet
// wall takes the supply and return. On an office floor the same shaft
// serves longer suites and leaves more daylight between their posts.
function plan(f: Elevation & { facing: boolean }, o: Run) {
  const { cold, hot, lease } = f.site
  const home = o.id === tile.windows
  const span = o.right - o.left
  const pitch = home ? (cold ? 7.8 : hot ? 9.7 : 8.5) : lease.line === 'iron' ? 9.6 : 12.4
  const rooms = Math.min(6, Math.max(2, Math.round(span / pitch)))
  const bank = rooms >= 4 && lease.line !== 'portico' ? 2 : 1
  const shaft = f.facing ? bank : rooms - bank
  const light = span * (home ? (cold ? .534 : hot ? .58 : .626) : cold ? .629 : hot ? .665 : .714)
  const core = Math.min(span * .218, cold ? 5.82 : hot ? 4.78 : 4.26)
  // Divide only the remaining masonry between party walls and returns.
  // Working from the core keeps the narrow bedroom on the quiet side.
  const weights: number[] = []
  let sum = 0
  for (let i = 0; i < rooms; i++) {
    const common = (f.facing ? i : rooms - i - 1) === bank
    const weight = common ? (home ? 1.39 : 1.17) : Math.abs(i - shaft) % 2 ? .95 : 1.08
    weights.push(weight)
    sum += weight
  }
  const wall = (span - light - core) / (rooms - 2 + 1.36)
  const piers: Pier[] = []
  let x = o.left + wall * .68
  for (let i = 1; i < rooms; i++) {
    x += weights[i - 1] * light / sum
    const width = i === shaft ? core : wall
    const rail = i === shaft ? Math.min(width * .173, cold ? .873 : .606) : 0
    piers.push({ left: x, right: x + width, rail })
    x += width
  }
  return { piers, margin: wall * .68 }
}

// Between two cast jambs the duct lid folds out of the wall on 45°
// returns. A snow jacket puts the service door low, a dust filter draws
// high behind blades, and the rain leaders empty into a lower collector.
function service(f: Elevation, pier: Pier, low: number, high: number, depth: number, equipped: boolean) {
  const { site, point, wall, quad, n } = f
  const { g, cold, hot, p, near, core, lining } = site
  const l = pier.left + pier.rail, r = pier.right - pier.rail
  const h = high - low
  if (!site.lod || h < 2.6) {
    wall(core, l, r, low, high, depth)
    return
  }
  const hem = Math.min(.163, depth * .106)
  const back = depth - hem, face = back - hem
  const fold = (y: number, z: number, top: number, d: number, m: Coating) =>
    g.g.face([point(l, y, z), point(r, y, z), point(r, top, d), point(l, top, d)], m, n)
  const height = Math.min(h * .45, cold ? 2.23 : hot ? 1.86 : 1.18)
  const bottom = hot ? high - .69 - height : low + .68
  const top = bottom + height
  fold(low, depth, low + hem, back, site.soffit)
  wall(core, l, r, low + hem, bottom - hem, back)
  fold(bottom - hem, back, bottom, face, p.frame)
  g.sheet(cold ? tile.equipment : tile.rib, cold ? 0x839499 : hot ? 0x634b3b : 0x516561,
    quad(l, r, bottom, top, face), n)
  fold(top, face, top + hem, back, lining)
  wall(core, l, r, top + hem, high - hem, back)
  fold(high - hem, back, high, depth, p.flank)
  if (equipped) return intake(f, l, r, bottom, top, face, low+hem, high-hem, back)
  if (!near) return
  if (hot || cold) {
    const count = cold ? 1 : 3
    for (let i = 1; i <= count; i++) {
      const y = bottom + height * i / (count + 1)
      const z = face - (cold ? .041 : .102)
      g.g.beam(cold ? p.trim : p.flank, point(l - .023, y, z), point(r + .023, y, z), .117, cold ? .129 : .263)
    }
  } else if (high - top > 1.6) {
    for (const offset of [.31, .69]) {
      stud(f, l + offset * (r - l), top + hem, high - hem, .184, back - .173, back, p.flank, 0, true)
    }
  }
}

// Only the room sheets emitted by windows() belong to this schedule.
// The transfer lobby, recessed gallery and their weather decks retain
// their original depth, glass and floor positions. No panes behind piers.
export function estateBays(f: Elevation & { facing: boolean }, o: Run) {
  const home = o.id === tile.windows
  if (!home && o.id !== tile.offices) return
  if (o.floors < 2 || o.right - o.left < (home ? 12.7 : 16.8)) return
  const { site, n, quad, wall } = f
  const { g, lod, p, concrete, cold, hot } = site
  const { piers, margin } = plan(f, o)
  const depth = lod ? o.depth : 0
  const equipped = !home && depth >= .86 && n[2] > .99 && o.high-o.sill >= 5.8
  // Weather brackets bear on the cast end returns and the posts, never
  // on the recessed glass or the removable lid of the central shaft.
  const bearings = n[2] > .99 && (lod || home) ? [o.left + margin * .5] : undefined
  if (lod || bearings) {
    for (const { left, right, rail } of piers) {
      if (rail) {
        for (const x of [left + rail / 2, right - rail / 2]) {
          bearings?.push(x)
          if (equipped) pressureBar(f, x, o.sill, o.high, rail, depth, o.floors, x<left+rail ? 1 : -1)
          else if (lod) stud(f, x, o.sill, o.high, rail, depth * .078, depth, cold ? p.shell : site.lining)
        }
      } else {
        const width = Math.min((right - left) * .81, cold ? 1.47 : home ? 1.11 : .742)
        bearings?.push((left + right) / 2)
        if (lod) stud(f, (left + right) / 2, o.sill, o.high, width, depth * .134, depth, concrete)
      }
    }
    bearings?.push(o.right - margin * .5)
  }
  const view: Works = Object.create(g)
  view.sheet = (id, tint, face, normal, row) => {
    if (id !== o.id || row !== undefined) return g.sheet(id, tint, face, normal, row)
    const low = face[3][1], high = face[0][1]
    const lip = hot ? .124 : cold ? .106 : .084
    // Merge the folded returns into the opaque wall at skyline range.
    const inset = lod ? 0 : lip
    const sill = low + Math.min((high - low) * .088, home ? .496 : .28) + inset
    const head = high - Math.min((high - low) * .064, cold ? .398 : .224) - inset
    const pier = home ? concrete : p.rib
    const pane = (left: number, right: number) => {
      wall(pier, left, right, low, sill, depth)
      wall(site.back, left, right, head, high, depth)
      const edge = quad(left, right, sill, head, depth)
      if (!lod) return g.sheet(id, tint, edge, normal)
      const glass = quad(left + lip, right - lip, sill + lip, head - lip, depth + lip)
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        g.g.face([edge[i], edge[j], glass[j], glass[i]], i === 2 ? p.flank : site.soffit, n)
      }
      g.sheet(id, tint, glass, normal)
    }
    let start = o.left + margin + inset
    wall(pier, o.left, start, low, high, depth)
    for (const post of piers) {
      pane(start, post.left - inset)
      if (post.rail) {
        wall(site.lining, post.left - inset, post.left + post.rail, low, high, depth)
        wall(site.lining, post.right - post.rail, post.right + inset, low, high, depth)
        service(f, post, low, high, depth, equipped)
      } else wall(pier, post.left - inset, post.right + inset, low, high, depth)
      start = post.right + inset
    }
    pane(start, o.right - margin - inset)
    wall(pier, o.right - margin - inset, o.right, low, high, depth)
  }
  return { ...site, g: view, bearings }
}
