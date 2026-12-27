import { formedChannel } from '../../citykit/stackskin/pressing'
import { bays, type Apartments } from '../../citykit/stackskin/rooms'
import { tile, type Works } from '../../port/kit'
import type { Coating, V } from '../../vessel/geometry'
import type { Opening } from './elevation'
import { shelf } from './gallery'
import { windows } from './windows'

// Work from the utility core towards the end walls. A pair of smaller
// bedrooms shares a wet wall, while a common room faces out over the walk.
// Keep the bearing lines through every floor, even across a transfer hall.
function layOut(o: Opening) {
  const { f, a, c } = o
  const { b, front, back, site } = f
  const { ice, copper, style, masses } = site
  const span = c - a
  const module = ice ? 14.43 : copper ? 16.31 : 12.17
  const count = Math.max(1, Math.min(5,
    Math.round(span / (module * (style.walk ? .898 : style.hoist ? 1.127 : 1)))))
  const axis = front || back ? 3 : 5
  const end = front || back ? 4 : 6
  const centre = b.m[axis] + b.m[end]
  let offset = 0, nearest = Infinity
  for (const m of masses) {
    if (m[0] !== 'shaft' || m[1] >= b.top || m[2] <= b.lo) continue
    const distance = m[axis] + m[end] - centre
    if (Math.abs(distance) < nearest) {
      offset = distance * (f.right[0] || f.right[2])
      nearest = Math.abs(distance)
    }
  }
  const left = offset ? offset < 0 : o.align
  const bank = count === 1 ? 0 : count > 3 && (ice || style.court) ? 2 : 1
  const riser = left ? bank : count - bank
  const fraction = ice ? .435 : copper ? .506 : .582
  const light = span * (fraction + (style.court ? .044 : style.hoist ? -.033 : 0))
  const gaps: number[] = [], rooms: number[] = []
  let masonry = 0, glass = 0
  for (let i = 0; i <= count; ++i) {
    const weight = i === riser ? (ice ? 1.78 : copper ? 1.32 : 1.46)
      : i === 0 || i === count ? .58 : (Math.abs(riser - i) & 1) ? .68 : 1
    masonry += weight
    gaps.push(weight)
    if (i === count) break
    const row = left ? i : count - i - 1
    const common = row === bank
    const room = common ? (ice ? 1.29 : copper ? 1.57 : 1.46)
      : ice ? 1 : row % 2 ? 1.067 : .866
    rooms.push(room)
    glass += room
  }
  let x = 0
  const clear: Apartments['clear'] = []
  for (let i = 0; i < count; ++i) {
    const start = x + gaps[i] * (span - light) / masonry
    x = start + rooms[i] * light / glass
    clear.push([start, x])
  }
  const l = riser ? clear[riser - 1][1] : 0
  const r = riser < count ? clear[riser][0] : span
  const common = left ? bank : count - bank - 1
  return { clear, riser, left, common, l: a + l, r: a + r }
}
type Layout = ReturnType<typeof layOut>

// A shouldered slab with a folded nose. Stop the back of the shelf just
// through the bearing plate, leaving the end returns inside their jambs.
function ledge(o: Opening, l: number, r: number, y: number, h: number, z: number, coat: Coating) {
  const { p, eaves } = o.f.site
  const seat = o.depth + .037
  const edge = Math.min(.148, h * .273, (seat - z) * .32)
  shelf(o, l, r, [
    [y + h, seat], [y + h, z + edge], [y + h - edge, z],
    [y + edge, z], [y, z + edge], [y, seat],
  ], [p.rib, p.flank, coat, p.frame, eaves])
}

// The cabinet sits on the jacket, with returned sides rather than a
// freestanding grille. Keep this fitting off the ends of short courses.
function hatch(o: Opening, x: number, y: number, w: number, h: number, z: number) {
  const { site, normal, right, quad, point } = o.f
  const { g, p, ice, copper, fine } = site
  const face = (d: number) => quad(x - w / 2, x + w / 2, y - h / 2, y + h / 2, d)
  const front = face(z - .137), back = face(z + .023)
  const edges: V[] = [[0, 1, 0], right, [0, -1, 0], [-right[0], 0, -right[2]]]
  for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4
    g.g.face([front[j], front[k], back[k], back[j]], j ? p.dark : p.flank, edges[j])
  }
  g.sheet(ice ? tile.equipment : copper ? tile.vent : tile.rib,
    ice ? 0x647380 : copper ? 0x644a40 : 0x576361, front, normal)
  if (fine) {
    const y0 = y + h * .5 + .035
    g.g.beam(p.frame, point(x - w * .552, y0, z - .084),
      point(x + w * .552, y0, z - .084), .146, .234)
  }
}

