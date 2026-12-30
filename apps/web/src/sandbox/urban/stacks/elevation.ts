import { lagoon, liquidBank } from '../../citykit/cladding/broadcastMill'
import { occupied } from '../../citykit/stackskin/rooms'
import { allocated } from '../../citykit/tenants/leases'
import { metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { type Wall, bounds, down } from './frame'
import type { Use } from './plans'
import { staircase, windows } from './windows'
import { balcony, shelf, frontage } from './gallery'
import { serviceChase } from './chases'
import { apartments } from './residential'
import { formedChannel } from '../../citykit/stackskin/pressing'
import { workwall } from '../../citykit/stackskin/workwalls'
import { horizonLoom } from '../../citykit/fitout/horizonLoom'

const lights: Record<Use, number> = {
  homes: tile.windows,
  market: tile.transit,
  office: tile.offices,
  mill: tile.ribbon,
  garden: tile.glazing,
  shaft: tile.vent,
  civic: tile.glazing,
}

function materials(f: Wall) {
  const { site, b, front, back } = f
  const { rock, cheek, p, style } = site
  const wall = b.shaft
    ? style.hoist
      ? style.pier
      : p.frame
    : b.work
      ? cheek
      : b.publicHall
        ? style.pier
        : b.garden
          ? style.rail
          : b.housing
            ? rock
            : p.rib
  const edge = b.housing
    ? cheek
    : b.publicHall
      ? p.frame
      : b.shaft
        ? site.eaves
        : b.work
          ? style.rail
          : style.lintel
  const id = b.shaft && (front || back) ? tile.ribbon : lights[b.use]
  return { wall, edge, id }
}

// Preserve the structural shoulder in flight. Inhabited glass retains
// opaque service piers at every detail, including the aerial shell.
function fitted(f: Wall) {
  const { site, b } = f
  if (b.shaft || b.use === 'market') return site
  const program = b.work ? 'mill' : b.use === 'office' ? 'office' : 'court'
  const g = occupied(site.g, site.theme, site.lod, site.index, program, site.facade)
  return { ...site, g }
}
function distant(
  f: Wall,
  a: number,
  c: number,
  sill: number,
  high: number,
  rows: number,
  align: boolean,
) {
  const { site, b, point, skin, l, r, span, lo, head, normal, front, back } = f
  const { g } = site
  const { id, wall } = materials(f)
  const height = head - lo
  if (b.shaft && !front) {
    if (back || height < 98) g.g.face(skin, wall, normal)
    else {
      const right = align ? a : c
      const foot = point(right, lo),
        cap = point(right, head)
      g.g.face([skin[0], cap, foot, skin[3]], align ? wall : site.eaves, normal)
      g.g.face([cap, skin[1], skin[2], foot], align ? site.eaves : wall, normal)
    }
    return
  }
  const shoulder = b.shaft || height > (front ? 30 : back ? 57 : 81) || (front && b.publicHall)
  const L = shoulder && align,
    R = shoulder && !align
  const floor = b.work || (front && b.publicHall) ? sill : lo
  if (L) g.g.face([skin[0], point(a, head), point(a, lo), skin[3]], wall, normal)
  if (R) g.g.face([point(c, head), skin[1], skin[2], point(c, lo)], wall, normal)
  const low = (y: number) => (L ? a : ((y - lo) / height) * l)
  const upper = (y: number) => (R ? c : span + ((r - span) * (y - lo)) / height)
  if (floor > lo)
    g.g.face(
      [point(low(floor), floor), point(upper(floor), floor), point(upper(lo), lo), point(low(lo), lo)],
      b.work ? site.rock : site.eaves,
      normal,
    )
  const level = (y: number) => floor + ((head - floor) * (y - sill)) / (high - sill)
  const quad = (_a: number, _c: number, y: number, h: number) => {
    const top = level(h),
      bottom = level(y)
    return [
      point(low(top), top),
      point(upper(top), top),
      point(upper(bottom), bottom),
      point(low(bottom), bottom),
    ]
  }
  windows(
    { site: fitted(f), point, normal, quad },
    id,
    a,
    c,
    sill,
    high,
    0,
    rows,
    align,
    b.publicHall || b.garden,
    b.shaft,
  )
}

function surround(f: Wall) {
  const { site, b, l, r, span, lo, head, point, quad, normal, front, back } = f
  const { g, p, cheek, ice, copper, eaves } = site
  const { wall, edge, id } = materials(f)
  const height = head - lo,
    leftBank = Math.max(l, 0),
    rightBank = Math.min(r, span),
    length = rightBank - leftBank
  if (f.cut || length < 4.38 || height < 4.27) {
    g.g.face(f.skin, f.cut ? edge : wall, normal)
    return
  }
  const narrow = Math.min(
    length * 0.172,
    b.publicHall ? 2.376 : b.garden ? 1.341 : copper ? 2.014 : 1.49,
  )
  const shoulder =
    length * (b.shaft ? 0.431 : b.work ? 0.139 : b.housing ? 0.109 : front || back ? 0.037 : 0.194)
  const align = (b.hand === 1) === (front || f.right[2] < 0)
  const left = leftBank + narrow + (align ? shoulder : 0)
  const right = rightBank - narrow - (align ? 0 : shoulder)
  const sill =
    lo +
    (b.work
      ? height * 0.496
      : Math.min(height * 0.183, b.publicHall ? 2.738 : b.housing ? 1.712 : b.shaft ? 3.634 : 1.284))
  const high =
    head - Math.min(height * 0.184, b.garden ? 0.861 : b.housing ? 1.654 : b.work ? 1.189 : 2.313)
  const depth = Math.min(
    (right - left) * 0.233,
    narrow * 1.198,
    b.work ? 2.189 : ice ? 1.369 : copper ? 2.419 : 1.742,
  )
  const flare = Math.min((right - left) * 0.093, depth * (b.publicHall ? 0.622 : 0.221))
  const a = left + flare,
    c = right - flare
  const h = id === tile.ribbon ? 3.3 : id === tile.offices ? 3.5 : id === tile.transit ? 2.6 : 3.6
  const w = id === tile.ribbon ? 1.35 : id === tile.offices ? 1.7 : id === tile.transit ? 1.6 : 2.4
  const rows = Math.max(1, Math.round((high - sill) / h))
  const bays = Math.max(1, Math.round((c - a) / w))
  const opening = {
    f, a, c, sill, high, rows, bays, flare,
    bay: (c - a) / bays, pitch: (high - sill) / rows,
    depth: site.lod ? depth : 0, edge, align,
  }
  if (!site.lod) {
    if (!b.housing) {
      distant(f, a, c, sill, high, rows, align)
      return
    }
    apartments(opening, false)
    return
  }
  if (!liquidBank(f, left, right, sill, wall)) {
    g.g.face([point(0, lo), point(l, head), point(left, head), point(left, lo)], wall, normal)
    g.g.face([point(right, lo), point(right, head), point(r, head), point(span, lo)], wall, normal)
    g.g.face(
      quad(left, right, lo, sill),
      b.work ? site.rock : b.publicHall ? site.style.lintel : eaves,
      normal,
    )
  }
  g.g.face(quad(left, right, high, head), b.publicHall ? site.style.rail : edge, normal)
  const aperture = quad(left, right, sill, high)
  const glass = quad(a, c, sill, high, depth)
  // Keep the window at its signed station. Fold the outer shoulder at
  // exactly 45°, then return square to the pane over the remaining depth.
  const neck = quad(a, c, sill, high, flare)
  const hints: V[] = [down, [-f.right[0], 0, -f.right[2]], Y, f.right]
  const bands = [eaves, cheek, p.rib, edge]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    g.g.face([aperture[i], neck[i], neck[j], aperture[j]], bands[i], hints[i])
    g.g.face([neck[i], glass[i], glass[j], neck[j]], i === 2 ? edge : eaves, hints[i])
  }
  if (b.housing) {
    const leased = front && allocated(g, b.lo, b.m[6])
    apartments(opening, !leased && !sheltered(f))
    return
  }
  if (b.shaft && back) g.g.face(glass, p.glass, normal)
  else if (b.shaft && !front) g.sheet(id, 0x877f75, glass, normal)
  else windows({ site: fitted(f), point, normal, quad }, id, a, c, sill, high, depth, rows, align,
    b.publicHall || b.garden, b.shaft)
  return opening
}
export type Opening = NonNullable<ReturnType<typeof surround>>

