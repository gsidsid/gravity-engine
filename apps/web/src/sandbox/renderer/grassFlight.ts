type Point = { x: number; z: number }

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
    // Keep the original nearest-first order within reach of the close
    // colour map, including looking straight down at the landing site.
    const step = Math.hypot(dx, dz)
    if (!(above > 12 && above < 500 && step >= 1 && step < 96 && orbit < Math.max(1, step / 3))) return
    const flat = Math.hypot(gaze.x, gaze.z)
    const width = Math.tan(fov / 2) * Math.max(1, aspect)
    const overhead = flat <= -gaze.y * width
    if (overhead && (above < 24 || step < 4)) return
    const ax = flat ? gaze.x / flat : 0, az = flat ? gaze.z / flat : 0
    // Allow one frame to dispatch, then the 180 ms arrival ramp. Match
    // its 50 ms advancement cap, without forecasting past one 128 m square.
    const frames = Math.min(6, 128 / step, 1 + 180 / Math.max(1, Math.min(50, ms)))
    const leadX = dx * frames, leadZ = dz * frames

    function underLens(u: number, v: number, side: number) {
      const along = u * ax + v * az
      return along >= 0 && Math.abs(u * az - v * ax) <= along * width + side / 2
    }

    // A colour chart is just eight blocks wide. Its two finest levels
    // can turn over completely in a frame. Fill the long-lived ground
    // under the view first, before spending the same slots on fine work.
    // Broad squares precede the first field (rank -.5), then come the
    // 32 m squares. +100 defers a block without cancelling it.
    function chart(u: number, v: number, side: number, ordinary: number) {
      if (side < 32) return 100 + ordinary
      if (!overhead && !underLens(u, v, side) && !underLens(u - leadX, v - leadZ, side))
        return 100 + ordinary
      return -side / 128 + ordinary / 1024
    }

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
    return { leadX, leadZ, chart, field }
  }
}

export type GrassFlight = NonNullable<ReturnType<ReturnType<typeof grassFlight>>>
