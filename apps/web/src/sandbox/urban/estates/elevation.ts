import { allocated } from '../../citykit/tenants/leases'
import { staircase, windows } from '../stacks/windows'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { type Drawing, type Point, down } from './drawing'
import type { Wing, Skin } from './sections'
import { coping } from './terraces'
import { chase, slabEdge, stud } from '../../citykit/cladding/reveals'
import { guard, sunBanks } from '../../citykit/cladding/screens'
import { catchBox, snowBreak } from '../../citykit/cladding/weather'
import { estateBays, galleryLevel } from '../../citykit/stackskin/estateBays'
import { weatherRooms } from '../../citykit/stackskin/weather'

const sheet: Record<Skin, number> = {
  home: tile.windows,
  screen: tile.offices,
  garden: tile.glazing,
  hall: tile.glazing,
  lab: tile.ribbon,
  plant: tile.vent,
  rack: tile.ribbon,
  lift: tile.glazing,
  pier: tile.rib,
}

function drawing(site: Drawing, wing: Wing, a: Point, b: Point, top: number) {
  const { g, lease, p, hot, cold, concrete, core } = site
  const [, , , , lo, , skin] = wing
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    span = Math.hypot(dx, dz)
  const c = dx / span,
    s = dz / span,
    n: V = [-s, 0, c]
  // One unit of depth is one metre inward, on any of the eight faces.
  const point = (x: number, y: number, d = 0): V => [a[0] + x * c + d * s, y, a[1] + x * s - d * c]
  const quad = (l: number, r: number, bottom: number, head: number, d = 0) => [
    point(l, head, d),
    point(r, head, d),
    point(r, bottom, d),
    point(l, bottom, d),
  ]
  const wall = (m: Coating, l: number, r: number, bottom: number, head: number, d = 0) =>
    g.g.face(quad(l, r, bottom, head, d), m, n)
  const side = (
    x: number,
    bottom: number,
    head: number,
    d: number,
    back: number,
    m: Coating,
    t: number,
    flare = 0,
  ) => {
    g.g.face(
      [
        point(x, bottom, d),
        point(x, head, d),
        point(x + flare, head, back),
        point(x + flare, bottom, back),
      ],
      m,
      [c * t, 0, s * t],
    )
  }
  const ledge = (
    m: Coating,
    l: number,
    r: number,
    y: number,
    d: number,
    back: number,
    up: boolean,
    flare = 0,
  ) => {
    g.g.face(
      [point(l, y, d), point(r, y, d), point(r - flare, y, back), point(l + flare, y, back)],
      m,
      up ? Y : down,
    )
  }
  const corner = !!dx && !!dz
  const setback = dx ? site.v - a[1] * c - (c > 0 ? 0.937 : 0.641) : site.u + a[0] * s - 0.726
  const casting = skin === 'lift' || skin === 'plant',
    rack = skin === 'rack'
  const garden = skin === 'garden',
    home = skin === 'home',
    hall = skin === 'hall'
  const wide = skin === 'screen' || garden
  const closed = corner || skin === 'pier' || span < 6.1 || (home && span < 8)
  const facing = lease.direction * (c || s) > 0
  const front = !!dx && !corner
  const frame = casting
    ? core
    : rack
      ? p.frame
      : hall
        ? site.style.pier
        : wide
          ? site.style.lintel
          : concrete
  const solid =
    skin === 'pier' ? concrete : casting ? p.frame : hot ? p.flank : cold ? concrete : p.shell
  return {
    site,
    skin,
    lo,
    top,
    cap: site.lod ? top : top + coping(site, wing, 1),
    span,
    n,
    setback,
    front,
    closed,
    corner,
    casting,
    rack,
    garden,
    home,
    hall,
    wide,
    facing,
    frame,
    solid,
    point,
    quad,
    wall,
    side,
    ledge,
  }
}
export type Face = ReturnType<typeof drawing>

