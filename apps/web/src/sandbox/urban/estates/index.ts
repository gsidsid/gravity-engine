import type { BankingHouse } from '../../citykit/branches/survey'
import { flank } from '../flanks'
import { rearLane } from './rear'
import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { type V, Y } from '../../vessel/geometry'
import { frontage, housing, shopfront } from './front'
import type { Wing } from './sections'
import { type Drawing, drawing, corner, down, roofline } from './drawing'
import { course, returnWall } from '../../citykit/fabric/boundary'
import { crownStep } from '../../citykit/fabric/cap'
import { estatePier } from '../../citykit/fitout/supportsEstate.ts'
import { weatherEdge } from '../../citykit/fitout/soffitEstate.ts'
import { roofSigns } from '../../citykit/fitout/skylineRise'
import { elevation } from './elevation'
import { liftReturn } from './lift-return'
import { roof, coping, court } from './terraces'

// Where the inhabited storeys bridge two independent vertical structures,
// carry the underside on real transverse beams and splayed knees.
function lintel(site: Drawing, wing: Wing) {
  const { g, p, wings, concrete } = site
  const [l, r, b, f, y] = wing
  const half = (r - l) / 2,
    mid = (r + l) / 2
  if (half < 12) return
  const bearings = wings.filter(
    ([a, d, u, v, low, high]) => low + 4 < y && high >= y && a < r && d > l && u < f && v > b,
  )
  if (!bearings.length) return
  for (const s of [-1, 1]) {
    const z = (b + f) / 2 + s * (f - b) * 0.282
    const supports = bearings.filter(([, , a, d]) => a < z && d > z)
    if (!supports.length) continue
    const x = Math.min(...supports.map((w) => w[0])),
      end = Math.max(...supports.map((w) => w[1]))
    if (end - x > 1.613 * half && supports.length === 1) continue
    const a = mid - 0.766 * half,
      d = mid + 0.766 * half
    g.g.beam(p.frame, [a, y - 0.404, z], [d, y - 0.404, z], 1.43, 1.82)
    for (const q of supports) {
      if (q[0] > a + 4.5)
        g.g.beam(
          concrete,
          [q[0] + 2.38, y - 5.036, z],
          [Math.max(a, q[0] - 6), y - 0.492, z],
          1.227,
          1.312,
        )
      if (q[1] < d - 4.5)
        g.g.beam(
          concrete,
          [q[1] - 2.38, y - 5.036, z],
          [Math.min(d, q[1] + 6), y - 0.492, z],
          1.243,
          1.461,
        )
    }
  }
}

function volume(site: Drawing, wing: Wing) {
  const { g, lod, soffit } = site
  const lo = wing[4]
  const line = course(wing, corner(wing, lod), lod)
  const lip = coping(site, wing)
  const top = roofline(site, wing).y + lip - crownStep(lip)
  for (let i = 0; i < line.length; i++) {
    const a = line[i], b = line[(i + 1) % line.length]
    const dx = Math.abs(b.point[0]-a.point[0]), dz = Math.abs(b.point[1]-a.point[1])
    const diagonal = dx > 0 && dz > 0 ? Math.hypot(dx, dz) : 0
    if (lod && wing[6] === 'lift' && top - lo > 32 && !a.rolled && diagonal >= 0.75 && diagonal <= 2.05) {
      liftReturn(site, a.point, b.point, lo, top)
    } else if (a.rolled || (diagonal && diagonal <= 2.05)) {
      returnWall(site, wing, a, b, top)
    } else elevation(site, wing, a.point, b.point, top)
  }
  if (lo > 6) {
    g.g.face(
      line.map(({point: [x, z]}): V => [x, lo, z]),
      soffit,
      down,
    )
    if (lod) lintel(site, wing)
  }
}

function lobby(site: Drawing, branch?: BankingHouse) {
  const { g, lease, p, lod, concrete, deck, near } = site
  const u = site.u - 0.6,
    v = site.v - 2.85
  const t = g.g,
    rear = -site.v + 0.514
  const wall = (a: number, b: number, z: number, id: number, sill = 0) => {
    const face: V[] = [
      [a, 6, z],
      [b, 6, z],
      [b, sill, z],
      [a, sill, z],
    ]
    const n: V = [0, 0, Math.sign(b - a)]
    if (id) g.sheet(id, 0xffffff, face, n)
    else t.face(face, p.frame, n)
  }
  wall(u, -u, rear, lease.use === 1 ? tile.glazing : lease.use === 3 ? tile.rib : 0, lod ? 4.724 : 0)
  if (lod) rearLane(g, site.theme, lod, lease.name, u, rear, 4.724)
  const top = lod ? v + 2.105 : v
  t.face(
    [
      [-u, 6, top],
      [u, 6, top],
      [u, 6, rear],
      [-u, 6, rear],
    ],
    deck,
    Y,
  )
  // Keep room for the street windows and shops before issuing the two
  // flanks. The full lease survey costs about 350 triangles per metre
  // of perimeter here. Decide once for the mesh, never during a frame.
  const perimeter = 4 * (site.u + site.v)
  const flankLevel = near && t.idx.length / 3 + 350 * perimeter <= 87_000 ? 2 : 1
  for (const s of [-1, 1]) {
    if (!lod) {
      const x = u * s
      t.face(
        [
          [x, 0, v],
          [x, 0, rear],
          [x, 6, rear],
          [x, 6, v],
        ],
        p.frame,
        [s, 0, 0],
      )
      continue
    }
    flank(g, site.theme, flankLevel, lease.name, s, u, rear, v, 6)
    estatePier(site, s * (u - 2.1), v + 0.6, s)
  }
  if (lease.use === 0) housing(g, site.theme, site.index, lod)
  else if (near) frontage(g, site.theme, site.index, branch)
  else if (lod) shopfront(g, site.theme, site.index, branch)
  else wall(-u, u, v, lease.use === 3 ? tile.shutter : tile.glazing)
  if (!lod) return
  weatherEdge(site, u, v)
  court(site, u, top, rear)
  t.box(concrete, [0, 4.927, rear - 0.124], [2 * u - 0.14, 0.667, 0.628])
}

export function estate(g: Works, theme: PortTheme, index: number, lod: number, branch?: BankingHouse) {
  const site = drawing(g, theme, index, lod)
  // Large leases contain several separately equipped wings. Retain the
  // approach shell above the shops on these sites, keeping detailed
  // entrances and shop interiors on the street. Both shells use exactly
  // the same wing outlines, windows, roof heights and occupied terraces.
  const shell = site.near && (site.u >= 36 || site.height >= 48)
    ? { ...site, lod: 1, near: false } : site
  // Establish identical room IDs before the variable roof and street glazing.
  for (const wing of site.wings) volume(shell, wing)
  for (const wing of site.wings) roof(shell, wing, lod)
  lobby(site, branch)
  if(lod)roofSigns(site)
}
