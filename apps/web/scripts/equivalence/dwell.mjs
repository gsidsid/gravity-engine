// Offline ranking experiment only. World coordinates in metres, time in
// seconds, vertical FOV in radians. A yaw of zero looks along positive Z.
const windowSeconds = .25
const stops = .25
const samples = 4

export function weight(tree, eye) {
  const dx = tree.x - eye.x, dz = tree.z - eye.z
  const dy = tree.y + .5 * tree.h - eye.y
  const s = Math.sin(eye.yaw), c = Math.cos(eye.yaw)
  const depth = dx * s + dz * c, right = dx * c - dz * s
  const v = Math.tan(.5 * eye.fov), u = v * 16 / 9
  const radius = .65 * tree.h
  // Test the sphere against the near and four unnormalized side planes.
  // Never discard an entering crown just because its foot is off-screen.
  if (depth < -radius ||
      Math.abs(right) > depth * u + radius * Math.sqrt(1 + u * u) ||
      Math.abs(dy) > depth * v + radius * Math.sqrt(1 + v * v)) return 0
  const z = Math.max(.001, depth)
  const pixels = Math.min(1080, 540 * tree.h / (z * v))
  const eccentricity2 = (right / (z * u)) ** 2 + (dy / (z * v)) ** 2
  return pixels * (.25 + .75 / (1 + eccentricity2))
}

// Expected exposure in weighted pixel-seconds after the worker finishes.
// Blend a stationary branch with constant motion at the current lens.
// The stop probability and cut limits are hypotheses, not measured rates.
export function forecast(tree, eye, previous, dt, wait = 0) {
  const stationary = windowSeconds * weight(tree, eye)
  if (!previous || !(dt > 0 && dt <= .25) || !Number.isFinite(wait) || wait < 0) return stationary
  const dx = eye.x - previous.x, dy = eye.y - previous.y, dz = eye.z - previous.z
  const turn = eye.yaw - previous.yaw
  const yaw = Math.atan2(Math.sin(turn), Math.cos(turn))
  const zoom = Math.tan(.5 * eye.fov) / Math.tan(.5 * previous.fov)
  if (Math.abs(yaw) > Math.min(.45, 3 * dt) || zoom < 1 / 1.2 || zoom > 1.2 ||
      dx * dx + dy * dy + dz * dz > (600 * dt) ** 2) return stationary
  if (!(dx || dy || dz || yaw)) return stationary
  let sum = 0
  for (let i = 0; i < samples; i++) {
    const k = (wait + windowSeconds * (i + .5) / samples) / dt
    sum += weight(tree, {
      x: eye.x + dx * k, y: eye.y + dy * k, z: eye.z + dz * k,
      yaw: eye.yaw + yaw * k, fov: eye.fov,
    })
  }
  return stops * stationary + (1 - stops) * windowSeconds * sum / samples
}
