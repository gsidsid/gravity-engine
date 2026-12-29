// Picture probes only. Read the signed linear camera depth already stored in
// the temporal image by resolveShader. A nearest copy preserves silhouettes,
// zero sky and negative ship depth, without copying a full-size float image.
// The browser recorder serializes this function and compareDepth separately.
export function depthReader(gl, width, height) {
  const pixels = new Float32Array(width * height * 4)
  let copy
  return (lumen, target = lumen.targets?.image?.[lumen.count & 1], material) => {
    if (!gl || !target?._framebuffer) return
    const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    const draw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
    const scissor = gl.isEnabled(gl.SCISSOR_TEST)
    try {
      if (scissor) gl.disable(gl.SCISSOR_TEST)
      if (!copy) {
        const current = gl.getParameter(gl.RENDERBUFFER_BINDING)
        copy = gl.createFramebuffer()
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, copy)
        const color = gl.createRenderbuffer()
        gl.bindRenderbuffer(gl.RENDERBUFFER, color)
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA16F, width, height)
        gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color)
        gl.bindRenderbuffer(gl.RENDERBUFFER, current)
        if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
          throw Error('Cannot copy the motion probe depth')
      } else gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, copy)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target._framebuffer)
      gl.blitFramebuffer(0, 0, target.width, target.height, 0, height, width, 0, gl.COLOR_BUFFER_BIT, gl.NEAREST)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, copy)
      // A failed read must not replay the preceding picture's depths.
      pixels[3] = NaN
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, pixels)
    } finally {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw)
      if (scissor) gl.enable(gl.SCISSOR_TEST)
    }
    const depth = new Float32Array(width * height)
    for (let i = 0; i < depth.length; i++) {
      const z = pixels[i * 4 + 3]
      if (!Number.isFinite(z)) return
      depth[i] = z
      if (material) material[i] = pixels[i * 4]
    }
    return depth
  }
}

// Trace both directions. A surface reprojected *behind* a nearer one may
// simply have gone out of sight. A surface *in front* of every candidate
// should still be visible. Reversing this check also catches new geometry
// that would otherwise be mistaken for an ordinary occluder.
export function compareDepth(before, after, width, height) {
  const valid = (v, n) => v?.length === n && v.every(Number.isFinite)
  for (const { frame: f, depth, gray } of [before, after]) {
    if (!f.active || !f.chart || !valid(f.depthEye, 3) || !valid(f.view, 16) ||
        !valid(f.projection, 16) || f.projection[11] !== -1 || !(f.projection[0] > 0 && f.projection[5] > 0) ||
        depth?.length !== width * height || gray?.length !== depth.length)
      return { unavailable: 'missing chart, pose or depth' }
  }
  if (JSON.stringify(before.frame.chart) !== JSON.stringify(after.frame.chart))
    return { unavailable: 'different charts' }

  // Use the actual eye relative to the translated ground root in each
  // picture. The flight origin moves and vertical camera clearance alone
  // is not a displacement. The resolved target is already unjittered.
  function project(source, target) {
    const from = source.frame, to = target.frame
    const v = from.view, p = from.projection, a = to.view, b = to.projection
    const east = from.depthEye[0] - to.depthEye[0]
    const up = from.depthEye[1] - to.depthEye[1]
    const south = from.depthEye[2] - to.depthEye[2]
    const gray = source.gray, other = target.gray
    // Overlapping 8x8 cells catch a small hole straddling a tile edge.
    // The source samples are 2x2 luminance means on a two-pixel lattice.
    const columns = Math.ceil(width / 4) + 1
    const holes = new Uint8Array(columns * (Math.ceil(height / 4) + 1))
    const marks = new Uint8Array(holes.length)
    const counts = { surface: 0, overlap: 0, occluded: 0, missing: 0, changed: 0,
      gap: 0, stain: 0, features: 0, supported: 0, regions: 0 }
    // On --cover flights retain the source material of each missing tap.
    // This does not change the matching rule or excuse a thin object.
    if (source.material) counts.missingByKind = Array(8).fill(0)
    let distance = 0, fixed = 0, aligned = 0, bias = 0, quadrants = 0
    for (let y = 2; y < height - 2; y += 2) {
      const d = (1 - 2 * (y + .5) / height + p[9]) / p[5]
      for (let x = 2; x < width - 2; x += 2) {
        const i = y * width + x, z = source.depth[i]
        // Exclude ship, sky, unknown and far-plane saturation. None can
        // be evidence that ground followed the camera.
        if (!(z > 0 && z < 64992)) continue
        counts.surface++
        const u = (2 * (x + .5) / width - 1 + p[8]) / p[0]
        const X = east  + (v[0] * u + v[1] * d - v[2]) * z
        const Y = up    + (v[4] * u + v[5] * d - v[6]) * z
        const Z = south + (v[8] * u + v[9] * d - v[10]) * z
        const w = -(a[2] * X + a[6] * Y + a[10] * Z)
        if (!(w > 0 && w < 64992)) continue
        const px = ((a[0] * X + a[4] * Y + a[8] * Z) * b[0] / w - b[8] + 1) * width / 2
        const py = (1 - (a[1] * X + a[5] * Y + a[9] * Z) * b[5] / w + b[9]) * height / 2
        if (px < 1 || py < 1 || px >= width - 2 || py >= height - 2) continue

        // A one-pixel footprint accounts for rounding in both captures.
        // Apply the renderer's linear-depth tolerance before comparing
        // brightness, never find a cheap correspondence in a distant roof.
        const at = Math.floor(py) * width + Math.floor(px)
        const tolerance = .025 + .018 * w
        const light = gray[i] + gray[i + 1] + gray[i + width] + gray[i + width + 1]
        let near = false, residual = Infinity, best = Infinity
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const j = at + dy * width + dx, t = target.depth[j]
          if (t === 0) continue
          if (t < w - tolerance) { near = true; continue }
          if (!(t <= w + tolerance)) continue
          const diff = (light - other[j] - other[j + 1] - other[j + width] - other[j + width + 1]) / 4
          if (dx === 0 && dy === 0) residual = diff
          if (Math.abs(diff) < Math.abs(best)) best = diff
        }
        if (best === Infinity) {
          if (near) { counts.occluded++; continue }
          counts.missing++
          if (source.material) counts.missingByKind[source.material[i]]++
        } else {
          counts.overlap++
          const pixels = Math.sqrt((px - x - .5) ** 2 + (py - y - .5) ** 2)
          const error = Math.abs(light - other[i] - other[i + 1] - other[i + width] - other[i + width + 1]) / 4
          // Use the projected centre, not the best of nine matches, for
          // evidence of parallax. Permit the footprint for edge rejection.
          if (residual === Infinity) residual = best
          bias += residual
          aligned += Math.abs(residual)
          fixed += error
          distance += pixels
          if (pixels >= 2 && error > 12) {
            counts.features++
            if (Math.abs(residual) < .6 * error) {
              counts.supported++
              quadrants |= 1 << ((x >= width / 2 ? 1 : 0) + (y >= height / 2 ? 2 : 0))
            }
          }
          if (Math.abs(best) <= 34) continue
          counts.changed++
        }
        const gap = best === Infinity, map = gap ? holes : marks
        const cell = (y >> 2) * columns + (x >> 2)
        for (let k = 0; k < 4; k++) {
          const j = cell + (k & 1) + (k >> 1) * columns
          const count = ++map[j]
          if (count > (gap ? counts.gap : counts.stain)) {
            const corner = [4 * (j % columns - 1), 4 * (Math.floor(j / columns) - 1)]
            if (gap) { counts.gap = count; counts.gapAt = corner }
            else { counts.stain = count; counts.stainAt = corner }
          }
        }
      }
    }
    counts.regions = [1, 2, 4, 8].filter(bit => bit & quadrants).length
    const n = counts.overlap || 1
    return { ...counts, pixels: distance / n, fixed: fixed / n, aligned: aligned / n, bias: bias / n }
  }
  return { forward: project(before, after), backward: project(after, before) }
}

