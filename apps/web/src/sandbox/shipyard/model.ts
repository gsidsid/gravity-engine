import {
  clamp,
  defaultHull,
  pressureBody,
  profile,
  resolveHull,
  type HullSection,
  type HullShape,
} from '../vessel/shape'
import { wing } from '../vessel/outfit'

export const localFields = ['width', 'height', 'center', 'curvature'] as const
export const globalFields = ['wingSweep', 'span', 'fairingWidth', 'crown'] as const
export type Local = (typeof localFields)[number]
export type Overall = (typeof globalFields)[number]
export type Field = Local | Overall
export type View = 'plan' | 'side' | 'section'
export const label: Record<Field, string> = {
  width: 'Width',
  height: 'Height',
  center: 'Offset',
  curvature: 'Chine',
  span: 'Span',
  wingSweep: 'Sweep',
  fairingWidth: 'Fairings',
  crown: 'Thickness',
}
export const isLocal = (key: Field): key is Local =>
  key === 'width' || key === 'height' || key === 'center' || key === 'curvature'
export const fingerprint = (shape: HullShape) => JSON.stringify(shape)

// Leave fixed stations at both pressure sockets. Imported profiles with no
// intermediate control point can be edited by inserting a sample of their
// own loft. Only a subsequent user action publishes a new station list.
const interior = (q: HullSection) => q.x >= -6.4 && q.x <= 6.9
export function editable(input?: HullShape) {
  const shape = resolveHull(input)
  if (shape.sections.some(interior) || shape.sections.length === 64) return shape
  const at = profile(shape.sections)
  const sites = defaultHull.sections.filter(interior)
  const sections = [...shape.sections]
  if (sections.length + sites.length > 64) sites.splice(0, sites.length, sites[2])
  for (const { x } of sites) sections.push(at(x))
  return resolveHull({ ...shape, sections })
}
export function stations(shape: HullShape) {
  const ids = shape.sections.flatMap((q, i) => (interior(q) ? [i] : []))
  if (ids.length) return ids
  // A full 64-point import can leave the middle of the vehicle blank.
  // A station nearest the datum is necessarily inside the blend at the
  // minimum 9 cm spacing. Never drop a real station to make room.
  return [
    shape.sections.reduce(
      (best, q, i) => (Math.abs(q.x) < Math.abs(shape.sections[best].x) ? i : best),
      0,
    ),
  ]
}
export function nearest(shape: HullShape, x: number) {
  return stations(shape).reduce((a, b) =>
    Math.abs(shape.sections[a].x - x) <= Math.abs(shape.sections[b].x - x) ? a : b,
  )
}
export function smoothSection(shape: HullShape, index: number) {
  const others = shape.sections.filter((_, i) => i !== index)
  if (others.length < 2) return shape
  const section = profile(others)(shape.sections[index].x)
  return resolveHull({ ...shape, sections: shape.sections.map((s, i) => (i === index ? section : s)) })
}

function replace(shape: HullShape, index: number, key: Field, v: number): HullShape {
  return isLocal(key)
    ? { ...shape, sections: shape.sections.map((q, i) => (i === index ? { ...q, [key]: v } : q)) }
    : { ...shape, [key]: v }
}

function read(shape: HullShape, i: number, key: Field) {
  return isLocal(key) ? pressureBody(shape)(shape.sections[i].x)[key] : shape[key]
}
export type Scale = { min: number; max: number; value: number; step: number }
export function scaleOf(shape: HullShape, i: number, key: Field): Scale {
  // Query the same bounds and socket blend used by the built vessel.
  // This avoids dead travel along a range clamped by a second modifier.
  const bound = (sign: number) => read(resolveHull(replace(shape, i, key, sign * 100)), i, key)
  return { min: bound(-1), max: bound(1), value: read(shape, i, key), step: 0.01 }
}
export function adjust(shape: HullShape, i: number, key: Field, target: number) {
  if (!Number.isFinite(target)) return shape
  const limits = scaleOf(shape, i, key)
  if (Math.abs(target - limits.value) < 1e-7) return shape
  const value =
    target <= limits.min
      ? limits.min
      : target >= limits.max
        ? limits.max
        : clamp(Math.round(target / limits.step) * limits.step, limits.min, limits.max)
  if (Math.abs(value - limits.value) < 1e-7) return shape
  if (!isLocal(key)) return resolveHull(replace(shape, i, key, value))
  // Solve for the station input producing the requested *finished* size.
  // The socket blend and global multipliers are monotone at a fixed x.
  // Approach a clamped endpoint from the interior so a later modifier
  // change cannot expose an extreme hidden control point.
  const input = (sign: number) => resolveHull(replace(shape, i, key, sign * 100)).sections[i][key]
  let a = input(-1),
    b = input(1)
  const aim = clamp(value, limits.min + 1e-7, limits.max - 1e-7)
  for (let j = 0; j < 24; j++) {
    const mid = (a + b) / 2
    if (read(replace(shape, i, key, mid), i, key) < aim) a = mid
    else b = mid
  }
  return resolveHull(replace(shape, i, key, Math.round((a + b) * 5e5) / 1e6))
}

// Sweep angle of the root-to-tip chord of the actual leading edge.
export function sweepAngle(shape: HullShape) {
  const upper = wing(1, 1, shape),
    a = upper(1, 0),
    b = upper(1, 1)
  return (Math.atan2(a[0] - b[0], b[2] - a[2]) * 180) / Math.PI
}
export function format(shape: HullShape, key: Field, value: number) {
  if (key === 'wingSweep') return sweepAngle(shape).toFixed(1) + '°'
  if (key === 'fairingWidth' || key === 'crown') return Math.round(value * 100) + '%'
  if (key === 'curvature') return value.toFixed(2)
  const q = Math.abs(value) < 0.005 ? 0 : value
  return (key === 'center' && q > 0 ? '+' : '') + q.toFixed(2) + ' m'
}
