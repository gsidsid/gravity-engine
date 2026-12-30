/** The eye can be a long way from a parked craft. Only keep plots for a
 * likely return when the craft itself has stayed in place. Measure in the
 * survey's moving frame, independent of the lens and drawing resolution. */
export function parkedCraft() {
  let x = NaN, y = NaN, z = NaN, still = 0
  return (site: { x: number; y: number; z: number }, ms: number) => {
    const dx = x - site.x, dy = y - site.y, dz = z - site.z
    if (!(dx * dx + dy * dy + dz * dz < 0.25)) {
      x = site.x
      y = site.y
      z = site.z
      still = 0
    } else still += Math.min(50, Math.max(0, ms))
    return still >= 200
  }
}

/** Completed, disabled meshes from one survey only. Bound both buffer
 * payload and scene nodes. Returning to a plot transfers ownership back
 * to the active map. Retire old plots gradually after takeoff. */
export function plotCache<T>(maxPlots: number, maxBytes: number, release: (plot: T) => void) {
  const saved = new Map<string, { plot: T; bytes: number }>()
  let bytes = 0
  function take(key: string) {
    const entry = saved.get(key)
    if (!entry) return
    saved.delete(key)
    bytes -= entry.bytes
    return entry.plot
  }
  function trim(count = saved.size) {
    for (const key of saved.keys()) {
      if (count-- <= 0) break
      release(take(key)!)
    }
  }
  return {
    take,
    trim,
    keep(key: string, plot: T, size: number) {
      if (maxPlots < 1 || !(size >= 0 && size <= maxBytes)) {
        release(plot)
        return
      }
      const old = take(key)
      if (old) release(old)
      while (saved.size >= maxPlots || bytes + size > maxBytes) trim(1)
      saved.set(key, { plot, bytes: size })
      bytes += size
    },
    get bytes() { return bytes },
    get size() { return saved.size },
  }
}