// This tests only the dominant motion. A camera can cross a hill at speed
// and still lose one of its buildings in the very same frame.
function parallax(pair) {
  return [pair.forward, pair.backward].every(s => s.overlap >= 1000 &&
    s.overlap >= .6 * s.surface && s.features >= .1 * s.overlap && s.regions >= 3 &&
    s.supported >= .65 * s.features && s.aligned <= .55 * s.fixed)
}

// A discrepancy is a reason to withhold credit even when most other
// pixels agree under parallax. It remains a lead for visual inspection.
export function depthFault(pair) {
  if (!pair?.forward || !pair.backward) return
  const sides = [pair.forward, pair.backward]
  if (sides.some(s => s.gap >= 5)) return 'geometry discrepancy'
  if (sides.some(s => s.stain >= 8 || Math.abs(s.bias) > 6)) return 'image discrepancy'
}

// A separate opinion about image changes. Never clear a raw jump, edit
// the fault list, or credit frames towards the realtime delivery budget.
// Run after the trailing frame has been checked for a flash or specks.
export function assessDepth(pair, before, now, event = false) {
  if (!pair || pair.unavailable) return 'unavailable'
  const sides = [pair.forward, pair.backward]
  const fault = depthFault(pair)
  if (fault) return fault
  if (event || [before, now].some(f => f.blacks || f.flash || f.spots?.count || f.rise > 2 ||
      f.clearance < 0 || f.issues?.some(i => i !== 'unexplained change')) ||
      Math.abs(now.mean - before.mean) > 12) return 'other fault'
  return parallax(pair) && sides.every(s => s.gap <= 2 && s.stain <= 4 && s.missing <= .002 * s.overlap &&
    s.changed <= .015 * s.overlap) ? 'parallax supported' : 'inconclusive'
}

export function depthSummary(frames, faults = []) {
  const all = {}, flagged = {}, times = []
  const motion = { measured: 0, supported: 0, measuredJumps: 0, supportedJumps: 0 }
  const events = new Set(faults.filter(f => f.reasons.some(s =>
    s !== 'frame jump' && s !== 'likely camera motion')).map(f => f.frame))
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i]
    if (!f.depth) continue
    times.push(f.depth.ms)
    if (!i) continue
    const key = assessDepth(f.depth, frames[i - 1], f, events.has(f.frame))
    f.depth.assessment = key
    if (!f.depth.unavailable) {
      motion.measured++
      if (f.jump) motion.measuredJumps++
      f.depth.parallax = parallax(f.depth)
      if (f.depth.parallax) {
        motion.supported++
        if (f.jump) motion.supportedJumps++
      }
    }
    all[key] = (all[key] || 0) + 1
    if (f.jump) flagged[key] = (flagged[key] || 0) + 1
  }
  times.sort((a, b) => a - b)
  return {
    source: 'Signed temporal image depth in metres, 256x144, both directions',
    cost: 'Visual diagnostic only. Synchronous GPU readback and CPU comparison can stall presentation. Exclude this run from cadence benchmarks.',
    ms: { p50: times[Math.floor(times.length / 2)], p95: times[Math.floor(times.length * .95)] },
    note: 'Motion support can coexist with a fault. The flagged breakdown retains every original frame jump.',
    motion, all, flagged,
  }
}
