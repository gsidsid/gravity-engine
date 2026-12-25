import type { Envelope } from '../simulation/sites.ts'

export const workfaces = [
  [-186, -463, 6, 6, 17, 23], // heat shield prep beside lift 1
  [-186, -292, 6, 12, 17, 23], // near-side fuel exchange
  [-188, 13, 6, 9, 17, 24], // dispatch trailers
  [91, 204, 16, 4, 24, 23], // bonded freight in front of east dispatch
  [286, -390, 10, 7, 23, 25], // recovered heat exchangers
  [901, -284, 11, 13, 23, 23], // mobile repair teams inside Circuit 4
  [-1211, 762, 12, 8, 26, 26], // breaker's salvage
  [-891, 763, 10, 10, 23, 21],
  [1088, 788, 14, 2, 21, 22],
] as const

// Survey of Copper, a dry bulk and solar cracking terminal. Keep the
// settlement, the safety chart and the renderer on one set of dimensions.
export function layout() {
  const stock: Record<string, Envelope[]> = {}
  const add = (kind: string, ...b: Envelope) => (stock[kind] ??= []).push(b)
  add('receiver', 284, -558, 137, 131, 662)
  add('receiver', -778, -934, 125, 131, 491)
  add('receiver', 952, 535, 129, 131, 546)
  for (let i = 0; i < 4; i++) {
    add('ore', -420 - i * 261, -126, 112, 358, 93 + 17 * (i % 3))
    add('crusher', -413 - i * 262, 367, 86, 112, 169 + (i % 2) * 85)
  }
  for (let i = 0; i < 5; i++) {
    add('reactor', 616 + i * 197, -965, 82, 119, 171 - 12 * (i % 3))
    add('kiln', 618 + i * 197, -692, 82, 86, 95)
    add('kiln', 618 + i * 197, -486, 82, 86, 82)
  }
  // The three ship lifts lie on different axes around the freight yard.
  add('lift', -203, -648, 112, 144, 235)
  add('lift', 1410, 504, 156, 187, 386)
  add('lift', -414, 847, 178, 199, 313)
  for (const [x, z, w, d] of [
    [-238, 68, 38, 167],
    [336, 384, 139, 83],
    [745, 55, 125, 157],
    [365, -1257, 245, 119],
    [327, 966, 165, 244],
    [-1118, 1130, 363, 143],
    [-1296, -805, 287, 215],
  ]) {
    add('sheds', x, z, w, d, 52 + Math.round(Math.min(w, d) * 0.41))
  }
  for (let i = 0; i < 9; i++) {
    add('furnace', -630 - i * 105, 634, 38, 57, 72 + ((i * 13) % 77))
  }
  for (let i = 0; i < 7; i++) {
    add('distiller', 1305 + 135 * (i % 2), -292 + Math.floor(i / 2) * 147, 48, 49, 137 + 40 * (i % 3))
    add('distiller', -1528, 80 - i * 78, 46, 35, 81 + 18 * (i % 4))
  }
  for (const [x, z, w, d] of [
    [-951, -1351, 581, 161],
    [1034, -1351, 377, 169],
    [1110, 1124, 497, 279],
    [-380, 1370, 235, 114],
    [-792, -658, 163, 78],
  ]) {
    add('heliostat', x, z, w, d, 28)
  }
  // Gatehouse and two rows of dispatch docks frame the clear central strip.
  add('dispatch', 154, -153, 58, 145, 105)
  add('dispatch', -160, 361, 57, 103, 89)
  for (let i = 0; i < 4; i++) add('depot', 126 + i * 108, 109, 39, 65, 21 + 8 * (i % 2))
  for (let i = 0; i < 5; i++) add('depot', -132 - i * 102, -1120, 42, 66, 16 + (i % 3) * 7)
  // Heavy links occupy the surveyed gap exactly. A high rate of
  // repeated work cells calls for a continuous return gallery instead
  // of identical enclosed towers with no way to exchange material.
  for (let i = 0; i < 4; i++) add('conveyor', -420 - i * 261, 243.5, 26, 11.5, 59 + i * 6)
  for (let i = 0; i < 5; i++) {
    add('flume', 617 + i * 197, -812, 28, 33, 72 + 4 * i)
    add('flume', 617 + i * 197, -582, 15, 10, 39 + 7 * i)
  }
  // Paired smelters feed an elevated dispatch spine east of the runway.
  add('liftbank', 374, -85, 93, 86, 224)
  add('spindle', 308, 619, 157, 74, 148)
  add('spindle', 692, 618, 78, 127, 184)
  add('gallery', -1431, 328, 84, 208, 139)
  add('gallery', 111, 888, 22, 233, 59)
  add('terminal', -172, 676, 54, 154, 235)
  add('terminal', -176, -927, 60, 81, 192)
  growWorks(stock)
  return stock
}
// Main centreline and all placement exclusions are chart coordinates in m.
// Same signed distance as the rounded-rectangle lane used by the scheduler.
export const apronLevel = 0.029
export const vehicleLevel = apronLevel + 0.002
type Lane = { x: number; z: number; width: number; depth: number; radius: number; y: number }
export const circuits: [Lane, number, number, number][] = [
  [{ x: 0, z: 0, width: 57, depth: 1430, radius: 54, y: vehicleLevel }, 10.5, 41, 1],
  [{ x: 0, z: 0, width: 67, depth: 1440, radius: 64, y: vehicleLevel }, 13.6, 51, -1],
  [{ x: 0, z: 0, width: 1618, depth: 1549, radius: 189, y: vehicleLevel }, 18, 95, 1],
  [{ x: 876, z: 10, width: 298, depth: 328, radius: 44, y: vehicleLevel }, 8.55, 31, 1],
]
export function laneDistance(r: Lane, x: number, z: number) {
  const dx = Math.abs(x - r.x) - r.width + r.radius,
    dz = Math.abs(z - r.z) - r.depth + r.radius
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(0, Math.max(dx, dz)) - r.radius
}

