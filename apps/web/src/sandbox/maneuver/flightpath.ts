import type { Knot, Triple } from '../simulation/schema.ts'
import { add, clamp, cross, mag, scale, sub, unit } from '../simulation/frames.ts'
import { atTime, trace, type Screen, type Window } from './trace.ts'

// Construct the gates in the chart frame, then project the actual corners.
// A screen-space tunnel would stay circular when approaching off axis and
// would appear to roll incorrectly relative to both craft and destination.
export function corridor(path: Knot[], now: number, ship: Triple, project: Screen, firings: Window[]) {
  if (path.length < 2) return []
  const first = path[0].time,
    end = path[path.length - 1].time
  // Anchor stationing to arrival, so that the gates pass the eye instead of
  // sticking to it as the pilot progresses. Keep a rolling horizon for long legs.
  const step = clamp((end - first) / 9, 0.8, 5)
  const out = []
  let lastRight: Triple | undefined
  const start = Math.ceil((end - now - 0.1) / step) - 1
  for (let n = start; n >= Math.max(0, start - 10); n--) {
    const time = end - n * step
    if (time <= now + 0.1 || time < first) continue
    const center = atTime(path, time)
    const a = atTime(path, time - 0.1),
      b = atTime(path, time + 0.1)
    const along = unit(sub(b.p, a.p))
    if (mag(along) < 0.9) continue
    const raw = cross(along, [0, 1, 0])
    let right = mag(raw) > 0.05 ? unit(raw) : unit(cross(along, [0, 0, 1]))
    if (lastRight && mag(sub(lastRight, right)) > Math.SQRT2) right = scale(right, -1)
    lastRight = right
    const up = cross(right, along)
    const speed = mag(center.v ?? sub(b.p, a.p))
    const r = clamp(2.6 + 0.16 * speed, 2.6, 12)
    const distance = mag(sub(center.p, ship))
    if (distance < r * 1.7) continue
    const corner = (x: number, y: number) =>
      project(add(center.p, add(scale(right, r * x), scale(up, 0.64 * r * y))))
    const corners = []
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        corners.push([corner(x * 0.61, y), corner(x, y), corner(x, y * 0.46)])
      }
    const p = project(center.p)
    const firing = firings.find((f) => f.from <= time && f.to > time)
    const size = Math.hypot(p.x - corners[0][1].x, p.y - corners[0][1].y)
    out.push({ corners, p, size, time, brake: firing?.phase === 'brake' })
  }
  return out
}

// Leave long coasts unpainted by the engine layer. Main thrust and braking
// have independent paths so two burns can never bridge an intervening coast.
export function ribbons(path: Knot[], now: number, project: Screen, firings: Window[]) {
  const points = trace(path, project, now, firings, 0.45)
  type Section = { drive: number; points: typeof points }
  const sections: Section[] = []
  for (let i = 1; i < points.length; i++) {
    const p = points[i]
    let section = sections.at(-1)
    if (!section || Math.sign(p.drive) !== Math.sign(section.drive)) {
      section = { drive: p.drive, points: [points[i - 1]] }
      sections.push(section)
    }
    section.points.push(p)
  }
  return sections
}