function chase(o: Opening, plan: Layout, low: number, top: number, outer: boolean) {
  const { f, depth } = o
  const { site, point } = f
  const { g, p, ice, copper, fine, eaves, chalk, cheek } = site
  const t = g.g
  const bay = plan.r - plan.l
  const x = (plan.l + plan.r) * .5
  const width = Math.min(bay * .743, ice ? 4.327 : copper ? 2.413 : 1.407)
  const z = Math.max(.22, depth * (ice ? .193 : copper ? .274 : .35))
  const y = low + .145, h = top - .163
  formedChannel(t, f, x, y, h, width, z, depth + .031, 0,
    ice ? chalk : copper ? p.flank : cheek, eaves, true)
  if (h - y < 6.1 || width < .862 || !outer) return
  const side = plan.left ? -1 : 1
  if (ice) {
    // A sealed heat riser. Its service hatches can only be reached from
    // the warm end of the stair, next to the upper transfer.
    const h0 = h - Math.min(3.746, (h - y) * .44)
    hatch(o, x, h0, width * .633, 2.416, z)
    const a = x - side * width * .323
    t.beam(p.trim, point(a, h0 - 1.462, z - .089),
      point(a + side * width * .438, h0 - 1.462, z - .089), .184, .228)
    return
  }
  if (copper) {
    // A shaded intake on the low-pressure face. The deep blade between
    // the filter and the sun cuts a sharp edge into the masonry.
    hatch(o, x, y + 2.493, width * .678, 3.082, z)
    const end = x + side * width * .415
    formedChannel(t, f, end, y + .182, h - .214, width * .154, .074, z + .089,
      0, site.accent, p.frame, true)
    return
  }
  // Two rain leaders disappear into the zinc box at the bottom. Both
  // lips are borne on the same pier as the sheltered external walk.
  const radius = Math.min(.134, width * .107)
  for (const s of [-1, 1]) {
    const axis = x + s * width * .235
    t.beam(p.flank, point(axis, y + 1.097, z - radius * .82),
      point(axis, h - .209, z - radius * .82), radius * 2, radius * 2)
  }
  hatch(o, x, y + .662, width * .72, .964, z)
  if (fine) for (let level = y + 3.93; level < h - .47; level += 8.179)
    t.beam(p.frame, point(x - width * .374, level, z - radius),
      point(x + width * .374, level, z - radius), .174, radius * 2.38)
}