// A raked strut and its two webs run back to the wall. Using the same
// wall frame for the head and foot keeps the chord on a battered wall.
function strut(
  o: Opening,
  x: number,
  y: number,
  stop: number,
  w: number,
  d: number,
  m: Coating,
  shift = 0,
  rear = o.depth,
) {
  const { f } = o
  const { site, point, normal, right } = f
  const { g, cheek, eaves } = site
  if (w > 0.416 && rear - d > 0.15 && (site.fine || w > 1.48)) {
    formedChannel(g.g, f, x, y, stop, w, d, rear, shift, m, eaves, y !== o.sill)
    return
  }
  const a = x - w / 2,
    c = x + w / 2
  g.g.face(
    [point(a, y, d), point(c, y, d), point(c + shift, stop, d), point(a + shift, stop, d)],
    m,
    normal,
  )
  if (y !== o.sill) {
    g.g.face([point(a, y, d), point(c, y, d), point(c, y, rear), point(a, y, rear)], eaves, down)
    g.g.face(
      [
        point(a + shift, stop, d),
        point(c + shift, stop, d),
        point(c + shift, stop, rear),
        point(a + shift, stop, rear),
      ],
      m,
      Y,
    )
  }
  for (const q of [a, c]) {
    g.g.face(
      [point(q, y, d), point(q + shift, stop, d), point(q + shift, stop, rear), point(q, y, rear)],
      q === a ? eaves : cheek,
      q === a ? [-right[0], 0, -right[2]] : right,
    )
  }
}