// Preserve every occupied band at skyline range. The reveal flattens
// into a narrow strip of wall. Workshop shutters remain under the glass.
function distant(f: Face, o: Opening, leased: boolean, fitted?: ReturnType<typeof estateBays>) {
  const { site, skin, span, lo, top, n, front, casting, rack, quad, wall, facing, frame, point } = f
  const { left, right, sill, high, id, floors } = o
  const shoulder = casting || span > 29 || top - lo > 32 || facing
  const framed = span >= 11 && top - lo >= 7.5
  // On paired elevations the flare belongs to the end wall. Keep the
  // same service shaft and clear widths through the flat drawing.
  const a = fitted ? left : framed ? left - o.flare : shoulder && facing ? left : 0
  const b = fitted ? right : framed ? right + o.flare : shoulder && !facing ? right : span
  if (a > 0) wall(frame, 0, a, lo, top)
  if (b < span) wall(frame, b, span, lo, top)
  const base = framed || rack ? sill : lo
  const crown = framed ? Math.min(high, top - 0.31) : top
  if (base > lo) wall(rack ? site.concrete : site.back, a, b, lo, base)
  if (crown < top) wall(site.p.frame, a, b, crown, top)
  if (casting && front && skin !== 'plant') wall(site.p.glass, a, b, base, crown)
  else if (casting || rack) site.g.sheet(id, site.style.shadow, quad(a, b, base, crown), n)
  else {
    const level = (y: number) => base + ((y - sill) * (crown - base)) / (high - sill)
    const far = (_l: number, _r: number, y: number, h: number) => quad(a, b, level(y), level(h))
    windows(
      { site: fitted ?? site, normal: n, point, quad: far },
      id,
      left,
      right,
      sill,
      high,
      0,
      floors,
      facing,
      f.hall || f.garden,
      false,
    )
  }
  // Keep one physical skyline break at the same head or gallery floor.
  // Its return folds meet the wall along the whole bearing line.
  if (leased || !framed || casting || n[2] < 0.99 || right - left < 9.6 || floors < 2) return
  if (weatherRooms(f, o, fitted?.bearings)) return
  if (!(rack || f.home || f.garden || f.hall || floors >= 6 || site.hot)) return
  const k = Math.min((right - left) * 0.063, 1.317)
  const l = left + k, r = right - k
  const limit = courtDepth(f)
  if (limit < .23) return
  const d = Math.min(limit, Math.max(0.23, f.setback * 0.65), site.hot ? 2.22 : site.cold ? 1.385 : 2.213)
  const floor = Math.min(floors - 1, Math.max(1, Math.floor(floors * 0.388)))
  const y = site.hot ? high - 0.74 : rack ? sill - 0.73 : sill + o.storey * floor
  const crest = y + (site.hot ? 0.131 : site.cold ? 1.57 : 0.58)
  const lower = y - (site.hot ? 0.161 : 0.172)
  f.ledge(site.hot ? site.back : site.p.rib, l, r, crest, -d, 0, true)
  wall(site.hot ? site.style.rail : site.p.frame, l, r, lower, crest, -d)
  f.ledge(site.soffit, l, r, lower, -d, 0, false)
  f.side(l, lower, crest, -d, 0, site.back, -1)
  f.side(r, lower, crest, -d, 0, site.p.flank, 1)
}

// Narrow subdivisions belong to one folded corner. Preserve them as
// one skin. A broad diagonal or free-standing shaft carries its own
// recessed service riser and expansion joints.
function pier(f: Face) {
  const { site, lo, top, span, solid, corner, skin, wall } = f
  if (!site.lod) {
    const wide = span > (corner ? 3.9 : 5.1) && top - lo > 8
    if (!wide) return wall(solid, 0, span, lo, top)
    const edge = span * (skin === 'pier' ? 0.32 : 0.37)
    wall(solid, 0, edge, lo, top)
    wall(site.back, edge, span - edge, lo, top)
    wall(solid, span - edge, span, lo, top)
    return
  }
  chase(f, 0, span, lo, top, solid, 0, corner ? 'corner' : 'shaft')
}

