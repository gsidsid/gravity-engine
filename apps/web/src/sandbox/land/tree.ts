import { branchSystem, type Point } from './morphology.ts'

function cross(a: Point, b: Point): Point {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
function basis(a: Point, b: Point) {
  const axis: Point = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const length = Math.max(0.000001, Math.hypot(...axis))
  for (let i = 0; i < 3; i++) axis[i] /= length
  const w = cross(axis, Math.abs(axis[1]) > 0.96 ? [1, 0, 0] : [0, 1, 0])
  const norm = Math.max(0.000001, Math.hypot(...w))
  for (let i = 0; i < 3; i++) w[i] /= norm
  return { w, h: cross(axis, w) }
}

export function treeShape(kind: number) {
  const { limbs, sprays } = branchSystem(kind, 0)
  const positions: number[] = [],
    indices: number[] = [],
    traits: number[] = [],
    normals: number[] = []
  // Reuse the larger limb's end ring at each trunk joint. Cylinders with
  // independent frames leave a dark seam and an open bevel at every bend.
  const joints = new Map<Point, { w: Point; h: Point; r: number }>()
  for (const { base, tip, radius, end } of limbs) {
    const frame = basis(base, tip)
    if ((joints.get(base)?.r ?? 0) < radius) joints.set(base, { ...frame, r: radius })
    if ((joints.get(tip)?.r ?? 0) < end) joints.set(tip, { ...frame, r: end })
  }
  for (const { base, tip, radius, end, tone } of limbs) {
    const { w, h } = basis(base, tip)
    const trunk = radius > 0.008
    const sides = trunk ? 21 : radius > 0.003 ? 7 : 3
    for (let i = 0; i < sides; i++) {
      const angle = (i * 2 * Math.PI) / sides
      const a = Math.cos(angle),
        b = Math.sin(angle)
      const k = positions.length / 3
      for (const top of [false, true]) {
        const point = top ? tip : base,
          r = top ? end : radius
        const joint = joints.get(point)!
        const axis = joint.r < r * 1.35 ? joint : { w, h }
        const flare = trunk ? Math.max(0, 1 - point[1] * 7) : 0
        const bark = r * (1 + flare * (0.36 + 0.17 * Math.sin(angle * 5)))
        for (let j = 0; j < 3; j++) {
          const normal = axis.w[j] * a + axis.h[j] * b
          positions.push(point[j] + bark * normal)
          normals.push(normal)
        }
        traits.push(0, trunk ? 0.79 : tone, a, b)
      }
      const q = i + 1 === sides ? k + 2 - 2 * sides : k + 2
      indices.push(k, q, k + 1, q, q + 1, k + 1)
    }
  }
  for (const { base, tip, width, roll, tone } of sprays) {
    const { w, h } = basis(base, tip)
    const divisions = 3
    for (let i = 0; i <= divisions; i++) {
      const t = i / divisions
      const angle = roll + 0.843 * t * roll
      const twist = width * (0.864 + 0.352 * Math.sin(t * Math.PI))
      const sag = width * Math.sin(Math.PI * t) * 0.397
      const k = positions.length / 3
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const mid = base[j] + (tip[j] - base[j]) * t
          const span = twist * (w[j] * Math.cos(angle) + h[j] * Math.sin(angle))
          positions.push(mid + side * span - (j === 1 ? sag : 0))
        }
        normals.push(...h)
        traits.push(1, tone * (0.722 + t * 0.473), side * 0.5 + 0.5, t)
      }
      if (i > 0) indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
    }
  }
  return { positions, indices, traits, normals }
}
