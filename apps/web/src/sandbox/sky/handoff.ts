/** A first chart behind the opaque launch cover can light the very
 * first flight frame. In an exposed flight ease it in, even after a
 * stall. Later weather changes already interpolate the map itself. */
export function arrival() {
  let last: number | undefined, progress = 0
  return (available: boolean, seconds: number, preparing = false) => {
    if (!available) {
      last = undefined
      return (progress = 0)
    }
    if (preparing) progress = 1
    else if (last !== undefined) progress = Math.min(1, progress + Math.max(0, Math.min(0.1, (seconds - last) / 0.45)))
    last = seconds
    return progress * progress * (3 - 2 * progress)
  }
}

/** A smooth zoom can cross hundreds of metres between frames. Permit an
 * extended shutter only when the last two displacements agree. A change
 * of half the shorter step, a stop or a reversal has no support. */
export function cloudContinuity(current: ArrayLike<number>, previous: ArrayLike<number>) {
  let delta = 0, a = 0, b = 0
  for (let i = 0; i < 3; i++) {
    delta += (current[i] - previous[i]) ** 2
    a += current[i] ** 2
    b += previous[i] ** 2
  }
  const shorter = Math.min(a, b)
  return shorter > 0 ? Math.max(0, 1 - 4 * delta / shorter) ** 2 : 0
}

/** A point every third pixel along each axis. At 1080p this traces the
 * same number of rays as every fourth pixel, with nine frames between
 * direct samples of a point instead of sixteen. The planet itself uses
 * its own four-phase reconstruction and retains its resolution. */
export const cloudBlock = 3
export const cloudTurns = (block: number) =>
  block === 2
    ? ([[0, 0], [1, 1], [1, 0], [0, 1]] as const)
    : ([[0, 0], [2, 2], [0, 2], [2, 0], [1, 1], [0, 1], [2, 1], [1, 0], [1, 2]] as const)

export function cloudGrid(width: number, height: number, block: number) {
  const maxPixels = block === 2 ? 2.1e6 : 1440 * 810
  const share = Math.min(1, Math.sqrt(maxPixels / (width * height))) / block
  return [width, height].map((v) => Math.max(4, Math.ceil(v * share)))
}