// Frame the drop between a real sill and lintel. The two returns may
// be splayed, leaving a narrower curtain wall deep inside the concrete.
function surround(f: Face) {
  const {
    lo,
    cap: top,
    wall,
    side,
    ledge,
    span,
    skin,
    facing,
    rack,
    casting,
    hall,
    home,
    wide,
    site,
    frame,
    front,
  } = f
  const { hot, cold, lease, soffit, p, back, lining } = site
  const h = top - lo
  const depth = Math.min(span * 0.134, (hot ? 2.045 : cold ? 1.362 : 1.761) * (wide ? 0.84 : 1))
  const sole = Math.min(h * 0.158, home ? 1.23 : wide ? 1.02 : casting ? 1.381 : hall ? 1.712 : 1.88)
  const sill = rack ? lo + 0.527 * h : lo + sole
  const high = top - Math.min(h * 0.141, (hall ? 1.67 : wide ? 0.914 : 1.361) + (cold ? 0.34 : 0))
  const jamb = Math.min(
    span * 0.176,
    casting ? 1.97 : wide && lease.line === 'glass' ? 0.795 : hall ? 2.648 : 1.723,
  )
  const returnWall = casting
    ? span * (skin === 'lift' ? 0.438 : 0.217)
    : !front && home
      ? span * 0.218
      : Math.min(2.876, span * 0.067)
  const l = facing ? jamb + returnWall : jamb,
    r = span - (facing ? jamb : jamb + returnWall)
  const flare = Math.min((r - l) * 0.092, (cold ? 0.362 : hall ? 0.78 : 0.249) * depth)
  if (site.lod) {
    const trunk = !casting && !rack && (f.n[2] > 0 || (site.near && !front && h > 8))
    chase(f, 0, l, lo, top, frame, 1, 'jamb', trunk && facing)
    chase(f, r, span, lo, top, frame, -1, 'jamb', trunk && !facing)
    const lip = Math.min(depth * 0.136, (top - high) * 0.291, (sill - lo) * 0.28, cold ? 0.285 : 0.212)
    const inset = lip * flare / depth
    const x = l + inset, end = r - inset
    wall(rack ? site.concrete : back, l, r, lo, sill - lip)
    wall(hall ? site.style.rail : front && hot ? lining : p.frame, l, r, high + lip, top)
    // A continuous folded surround. Trim the sill and head into the
    // sloping cheeks at the same stations as the inner slab returns.
    const t = site.g.g, v = f.point
    t.face(
      [v(l, sill - lip), v(r, sill - lip), v(end, sill, lip), v(x, sill, lip)],
      hot ? p.flank : p.rib, Y,
    )
    t.face(
      [v(l, high + lip), v(r, high + lip), v(end, high, lip), v(x, high, lip)],
      site.style.lintel, down,
    )
    for (const sign of [-1, 1]) {
      const a = sign < 0 ? l : r, b = sign < 0 ? x : end
      t.face(
        [v(a, sill - lip), v(a, high + lip), v(b, high, lip), v(b, sill, lip)],
        sign < 0 ? site.back : p.flank, f.n,
      )
    }
    side(x, sill, high, lip, depth, p.flank, 1, flare - inset)
    side(end, sill, high, lip, depth, back, -1, inset - flare)
    ledge(p.rib, x, end, sill, lip, depth, true, flare - inset)
    ledge(soffit, x, end, high, lip, depth, false, flare - inset)
  }
  const left = l + flare,
    right = r - flare
  const id = sheet[skin],
    pitch = id === tile.ribbon ? 3.3 : id === tile.offices ? 3.5 : 3.6
  const floors = Math.max(1, Math.round((high - sill) / pitch))
  const storey = (high - sill) / floors
  const unit = id === tile.ribbon ? 1.35 : id === tile.offices ? 1.7 : 2.4
  const bays = Math.max(1, Math.round((right - left) / unit))
  return { left, right, sill, high, depth, storey, floors, bays, id, flare }
}
export type Opening = ReturnType<typeof surround>

// An upright is closed on both sides all the way back to the pane. Its
// head may be displaced along the same wall to make a raking support.
function upright(
  f: Face,
  x: number,
  from: number,
  to: number,
  w: number,
  d: number,
  rear: number,
  m: Coating,
  offset = 0,
) {
  const exposed = offset !== 0 || d < 0
  stud(f, x, from, to, w, d, rear, m, offset, exposed)
}

