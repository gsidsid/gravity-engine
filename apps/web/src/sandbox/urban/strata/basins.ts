// District roofs interrupt the long sheltered transfer galleries. Work
// within the rebate so a mast, crane or apartment starting on the deck
// can use its surveyed sill regardless of the camera distance.
import { type V, type Coating, Y, add, sub } from '../../vessel/geometry'
import { type District, type Pane, type Use, stainless } from './station'
import { panel, rebate, louvers } from '../stacks/rebates'

type Position = (x: number, z: number, y?: number) => V

// Upper Basin admits daylight through canting glass tongues. A lower
// service rail separates those lights from an insulated machine trench.
// In a workshop the service side carries shadowed extraction vanes.
export function glazing(
  b: District,
  at: Position,
  use: Use,
  depth: number,
  width: number,
  d: number,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
) {
  const { t, ice, dry, p, band, iron, bearing, screen, glow, fine } = b
  const where = (u: number, v: number, below = 0): V =>
    at(x0 + u * (x1 - x0), z0 + v * (z1 - z0), -below)
  const crew = use === 'home' || use === 'glass'
  const shift = (b.id === 2 && use === 'glass') || use === 'lobby'
  const margin = ice ? 0.218 : dry ? 0.344 : 0.269
  const l = shift ? margin : 0,
    r = shift ? 1 : 1 - margin
  const a = shift ? 0 : r,
    c = shift ? l : 1
  const lamps = shift || use === 'shop' || use === 'glass'
  const n = crew ? (d > 11.6 && ice ? 2 : 1) : d > 9.6 ? 3 : 2
  const inner = (u: number, v: number, below = 0) => where(u, l + (r - l) * v, below)
  const lower = (u: number, v: number, below = 0) => where(u, a + (c - a) * v, below)
  const shade = ice ? p.shell : dry ? bearing : p.rib
  louvers(t, inner, depth, n, ice || shift, screen, shade)
  t.face(panel(lower, 0, 1, 0, 1, depth), iron, Y)
  const bays = Math.max(1, Math.min(fine ? 10 : 5, Math.round(width / (fine ? 8.71 : 14.17))))
  for (let i = 0; i < bays; i++) {
    const start = (i + 0.043) / bays,
      end = (i + 0.961) / bays
    const m = i % 3 === 1 ? band : i % 3 === 0 ? bearing : p.rib
    t.face(panel(lower, start, end, 0, 1, depth * 0.189, depth * 0.688), m, Y)
    if (!fine) continue
    t.beam(
      stainless,
      lower(start, 0.061, depth * 0.175),
      lower(end, 0.061, depth * 0.175),
      0.139,
      0.157,
    )
    if (i % 3 !== 1) continue
    for (let j = 0; j < 4; j++) {
      const s = (i + 0.136 + 0.191 * j) / bays
      t.beam(p.frame, lower(s, 0.166, depth * 0.173), lower(s, 0.836, depth * 0.561), 0.142, 0.171)
    }
  }
  // The long edge of the light is flashed into the access side. Traps
  // and crossing ties sit below roof level, flush with the guard frame.
  const y = depth * 0.157
  t.beam(p.rib, where(0, shift ? l : r, y), where(1, shift ? l : r, y), y * 1.78, 0.491)
  if (lamps) {
    const edge = shift ? 0.914 : 0.088
    const recess = (z: number) => {
      const k = ice || shift ? 0.274 : 0.736
      const f = (z * n) % 1
      return depth * (1 - 0.719 * (f <= k ? f / k : (1 - f) / (1 - k))) - 0.029
    }
    for (const [a, c] of [
      [0.068, 0.299],
      [0.573, 0.878],
    ])
      t.face(
        panel(inner, a, c, edge - 0.018, edge + 0.018, recess(edge - 0.018), recess(edge + 0.018)),
        glow,
        Y,
      )
  }
  if (!fine) return
  // Serrated plates are supported by the same structural line as the
  // folding prism. Keep the side cheeks solid under a close oblique view.
  for (let i = 1; i < n; i++) {
    t.beam(iron, inner(0, i / n, 0.586 * depth), inner(1, i / n, 0.586 * depth), 0.677 * depth, 0.219)
    t.pipe(stainless, inner(0, i / n, 0.148 * depth), inner(1, i / n, 0.148 * depth), 0.085, 7)
  }
}

// Above a transfer podium the massive slabs between upper buildings get
// a segmented service route. Keep a continuous bearing strip at both ends.
export function duct(b: District, q: Pane, use: Use, width: number, depth: number) {
  const { t, mid, fine, p, walk, ice, dry, concrete, iron, bearing } = b
  const bank = use === 'bank' || use === 'lobby'
  if (!mid || width < 31 || depth < 12) {
    t.face(q, walk, Y)
    return
  }
  const c = ice ? 0.661 : bank ? 0.744 : 0.326
  const delta = Math.min(0.091, 1.62 / depth)
  const h = ice ? 0.38 : 0.541
  const at = rebate(
    t,
    q,
    [walk, bearing, bank ? p.flank : walk, walk],
    iron,
    h,
    0.045,
    0.939,
    c - delta,
    c + delta,
  )
  t.face(panel(at, 0, 1, 0, 1, h), iron, Y)
  const runs = Math.min(fine ? 15 : 5, Math.max(2, Math.floor(width / (fine ? 9.721 : 21.23))))
  for (let k = 0; k < runs; k++) {
    const l = (k + 0.012) / runs,
      r = (k + 0.982) / runs
    const color = k % 3 ? bearing : dry ? b.band : concrete
    t.face(panel(at, l, r, 0, 1, 0.073, 0.279), color, Y)
    if (fine) {
      const x = (k + 0.763) / runs
      t.beam(p.frame, at(x, 0.045, 0.114), at(x, 0.926, 0.114), 0.189, 0.371)
      t.face(panel(at, l, r, 0.013, 0.071, 0.051), stainless, Y)
    }
  }
}

// Motor access flush to a heat recovery shed. The rising end panel and
// inspection shutter return around each of the working fan heads.
export function apron(b: District, a: V[], c: V[], coat: Coating) {
  const { t, p, fine, iron, dry, ice, glow, screen } = b
  const width = c[0][0] - a[0][0]
  const depth = a[4][2] - a[3][2]
  const q: Pane = [a[3], c[3], c[4], a[4]]
  if (width < 4.51 || depth < 1.76) return t.face(q, coat, [0, 0, 1])
  const d = Math.min(0.317, depth * 0.107)
  const at = rebate(
    t,
    q,
    [coat, p.frame, ice ? p.shell : p.rib, coat],
    iron,
    d,
    0.077,
    0.921,
    0.148,
    0.893,
  )
  t.face(panel(at, 0, 1, 0, 1, d), ice ? screen : iron, Y)
  const steps = fine ? Math.min(10, Math.ceil(width / 2.53)) : 2
  for (let k = 0; k < steps; k++) {
    const u = (k + 0.041) / steps,
      v = (k + 0.946) / steps
    const m = k === 0 && dry ? b.band : ice ? b.screen : p.flank
    t.face(panel(at, u, v, 0, 1, d * 0.159, d * 0.644), m, Y)
  }
  if (fine) {
    const u = sub(at(1, 0), at(0, 0))
    const line = at(0.107, 0.057, d * 0.188)
    t.beam(glow, line, add(line, [u[0] * 0.424, 0, 0]), 0.067, 0.133)
  }
}
