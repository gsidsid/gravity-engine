import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { type V, X, Z } from '../../vessel/geometry'
import { type Finish, type Point, deck, facade, flank, plate, rail, rect } from '../transfer/folds'
import type { Lease } from './leases'

export type Printer = (g: Works, brand: number, center: V, u: V, n: V,
  width: number, height: number, detail: number) => void

export function workshop(g: Works, theme: PortTheme, lease: Lease, lod: number, print: Printer) {
  const front = { ...facade(g), slab: 0.0001 }
  const top = { ...deck(g), slab: 0.0001 }
  const end = (s: number) => ({ ...flank(g, s), slab: 0.0001 })
  const mid = lod > 0, near = lod === 2
  const dark = metal.carbon(0x24272b), shadow = metal.elastic(0x141a1e)
  const { base, trim, signal, edge, metal: zinc } = lease
  const cold = theme === 'ice', hot = theme === 'badlands'
  const clad = (l: number, r: number, b: number, h: number, back: number, z: number,
    cut: number, face: Finish = base, web: Finish = dark, bevel = 0, soffit?: Finish) =>
    plate(front, rect(l, r, b, h, cut), back, z, face, web, mid ? bevel : 0, zinc, soffit)
  const channel = (points: Point[], w: number, back: number, z: number,
    coat: Finish, web: Finish = base, setback = 0) => {
    // A narrower inlay stops short of the web's end cap. Cutting back
    // along each terminal run keeps the two 45 degree mitres continuous.
    if (!setback) return rail(front, points, w, back, z, coat, web)
    const route = points.slice(), last = route.length - 1
    for (const i of [0, last]) {
      const [x, y] = points[i], [u, v] = points[i ? last - 1 : 1]
      const k = Math.min(0.38, setback / Math.hypot(u - x, v - y))
      route[i] = [x + (u - x) * k, y + (v - y) * k]
    }
    rail(front, route, w, back, z, coat, web)
  }
  // The back of a key projects through the actual recessed curtain wall.
  // Doors, plant and balcony clearances are independent of these seats.
  const fin = (x: number, w: number, low: number, high: number, back: number, z: number,
    m: Finish, lip: number, returnStock = base) => {
    const p = rect(x - 0.5 * w, x + 0.5 * w, -z, -back, lip)
    plate(top, p, low, high, zinc, returnStock, 0, zinc, dark)
    channel([[x, low + 0.026], [x, high - 0.015]], w - lip * 1.81,
      z - 0.095, z + 0.086, m, zinc)
  }
  const run = (x: number, y: number, w: number, z: number, gauge: number, m: Finish) =>
    channel([[x - w * 0.5, y], [x + w * 0.5, y]], gauge, z - gauge * 0.41, z + gauge * 0.59, m, dark)
  // The press sits flush with the black plate. Keep clamps, flashing and
  // the chamfer entirely outside its ink area at every viewing distance.
  const mark = (x: number, y: number, w: number, h: number, back: number, z: number) => {
    const k = Math.min(w, h)
    const lip = Math.min(0.918, 0.129 * k)
    const l = x - w * 0.5 - lip, r = x + w * 0.5 + lip
    const a = y - h * 0.5 - lip, b = y + h * 0.5 + lip
    clad(l, r, a, b, back, z, lip * 0.937, shadow, base, 0.194 * lip, dark)
    if (mid) {
      for (const s of [-1, 1]) {
        const u = x + s * (w * 0.5 + lip * 0.476)
        const m = lease.id === 4 ? edge : zinc
        channel([[u, a + 1.029 * lip], [u, b - 1.029 * lip]],
          0.147 * lip, z - 0.071, z + 0.061, m, base)
        if (near) for (const q of [a + 0.787 * lip, b - 0.787 * lip]) {
          g.g.pipe(zinc, [u, q, z - 0.034], [u, q, z + 0.127], lip * 0.117, 10)
        }
      }
    }
    print(g, lease.id, [x, y, z], X, Z, w, h, lod)
  }
  return { ...lease, g, lod, front, top, end, near, mid, cold, hot, dark, shadow, zinc,
    fin, run, clad, channel, mark, signal, edge, trim }
}
export type Work = ReturnType<typeof workshop>
export const both = [-1, 1]

// The gap below each transom is open. Ice gets a raised heat-trace
// chase. A dry frontage carries individual vertical filter blades, and
// the wet return feeds a common gutter with an off-centre folded drop.
export function weather(d: Work, l: number, r: number, y: number, z: number, depth: number) {
  const { mid, near, top, zinc, dark, trim, edge, cold, hot, channel, base } = d
  const w = r - l, x = (l + r) / 2
  if (cold) {
    const path: Point[] = [[l, y + 0.193], [x - 0.931, y + 0.193], [x - 0.326, y + 0.798], [r, y + 0.798]]
    channel(path, 0.638, z - depth, z + 0.197, trim, zinc)
    if (mid) channel(path.slice(1), 0.218, z + 0.163, z + 0.294, edge, dark, 0.143)
    if (near) for (const s of both) {
      const u = s < 0 ? l + 0.417 : r - 0.417
      channel([[u, y - 0.273], [u, y + (s < 0 ? 0.611 : 1.187)]],
        0.329, z - 0.271, z + 0.379, zinc, base)
    }
  } else if (hot) {
    const count = Math.max(3, Math.ceil(w / (mid ? 2.271 : 5.131)))
    for (let i = 0; i < count; i++) {
      const u = l + w * (i + 0.5) / count
      rail(top, [[u, -z - 0.21], [u, -z + depth]], mid ? 0.237 : 0.491,
        y - 0.148, y + 0.872, i % 4 ? zinc : edge, base, dark)
    }
  } else {
    channel([[l, y + 0.127], [r - 1.063, y + 0.127], [r, y - 0.936], [r, y - 2.177]],
      0.556, z - depth, z + 0.181, zinc, dark)
    if (mid) channel([[l + 0.173, y + 0.142], [r - 1.394, y + 0.142]],
      0.14, z + 0.14, z + 0.261, base, dark)
  }
}