function shafts(f: Face, o: Opening) {
  const { site, span, lo, top, wall, front, casting, skin } = f
  const { left, right, sill, high, depth, id } = o
  const { p, near, cold, hot, lining, g } = site
  const opening = right - left
  const plant = skin === 'plant'
  const endCap = casting && front && !plant
  if (!endCap) g.sheet(id, plant ? 0xb5b2ab : 0xffffff, f.quad(left, right, sill, high, depth), f.n)
  else wall(p.glass, left, right, sill, high, depth)
  if (plant && opening > 4) {
    const n = Math.min(5, Math.max(2, Math.floor((high - sill) / 3.88)))
    for (let i = 1; i < n; i++) {
      const y = sill + ((high - sill) * i) / n
      wall(site.ceramic, left, right, y - 0.162, y + 0.162, 0.42 * depth)
      f.ledge(site.back, left, right, y + 0.162, 0.42 * depth, depth, true)
    }
  } else if (front) {
    upright(
      f,
      (left + right) / 2,
      sill,
      high,
      Math.min(opening * 0.3, 0.706),
      0.284 * depth,
      depth,
      hot ? p.trim : p.flank,
    )
    const a = left + (right - left) * 0.112
    const stop = Math.min(high - 0.197, sill + 6.787)
    if (stop > sill + 0.243) {
      wall(p.light, a, a + 0.124, sill + 0.243, stop, depth - 0.046)
      f.side(a, sill + 0.243, stop, depth - 0.046, depth, p.frame, -1)
      f.side(a + 0.124, sill + 0.243, stop, depth - 0.046, depth, p.frame, 1)
    }
  }
  if (f.rack) {
    // Lift shutters below the service floor. Broad loading bays have
    // separate motors. An end wall only needs a bank of air intakes.
    const n = Math.max(1, Math.min(4, Math.round(opening / 14.9)))
    const bay = opening / n
    for (let j = 0; j < n; j++) {
      const x = left + bay * (j + 0.5),
        w = bay * 0.415
      const top = sill - (cold ? 2.76 : 1.03)
      const bottom = front ? lo + 0.294 : lo + (sill - lo) * 0.289
      if (top - bottom < 1.21) continue
      wall(p.frame, x - w, x + w, bottom, top, -0.101)
      g.sheet(
        front ? tile.shutter : tile.vent,
        hot ? 0x986c4d : 0x919d9c,
        f.quad(x - w + 0.17, x + w - 0.17, bottom + 0.174, top - 0.465, -0.122),
        f.n,
      )
      // Fold the shutter guides into the lift motor panel, including
      // the ends hidden behind the stiles at normal viewing distance.
      f.side(x - w + 0.17, bottom + 0.174, top - 0.465, -0.122, -0.101, p.frame, -1)
      f.side(x + w - 0.17, bottom + 0.174, top - 0.465, -0.122, -0.101, p.frame, 1)
      upright(f, x - w - 0.043, lo + 0.106, sill - 0.136, 0.345, -0.428, 0.064, site.back)
      upright(f, x + w + 0.067, lo + 0.112, sill - 0.131, 0.367, -0.426, 0.073, site.back)
      g.g.beam(
        lining,
        f.point(x - w, top - 0.085, -0.157),
        f.point(x + w, top - 0.085, -0.157),
        0.462,
        0.385,
      )
      if (front) {
        const a = x + 0.053 * w, b = x + 0.342 * w
        wall(p.light, a, b, top - 0.157, top - 0.043, -0.374)
        f.ledge(p.frame, a, b, top - 0.043, -0.374, -0.307, true)
        f.ledge(site.back, a, b, top - 0.157, -0.374, -0.307, false)
      }
    }
  }
  if (!casting) return
  const w = left > span - right ? left : span - right,
    x = left > span - right ? 0.314 * w : span - 0.314 * w
  const pitch = cold ? 1.53 : 1.085
  upright(f, x, lo + 0.489, top - 0.46, 0.742 * pitch, -0.097, 0.124, lining)
  if (!near || lo > 28) return
  for (const side of [-1, 1]) {
    const u = x + side * 0.286
    const end = Math.min(top - 0.61, lo + 24.137)
    g.g.pipe(
      side === 1 ? p.frame : p.flank,
      f.point(u, lo + 0.531, -0.107),
      f.point(u, end, -0.107),
      0.129,
      12,
    )
    for (let y = lo + 1.16; y < end - 0.113; y += 5.275) {
      g.g.pipe(metal.satin(), f.point(u, y, -0.107), f.point(u, y + 0.116, -0.107), 0.161, 12)
    }
  }
}

