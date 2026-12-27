/** The diagonal of the real lens plus room to turn while workers fill a
 * neighbouring family. Use a sphere around the plot so no corner is lost. */
export function sight(fov: number, aspect: number) {
  const half = Math.min(Math.PI / 2, Math.atan(Math.tan(fov / 2) * Math.hypot(1, aspect)) + 0.18)
  return { sin: Math.sin(half), cos: Math.cos(half) }
}

export function inSight(
  cone: ReturnType<typeof sight> | undefined,
  along: number,
  distance2: number,
  radius: number,
) {
  if (!cone || distance2 <= radius * radius) return true
  const across = Math.sqrt(Math.max(0, distance2 - along * along))
  // A sphere centred just behind the camera may still cross a wide lens.
  return along * cone.cos + across * cone.sin > 0 && across * cone.cos - along * cone.sin <= radius
}