function shaft(o: Opening) {
  const { a, c, depth, sill, high, f, align } = o
  const { site, quad, point, normal, lo, l, r, span, head, front } = f
  const { p, g, style, ice, fine } = site
  const t = g.g
  const u = align ? Math.max(0, l) : Math.min(span, r)
  const width = align ? a - u : u - c
  const x = u + (align ? 1 : -1) * width * 0.48
  strut(
    o,
    x,
    lo + 0.227,
    head - 0.36,
    width * 0.419,
    -0.168,
    style.hoist ? site.accent : style.pier,
    0,
    0.237,
  )
  if (!front) return
  const gap = width * 0.161
  for (const s of [-1, 1]) {
    const q = x + s * gap
    strut(o, q, lo + 0.372, head - 0.493, 0.143, -0.34, p.flank, 0, -0.154)
    if (fine) {
      for (let y = lo + 1.583; y < Math.min(head - 1, 42); y += 3.534)
        t.beam(p.frame, point(q - 0.18, y, -0.288), point(q + 0.18, y, -0.288), 0.214, 0.322)
    }
  }
  const y = sill + 0.687 * (high - sill)
  shelf(
    o,
    a,
    c,
    [
      [y + 0.493, depth + 0.014],
      [y + 0.493, depth * 0.199],
      [y - 0.493, depth * 0.199],
      [y - 0.493, depth + 0.014],
    ],
    [p.flank, p.frame, site.eaves],
  )
  t.face(
    quad(a + 0.07, c - 0.07, y - 0.113, y + 0.151, depth * 0.199 - 0.009),
    ice ? p.trim : site.paper,
    normal,
  )
  if (high - sill > 40) {
    const first = sill + (high - sill) * 0.121,
      last = first + (high - sill) * 0.24
    t.face(quad(x - 0.168, x + 0.168, first, last, -0.176), site.paper, normal)
  }
}