// Deep beams bridge every group of floors. The blind below a beam,
// the slab, its shadow and the room behind it are separate surfaces.
function floorplates(f: Face, o: Opening, fitted?: Drawing, gallery = -1) {
  const { site, front, wide, home, hall, garden, facing, skin, point } = f
  const { p, hot, cold, near, g, concrete, ceramic, lease } = site
  const { left, right, sill, high, storey, floors, depth, bays, id } = o
  const span = right - left
  const count = Math.ceil(span / (hall ? 11.5 : home ? 8.72 : wide ? 8.145 : 9.4))
  const slab = home || lease.line === 'terrace'
  const stride = slab ? 2 : hall ? 3 : skin === 'lab' ? 4 : 6
  const step = Math.max(stride, Math.ceil(floors / (front ? 6 : 4)))
  const skinDepth = depth * 0.408

  const rail = (y: number, bearing: number) => guard(f, left, right, y, depth, bearing)
  windows(
    { site: fitted ?? site, normal: f.n, point, quad: f.quad },
    id,
    left,
    right,
    sill,
    high,
    depth,
    floors,
    facing,
    hall || garden,
    false,
  )
  const band = (y: number, w: number, colour: Coating, at: number) =>
    slabEdge(f, o, y, w, colour, at)
  // Short greenhouse and screen wings still need one transom, including
  // the narrow returns which disappear beneath a long canopy in plan.
  if (wide && floors > 1 && floors <= step && !slab) {
    const seam = sill + Math.ceil(floors * (cold ? 0.36 : 0.5)) * storey
    band(seam, cold ? 0.49 : hot ? 0.358 : 0.329, site.style.lintel, depth * 0.266)
  }
  for (let i = step; i < floors; i += step) {
    const y = sill + i * storey
    const wideDeck = (slab || garden) && i % 2 === 0
    const thickness = wideDeck ? 0.89 : hot ? 0.494 : hall ? 1.361 : 0.654
    const e = wideDeck ? depth * 0.238 : skinDepth
    band(y, thickness, wideDeck ? site.style.pier : skin === 'lab' ? site.style.rail : p.rib, e)
    if (wideDeck && front && i !== gallery && (near || i === step || i + step >= floors)) {
      rail(y + thickness * 0.5, e)
    }
  }
  if (!slab && floors > 7 && front && span > 12) {
    const y = sill + Math.floor(floors * 0.56) * storey
    if (Math.floor(floors * 0.56) % step !== 0) band(y, 1.72, site.back, depth * 0.221)
  }
  // The fitted rooms carry their own load-bearing posts. Only the
  // uninterrupted curtain walls take regularly spaced mullions.
  const seats = fitted ? 1 : Math.min(bays, 6, Math.max(wide && span > 4.61 ? 2 : 1, count))
  const width = (right - left) / bays
  for (let i = 1; i < seats; i++) {
    const x = left + Math.round((bays * i) / seats) * width
    const anchor = hall || cold || (home && i % 2 === 1)
    const w = Math.min(span / seats * 0.26, anchor ? (hall ? 1.956 : cold ? 1.373 : 1.075) : wide ? 0.522 : 0.74)
    const colour = anchor ? concrete : hot ? site.style.rail : wide ? p.flank : ceramic
    const d = depth * (anchor ? 0.051 : 0.144)
    upright(f, x, sill, high, w, d, depth, colour)
  }
  if (
    front &&
    span > 11 &&
    high - sill > 7.1 &&
    !(fitted && home && f.n[2] > .999) &&
    (hall || lease.line === 'portico' || (hot && skin === 'lab'))
  ) {
    const dy = Math.min(18.5, (high - sill) * 0.91)
    const flare = Math.min(span * 0.151, 4.318)
    for (const j of [-1, 1]) {
      const a = j < 0 ? left : right
      const b = a - j * 0.535
      upright(f, b, sill, sill + dy, 0.736, 0.015 * depth, depth, hot ? p.trim : p.rib, -j * flare)
    }
  }
  if (front && facing && (garden || hall || hot) && span > 9) {
    const x = left + span * 0.082
    g.g.beam(
      p.light,
      point(x, high - 0.058, depth * 0.468),
      point(right - span * 0.173, high - 0.058, depth * 0.468),
      0.157,
      0.179,
    )
  }
  if (!near || sill > 56) return
  // Actual sill trays and mullion returns stay on the visible storeys.
  for (const x of [left + 0.063, right - 0.064]) {
    upright(f, x, sill, high, 0.094, depth - 0.182, depth, p.frame)
  }
  const metalSill = metal.satin()
  g.g.beam(metalSill, point(left, sill + 0.064, 0.207), point(right, sill + 0.064, 0.207), 0.149, 0.183)
  if (!(slab || hot || garden) || !front) return
  for (let i = 1; i < floors && i * storey + sill < 28; i++) {
    if (i % step === 0 || (!slab && floors > 7 && span > 12 && i === Math.floor(floors * 0.56)))
      continue
    const y = sill + storey * i
    if (slab) {
      band(y, 0.419, concrete, depth * 0.223)
      if (i !== gallery) rail(y + 0.211, depth * 0.223)
    } else {
      // The solar blade stands proud of the transfer lobby lintel.
      band(y - 0.32, 0.225, site.style.rail, depth * 0.176)
    }
  }
}