function growWorks(stock: Record<string, Envelope[]>) {
  const exclusion = Object.values(stock).flat()
  for (const [x, z, n, m, dx, dz] of workfaces)
    exclusion.push([x + (n - 1) * dx * 0.5, z + (m - 1) * dz * 0.5, n * dx * 0.5, m * dz * 0.5, 0])
  // Split the remaining plots into a small number of workshops oriented
  // along the trunk roads. Space allocation is independent of decoration.
  let seed = 837
  const draw = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0, n = 0; i < 7200 && n < 109; i++) {
    const x = Math.round((draw() - 0.5) * 3120),
      z = Math.round((draw() - 0.5) * 2960)
    let w = Math.floor(17 + draw() * 33),
      d = Math.floor(24 + draw() * 59)
    if (Math.abs(x) > Math.abs(z) && i % 3 === 0) [w, d] = [d, w]
    if (Math.abs(x) < w + 111 || Math.abs(x) + w > 1592 || Math.abs(z) + d > 1512) continue
    if (exclusion.some(([a, b, u, v]) => Math.abs(a - x) < w + u + 15 && Math.abs(b - z) < d + v + 15))
      continue
    if (circuits.some(([r]) => Math.abs(laneDistance(r, x, z)) < Math.hypot(w, d) + 12)) continue
    const kind =
      x < -550
        ? ['press', 'sump', 'scrap']
        : z > 120
          ? ['customs', 'batteries', 'scrap']
          : ['switch', 'sump', 'press']
    const name = kind[Math.floor(draw() * kind.length)]
    const p: Envelope = [x, z, w, d, Math.round((0.51 + draw() * 0.77) * (w + d))]
    exclusion.push(p)
    ;(stock[name] ??= []).push(p)
    n++
  }
}

export const plates = layout()
export const planCopper = () => Object.values(plates).flat()
