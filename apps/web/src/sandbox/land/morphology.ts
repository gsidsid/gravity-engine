import { random } from './field.ts'

// Dimensions are fractions of mature height. The same branching model feeds
// the near-field mesh and the four variations in the projected crown atlas.
export type Point = [number, number, number]
export type Limb = { base: Point; tip: Point; radius: number; end: number; tone: number }
export type Spray = { base: Point; tip: Point; width: number; roll: number; tone: number }
export const breadth = (kind: number) => (kind <= 2 ? 0.647 : kind === 3 ? 0.784 : 1.63)

export function branchSystem(kind: number, variation: number) {
  const rand = random((1031 + kind * 581 + variation * 967) * 234961)
  const limbs: Limb[] = [],
    sprays: Spray[] = []
  const between = (low: number, high: number) => low + (high - low) * rand()
  const fir = kind < 3
  const scrub = kind >= 4
  const skew = between(-0.072, 0.072),
    arc = between(-0.067, 0.067)
  const shape = between(0.79, 1.07)
  const prevailing = rand() * 6.2832
  const bare = rand() * 0.73
  const stroke = (base: Point, tip: Point, radius: number, end: number, tone: number) =>
    limbs.push({ base, tip, radius, end, tone })
  const spray = (base: Point, tip: Point, width: number, tone: number) =>
    sprays.push({ base, tip, width, tone, roll: between(-1.24, 1.24) })
  function spine(v: number): Point {
    return [skew * v * v + arc * v * (1 - v), v, 0.019 * Math.sin(v * 6.1) * v]
  }
  function move(a: Point, heading: number, r: number, up: number): Point {
    return [a[0] + r * Math.cos(heading), a[1] + up, a[2] + r * Math.sin(heading)]
  }
  if (fir) {
    const taper = between(0.011, 0.017)
    for (let i = 0; i < 20; i++) {
      const t = i / 20,
        flare = i === 0 ? 1.52 : 1
      stroke(
        spine(t),
        spine(t + 0.05),
        taper * (1 - t) * flare,
        taper * (1 - t - 0.049),
        between(0.47, 0.87),
      )
    }
    // Gaps in the lower whorls and a side depleted by prevailing winds keep
    // adjacent spruce, fir and larch crowns from sharing a conical outline.
    const trunk = between(0.104, 0.215) + (kind === 2 ? 0.087 : 0)
    const levels = kind === 2 ? 16 : kind === 1 ? 21 : 19
    const habit = shape * (kind === 1 ? 0.84 : 1)
    for (let level = 0; level < levels; level++) {
      const h = trunk + ((1 - trunk) * (level + rand() * 0.73)) / levels
      const count = 2 + Math.floor(3.9 * rand())
      const sector = rand() * 6.2832
      for (let b = 0; b < count; b++) {
        let heading = sector + (6.2832 * (b + 0.46 * rand())) / count
        const shelter = Math.max(0, Math.cos(heading - prevailing)) * bare
        const sparse = h < 0.34 && rand() < 0.28 + shelter * 0.48
        const length =
          (0.024 + 0.256 * Math.pow(1 - h, 0.78)) *
          habit *
          (1 - 0.41 * shelter) *
          between(0.59, 1.09)
        const raised = between(0.26, 0.6)
        const sag = between(0.047, 0.43) + 0.37 * (1 - h) + (kind === 1 ? 0.03 : 0)
        let tip = spine(h),
          radius = 0.001 + 0.024 * length
        const divisions = 4 + Math.floor(length * 14)
        for (let j = 0; j < divisions; j++) {
          const t = (j + 0.5) / divisions
          heading += between(-0.157, 0.157)
          const lift = t * raised * 1.83 - sag + 0.12 * rand()
          const end = move(tip, heading, length / divisions, (lift * length) / divisions)
          const r = radius * (1 - (j + 1) / (divisions + 1))
          stroke(tip, end, radius, r, between(0.381, 0.703))
          if (!sparse || t > 0.67) {
            for (const side of [-1, 1]) {
              if (rand() < 0.084) continue
              const az = heading + side * between(0.54, 1.41)
              const size = Math.min(0.104, 0.024 + length * between(0.19, 0.47)) * (1 - 0.477 * t)
              const drop = size * (between(-0.71, 0.36) - 0.21 * (1 - h))
              const sprig = move(end, az, size, drop)
              spray(tip, sprig, size * between(0.26, 0.53), between(0.332, 0.789) + 0.27 * h)
              if (rand() < 0.39) {
                const split = move(tip, az + side * 0.34, size * 0.751, drop * 0.64 + size * 0.54)
                spray(tip, split, size * 0.243, between(0.42, 0.93))
              }
            }
          }
          tip = end
          radius = r
        }
        if (!sparse) spray(tip, move(tip, heading, 0.029, 0.035), 0.015, between(0.72, 1.17))
      }
    }
  } else {
    // Aspen leaders fork into ascending secondary limbs. Sage and juniper
    // fork close to the roots, often from a group of crooked stems.
    function fork(
      base: Point,
      heading: number,
      rise: number,
      run: number,
      width: number,
      level: number,
    ) {
      const lean = between(-0.51, 0.51)
      let tip = base
      const segments = level > 0 ? 4 : 2
      for (let i = 0; i < segments; i++) {
        const t = i / segments
        const end = move(
          tip,
          heading + lean * t,
          (run * between(0.77, 1.21)) / segments,
          (rise * between(0.81, 1.18)) / segments,
        )
        stroke(
          tip,
          end,
          width * (1 - t * 0.53),
          width * (1 - (t + 1 / segments) * 0.53),
          between(0.44, 0.93),
        )
        tip = end
        if (level > 0 && i > 0) {
          if (i === 2 && rand() < 0.4) continue
          const side = i % 2 === 0 ? 1 : -1
          const offset = side * between(0.47, 1.96)
          fork(
            tip,
            heading + offset,
            rise * between(0.32, 0.59),
            run * between(0.37, 0.85),
            width * 0.47,
            level - 1,
          )
        }
      }
      if (level === 0) {
        const size = (scrub ? 0.132 : 0.073) * between(0.63, 1.29)
        const n = 4 + Math.floor(rand() * 6)
        for (let j = 0; j < n; j++) {
          const reach = size * between(0.51, 1.27)
          const q = move(
            tip,
            heading + 2.39996 * j + rand() * 0.47,
            reach,
            between(-0.36, 1.04) * size,
          )
          spray(tip, q, reach * between(0.35, 0.71), between(0.38, 0.96) + 0.25 * tip[1])
        }
      }
    }
    if (scrub) {
      const stems = 9 + Math.floor(rand() * 7)
      for (let j = 0; j < stems; j++)
        fork(
          [rand() * 0.19 - 0.095, 0, rand() * 0.21 - 0.105],
          j * 2.4 + rand(),
          between(0.193, 0.541),
          between(0.081, 0.344),
          between(0.012, 0.037),
          2,
        )
    } else {
      const leaders = rand() < 0.84 ? 1 : 2
      for (let j = 0; j < leaders; j++) {
        let base = spine(0)
        const count = 15
        const height = between(0.701, 0.863)
        const side = between(-0.117, 0.117)
        for (let i = 0; i < count; i++) {
          const t = (i + 1) / count
          const next = spine(height * t)
          next[0] += t * side
          stroke(base, next, 0.017 * (1.037 - i / count), 0.017 * (1.037 - t), between(0.57, 0.944))
          if (t > 0.24) {
            const azimuth = i * 2.4 + rand() * 0.86
            const reach = between(0.063, 0.177) * shape * (1.24 - 0.46 * t)
            const rise = between(0.118, 0.267) * (1.43 - 0.68 * t)
            fork(next, azimuth, rise, reach, 0.0081 * (1 - 0.59 * t), 2)
          }
          base = next
        }
      }
    }
  }
  // Normalize the specimen once. All material and detail levels preserve
  // the root, physical mature height and species width in scatter records.
  let top = 0.1,
    width = 0.01
  for (const s of sprays) {
    top = Math.max(top, s.tip[1])
    width = Math.max(width, Math.abs(s.tip[0]) + s.width, Math.abs(s.tip[2]) + s.width)
  }
  const horizontal = Math.min(1 / top, (0.486 * breadth(kind)) / width)
  const points = new Set<Point>()
  for (const s of [...limbs, ...sprays]) {
    points.add(s.base)
    points.add(s.tip)
  }
  for (const p of points) {
    p[0] *= horizontal
    p[1] /= top
    p[2] *= horizontal
  }
  for (const s of sprays) s.width *= horizontal
  return { limbs, sprays }
}