// A projecting end room changes the profile of the tall wings seen
// across a valley. Close its ends on the solid piers outside the recessed
// glazing, leaving the sloping soffit and the street below clear.
function endRoom(f: Face, o: Opening) {
  const { n, point, site, span, lo, cap, setback, casting, facing, front } = f
  if (front || setback < 1.11 || setback > 9.31 || cap - lo < 40 || span < 13.15) return
  const { p, style, lod, g, soffit, deck, concrete, hot, cold } = site
  const { left, right, flare, storey, floors, sill, high } = o
  const leftPier = left - flare - 0.117,
    rightPier = right + flare + 0.123
  const w = rightPier - leftPier
  if (w < 6.4) return
  const depth = Math.min(setback, casting ? 2.48 : style.court ? 4.77 : style.walk ? 3.16 : 3.84)
  const rows = casting ? 1 : style.court || style.walk ? 2 : 3
  const position = facing ? style.station : 0.93 - style.station
  const idx = Math.min(floors - rows - 1, Math.floor(floors * (0.545 + 0.338 * position)))
  const y = sill + storey * idx,
    head = Math.min(y + rows * storey, high - 1.161)
  const shift = Math.min(depth * 0.53, w * 0.106)
  const a = leftPier + shift * (facing ? 0.283 : 1.32)
  const b = rightPier - shift * (facing ? 1.32 : 0.283)
  const heel = Math.max(lo + 0.883, y - depth * (casting ? 2.291 : hot ? 0.821 : cold ? 1.412 : 1.173))
  const roof = head + (style.hoist ? 0.462 : 0.991)
  const t = g.g
  const u = point(leftPier, heel, 0.133),
    v = point(rightPier, heel, 0.133)
  const A = point(a, y, -depth),
    B = point(b, y, -depth)
  const C = point(b, head, -depth),
    D = point(a, head, -depth)
  const H = point(leftPier, roof, 0.133),
    J = point(rightPier, roof, 0.133)
  const down: V = [0, -1, 0]
  const leftNormal: V = [-n[2], 0, n[0]],
    rightNormal: V = [n[2], 0, -n[0]]
  t.face([u, v, B, A], soffit, down)
  t.face([u, H, D, A], style.pier, leftNormal)
  t.face([J, v, B, C], style.lintel, rightNormal)
  t.face([D, C, J, H], deck, Y)
  if (!lod) {
    g.sheet(casting ? tile.vent : tile.ribbon, style.shadow, [D, C, B, A], n)
    return
  }
  // Behind the room a covered access stair leads back to the building.
  t.face([H, J, v, u], soffit, [-n[0], 0, -n[2]])
  const z = -depth
  const l = a + Math.min(1.168, (b - a) * 0.11),
    r = b - Math.min(0.79, (b - a) * 0.08)
  const low = y + 0.57,
    top = head - 0.44
  f.wall(style.rail, a, b, y, low, z)
  f.wall(style.pier, a, b, top, head, z)
  f.wall(style.lintel, a, l, low, top, z)
  f.wall(p.frame, r, b, low, top, z)
  const d = z + 0.397
  f.side(l, low, top, z, d, concrete, 1)
  f.side(r, low, top, z, d, p.frame, -1)
  f.ledge(p.rib, l, r, low, z, d, true)
  f.ledge(soffit, l, r, top, z, d, false)
  g.sheet(casting ? tile.vent : tile.ribbon, style.shadow, f.quad(l, r, low, top, d), n)
  const beams = Math.max(2, Math.min(5, Math.ceil((r - l) / (style.walk ? 5.3 : 7.47))))
  for (let j = 1; j < beams; j++) {
    const x = l + ((r - l) * j) / beams
    upright(f, x, low, top, cold ? 0.429 : 0.287, z - 0.089, d, style.pier)
  }
  for (const x of [l + 0.026, r - 0.017]) {
    t.beam(p.frame, point(x, heel + 0.069, 0.133), point(x, y + 0.06, z + 0.071), 0.314, 0.486)
  }
  if (hot || style.hoist) {
    t.beam(
      style.rail,
      point(a + 0.089, top + 0.078, z - 0.116),
      point(b - 0.106, top + 0.078, z - 0.116),
      0.332,
      0.568,
    )
  } else {
    t.beam(
      style.lamp,
      point(l, top - 0.038, z + 0.093),
      point(l + (r - l) * 0.387, top - 0.038, z + 0.093),
      0.118,
      0.138,
    )
  }
}

export function elevation(site: Drawing, wing: Wing, a: Point, b: Point, top: number) {
  const f = drawing(site, wing, a, b, top)
  if (f.corner && f.span > 5.5 && f.cap - f.lo > 47 && f.n[2] > 0) {
    return staircase({ site, point: f.point, normal: f.n, quad: f.quad }, f.span, 0, f.span, f.lo, top)
  }
  if (f.closed) return pier(f)
  const opening = surround(f)
  endRoom(f, opening)
  const leased = f.n[2] > 0.999 && allocated(site.g, wing[4], wing[3])
  const fitted = leased ? undefined : estateBays(f, opening)
  if (!site.lod) return distant(f, opening, leased, fitted)
  const equipped = weatherRooms(f, opening, fitted?.bearings)
  if (!equipped && !leased && f.front && !f.casting) outside(f, opening, fitted?.bearings)
  if (f.rack || f.casting) return shafts(f, opening)
  const gallery = equipped && !site.hot ? galleryLevel(f, opening.floors) : -1
  floorplates(f, opening, fitted, gallery)
}