// A shelf serves a specific group of rooms and terminates in opaque
// masonry. The atrium side of the core is always left open to the sky.
function landing(o: Opening, plan: Layout, y: number, station: number) {
  const { site, point, setback, front, back } = o.f
  const { g, p, copper, ice, fine, style } = site
  const t = g.g
  const count = plan.clear.length
  const start = station % 2 && count > 1 ? (plan.left ? 0 : count - 1) : plan.common
  const side = start < plan.riser ? -1 : 1
  const end = copper && start === plan.common ? side < 0 ? 0 : count - 1 : start
  const l = o.a + plan.clear[Math.min(start, end)][0] - .191
  const r = o.a + plan.clear[Math.max(start, end)][1] + .191
  const reach = front || back ? Math.min(setback - .352, copper ? 2.24 : ice ? .764 : 1.562) : -.24
  const z = -reach
  if (ice) {
    // A pressure jacket with a dark joint under the warm lip. The heat
    // strip is set back behind a steel guard at the stair end only.
    ledge(o, l, r, y - .587, 1.404, z + .157, p.frame)
    ledge(o, l + .23, r - .23, y + .423, .718, z, site.chalk)
    const a = side < 0 ? r - .42 : l + .42
    const b = a + side * Math.min(2.715, (r - l) * .46)
    t.beam(style.lamp, point(a, y + .21, z + .121),
      point(b, y + .21, z + .121), .124, .138)
    if (fine) for (const u of [l + .173, r - .173])
      t.beam(p.flank, point(u, y - .55, z + .171),
        point(u, y + .968, z + .171), .177, .177)
  } else if (copper) {
    // Ceramic blades with a ventilated air gap. Keep the bright lower
    // return short so light still reaches the deep-set bedroom opposite.
    ledge(o, l, r, y + .428, .528, z, p.flank)
    ledge(o, l + .112, r - .112, y - .496, .318, z + .467, site.cheek)
    if (fine) {
      const n = Math.max(1, Math.ceil((r - l) / 6.42))
      for (let j = 0; j <= n; ++j) {
        const x = l + .219 + (r - l - .438) * j / n
        formedChannel(t, o.f, x, y - .216, y + .49, .177, z + .611, o.depth + .057,
          0, p.rib, site.eaves, true)
      }
    }
  } else {
    // Walkway and dark balustrade. A square sill above the deep shadow
    // line catches the skylight even in front of an unlit apartment.
    ledge(o, l, r, y - .582, .763, z, site.rock)
    const d = z + .312
    t.face(o.f.quad(l + .091, r - .091, y + .154, y + 1.181, d), p.glass, o.f.normal)
    t.beam(site.accent, point(l + .037, y + 1.197, d),
      point(r - .037, y + 1.197, d), .146, .18)
    if (fine) {
      const n = Math.max(1, Math.ceil((r - l) / 3.95))
      for (let j = 0; j <= n; ++j) {
        const x = l + .15 + (r - l - .30) * j / n
        t.beam(p.frame, point(x, y + .141, d), point(x, y + 1.172, d), .126)
      }
    }
  }
}

export function apartments(o: Opening, accessible: boolean): void {
  const { f, sill, high, depth, a, c, pitch, rows, align } = o
  const { site, point, normal, quad, front, back } = f
  const { g, lod, ice, copper, style, theme, index, facade } = site
  const plan = layOut(o)
  const repeat = ice ? (style.walk ? 4 : 6) : copper ? (front ? 4 : 7) : style.court ? 8 : 6
  const view: Works = Object.create(g)
  // A transfer has its own glass, apron and ceiling. Intercept only an
  // actual apartment run, so the riser stops at each common landing.
  view.sheet = (id, tint, p, n, row) => {
    if (id !== tile.windows || row !== undefined) return g.sheet(id, tint, p, n, row)
    const low = p[3][1], top = p[0][1]
    const floors = Math.round((top - low) / pitch)
    const groups = Math.min(4, Math.max(1, Math.round(floors / repeat)))
    const seams: number[] = []
    for (let j = 1; j < groups; j++) seams.push(Math.round(j * floors / groups) * pitch)
    const schedule: Apartments = { clear: plan.clear, riser: plan.riser, seams }
    if (!lod) {
      // The far drawing has no depth. Merge the first and last strip
      // into the bearing floor and cornice. In the absence of a transfer,
      // extend the outer piers to the corners too. Keep every clear width.
      schedule.backing = [low === sill ? f.lo - low : 0, (top === high ? f.head : top) - low]
      if (low === sill && top === high) {
        schedule.clear = plan.clear.map(([l, r]) => [l + a, r + a])
        p = quad(0, f.span, low, top)
      } else if (low === sill) {
        g.g.face(quad(0, a, f.lo, f.head), site.rock, normal)
        g.g.face(quad(c, f.span, f.lo, f.head), site.rock, normal)
      }
    }
    bays(g, theme, lod, index, 'flats', id, tint, p, n, facade, schedule)
    if (!lod) return
    const outer = accessible && (front || back)
    chase(o, plan, low, top, outer)
    if (!accessible) return
    for (let j = 0; j < seams.length; ++j) landing(o, plan, low + seams[j], j)
    if (outer && (front || copper) && top === high) {
      // Crown the largest room on the inhabited side of the core.
      const [l, r] = plan.clear[plan.common]
      const z = -Math.min(f.setback - .327, copper ? 1.837 : ice ? .336 : .954)
      ledge(o, a + l - .104, a + r + .104, top - .413, .363, z, style.rail)
    }
  }
  windows({ site: { ...site, g: view }, point, normal, quad }, tile.windows,
    a, c, sill, high, depth, rows, align, false, false)
}
