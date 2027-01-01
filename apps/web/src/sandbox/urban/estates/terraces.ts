import { roofPlan } from '../roofs'
import { executive } from '../../citykit/transfers/executive'
import { estateIndex } from './ledger'
import { setback } from './setbacks'
import { staffed } from './setbacks/allocations'
import { fit } from './setbacks/deck'
import { winterGarden } from './setbacks/gardens'
import { crownPlant, industrialTerrace } from '../../citykit/fabric/complex'
import { course } from '../../citykit/fabric/boundary'
import { parapet } from '../../citykit/fabric/cap'
import { rooftop } from './rooftops'
import { publicCourt } from '../../citykit/fabric/court'
import { avenueTerrace } from '../../citykit/fitout/avenueTerrace'
import { tile } from '../../port/kit'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { type Drawing, corner, roofline } from './drawing'
import { type Wing, crowns } from './sections'

type Yard = [l: number, r: number, b: number, f: number]

// Find one continuous part of this roof outside all rising shafts,
// bridge foundations and neighbouring setbacks. The uncovered strips
// around it remain available for access and drainage.
function clear(site: Drawing, wing: Wing, k: number, y: number, margin = 0.93, winter = false) {
  const pad = 1.21 + 0.5 * k
  let spaces: Yard[] = [[wing[0] + pad, wing[1] - pad, wing[2] + pad, wing[3] - pad]]
  const avoid = (a: number, b: number, c: number, d: number) => {
    const next: Yard[] = []
    for (const [l, r, u, v] of spaces) {
      if (r <= a || l >= b || c >= v || d <= u) {
        next.push([l, r, u, v])
        continue
      }
      if (a - l > 3.1) next.push([l, a, u, v])
      if (r - b > 3.1) next.push([b, r, u, v])
      if (c - u > 3.1) next.push([l, r, u, c])
      if (v - d > 3.1) next.push([l, r, d, v])
    }
    spaces = next
  }
  for (const other of site.wings) {
    if (other === wing || other[5] <= y || other[4] >= y + 5.91) continue
    avoid(other[0] - margin, other[1] + margin, other[2] - margin, other[3] + margin)
  }
  // Occupied setbacks and single-span winter gardens share their roofs
  // with service plant. Keep the entire pad clear even under a sloped eave.
  if (site.index < 30 && (wing[5] < site.height || winter) && site.wings.includes(wing)) {
    for (const [x, z, py, u, v, turn] of roofPlan(16 + site.index)) {
      if (Math.abs(py - y) > 0.001) continue
      const a = (turn % 2 ? v : u) + 0.25,
        b = (turn % 2 ? u : v) + 0.25
      avoid(x - a, x + a, z - b, z + b)
    }
  }
  const area = ([a, b, c, d]: Yard) => (b - a) * (d - c)
  return spaces.sort((a, b) => area(b) - area(a))[0]
}

type Station = [across: number, height: number]

// Fabricate a section in the long direction of the available roof.
// The extrusion can be raked or chamfered in section, with its clerestory
// always facing the walk. Only the exterior has a skin.
export function fabrication(site: Drawing, plot: Yard, y: number) {
  const [l, r, b, f] = plot
  const x = (l + r) / 2,
    z = (b + f) / 2
  const c = r - l >= f - b ? site.lease.direction : 0,
    s = c === 0 ? site.lease.direction : 0
  const length = Math.max(r - l, f - b),
    width = Math.min(r - l, f - b)
  const { p, g } = site
  const t = g.g
  const point = (u: number, h: number, v: number): V => [x + c * u + s * v, y + h, z - s * u + c * v]
  const block = (m: Coating, u: number, h: number, v: number, a: number, d: number, b: number) => {
    t.box(m, point(u, h, v), c ? [a, d, b] : [b, d, a])
  }
  const press = (l: number, r: number, profile: Station[], m: Coating[], end: Coating, light = -1) => {
    const section = (a: number) => profile.map(([z, h]) => point(a, h, z))
    const left = section(l),
      right = section(r)
    if (profile[0][1] > 0) {
      const last = profile.length - 1
      t.face([left[0], right[0], right[last], left[last]], end, [0, -1, 0])
    }
    t.face(left, end, [-c, 0, s])
    t.face(right, end, [c, 0, -s])
    for (let i = 1; i < profile.length; i++) {
      const [a, h] = profile[i - 1],
        [b, k] = profile[i]
      const n: V = [s * (h - k), b - a, c * (h - k)]
      const q = [left[i - 1], right[i - 1], right[i], left[i]]
      if (light === i - 1) g.sheet(tile.ribbon, 0xffffff, q, n)
      else t.face(q, m[i - 1], n)
    }
  }
  return { point, press, block, length, width, p }
}

