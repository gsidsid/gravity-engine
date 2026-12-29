import { cell, detail, quads, top } from './tile.ts'
import { supported } from './nearby.ts'

type Point = { x: number, y: number, z: number }
type Range = { four: number, two: number }
type Family = {
  level: number, x: number, z: number,
  direct: number, weight: number, moment: number
}

const side = cell * quads
const radius = side << top
const first = .32

/** Time for one occupied queue to turn over, in flight seconds. Blend
 * over one queue of replies. A stop, jump or spare capacity starts a
 * fresh estimate instead of inheriting the previous crossing's delay. */
export function queueDelay(previous: number, travel: number, speed: number,
  issued: number, waiting: number, slots: number) {
  const seconds = travel / speed
  if (!(speed > 2 * side && seconds > 0 && seconds < .5 && issued >= slots)) return 0
  return Math.min(.5, (previous + seconds) / (1 + (issued - waiting) / slots))
}

/** Allow extra lead only when even two more requests can miss the
 * nearest crossing. Include all four siblings in the delivery cost. */
export function delayedFamily(delay: number, slots: number) {
  return delay * (1 + 2 / slots) > first ? delay * (1 + 4 / slots) : 0
}

// There are at most 256 possible rows or columns of 256 m parents.
// A numeric key avoids allocating a string at every sample on the arc.
const key = (level: number, x: number, z: number) => (level * 256 + x) * 256 + z

/** Rank complete families along a fast bank and in front of the lens.
 * The camera can look sideways or backwards. A straight extrapolation
 * from the nose misses the shoulder of the turn, while a centre line
 * alone leaves a coarse flank in view. Nothing here changes the split
 * criteria, the number of workers, or which meshes may be displayed. */
