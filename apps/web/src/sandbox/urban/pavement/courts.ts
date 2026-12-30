import { crewSills } from '../../citykit/access/crewSills'
import { thresholdsAt } from '../../citykit/access/thresholds'
import { sweptWalks } from '../../citykit/access/frostWalks'
import { rainRun, type Outlet } from '../../citykit/kerbs/rainRun'
import { apronJoints, kerb } from '../../citykit/kerbs/kerb'
import { octagon } from '../../frontage/inlay'
import { Lines as Inlay, heatedCells } from './lines'
import { finish } from '../../frontage/stock'
import type { Works } from '../../port/kit'
import { way, across, hands, mix, type Paint, boundary, palette } from './surface'
import { divider, promenade, rail } from '../../citykit/mobility/passage'
import { roads } from './road'
import { type Footprint, setback } from './survey'
import { course, lay } from './finish'
import { service } from './utilities'
import type { PortTheme } from '../../berths/reserve'

// A foundation is shaded by its own building. Splitting at both edges of
// the shaded band prevents a dark wash from spreading across an open court.
function foundations(d: Inlay, p: Paint, lots: Footprint[], tint: number) {
  for (const { x, z, u, v } of lots) {
    d.cut(octagon(x, z, u + 4.7, v + 4.7, 4.4), tint, finish.nonslip)
    d.cut(octagon(x, z, u + 0.06, v + 0.06, 1.38), p.shade, finish.plate)
  }
}

function thresholds(d: Inlay, p: Paint, lots: Footprint[], street: number, cross: number, use: number) {
  const industrial = use === 3
  const width = industrial ? 4.61 : 3.16
  for (const { x, z, u, v, paths } of lots) {
    if (paths) continue
    const sill = z - v,
      flank = x - u
    // Serve the inward-facing bank first. Never send a path through a
    // second building to reach a deeper tenant.
    if (Math.abs(sill - street) < 0.36) {
      const apron = Math.min(4.3, street - way - 0.32)
      const apronLow = street - apron
      d.cut(
        [
          [x - width - 0.83, apronLow],
          [x + width + 0.83, apronLow],
          [x + width, street],
          [x - width, street],
        ],
        p.walk,
        finish.nonslip,
      )
      d.stroke(
        [x - width + 0.18, street - 0.32],
        [x + width - 0.18, street - 0.32],
        0.21,
        p.seam,
        finish.drainage,
      )
      d.stroke(
        [x - 1.26, street - 0.32],
        [x + 1.26, street - 0.32],
        0.104,
        industrial ? p.caution : p.lamp,
        finish.guide,
      )
      if (industrial) {
        for (const a of hands)
          d.stroke(
            [x + a * (width - 0.29), apronLow + 0.32],
            [x + a * (width - 0.29), street - 0.72],
            0.17,
            p.trim,
          )
      }
    } else if (Math.abs(flank - cross) < 0.36) {
      const path = use === 1 ? 3.79 : 2.73
      d.cut(
        [
          [across + 0.55, z - path - 0.86],
          [cross, z - path],
          [cross, z + path],
          [across + 0.55, z + path + 0.86],
        ],
        p.walk,
        finish.nonslip,
      )
      d.stroke(
        [cross - 0.62, z - path + 0.18],
        [cross - 0.62, z + path - 0.18],
        0.41,
        p.seam,
        finish.drainage,
      )
      d.stroke([cross - 0.62, z - 1.08], [cross - 0.62, z + 1.08], 0.133, p.lamp, finish.guide)
    }
  }
}