// Cast knees at the ends of the principal frontage. The wide feet
// anchor in the podium, the narrow heads catch the stepped roof or
// the next occupied slab. Keep a free return against the street edge.
function buttress(f: Face, x: number, s: number, depth: number) {
  const { site, lo, top, n, point, span } = f
  const { g, hot, cold, p, lining, concrete, back, near } = site
  const h = top - lo,
    d = Math.min(cold ? 5.26 : hot ? 3.55 : 4.41, depth)
  const w = Math.min(span * 0.061, cold ? 1.834 : hot ? 0.988 : 1.248)
  type Section = [along: number, level: number, width: number, reach: number]
  const shape: Section[] = [
    [x, lo - 0.063, w, d * 0.876],
    [x, lo + Math.min(3.219, 0.147 * h), w * 0.989, d],
    [x + s * w * 0.228, lo + h * (cold ? 0.531 : 0.334), w * 0.676, d * 0.51],
    [x + s * w * 0.668, lo + h * 0.841, w * 0.564, d * 0.417],
    [x + s * w * 1.662, top - 0.516, w * 0.797, d * 0.668],
  ]
  const make = ([a, y, u, v]: Section) => [
    point(a - u, y, 0.148),
    point(a + u, y, 0.148),
    point(a + u, y, -v + u * 0.278),
    point(a + u * 0.722, y, -v),
    point(a - u * 0.722, y, -v),
    point(a - u, y, -v + u * 0.278),
  ]
  const t = g.g
  const line = shape.map(make)
  t.face(line[0], back, down)
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i]
    t.face([a[0], b[0], b[5], a[5]], back, [-n[2], 0, n[0]])
    t.face([a[1], b[1], b[2], a[2]], p.flank, [n[2], 0, -n[0]])
    const m = i === 1 ? p.frame : i === 4 ? lining : cold ? p.shell : hot ? p.flank : concrete
    t.face([a[2], b[2], b[3], a[3]], p.rib, n)
    t.face([a[3], b[3], b[4], a[4]], m, n)
    t.face([a[4], b[4], b[5], a[5]], site.deck, n)
  }
  t.face(line[4], p.rib, Y)
  // A relief to mark the protected line of the weather joint.
  for (const i of [2, 3]) {
    const edge = ([a, y, u, v]: Section, k: number) => point(a + u * k, y, -v - 0.057)
    const m = hot ? p.trim : p.frame
    t.face(
      [
        edge(shape[i - 1], -0.298),
        edge(shape[i - 1], 0.298),
        edge(shape[i], 0.298),
        edge(shape[i], -0.298),
      ],
      m,
      n,
    )
    for (const sign of [-1, 1]) {
      const k = sign * 0.298
      const [a, y, u, v] = shape[i - 1]
      const [b, z, w, d] = shape[i]
      t.face(
        [point(a + k * u, y, -v), point(b + k * w, z, -d), edge(shape[i], k), edge(shape[i-1], k)],
        site.core, [sign * n[2], 0, -sign * n[0]],
      )
    }
    if (i !== 3) continue
    const [a, y, u, v] = shape[i]
    t.face(
      [
        edge(shape[i], -0.298),
        edge(shape[i], 0.298),
        point(a + u * 0.298, y, -v + 0.043),
        point(a - u * 0.298, y, -v + 0.043),
      ],
      m,
      Y,
    )
  }
  if (!near || lo > 21) return
  const a = shape[1],
    b = shape[2]
  for (let i = 0; i < 4; i++) {
    const q = 0.167 * i + 0.153
    const h = a[1] + (b[1] - a[1]) * q
    const z = -a[3] + (a[3] - b[3]) * q
    const center = a[0] + (b[0] - a[0]) * q
    t.beam(
      i === 0 ? p.light : p.flank,
      point(center - 0.236 * w, h, z - 0.069),
      point(center + 0.236 * w, h, z - 0.069),
      0.128,
      0.161,
    )
  }
}

// On paired wings the court, rather than the plot boundary, limits a
// cantilever. Reserve the main frontage first, including the handrail
// and gutter. A close return on the opposite wing loses its rear visor.
function courtDepth(f: Face) {
  const main = f.n[2] > 0
  const [x, , z] = f.point(0, f.lo)
  const l = main ? x : x - f.span
  let space = Infinity
  for (const [a, b, back, front, low, high] of f.site.wings) {
    if (b <= l || a >= l + f.span || low >= f.top || high <= f.lo) continue
    if (main && front > z) space = Math.min(space, back - z - .27)
    if (!main && back < z) space = Math.min(space, z - front - 3.06)
  }
  return space
}

