type Point = { x: number; z: number }
export const grassArrivalMs = 180

// Keep the two rings between the short lawn and the distant turf ahead of
// the ship. A field needs time both to sow and to fade in. This is a hint
// for the queue, never a change to the ring drawn by the camera.
export function grassFlight() {
  let siteX = NaN, siteZ = NaN, eyeX = NaN, eyeZ = NaN
  return (
    site: Point, x: number, z: number, above: number, gaze: Point & { y: number },
    fov: number, aspect: number, ms: number,
  ) => {
    const dx = siteX - site.x, dz = siteZ - site.z
    const orbit = Math.hypot(x - eyeX - dx, z - eyeZ - dz)
    siteX = site.x
    siteZ = site.z
    eyeX = x
    eyeZ = z

    // A camera tilt, a change of survey and a parked orbit are not flight.
    // Keep nearest-first order close to the ground and when looking
    // straight down at the landing site.
    const step = Math.hypot(dx, dz)
    if (!(above > 12 && above < 500 && step >= 1 && step < 96 && orbit < Math.max(1, step / 3))) return
    const flat = Math.hypot(gaze.x, gaze.z)
    const width = Math.tan(fov / 2) * Math.max(1, aspect)
    const overhead = flat <= -gaze.y * width
    if (overhead && (above < 24 || step < 4)) return
    const ax = flat ? gaze.x / flat : 0, az = flat ? gaze.z / flat : 0
    // Allow one frame to dispatch, then the 180 ms arrival ramp. Match
    // its 50 ms advancement cap, without forecasting past one 128 m square.
    const frames = Math.min(6, 128 / step, 1 + grassArrivalMs / Math.max(1, Math.min(50, ms)))
    const leadX = dx * frames, leadZ = dz * frames

    // Rank by useful time left when the answer reaches the camera.
    // A plot crossing the centre of its ring in front of the craft has
    // the longest chance of contributing through the whole arrival ramp.
    function field(u: number, v: number, side: number, reach: number) {
      const along = u * ax + v * az, cross = Math.abs(u * az - v * ax)
      if (!overhead && (along < above * .75 || cross > along * width + side / 2)) return Infinity
      const middle = .7 * reach
      const error = Math.abs(Math.hypot(u, v, above) - middle)
      return 2 * (error + (overhead ? 0 : cross)) / middle + side / 64
    }
    return { leadX, leadZ, field }
  }
}

export type GrassFlight = NonNullable<ReturnType<ReturnType<typeof grassFlight>>>