function court(
  g: Works,
  p: Paint,
  u: number,
  v: number,
  dx: number,
  dz: number,
  lots: readonly Footprint[],
  street: number,
  cross: number,
  link: number,
  use: number,
  phase: number,
  theme: PortTheme,
  seed: number,
  banks?: Outlet[],
) {
  const cutX = u / 28,
    cutZ = v / 17
  const leases: Footprint[] = []
  for (const l of lots)
    if (dx * l.x > 0 && dz * l.z > 0) leases.push({ ...l, x: dx * l.x, z: dz * l.z })
  const dye = p.dye[use]
  const tint = mix(p.paver, dye, phase ? 0.28 : 0.53)
  const d = new Inlay(
    [
      [across, way],
      [u, way],
      [u, v - cutZ],
      [u - cutX, v],
      [across, v],
    ],
    tint,
  )
  foundations(d, p, leases, tint)

  // The landside walk is a public right of way. Two widths of stone
  // mark the sheltered strip below the shops and the clear travel side.
  const step = Math.min(2.82, (street - way) * 0.31)
  const end = link === 2 ? u - 14.36 : u - (link ? 13.4 : 3.2)
  d.cut(
    [
      [across, way],
      [u, way],
      [u, street],
      [across, street],
    ],
    p.walk,
    finish.nonslip,
  )
  d.cut(
    [
      [across, street],
      [cross, street],
      [cross, v],
      [across, v],
    ],
    p.paver,
    finish.nonslip,
  )
  d.stroke(
    [cross, street - step * 0.5],
    [u - 1.43, street - step * 0.5],
    step,
    mix(p.paver, dye, 0.68),
    finish.nonslip,
  )
  d.stroke([across + 0.33, street], [across + 0.33, v - 2], 0.29, p.seam, finish.drainage)
  d.stroke([cross + 0.2, way + 0.48], [end, way + 0.48], 0.51, dye, finish.nonslip)
  // The backs of the perimeter houses open onto a continuous return.
  // Its gutter is set back from the physical parapet and handrail.
  const rear = v - 3.17
  const north = u - 3.17
  const mitre = Math.max(7.4, Math.hypot(cutX, cutZ) * 0.81)
  if (north - mitre > cross && rear - mitre > street) {
    const lane = mix(p.paver, p.walk, 0.48)
    for (const [k, width, color] of [
      [0, 3.87, lane],
      [1.73, 0.22, p.seam],
    ]) {
      const a = north + k,
        b = rear + k
      const h = width * 0.5,
        offset = h * (Math.SQRT2 - 1)
      const material = k ? finish.drainage : finish.nonslip
      const t = b - mitre,
        r = a - mitre
      // The mitre joint follows the angle bisector, so the two
      // outside edges meet exactly instead of leaving a notch.
      d.cut(
        [
          [a - h, street],
          [a + h, street],
          [a + h, t + offset],
          [a - h, t - offset],
        ],
        color,
        material,
      )
      d.cut(
        [
          [a - h, t - offset],
          [a + h, t + offset],
          [r + offset, b + h],
          [r - offset, b - h],
        ],
        color,
        material,
      )
      d.cut(
        [
          [r + offset, b + h],
          [cross, b + h],
          [cross, b - h],
          [r - offset, b - h],
        ],
        color,
        material,
      )
    }
  }
  apronJoints(d, p, street, end, phase)
  thresholds(d, p, leases, street, cross, use)
  service(d, p, theme, dx * dz < 0, street, phase === 1)
  if (link === 2) {
    // The two protected sidewalks meet the ward at the same height.
    // Carry the guide strip straight through the bearing, with a stop
    // tile and warning shoulder on the approach to the crash beam.
    const start = u - 14.36
    d.cut([[start, way], [u, way], [u, rail], [start, rail]], p.walk, finish.nonslip)
    d.cut([[start, way], [u, way], [u, divider], [start, divider]], p.seam, finish.drainage)
    d.cut([[u - 5.85, divider], [u, divider], [u, promenade], [u - 5.25, promenade]],
      p.shade, finish.nonslip)
    for (let j = 0; j < 3; j++) {
      const x = u - 4.93 + 1.32 * j
      d.cut([[x, divider], [x + .282, divider], [x + .882, promenade], [x + .6, promenade]], p.caution, course.stud)
    }
    d.stroke([start, 7.299], [u, 7.299], .232, mix(p.trim, p.caution, .45), course.stud)
    d.stroke([start - .145, 7.299], [start + .318, 7.299], .52, p.trim, course.stud)
    d.stroke([start, 8.766], [u, 8.766], .183, p.seam, finish.drainage)
  }
  if (theme === 'ice') crewSills(d, p, lots, dx, dz)
  const openings = thresholdsAt(d, p, lots, dx, dz, g)
  const start = g.g.pos.length / 3
  const bank = banks && ((x: number) =>
    rainRun(g, d, p, lots, banks, dx, dz, x, street, seed))
  kerb(g, d, p, dx, dz, u, link, phase, openings, street, seed, bank)
  const last = g.g.pos.length / 3
  if (theme === 'ice' && last > start) {
    // The de-icing cable wraps the entire 129 mm casting. Both steep
    // returns are outside the horizontal floor selector and would leave
    // a white line on the lip viewed from a vehicle or a doorway.
    const previous = g.chartStock
    g.chartStock = (positions, faces) => {
      previous?.(positions, faces)
      for (let i = start * 4; i < last * 4; i += 4)
        if (faces[i] === 0 && faces[i + 1] === 0) faces[i] = -1
    }
  }
  const draw = () => lay(g, d, dx, dz, leases, u, v, p)
  if (theme !== 'ice') return draw()
  const { warm, rest } = heatedCells(d, sweptWalks(lots, dx, dz, u, v, street, cross))
  d.cells = warm
  g.heatedFloor(draw)
  d.cells = rest
  draw()
}

