import { tile } from '../../port/kit'
import { type V, type Coating, Y, add, mul, sub, unit, cross } from '../../vessel/geometry'
import { daylight } from './daylight'
import { down, type Site } from './frame'

type Plan = [west: number, east: number, north: number, south: number]
type Course = [top: number, stock: Coating, front?: number, rear?: number, ends?: number]
type Run = [V, V, V, V]

// Every window, exhaust bank and protective screen occupies an actual cut
// between weather piers. The whole casing fits behind the survey line.
// The roll shop and the customs station have different bay spacing.
function infill(
  b: Site,
  a: V,
  c: V,
  base: number,
  head: number,
  wall: Coating,
  skin: number,
  spacing: number,
) {
  const { p, t, g, mid, fine, ice, dry } = b
  const e = unit(sub(c, a))
  const n = cross(e, Y)
  const length = Math.hypot(...sub(c, a))
  const height = head - base
  const at = (x: number, y: number, z: number): V => add(add(a, mul(e, x)), add([0, y, 0], mul(n, -z)))
  const plate = (l: number, r: number, y: number, h: number, d: number): Run =>
    [at(l, h, d), at(r, h, d), at(r, y, d), at(l, y, d)]
  const air = skin === tile.vent || skin === tile.grating
  const tint = air ? (dry ? 0xb09474 : 0xadb9ba) : ice ? 0xede6d5 : 0xd4d9d7
  const cells = Math.max(1, Math.round(length / spacing))
  const pitch = length / cells
  if (!mid) {
    // Keep the cadence of the solid piers at approach distance.
    for (let j = 0; j < cells; j++) {
      const start = j * pitch
      const end = start + pitch
      const post = pitch * (ice ? 0.138 : 0.083)
      t.face(plate(start, start + post, base, head, 0), wall, n)
      g.sheet(skin, tint, plate(start + post, end - post, base, head, 0), n)
      t.face(plate(end - post, end, base, head, 0), wall, n)
    }
    return
  }
  const inset = Math.min(0.47, height * 0.12)
  const post = Math.min(ice ? 1.54 : 1.09, pitch * 0.19)
  const depth = ice ? 0.71 : dry ? 1.69 : 1.183
  const facing = [down, mul(e, -1), Y, e]
  const surround = (outer: Run, inner: Run, stock: Coating, bevel: boolean) => {
    for (let v = 0; v < 4; v++) {
      const q = (v + 1) & 3
      t.face([outer[v], outer[q], inner[q], inner[v]], stock, bevel ? n : facing[v])
    }
  }
  for (let i = 0; i < cells; i++) {
    const start = i * pitch, end = start + pitch
    const l = start + post, r = end - post
    const y = base + inset, h = head - inset
    const outer = plate(l, r, y, h, 0)
    surround(plate(start, end, base, head, 0), outer, wall, true)
    const cut = fine ? Math.min(0.163, height * 0.034) : 0
    const back = plate(l + cut, r - cut, y + cut, h - cut, depth)
    if (fine) {
      const lip = plate(l + cut, r - cut, y + cut, h - cut, cut)
      surround(outer, lip, ice ? p.shell : b.zinc, true)
      surround(lip, back, p.dark, false)
    } else surround(outer, back, p.dark, false)
    g.sheet(skin, tint, back, n)
    if (!fine) continue
    // Folded light traps step into both side returns. The cold-climate
    // version has an electric defroster along the sill. The dust guard
    // stands further out than the glazing to preserve a cleaning aisle.
    const blades = ice ? 1 : dry ? (air ? 4 : 2) : air ? 2 : 1
    for (let j = 0; j < blades; j++) {
      const row = ice ? y + cut + 0.24 : h - cut - (h - y - 2 * cut) * ((j + 0.62) / (blades + 0.46))
      const d = depth * (dry ? 0.35 : 0.58)
      t.beam(ice ? b.brick : p.rib, at(l + cut, row, d), at(r - cut, row, d), 0.154, depth * 0.421)
      if (ice) {
        const front = d - depth * 0.215
        t.beam(b.lamp, at(l + 0.37, row, front), at(r - 0.37, row, front), 0.062, 0.045)
      }
    }
  }
}

// Vertical mitres, a level soffit and a cut roof. Cut the four corners
// in plan so perpendicular openings do not expose one another's backs.
// Course heights are absolute in metres and identical on all drawings.
export function shed(
  b: Site,
  [l, r, a, c]: Plan,
  floor: number,
  cut: number,
  courses: Course[],
  roof: Coating,
  relieved = false,
  spacing = 16,
) {
  const { t, p } = b
  const frame: V[] = [
    [l + cut, 0, c], [r - cut, 0, c], [r, 0, c - cut], [r, 0, a + cut],
    [r - cut, 0, a], [l + cut, 0, a], [l, 0, a + cut], [l, 0, c - cut],
  ]
  const point = (j: number, h: number): V => [frame[j][0], h, frame[j][2]]
  const cap = (y: number) => frame.map((_, j) => point(j, y))
  if (floor > 0) t.face(cap(floor), p.dark, down)
  let y = floor
  for (const [head, coat, front, rear, ends] of courses) {
    const id = [front, 0, ends, 0, rear, 0, ends, 0]
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) & 7
      const skin = id[j]
      if (skin) infill(b, frame[j], frame[k], y, head, coat, skin, spacing)
      else {
        const n = cross(sub(frame[k], frame[j]), Y)
        t.face([point(j, head), point(k, head), point(k, y), point(j, y)], j & 1 ? p.frame : coat, n)
      }
    }
    y = head
  }
  if (!relieved || !b.mid) {
    t.face(cap(y), roof, Y)
    return
  }
  // Leave the exposed mitres alongside the working skylight.
  t.face([point(0, y), point(7, y), point(6, y), point(5, y)], roof, Y)
  t.face([point(1, y), point(2, y), point(3, y), point(4, y)], roof, Y)
  daylight(b, [point(5, y), point(4, y), point(1, y), point(0, y)], roof, false)
}

// Continuous power gallery below the crane rail or control windows.
// Each cable has a steel saddle on the head beam and a gland at each end.
export function busway(b: Site, l: number, r: number, y: number, z: number) {
  if (!b.mid) return
  const { t, p, fine, ice } = b
  const centre = (l + r) / 2
  t.box(p.dark, [centre, y, z + 0.391], [r - l, 1.326, 1.115])
  if (!fine) {
    t.box(b.zinc, [centre, y, z + 0.967], [r - l - 0.713, 0.563, 0.288])
    return
  }
  const n = Math.max(2, Math.ceil((r - l) / 7.97))
  for (let i = 0; i <= n; i++) {
    const x = l + 0.312 + (r - l - 0.624) * i / n
    const end = !i || i === n
    t.box(end ? p.flank : p.rib, [x, y, z + 1.094], [end ? 0.72 : 0.26, 1.131, 0.773])
    if (end) t.box(b.brick, [x, y, z + 1.481], [0.511, 0.769, 0.09])
  }
  for (const j of [-1, 1]) {
    const h = y + j * 0.253
    t.pipe(j < 0 ? b.rail : ice ? p.shell : b.zinc, [l + 0.521, h, z + 1.157],
      [r - 0.521, h, z + 1.157], j < 0 ? 0.115 : 0.158, 10)
  }
}
