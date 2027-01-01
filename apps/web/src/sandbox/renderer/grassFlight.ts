import { patient, wait, type Slices } from '../view/slices.ts'

/** A visible shared terrain can keep drawing its old stand while the new
 * one fills in. Never hold a synchronous build or an exhausted survey. */
export function* overlapGrass(frame: () => number, needed: () => boolean): Slices<void> {
  if (!patient() || !needed()) return
  const first = frame(), until = performance.now() + 680
  do {
    yield wait
  } while (patient() && frame() - first < 11 && performance.now() < until && needed())
}

type Point = { x: number; z: number }
export const grassArrivalMs = 180

// Keep the two rings between the short lawn and the distant turf ahead of
// the ship. A field needs time both to sow and to fade in. This is a hint
// for the queue, never a change to the ring drawn by the camera.
export function grassFlight() {
  let following = false
  let siteX = NaN, siteZ = NaN, eyeX = NaN, eyeZ = NaN
  return (
    site: Point, x: number, z: number, above: number, gaze: Point & { y: number },
    fov: number, aspect: number, ms: number, swept = false,
  ) => {
    const dx = x - eyeX, dz = z - eyeZ
    const east = siteX - site.x, south = siteZ - site.z
    const travel = Math.hypot(east, south), orbit = Math.hypot(dx - east, dz - south)
    siteX = site.x
    siteZ = site.z
    eyeX = x
    eyeZ = z

    // Forecast from the actual eye while the ship accounts for most of
    // its movement. A dolly changes the speed at which the ground passes.
    // A parked orbit, a camera jump or a change of chart is not flight.
    // A swept request already covers the interval between now and arrival.
    const opening = !following && !swept
    following = false
    const step = Math.hypot(dx, dz)
    if (!(above > 12 && above < 500 && travel >= 1 && travel < 96 &&
          step >= 1 && step < 96 && orbit < Math.max(1, travel / 2))) return
    const flat = Math.hypot(gaze.x, gaze.z)
    const width = Math.tan(fov / 2) * Math.max(1, aspect)
    const overhead = flat <= -gaze.y * width
    if (overhead && (above < 24 || step < 4)) return
    const ax = flat ? gaze.x / flat : 0, az = flat ? gaze.z / flat : 0
    // Allow one frame to dispatch, then the 180 ms arrival ramp. Match
    // its 50 ms advancement cap, without forecasting past one 128 m square.
    const frames = Math.min(6, 128 / step, 1 + grassArrivalMs / Math.max(1, Math.min(50, ms)))
    const leadX = dx * frames, leadZ = dz * frames

    const forward = !overhead && dx * ax + dz * az > 0
    following = forward

    // Rank by useful time left when the answer reaches the camera.
    // A plot crossing the centre of its ring in front of the craft has
    // the longest chance of contributing through the whole arrival ramp.
    function field(u: number, v: number, side: number, reach: number) {
      // The first batch leaving a parked ring needs to cover the gap
      // to the full lead. This changes ranking, never admission or LOD.
      if (opening && forward && frames > 2) {
        u += (frames - 2) * dx
        v += (frames - 2) * dz
      }
      const along = u * ax + v * az, cross = Math.abs(u * az - v * ax)
      if (!overhead && (along < above * .75 || cross > along * width + side / 2)) return Infinity
      const middle = .7 * reach
      const error = Math.abs(Math.hypot(u, v, above) - middle)
      return 2 * (error + (overhead ? 0 : cross)) / middle + side / 64
    }
    // Only count a field whose inscribed circle crosses the centre of
    // the view. There is no preferred row looking straight down.
    function centred(u: number, v: number, side: number) {
      return !overhead && Math.abs((u - leadX) * az - (v - leadZ) * ax) <= side / 2
    }
    return { leadX, leadZ, field, centred }
  }
}

export type GrassFlight = NonNullable<ReturnType<ReturnType<typeof grassFlight>>>
