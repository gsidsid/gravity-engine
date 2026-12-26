// Both launch sites can service the same 8.3 m throats. Stations are
// measured from the nozzle lip. The bell has its own shadowed inner bore.
import { type V, add, along, cross, mul, sub, unit, tau } from '../vessel/geometry'
import { type Works, steel, carbon, aluminium, up, coat, tile, night } from '../port/kit'
import { facade, marker, running } from '../port/fabrication'
import { here } from '../copper/metal'
import { sides } from '../port/arcticSkin'

export function exhaust(g: Works, fine: boolean) {
  const zero: V = [0, 0, 0]
  if (!fine) {
    g.g.turn(
      coat(0x685c51),
      zero,
      [
        [0, 4.26],
        [3.4, 3.6],
        [8.67, 1.84],
        [13, 2.17],
      ],
      9,
      up,
    )
    g.g.turn(
      coat(night),
      zero,
      [
        [8, 0],
        [8, 1.71],
        [0.41, 3.86],
        [0, 4.26],
      ],
      9,
      up,
    )
    return
  }
  const n = 15
  g.g.turn(
    coat(0x675d54),
    zero,
    [
      [0, 4.17],
      [2, 3.92],
      [5.1, 2.98],
      [7.7, 1.93],
      [9, 1.84],
      [10.8, 2.17],
      [13, 2.17],
    ],
    n,
    up,
  )
  g.g.turn(
    coat(night),
    zero,
    [
      [8.8, 0],
      [8.8, 1.59],
      [4.91, 2.76],
      [1.9, 3.67],
      [0.08, 3.92],
      [0, 4.17],
    ],
    n,
    up,
  )
  g.g.turn(
    coat(aluminium),
    zero,
    [
      [0, 4.26],
      [0.47, 4.26],
      [0.63, 4.13],
    ],
    n,
    up,
  )
  for (const [y, r] of [
    [1.9, 4.03],
    [3.8, 3.55],
    [5.33, 3.06],
    [7.3, 2.21],
  ]) {
    g.g.turn(
      coat(steel),
      zero,
      [
        [y, r - 0.13],
        [y + 0.08, r],
        [y + 0.39, r],
        [y + 0.45, r - 0.29],
      ],
      n,
      up,
    )
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6
    g.beam(aluminium, here(a, 2, 8.17), here(a, 3.16, 12.9), 0.47)
    g.beam(carbon, here(a, 3.89, 1.1), here(a, 2.13, 7.48), 0.11)
  }
}

// Telescopic hold-down rams. Distinct sleeve, rod and hinge bores
// remain in alignment when the anchor point changes with the airframe.
export function jack(g: Works, a: V, b: V, r: number, paint: number) {
  const point = (t: number) => add(a, mul(sub(b, a), t))
  g.pipe(paint, a, point(0.58), r, 10)
  g.pipe(carbon, point(0.5), point(0.63), r * 1.2, 10)
  g.pipe(0xbfbeb8, point(0.62), b, r * 0.67, 10)
  g.pipe(steel, point(0.93), b, r * 1.02, 10)
}

// Lay open hoses over the fittings. Each segment shares its end ring
// with the next, so the service line has no cracks on the inside bend.
export function line(g: Works, nodes: V[], r: number, material: number, count = 6) {
  const first = unit(sub(nodes[1], nodes[0]))
  // Transport the profile through each bend to avoid a half-turn
  // in the braiding when a hose doubles back over a junction.
  let side = along(nodes[0], nodes[1])[2]
  for (let i = 0; i < nodes.length; i++) {
    const dir = i === 0 ? first : unit(sub(nodes[Math.min(i + 1, nodes.length - 1)], nodes[i - 1]))
    const radial = unit(cross(dir, side))
    side = cross(radial, dir)
    for (let j = 0; j <= count; j++) {
      const a = (tau * j) / count
      const normal = add(mul(side, Math.cos(a)), mul(radial, Math.sin(a)))
      const k = g.g.vertex(add(nodes[i], mul(normal, r)), normal, coat(material))
      if (i && j) {
        const m = k - count - 1
        g.g.idx.push(m - 1, k, m, m - 1, k - 1, k)
      }
    }
  }
}

// Gravity-driven service car with insulated side panels and an occupancy
// strip that follows the car on both the draw pass and the optical pass.
export function serviceCar(g: Works, paint: number) {
  g.smallEquipment = true
  g.box(carbon, [0, 0, 0], [9.1, 8.84, 7.5], 0.73)
  g.box(paint, [0, 0.13, 0], [8.98, 8.22, 8.06], 0.68)
  for (const s of sides) {
    g.face(tile.windows, 4.51 * s, 1.31, 0, 5.94, 2.77, s)
    facade(g, tile.service, [0, -0.54, 4.08 * s], 3.95, 5.6, 'z', s)
    g.box(steel, [s * 4.58, -2.97, 0], [0.46, 0.93, 7.35])
    for (const y of [-3.97, 3.97]) {
      g.box(steel, [s * 4.47, y, 2.86], [1.21, 1.12, 2.4])
      g.face(tile.checker, 5.09 * s, y, 2.86, 2.32, 0.94, s)
    }
    g.lamp([s * 3.38, 2.4, -4.1], running, 2.1)
    g.roof(tile.orange, s * 3.32, 4.47, -2, 1.33, 1.41)
  }
  g.roof(tile.turbine, 0, 4.44, 0, 5.2, 5.2)
  g.lamp([0, 4.55, 0], marker, 2.52, 1)
}

// Absolute seconds give exactly the same station, including after a seek.
// The quintic easing reaches zero velocity and zero acceleration at a stop.
export function travel(t: number, period: number, phase: number, start = 0.18, end = 0.82) {
  const f = t / period + phase
  const k = Math.abs((f - Math.floor(f)) * 2 - 1)
  const u = Math.min(1, Math.max(0, (k - start) / (end - start)))
  return u * u * u * (10 + u * (-15 + 6 * u))
}