function outside(f: Face, o: Opening, bearings?: number[]) {
  const { site, point, span, n, rack, home, garden, hall, lo, top } = f
  const { g, p, lining, concrete, hot, cold, back, near } = site
  const { sill, high, left, right, floors, storey, depth } = o
  if (span < 12) return
  const main = n[2] > 0
  const limit = courtDepth(f)
  if (limit < (main ? .23 : .47)) return
  const setback = Math.min(f.setback, limit)
  if (main && lo === 6 && setback > 1.19 && top - lo > 9.24) {
    const u = Math.min(2.763, 0.144 * span)
    buttress(f, u, 1, Math.min(2.67, setback))
    buttress(f, span - u, -1, Math.min(2.67, setback))
  }
  if (right - left < 9.6) return
  // At a workshop the transfer gallery sits below the clerestory.
  // In residential wings it follows the main occupied balcony level.
  const gallery = rack || home || garden || hall || floors >= 6
  if (!gallery && (!hot || !main)) return
  const e = Math.min(Math.max(0.23, setback * 0.65), hot ? 2.567 : cold ? 1.385 : 2.213)
  const floor = Math.min(floors - 1, Math.max(1, Math.floor(floors * 0.388)))
  const y = rack ? sill - 0.73 : floor ? sill + storey * floor : sill + 0.318
  const k = Math.min((right - left) * 0.063, 1.317)
  const a = left + k,
    b = right - k
  const first = main || rack
  if (!first && floors < 3) return
  // Folded plate in section. Its narrow cut edge remains visible from
  // the side of the street where the setback opens toward the road.
  type Joint = [y: number, d: number]
  const fold = (l: number, r: number, shape: Joint[], mat: Coating[]) => {
    const A = shape.map(([y, d]) => point(l, y, d)),
      B = shape.map(([y, d]) => point(r, y, d))
    g.g.face(A, back, [-n[2], 0, n[0]])
    g.g.face(B, concrete, [n[2], 0, -n[0]])
    for (let i = 1; i < shape.length; i++) {
      const up = shape[i - 1][1] - shape[i][1],
        out = shape[i - 1][0] - shape[i][0]
      g.g.face([A[i - 1], B[i - 1], B[i], A[i]], mat[i - 1], [out * n[0], up, out * n[2]])
    }
  }
  if (hot) {
    const slat = (y: number, k: number) => sunBanks(f, a, b, y, depth, k * e, f.facing)
    slat(high - 0.74, 0.996)
    if (floors > 2 && !rack) slat(y + 0.765, 0.835)
    if (main && floors > 6) slat(sill + storey * (floors - 2) - 0.176, 0.847)
  } else if (cold) {
    const q = rack ? y - 1.574 : y
    const h = Math.min(2.439, high - q - 0.11)
    if (h < 0.952) return
    fold(
      a,
      b,
      [
        [q + h, depth + 0.023],
        [q + h * 0.851, -e * 0.774],
        [q + h * 0.628, -e],
        [q + h * 0.309, -e * 0.882],
        [q - 0.217, -e * 0.62],
        [q - 0.531, depth + 0.023],
      ],
      [concrete, p.frame, p.glass, lining, back],
    )
    const stops = Math.max(2, Math.min(6, Math.round((b - a) / 6.881)))
    if (main || near) {
      for (let i = 1; i < stops; i++) {
        snowBreak(f, a + (b - a) * i / stops, q, h, e, depth, i === (f.facing ? 1 : stops - 1))
      }
    }
    if (main) {
      for (let i = 1; i < stops; i++) {
        const x = a + ((b - a) * i) / stops
        g.g.beam(p.trim, point(x, q + 0.681 * h, -e), point(x, q + 0.128 * h, -e * 0.799), 0.137, 0.313)
      }
    }
  } else {
    fold(
      a,
      b,
      [
        [y + 0.643, depth + 0.027],
        [y + 0.579, -e],
        [y - 0.157, -e * 0.925],
        [y - 0.587, depth + 0.027],
      ],
      [p.rib, p.shell, back],
    )
    if (!rack) {
      const z = -0.813 * e
      f.wall(p.glass, a, b, y + 0.54, y + 1.47, z)
      f.wall(lining, a, b, y + 1.47, y + 1.57, z)
      f.ledge(p.flank, a, b, y + 1.57, z, z + 0.136, true)
      if (main && b - a > 16) {
        const length = Math.min(11.8, (b - a) * 0.347)
        const x = a + length * 0.687
        catchBox(f, x - length / 2, length, y, z)
      }
    }
  }
  if (rack) return
  if (!main) {
    if (floors > 7) {
      // A transfer floor may set the glass several metres further
      // back. Carry the projecting weather deck off its jambs instead.
      for (const side of [-1, 1]) {
        const x = side < 0 ? a : b
        const z = side < 0 ? left - o.flare : right + o.flare
        const edge = hot ? y + 0.714 : cold ? y + 0.457 : y + 0.089
        g.g.beam(
          p.frame,
          point(z, edge - 0.51, 0.197),
          point(x - side * 0.474, edge, -e * 0.481),
          0.338,
          0.396,
        )
      }
    }
    return
  }
  const arms = near ? (bearings ? bearings.length - 1 : Math.ceil((b - a) / 8.21)) : 1
  for (let i = 0; i <= arms; i++) {
    // The end brackets turn in to meet the ends of the weather deck.
    // Inboard pairs sit directly on the two cheeks of the service core.
    const foot = bearings ? bearings[near || !i ? i : bearings.length - 1]
      : a + 0.351 + ((b - a - 0.702) * i) / arms
    const x = Math.max(a + .351, Math.min(b - .351, foot))
    const head = hot ? high - 0.748 : y - 0.124
    g.g.beam(
      hot ? p.trim : concrete,
      point(foot, head - 1.475, depth + 0.041),
      point(x, head, -e * (hot ? 0.395 : 0.764)),
      0.275,
      0.314,
    )
  }
}