export function flightPressure(
  eye: Point, course: Point, gaze: Point, reach: Range,
  turn: number, drop: number, ground: (x: number, z: number) => number,
  request: (level: number, x: number, z: number, rank: number) => void,
  lookup?: (level: number, x: number, z: number) => { mesh?: object, asked: boolean } | undefined,
  relief?: (level: number, x: number, z: number) => number,
  delivery = 0,
) {
  const speed = Math.hypot(course.x, course.z)
  if (!(speed > 2 * side)) return
  // Start where the next batch could still be useful. A pilot at 4x
  // speed crosses more than one 512 m tile while those packets arrive.
  // Beyond the close sweep only predict the broad support for a turn.
  const horizon = Math.min(2.4, 12 * side / speed)
  const near = 1.35, scan = .9, interval = .42
  const stride = 100 / speed
  const families = new Map<number, Family>()
  function include(t: number, x: number, z: number, first: number, weight: number) {
    if (x < -radius || x >= radius || z < -radius || z >= radius) return
    for (let level = first; level <= 4; level++, weight *= .75) {
      const span = side * 2 ** level
      const i = Math.floor(x / span), j = Math.floor(z / span)
      if (level <= 0 && !supported(level, i, j, false)) continue
      const id = key(level, i, j)
      let f = families.get(id)
      if (!f) {
        f = { level, x: i, z: j, direct: Infinity, weight: 0, moment: 0 }
        families.set(id, f)
      }
      if (weight === 0) f.direct = Math.min(f.direct, t)
      else {
        f.weight += weight
        f.moment += weight * t
      }
    }
  }

  const flat = Math.hypot(gaze.x, gaze.z)
  const pitch = Math.atan2(-gaze.y, flat)
  const dx = flat ? gaze.x / flat : 1, dz = flat ? gaze.z / flat : 0
  // All four support siblings must be resident or in flight. An
  // imminent 4 m crossing can overlap their delivery. For the longer
  // 8 m forecast, require its own 16 m parent to be resident first.
  function provisioned(level: number, x: number, z: number) {
    if (!lookup) return false
    for (let k = 0; k < 4; k++) {
      const i = (x & ~1) + (k & 1), j = (z & ~1) + (k >> 1)
      const n = lookup(level, i, j)
      if (n?.mesh) continue
      if (!n?.asked || (level === 1 && i === x && j === z)) return false
    }
    return true
  }
  // Extend the narrow strip only when flight and view stay within half
  // an 8 m family's width of one another over the close forecast.
  const steady = !turn && !!lookup
  const forwardSpeed = flat ? dx * course.x + dz * course.z : 0
  const aligned = steady && forwardSpeed > 0 &&
    Math.abs(dx * course.z - dz * course.x) * near < side
  let checked = -1, supplied = false
  let n = 0
  for (let t = first; t <= horizon; t += stride) {
    const along = turn ? Math.sin(turn * t) / turn : t
    const across = turn ? (1 - Math.cos(turn * t)) / turn : 0
    const x = eye.x + along * course.x - across * course.z
    const z = eye.z + along * course.z + across * course.x
    if (t > near) {
      // Reuse the ordinary two-second crossing forecast when its 16 m
      // support is already arriving. Check each block only once.
      if (aligned && t <= 2 && x >= -radius && x < radius && z >= -radius && z < radius) {
        const i = Math.floor(x / (2 * side)), j = Math.floor(z / (2 * side))
        const id = key(1, i, j)
        if (id !== checked) {
          checked = id
          supplied = provisioned(1, i, j)
        }
      }
      include(t, x, z, supplied && t <= 2 ? 1 : 3, 0)
      continue
    }
    // Allow for the remaining climb before a close family could arrive.
    // During a dive a short-lived downward acceleration may level off.
    const h = Math.max(50, eye.y + t * course.y - .25 * t * t * t * drop - ground(x, z))
    const clearance = h + .3 * Math.max(0, course.y) - 15
    include(t, x, z, clearance < reach.two ? -1 : clearance < reach.four ? 0 : 1, 0)
    // An 8 m family touching the corner of a 128 m block cannot split
    // until the diagonal block has 64 m children. Give it a later rank
    // than the direct crossing so it cannot displace that forecast.
    const span = 2 * side
    if (clearance >= reach.four && clearance < span * detail) {
      const i = Math.floor(x / span) & 7, j = Math.floor(z / span) & 7
      if ((i === 0 || i === 7) && (j === 0 || j === 7))
        include(t + near / 2, x + (i ? span : -span), z + (j ? span : -span), 4, 0)
    }

    // Even a complete 4 m family has to withdraw beside a 64 m
    // neighbour. On a bank protect the next interval on either side,
    // whichever way we look. Looking back within 60 degrees of the
    // tail, the crossing stays in view for the whole close sweep.
    if ((turn && t <= interval || forwardSpeed < -.5 * speed) && clearance < reach.four) {
      const i = Math.floor(x / side) & 7, j = Math.floor(z / side) & 7
      if (i === 0 || i === 7) include(t + interval, x + (i ? side : -side), z, 3, 0)
      if (j === 0 || j === 7) include(t + interval, x, z + (j ? side : -side), 3, 0)
    }

    // Sample a small cone at most once per 300 m. Weight the centre of
    // the view and give a fraction of each vote to supporting ancestors.
    if (n++ % 3 || t > scan || pitch < -.35) continue
    for (let row = 0; row < 5; row++) {
      const tilt = pitch + .37 - .16 * row
      if (tilt < .065) break
      const range = h / Math.sin(tilt)
      if (range > 10_500) break
      const forward = range * Math.cos(tilt)
      for (let i = -2; i <= 2; i++) {
        const offset = i * range * .32
        const r = Math.hypot(range, offset)
        const first = r < reach.four ? 0 : Math.max(1, Math.ceil(Math.log2(r / (side * detail))))
        include(t, x + forward * dx + offset * dz, z + forward * dz - offset * dx,
          first, 1 / (1 + .4 * Math.abs(i)))
      }
    }
  }

  for (const { level, x, z, direct, weight, moment } of families.values()) {
    // A direct crossing pays for the supporting 8 m and wider families
    // first. Advancing a lone 2 m packet would leave it hidden until all
    // those parents and siblings were complete.
    // Once support has its slots, waiting a second time can put the
    // last sibling behind the aircraft. Advance one family interval.
    const ready = steady && direct < Infinity && (level === 0 || aligned && level === 1) &&
      (direct > near || provisioned(level, x, z))
    const path = direct - .02 * level + (level <= 0 ? interval - .04 * level : 0)
      - (ready ? interval : 0)
    const votes = 3 * weight / 8
    const view = votes > 1 ? 1.25 + .5 * moment / weight - .16 * Math.log2(votes) - .025 * level : Infinity
    if (Math.min(path, view) > horizon) continue
    let shoulder = view
    if (aligned && view < Infinity) {
      // On a steady bearing, prefer the centre of the lens. Count the
      // lateral distance in family widths, giving the common 32/64 m
      // support a small head start over a more speculative flank.
      const span = side * 2 ** level
      const across = Math.abs((x + .5 - eye.x / span) * dz - (z + .5 - eye.z / span) * dx)
      shoulder += .25 * Math.max(0, across - .5) - (level >= 3 ? .1 : 0)
    }
    // When the view trails the ship, the next broad ridge can enter
    // the picture long before the direct path crosses it. Advance only
    // a surveyed family with visible relief and repeated lens votes.
    if (forwardSpeed < 0 && level === 4 && view < Infinity && relief && relief(level, x, z) > 12)
      shoulder -= .7
    // On a climbing turn the edge of the view can catch a resident
    // 32 m ridge before its 16 m children reach the front of the queue.
    // Advance a lightly sampled ridge by one delivery interval only
    // if we cover less than its width over the view and that interval.
    // A faster sweep would spend the same slots behind the lens.
    if (level === 2 && view < Infinity && votes < 2 && !aligned && forwardSpeed > .9 * speed &&
        course.y > .2 * speed && speed * (scan + interval) < 4 * side &&
        relief && relief(level, x, z) > 18)
      shoulder -= interval
    // A sharp 32 m parent on the actual bank can hold up every finer
    // group below it. Advance that crossing one interval only if the
    // flight still fits inside one parent over the scan and delivery.
    if (delivery && turn && level === 2 && direct < Infinity &&
        speed * (scan + Math.max(interval, delivery)) < 4 * side &&
        relief && relief(level, x, z) > 18)
      shoulder = Math.min(shoulder, path - interval)
    request(level, x, z, -1.7 + .19 * Math.min(path, shoulder))
  }
}
