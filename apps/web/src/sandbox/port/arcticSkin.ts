import { add, sub, mul, unit, type V } from '../vessel/geometry'
import { coat, tile, type Works } from './kit'

// Dark marine alloys carry the load, brighter zinc wraps pressurised
// spaces. Reserve the vermilion for rescue access and rotating machinery.
export const alloy = {
  shadow: 0x202932,
  shale: 0x353f48,
  armour: 0x485760,
  blue: 0x355767,
  slate: 0x636f78,
  zinc: 0x9aa4a2,
  linen: 0xd6d6c7,
  enamel: 0xe4e1cf,
  red: 0xac4c30,
  copper: 0x92513d,
  fuel: 0xc99258,
  glazing: 0x354758,
  lamp: 0xffb466,
  remote: 0xa6deff,
}
export const sides = [-1, 1] as const
export const point = (x: number, y: number, z: number): V => [x, y, z]
export const phase = (radians: number) => (radians * 2) / Math.PI

// Straight, curved and changing-width sections share the same construction
// operation. Profiles are counterclockwise, with the metal and optional
// cladding of each edge on its starting vertex.
export type Profile = [across: number, height: number, tint: number, sheet?: number][]
export type Section = (station: number, x: number, y: number) => V
export function skin(g: Works, map: Section, shape: Profile, spans = 1, endCaps = true) {
  const row = (t: number) => shape.map(([x, y]) => map(t, x, y))
  let previous = row(0)
  for (let j = 1; j <= spans; j++) {
    const t = j / spans,
      next = row(t),
      mid = (j - 0.5) / spans
    for (let i = 0; i < shape.length; i++) {
      const k = (i + 1) % shape.length
      const [x, y, tint, tex] = shape[i]
      const [u, h] = shape[k]
      const hint = sub(map(mid, x + h - y, y + x - u), map(mid, x, y))
      const quad = [previous[k], next[k], next[i], previous[i]]
      if (tex === undefined) g.g.face(quad, coat(tint), hint)
      else g.sheet(tex, tint, quad, hint)
    }
    previous = next
  }
  if (!endCaps) return
  const cx = shape.reduce((a, p) => a + p[0], 0) / shape.length
  const cy = shape.reduce((a, p) => a + p[1], 0) / shape.length
  for (const end of [0, 1]) {
    const points = row(end),
      p = map(end, cx, cy),
      n = sub(p, map(end ? 0.999 : 0.001, cx, cy))
    for (let i = 0; i < points.length; i++)
      g.g.face([p, points[i], points[(i + 1) % points.length]], coat(shape[i][2]), n)
  }
}

// Sweep a rectangular rail between two surfaces of the same curved form.
export function extrusion(
  g: Works,
  section: Section,
  halfWidth: number,
  lower: number,
  upper: number,
  material: number,
  steps = 1,
  cap = true,
) {
  const r = halfWidth
  skin(
    g,
    section,
    [
      [-r, lower, material],
      [r, lower, material],
      [r, upper, material],
      [-r, upper, material],
    ],
    steps,
    cap,
  )
}

export function pane(
  g: Works,
  left: V,
  right: V,
  height: number,
  out: V,
  id = tile.ribbon,
  color = 0xffffff,
) {
  const dy: V = [0, height * 0.5, 0]
  g.sheet(id, color, [add(left, dy), add(right, dy), sub(right, dy), sub(left, dy)], out)
}

export function vertical(
  g: Works,
  x: number,
  z: number,
  r: number,
  steps: [number, number, number][],
  count = 40,
) {
  for (let i = 1; i < steps.length; i++) {
    const [y, a, c] = steps[i - 1],
      [b, k] = steps[i]
    g.g.turn(
      coat(c),
      [x, 0, z],
      [
        [y, a * r],
        [b, k * r],
      ],
      count,
      [
        [0, 1, 0],
        [1, 0, 0],
        [0, 0, -1],
      ],
    )
  }
}

// Service loops follow actual equipment rather than a repeating decal.
export function umbilical(g: Works, a: V, b: V, sag: number, r: number, tint: number, n = 9) {
  let p = a
  for (let j = 1; j <= n; j++) {
    const t = j / n
    const q = add(add(mul(a, 1 - t), mul(b, t)), [0, -4 * t * (1 - t) * sag, 0])
    const along = unit(sub(q, p))
    g.pipe(tint, sub(p, mul(along, 0.22 * r)), add(q, mul(along, 0.22 * r)), r, 7)
    p = q
  }
}
