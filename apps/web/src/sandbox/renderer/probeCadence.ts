type Sample = {
  time: number
  eye: { x: number; y: number; z: number } // in the terrain chart
  clearance: number
  safe: boolean // open terrain, reliable altimetry and no nearby hazards
  reset: boolean
  jump: boolean // from probeTravel
  moved: boolean // the independent focus moved
  pending: boolean // the back cube still has pairs to draw
  due: boolean // ordinary interval since the last request has expired
}

/** Step once per active draw. Signal completion only when all six faces
 * are published. The separate hover experiment is off in normal flight. */
export function probeCadence(paceHover = false) {
  let time = NaN, x = 0, y = 0, z = 0, height = NaN
  let vx = 0, vy = 0, vz = 0, tracked = false
  let request: 'full' | 'cycle' | undefined
  let fresh = false, held = false
  let anchor: Sample['eye'] | undefined, completed = -Infinity
  let delayed = false

  function step(s: Sample): 'full' | 'cycle' | 'wait' {
    const dt = s.time - time, dx = s.eye.x - x, dy = s.eye.y - y, dz = s.eye.z - z
    const distance = Math.hypot(dx, dy, dz)
    const open = s.safe && Number.isFinite(s.clearance) && s.clearance >= 8
    // Subtracting two absolute simulation times can round a 125 ms
    // step up. Allow a microsecond without accepting a delayed tick.
    const stride = open && !s.reset && !s.moved && !s.pending &&
      dt > 0 && dt <= .125001 && distance <= 600 * dt &&
      s.clearance >= Math.max(128, 2 * distance) && Math.abs(s.clearance - height) <= 8
    // At low clearance, only bridge a normal stride over the 64 m threshold
    // when the previous draw published a full cube at the predicted pace.
    const skip = s.jump && fresh && stride && tracked && distance > 64 &&
      s.clearance < Math.max(256, 4 * distance) &&
      (dx - vx * dt) ** 2 + (dy - vy * dt) ** 2 + (dz - vz * dt) ** 2 <= (8 + .1 * distance) ** 2
    if (stride) {
      vx = dx / dt
      vy = dy / dt
      vz = dz / dt
    }
    tracked = stride
    time = s.time
    height = s.clearance
    x = s.eye.x
    y = s.eye.y
    z = s.eye.z

    // The first pair fixes the eye for all three draws. Measure drift from
    // that eye, even when the caller reuses its vector or the terrain moves.
    if (!open || s.moved || dt < 0 || (anchor && Math.hypot(x - anchor.x, y - anchor.y, z - anchor.z) > 2))
      anchor = undefined
    const hover = paceHover && !!anchor && time >= completed && time - completed <= .25
    // Pay back a held stride on the very next draw, even if the pilot stops
    // or the next displacement falls short of the ordinary jump threshold.
    const force = s.reset || held || (delayed && (!open || s.moved)) || (s.jump && !skip)
    held = skip
    fresh = false
    delayed = !force && !skip && !s.pending && s.due && hover
    if (!force && (skip || s.pending || (!s.moved && (!s.due || hover)))) {
      // A full capture must have been published on its own draw to be fresh.
      if (request === 'full') request = undefined
      return 'wait'
    }
    anchor = paceHover && open ? { x, y, z } : undefined
    completed = -Infinity
    request = force ? 'full' : 'cycle'
    return request
  }

  function complete() {
    if (!request) return
    fresh = request === 'full'
    completed = time
    request = undefined
  }
  return { step, complete }
}
