type Gaze = { x: number; y: number; z: number }

// The same signed lattice as the root table. 32 plots cover 128 m,
// wider than the largest lawn and its guard on both sides together.
export const plotWrap = 32
export function plotIndex(i: number, j: number) {
  return (((j % plotWrap) + plotWrap) % plotWrap) * plotWrap + ((i % plotWrap) + plotWrap) % plotWrap
}

/** A low camera moving around a stationary craft can cross several plots
 * each frame. Give the first field of tufts and the plots under the next
 * view priority over fine ground colour. The normal six worker slots and
 * all the visibility tests still apply. */
export function grassSweep(span: number) {
  let east = NaN, south = NaN, weight = 0
  const ready = new Float32Array(plotWrap * plotWrap)
  return (x: number, z: number, above: number, gaze: Gaze, fov: number,
          aspect: number, ms: number, parked: boolean, whole: boolean) => {
    const dx = x - east, dz = z - south
    east = x
    south = z
    const travel = Math.hypot(dx, dz)
    const half = Math.tan(fov / 2), flat = Math.hypot(gaze.x, gaze.z)
    // Reject a jump, a change of survey and any flight forecast. A
    // steady view keeps its cover until the ordinary queue has caught up.
    if (!(parked && travel < 5 * span && above >= 0 && above < 7 * span &&
          half > 0 && flat > .1 && half * flat > gaze.y && ms > 0)) {
      weight = 0
      return
    }
    const moving = travel > .09 * span && above < 4 * span
    if (moving) weight = Math.min(1, weight + Math.min(ms, 50) / 80)
    else if (whole) weight = Math.max(0, weight - Math.min(ms, 50) / 180)
    if (!weight) return
    ready.fill(0)
    // Intersect the lower edge of the lens with local level ground.
    // Pulling back reveals new rows behind the eye sooner than the
    // ordinary forward sweep. Lead by about two frames in either case.
    const ux = gaze.x / flat, uz = gaze.z / flat
    const edge = Math.min(6 * span, Math.max(2, above) * flat / Math.max(.2, half * flat - gaze.y))
    const frames = Math.min(dx * ux + dz * uz < 0 ? 2.4 : 1.85, 7.5 * span / Math.max(.1, travel))
    const width = half * aspect
    function rank(u: number, v: number, side: number, ordinary: number) {
      if (!moving) return ordinary
      const a = u - dx * frames, b = v - dz * frames
      const along = a * ux + b * uz, cross = Math.abs(a * uz - b * ux)
      const first = side > span
      if (along < edge - side || along > edge + (first ? 2 * side : 3 * span) ||
          cross > Math.max(edge, along) * width + side) return ordinary
      return Math.abs(along - edge - side / 2) + cross * .12 - (first ? 15 : 5) * span
    }
    return { ready, weight, moving, rank, advance: moving ? Math.min(.6, travel / (3 * span)) : 0 }
  }
}

export type GrassSweep = NonNullable<ReturnType<ReturnType<typeof grassSweep>>>
