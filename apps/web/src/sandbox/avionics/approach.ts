import { clamp, mag, sub } from '../simulation/frames.ts'
import type { Vertex, Waypoint } from '../maneuver/spline.ts'
import { vehicles, type Gear } from './vehicle.ts'

// These extra samples shape an automatic leg. They are not user speed
// gates. The steering loop, chart and isolated flight all use this curve.
export function shapeApproach(
  from: Vertex,
  end: Vertex,
  point: Waypoint,
  extension: number,
  system: Gear = vehicles.kestrel.gear,
) {
  if (point.seconds !== undefined) return
  const delta = sub(end.p, from.p)
  const reach = Math.hypot(delta[0], delta[2])
  const drift = Math.hypot(from.v[0], from.v[2])
  const gear = (1 - extension) * system.travelS

  if (point.land && (reach > 8 || drift > 6)) {
    // Brake over the selected site first. A single diagonal cubic can
    // enter a slope well short of the target even on a gentle approach.
    // Separate a fast, wings-level deceleration from the steep vertical
    // descent. Diving during the stop can consume the entire lift budget
    // and leave no vane authority for braking.
    const height = Math.max(clamp(6 + reach * 0.075, 6, 36),
      drift > 35 ? from.p[1] - end.p[1] - Math.min(90, reach / drift * 3) : 0)
    const sink = Math.min(Math.sqrt(height), 6)
    const overhead: Vertex = {
      p: [end.p[0], end.p[1] + height, end.p[2]],
      v: [0, -sink, 0],
      time: 0,
    }
    const distance = mag(sub(overhead.p, from.p))
    const through = (2 * distance) / Math.max(1, mag(from.v))
    const traverse = Math.min(through, Math.sqrt((6 * distance) / 2.65))
    const brake = drift > 35 ? 2 * reach / drift : Math.sqrt(6 * reach / 2.65)
    overhead.time = from.time + Math.max(2, traverse, brake, gear)
    end.via = [overhead]
    end.time = overhead.time + Math.min(2 * height / sink,
      Math.max(Math.sqrt(6 * height / 2.25), 1.5 * height / 26))
  } else if (point.land) {
    // Allow a below-hover recovery to wait out real mechanical travel.
    end.time = Math.max(end.time, from.time + gear + 1)
  } else if (!point.velocity && point.speed === 0 && drift < 35) {
    end.time = Math.max(end.time, from.time + Math.sqrt(6 * reach / 2.65),
      from.time + Math.abs(from.v[1]) / 2.5, from.time + drift * 1.35)
  }
}