// One plant on the measured crown, with subordinate rooms or terraces
// where a setback actually leaves a usable plot.
export function roof(site: Drawing, wing: Wing, landingLevel = site.lod) {
  const { g, lease, lod, height } = site
  const { crown, y, rise } = roofline(site, wing)
  const k = corner(wing, lod)
  if (!lod) {
    g.g.face(
      course(wing, k, lod).map(({ point: [x, z] }): V => [x, y, z]),
      site.back,
      Y,
    )
  } else parapet(site, wing, k, y, coping(site, wing))
  if (crown) {
    const f = site.index === estateIndex(36) ? 36 : site.index === estateIndex(157) ? 157 : 0
    if (f && executive(g, site.theme, landingLevel, f, y, height)) return
  }
  const plot = clear(site, wing, k, y)
  if (!plot) return
  const frame = fabrication(site, plot, y)
  if (!crown) {
    // The largest blocks have several service courts. Keep each deck,
    // parapet and assignment but use its skyline fittings between towers.
    const deck = lod === 1 && site.u >= 48 ? { ...site, lod: 0 } : site
    if (staffed(site, wing) && industrialTerrace(deck, wing, frame, height - y)) return
    return setback(deck, wing, frame, height - y)
  }
  const kind = crowns[lease.name]
  // A single-span winter garden needs enough height for the covered
  // walk and enough width for a separate growing bed. Deeper floor
  // plates retain the service deck with its enclosed plant.
  if (kind === 'pavilion' && frame.length >= 26 && frame.width >= 15 && frame.width < 24 && rise >= 5.1) {
    const open = clear(site, wing, k, y, 0.93, true)
    if (!open) return
    const garden = fabrication(site, open, y)
    if (garden.length >= 26 && garden.width >= 15) return winterGarden(fit(site, garden, rise))
  }
  if (rooftop(site, frame, rise, kind)) return
  // Generic crowns must reserve every equipment socket, even at the
  // highest level. The bespoke decks above have their own pad offsets.
  const free = clear(site, wing, k, y, 0.93, true)
  if (free) crownPlant(site, fabrication(site, free, y), rise, kind)
}

export function coping(site: Drawing, wing: Wing, lod = site.lod) {
  const { y } = roofline(site, wing)
  return !lod ? 0 : Math.min(site.height - y - 0.054, site.cold ? 1.114 : site.hot ? 0.738 : 0.926)
}

// The part of the first roof that survives the upper storeys is public.
// The colonnade runs along the long edge of the available court, well
// inside the bases of the flanking buttresses.
export function court(site: Drawing, u: number, front: number, rear: number) {
  const { g, hot, near, p, lining } = site
  const t = g.g
  const x = u - 0.364,
    z = front - 0.229
  for (const side of [-1, 1]) {
    const a = side * x
    t.box(p.frame, [a, 6.295, z - 1.72], [0.388, 0.643, 3.669])
    t.box(p.rib, [a, 6.639, z - 1.711], [0.451, 0.119, 3.72])
  }
  t.box(p.frame, [0, 6.212, z], [2 * x - 0.19, 0.486, 0.288])
  t.box(p.flank, [0, 7.087, z], [2 * x + 0.093, 0.143, 0.167])
  const n = Math.ceil((2 * x) / (near ? 3.91 : 9.69))
  for (let i = 0; i <= n; i++) {
    t.box(hot ? lining : site.concrete, [x * ((2 * i) / n - 1), 6.736, z], [0.181, 0.797, 0.174])
  }
  if (near && hot && site.lease.name === 'Havel') avenueTerrace(site, x, z, 2*x/n)
  const floor: Wing = [-u, u, rear, front, 0, 6, 'hall']
  const plot = clear(site, floor, 0, 6, 4.747)
  if (plot) publicCourt(site, fabrication(site, plot, 6))
}