function plaza(g: Works, p: Paint, u: number, v: number, lots: readonly Footprint[]) {
  const d = new Inlay(boundary(u, v), p.paver)
  foundations(d, p, [...lots], p.paver)

  function circuit(inner: number, outer: number, color: number, kind: number) {
    const a = boundary(u - outer, v - outer),
      b = boundary(u - inner, v - inner)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      d.cut([a[i], a[j], b[j], b[i]], color, kind)
    }
  }
  circuit(6.14, 1.27, p.walk, finish.nonslip)
  circuit(1.64, 1.28, p.seam, finish.drainage)
  circuit(4.12, 3.88, p.dye[1], finish.nonslip)
  // A wider forecourt faces the signed entrance. The two narrower
  // returns connect to the service side of the civic transfer deck.
  const anchor = lots[0]
  if (anchor) {
    const front = anchor.z + anchor.v
    if (front < v - 6.21) {
      d.cut(
        [
          [-9, v - 6.14],
          [-11.5, front],
          [11.5, front],
          [9, v - 6.14],
        ],
        p.walk,
        finish.nonslip,
      )
      for (const s of hands) {
        d.stroke([s * 8.11, v - 6.14], [s * 10, front], 0.65, p.dye[1], finish.nonslip)
        const edge = s * (u - 6.14)
        if (Math.abs(edge) > anchor.u + 1)
          d.stroke([edge, 0], [anchor.x + s * anchor.u, 0], 6.8, p.walk, finish.nonslip)
      }
      d.stroke([-8, front + 1.24], [8, front + 1.24], 0.37, p.seam, finish.drainage)
      d.stroke([-3.62, front + 1.24], [3.62, front + 1.24], 0.144, p.lamp, finish.guide)
    }
  }
  for (const s of hands) {
    const z = s * (v - 4)
    for (let i = -1; i <= 1; i++) {
      const q = i * u * 0.54
      d.stroke([q - 2.12, z], [q + 2.12, z], 0.146, p.lamp, finish.guide)
    }
  }
  // A single ground contact field under the civic anchor.
  lay(g, d, 1, 1, lots, u, v, p)
}

export function paving(
  g: Works,
  theme: PortTheme,
  u: number,
  v: number,
  mask: number,
  civic: boolean,
  use = 1,
  lots: readonly Footprint[] = [],
  seed = 0,
) {
  const p = palette(theme)
  if (civic) return plaza(g, p, u, v, lots)
  const { street, cross } = setback(lots)
  // A broad Alpine frontage can discharge directly into the street
  // collector. Wait for its actual casting after all drive cuts have
  // been made. Other road drawings retain their normal submission order.
  const banks: Outlet[] | undefined = theme === 'alpine' && street >= 11 &&
    lots.some(h => h.u >= 26 && h.v >= 15 && h.paths?.length) ? [] : undefined
  if (!banks) roads(g, p, u, v, mask, !!(seed & 2), street)
  for (const hand of hands) {
    const link = (mask >> (hand < 0 ? 2 : 0)) & 3
    for (const side of hands)
      court(
        g,
        p,
        u,
        v,
        hand,
        side,
        lots,
        street,
        cross,
        link,
        use,
        !!(seed & 8) === hand * side > 0 ? 1 : 0,
        theme,
        seed,
        banks,
      )
  }
  if (banks) roads(g, p, u, v, mask, !!(seed & 2), street, banks)
}
