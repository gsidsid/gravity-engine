import type { Vec3 } from './space.ts'

type Pixel = readonly [number, number]
type Point = { atUs: bigint; positionM: Vec3; pixel: Pixel }
export type Arc = {
  fromUs: bigint
  toUs: bigint
  // An upper bound on angular sweep per second over this smooth interval.
  maxRateRadS: number
  sample(atUs: bigint): Vec3
}
type Project = (positionM: Vec3) => Pixel

function point(arc: Arc, atUs: bigint, project: Project): Point {
  const positionM = arc.sample(atUs),
    pixel = project(positionM)
  if (!pixel.every(Number.isFinite) || !positionM.every(Number.isFinite))
    throw Error('Non-finite projected sample')
  return { atUs, positionM, pixel }
}

function deviation(a: Point, b: Point, p: Point) {
  const t = Number(p.atUs - a.atUs) / Number(b.atUs - a.atUs)
  return Math.hypot(
    p.pixel[0] - (a.pixel[0] + (b.pixel[0] - a.pixel[0]) * t),
    p.pixel[1] - (a.pixel[1] + (b.pixel[1] - a.pixel[1]) * t),
  )
}

// An event boundary is two endpoints, never an interpolated line segment.
// Screen-space samples use CSS pixels, independently of render resolution.
export function paths(arcs: readonly Arc[], project: Project, tolerance = 0.75, budget = 32768) {
  if (!Number.isFinite(tolerance) || tolerance <= 0 || !Number.isSafeInteger(budget) || budget < 2)
    throw Error('Invalid path accuracy or sample budget')
  return arcs.map((arc) => {
    const { fromUs, toUs, maxRateRadS } = arc
    if (toUs <= fromUs || !(maxRateRadS >= 0) || !Number.isFinite(maxRateRadS))
      throw Error('Invalid arc span or angular rate')
    const evaluate = (atUs: bigint) => {
      if (--budget < 0) throw Error('Path sample budget exhausted')
      return point(arc, atUs, project)
    }
    const start = evaluate(fromUs)
    const points = [start]
    const split = (a: Point, b: Point, depth: number, mid?: Point) => {
      const dt = b.atUs - a.atUs
      const sweep = Number(dt) * 1e-6 * maxRateRadS
      if (depth > 60 || (dt === 1n && sweep > Math.PI / 4))
        throw Error('Path needs a finer temporal resolution')
      if (dt === 1n) {
        points.push(b)
        return
      }
      const m = mid ?? evaluate(a.atUs + dt / 2n)
      const q1 = evaluate(a.atUs + (m.atUs - a.atUs) / 2n)
      const q3 = evaluate(m.atUs + (b.atUs - m.atUs) / 2n)
      if (sweep > Math.PI / 4 || Math.max(...[q1, m, q3].map((p) => deviation(a, b, p))) > tolerance) {
        split(a, m, depth + 1, q1)
        split(m, b, depth + 1, q3)
      } else points.push(b)
    }
    split(start, evaluate(toUs), 0)
    return points
  })
}

// Refine only the selected short, locally unimodal screen segment.
// Re-sample its owning trajectory. No command is generated from a polyline.
export function refine(arc: Arc, project: Project, target: Pixel, fromUs: bigint, toUs: bigint) {
  if (fromUs < arc.fromUs || toUs > arc.toUs || fromUs > toUs || toUs - fromUs > 1n << 64n)
    throw Error('Selection outside arc')
  function error(atUs: bigint) {
    const p = point(arc, atUs, project)
    return { ...p, error: Math.hypot(p.pixel[0] - target[0], p.pixel[1] - target[1]) }
  }
  while (toUs - fromUs > 4n) {
    const step = (toUs - fromUs) / 3n
    if (error(fromUs + step).error <= error(toUs - step).error) toUs -= step
    else fromUs += step
  }
  let best = error(fromUs)
  for (let t = fromUs + 1n; t <= toUs; t++) {
    const candidate = error(t)
    if (candidate.error < best.error) best = candidate
  }
  return best
}