function fabrication(o: Opening) {
  const { a, c, depth, high, f, sill, bay, bays, rows, pitch, edge } = o
  const { site, front, back, point, normal, quad, b } = f
  const { p, rock, ice, fine, g } = site
  const width = c - a
  const count = Math.max(
    1,
    Math.min(7, Math.round(width / (b.publicHall ? 16.92 : 12.114))),
  )
  for (let j = 1; j < count; j++) {
    const x = a + Math.round((bays * j) / count) * bay
    const heavy = (j % 2 === 1 && ice) || b.publicHall
    const w = heavy ? 1.438 : 0.516,
      d = depth * (heavy ? 0.061 : 0.163)
    strut(o, x, sill, high, w, d, heavy ? rock : edge)
    if (fine && sill < 39 && front)
      strut(o, x + 0.134 * w, sill + 0.041, high - 0.066, 0.127, d - 0.082, p.frame, 0, d + 0.052)
  }
  const belts = !fine && sill > 103 ? 3 : 5
  const stride = Math.max(b.publicHall ? 3 : 5, Math.ceil(rows / belts))
  const leased = front && allocated(site.g, b.lo, b.m[6])
  const gallery =
    ((front && !leased) || (back && (b.garden || site.masses.length < 12))) && rows > 1 && width > 8.65
      ? Math.min(rows - 1, Math.max(1, Math.round(rows * (front ? 0.358 : 0.685))))
      : 0
  for (let j = stride; j < rows; j += stride) if (j !== gallery) balcony(o, sill + j * pitch, false)
  if (gallery) balcony(o, sill + gallery * pitch, true)

  if (front && !leased && width > 9.73 && high - sill > 4.86) frontage(o)
  if (b.work && !lagoon(f) && sill - f.lo > 3.917) {
    const n = Math.max(1, Math.min(5, Math.floor(width / 11.84)))
    const bottom = f.lo + (sill - f.lo) * 0.218
    for (let i = 0; i < n; i++) {
      const l = a + ((i + 0.109) * width) / n,
        r = a + ((i + 0.86) * width) / n
      g.sheet(front ? tile.vent : tile.rib, 0x9a917f, quad(l, r, bottom, sill - 0.833, -0.098), normal)
      g.g.beam(
        p.frame,
        point(l - 0.127, sill - 0.822, -0.074),
        point(r + 0.148, sill - 0.822, -0.074),
        0.375,
        0.459,
      )
    }
  }
  if (!fine || sill > 38) return
  for (const x of [a + 0.174, c - 0.148])
    strut(o, x, sill + 0.056, high - 0.047, 0.129, depth - 0.167, p.frame)
  const sillMetal = metal.satin()
  g.g.beam(sillMetal, point(a, sill + 0.083, 0.366), point(c, sill + 0.083, 0.366), 0.194, 0.289)
  for (let k = 1; k < rows && sill + pitch * k < 43; k++) {
    if (k % stride === 0 || k === gallery) continue
    const y = sill + pitch * k
    g.g.beam(
      p.rib,
      point(a - o.flare - 0.064, y, 0.376),
      point(c + o.flare + 0.064, y, 0.376),
      0.266,
      0.814,
    )
    if (!front || !b.garden) continue
    g.g.face(quad(a + 0.253, c - 0.239, y + 0.102, y + 0.987, 0.559), p.glass, normal)
    g.g.beam(
      p.frame,
      point(a + 0.161, y + 0.979, 0.576),
      point(c - 0.148, y + 0.979, 0.576),
      0.097,
      0.161,
    )
    const n = Math.ceil(width / 3.847)
    for (let j = 0; j <= n; j++) {
      const x = a + 0.266 + ((width - 0.531) * j) / n
      g.g.beam(sillMetal, point(x, y + 0.065, 0.57), point(x, y + 1.019, 0.57), 0.094, 0.127)
    }
  }
}

// Retain the deep jambs along a light well. Skip external galleries
// wherever the adjoining wall would leave less than a service lane.
function sheltered(f: Wall) {
  // The rear service bay of Bastion keeps a clear hoist from the 339 m deck.
  if (f.back && f.site.index === 14 && f.lo === 339) return true
  if (f.front || f.back || f.cut) return false
  const [x, y, z] = f.point(0.25 * (f.l + f.r + f.span), 0.5 * (f.head + f.lo), -7.321)
  for (const other of f.site.masses) {
    if (other === f.b.m || y < other[1] || y > other[2]) continue
    const [a, c, d, e] = bounds(other, y, other[2])
    if (x > a && x < c && z > d && z < e) return true
  }
  return false
}

export function elevation(f: Wall) {
  if (f.shoulder) {
    const { site, b, shoulder } = f
    const shield = site.copper && Math.abs(shoulder[0][0] - shoulder[1][0]) < 0.000001
    const skin = shield ? site.style.rail : b.shaft ? site.p.frame : materials(f).wall
    site.g.g.face(f.skin, skin, f.normal, shoulder)
    return
  }
  if (
    f.cut &&
    !f.b.shaft &&
    f.span > 4.35 &&
    f.normal[2] * f.b.hand > 0 &&
    f.head - f.lo > (f.b.crown ? 17 : 58)
  ) {
    return staircase(f, f.span, f.l, f.r, f.lo, f.head)
  }
  if (f.cut && f.site.lod) return serviceChase(f)
  if (workwall(f)) return
  const opening = surround(f)
  if (
    !opening ||
    sheltered(f) ||
    (!f.front && !f.back && f.site.masses.length >= 12 && f.lo > 128)
  )
    return
  if (f.site.index === 2 && f.site.lod && (f.b.use === 'market' || f.b.use === 'civic'))
    horizonLoom(opening)
  if (f.b.shaft) shaft(opening)
  else fabrication(opening)
}
