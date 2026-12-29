/** A whole, ordered snapshot of the far herbs. Only populated 11 m
 * squares travel. Each square starts with its grid address and the two
 * counts of floats. A partial snapshot must never replace a visible one. */
export type HerbBeds = { x: number; z: number; range: number; cells: Float32Array }

/** Prefer the ring with more coverage around the actual eye. A completed
 * full ring can also replace a short cold-start patch at the same centre. */
export function betterBeds(
  next: HerbBeds, x: number, z: number, range: number,
  centreX: number, centreZ: number, current: number,
) {
  if (next.range !== range) return false
  const d = Math.hypot(x - next.x, z - next.z)
  if (d > range) return false
  if (!current) return true
  const before = Math.hypot(x - centreX, z - centreZ)
  // A zoom-out retires the old fringe even if the eye has not moved.
  return d < before || (range !== current && range - d >= Math.min(range, current) - before)
}

/** A local job may need several frames. Drop it before the generator
 * commits its cache if the camera has turned back toward the old patch.
 * Keep making forward progress even when both patches are behind. */
export function staleBeds(
  goal: { x: number; z: number; range: number }, x: number, z: number, range: number,
  centreX: number, centreZ: number, current: number,
) {
  if (!current) return false
  if (goal.range !== range) return true
  const before = Math.hypot(x - centreX, z - centreZ)
  return before <= current && range - Math.hypot(x - goal.x, z - goal.z) < Math.min(current, range) - before
}

export function packBeds(packet: Float32Array, start: number, limit = packet.length) {
  let at = start
  function put(i: number, j: number, flowers: Float32Array, reeds: Float32Array) {
    const n = flowers.length, m = reeds.length
    if (!n && !m) return
    if (at + 4 + n + m > limit) {
      at = Infinity
      return
    }
    packet[at++] = i
    packet[at++] = j
    packet[at++] = n
    packet[at++] = m
    packet.set(flowers, at)
    packet.set(reeds, at + n)
    at += n + m
  }
  return { put, get end() { return at } }
}

export function validBeds(cells: Float32Array) {
  for (let k = 0; k < cells.length;) {
    const n = cells[k + 2], m = cells[k + 3]
    if (!Number.isInteger(cells[k]) || !Number.isInteger(cells[k + 1]) ||
        !(n >= 0 && m >= 0 && n + m > 0 && n % 8 === 0 && m % 8 === 0 && k + 4 + n + m <= cells.length)) return false
    k += 4 + n + m
  }
  return true
}
