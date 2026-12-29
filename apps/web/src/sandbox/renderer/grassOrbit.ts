type Position = { x: number; y: number; z: number }

/**
 * Look down the same orbit as the active exterior camera. It travels
 * along a sphere around the hull, so using the current horizontal
 * coordinates alone misses the plots nearest the lens after a tilt.
 * This is only a hint for idle workers, never a visibility decision.
 */
export function grassOrbit() {
  let lastX = NaN, lastY = NaN, lastZ = NaN, dwell = 0
  const low = { x: 0, y: 0, z: 0 }
  return (x: number, y: number, z: number, camera: Position | undefined,
          elapsedMs: number, height: (x: number, z: number) => number) => {
    // Camera coordinates in the terrain frame move in flight even if
    // the ship-relative view is locked. Never speculate on a flyby.
    const step = Math.hypot(x-lastX, y-lastY, z-lastZ)
    lastX = x; lastY = y; lastZ = z
    dwell = step < .04 ? dwell + Math.max(0, Math.min(50, elapsedMs)) : 0
    if (dwell < 220 || !camera || camera.y < 4) return
    const flat = Math.hypot(camera.x, camera.z)
    const radius = Math.hypot(flat, camera.y)
    if (!(flat >= 8 && radius <= 80 && radius-flat < 16)) return
    if (y - camera.y - height(x-camera.x, z-camera.z) > 10) return
    const extension = (radius-flat)/flat
    low.x = x + extension*camera.x
    low.z = z + extension*camera.z
    low.y = Math.max(y - camera.y, height(low.x,low.z) + 1)
    return low
  }
}
