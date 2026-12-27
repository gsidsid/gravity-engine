type Point = { x: number; y: number; z: number }

// Track the probe eye in the terrain chart, where a recentered ship still
// moves. A 30 Hz pilot at four times Kestrel speed travels 71 m per frame.
// Rebuilding all six faces after every 64 m step makes a late frame even
// more likely. Only continue a cycle when the prior velocity predicted the
// new eye, well above the ground. A jump still requests all six faces.
export function probeTravel() {
  let x = 0, y = 0, z = 0, last = NaN
  let vx = 0, vy = 0, vz = 0, tracked = false
  const result = { jump: true, period: .25 }
  return (time: number, eye: Point, clearance: number, reset: boolean) => {
    const dt = time - last, dx = eye.x - x, dy = eye.y - y, dz = eye.z - z
    const distance = Math.sqrt(dx*dx + dy*dy + dz*dz)
    const valid = !reset && dt > 0 && dt <= .125 && distance <= Math.min(240, 2500*dt) &&
      Number.isFinite(clearance) && clearance >= Math.max(256, 4*distance)
    const predicted = valid && tracked &&
      (dx - vx*dt)**2 + (dy - vy*dt)**2 + (dz - vz*dt)**2 <= (8 + .1*distance)**2
    result.jump = reset || (distance > 64 && !predicted)
    // At high speed request a fresh observation sooner than the normal
    // quarter second. Allow an anchored cycle to finish before starting it.
    result.period = predicted && distance > 1120*dt
      ? Math.min(.25, Math.min(280, .4*clearance)*dt/distance)
      : .25
    if (valid) {
      vx = dx/dt
      vy = dy/dt
      vz = dz/dt
    }
    tracked = valid
    x = eye.x
    y = eye.y
    z = eye.z
    last = time
    return result
  }
}
