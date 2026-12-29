import { join } from 'node:path'

// Serialized beside the recorder. Only visit pixels when its existing
// detector fires. Zero signed depth includes sky, planet and opaque cloud,
// negative means ship, positive a visible surface. None proves identity.
export function exposure(before, prior, now, width, height, strips) {
  if (!before) return
  if (prior && (before.r.flash || before.r.blacks) && strips?.length < 4) {
    const gray = [prior, before, now].map(f => btoa(String.fromCharCode(...f.gray)))
    strips.push({ frame: before.r.frame, gray })
  }
  // lens.center is measured from the eye in planet radii. Unproject
  // straight through each preview sample, as in compareDepth.
  function clearance({ planet: c, view: v, projection: p }, x, y) {
    if (!c || !v || p?.[11] !== -1) return NaN
    const u = (2 * (x + .5) / width - 1 + p[8]) / p[0], d = (1 - 2 * (y + .5) / height + p[9]) / p[5]
    const X = v[0] * u + v[1] * d - v[2], Y = v[4] * u + v[5] * d - v[6], Z = v[8] * u + v[9] * d - v[10]
    const along = Math.max(0, X * c[0] + Y * c[1] + Z * c[2])
    return c[0] ** 2 + c[1] ** 2 + c[2] ** 2 - along * along / (X * X + Y * Y + Z * Z)
  }
  if (now.r.blacks) {
    const counts = { space: 0, surface: 0, ship: 0, otherSky: 0, unknown: 0 }
    for (const [x, y] of now.r.blackTiles) for (let dy = 0; dy < 8; dy++) for (let dx = 0; dx < 8; dx++) {
      const i = (y + dy) * width + x + dx
      if (now.gray[i] >= 6) continue
      const z = now.depth?.[i]
      if (!Number.isFinite(z)) counts.unknown++
      else if (z !== 0) counts[z < 0 ? 'ship' : 'surface']++
      // Require an actual limb crossing, a bright predecessor and clearance
      // of the 75 km outer shell on this 1,000 km planet. Static black sky
      // and missing depth are never evidence of newly exposed space.
      else if (before.gray[i] > 34 && clearance(before.r, x + dx, y + dy) <= 1 &&
        clearance(now.r, x + dx, y + dy) > 1.075 ** 2) counts.space++
      else counts.otherSky++
    }
    now.r.blackExposure = counts
  }
  if (!before.r.flash || !prior) return
  // Attribute only the luma excursion in the direction of this alert.
  // A moving edge can change the frame mean without any pixel rebounding.
  const sign = Math.sign(before.r.mean - (prior.r.mean + now.r.mean) / 2)
  const pulse = { shipEdge: 0, skyEdge: 0, cloudEdge: 0, ship: 0, surface: 0, sky: 0, unknown: 0 }
  let total = 0, rebound = 0
  for (let y = 8; y < height - 8; y++) for (let x = 8; x < width - 8; x++) {
    const i = y * width + x
    const left = sign * (before.gray[i] - prior.gray[i]), right = sign * (before.gray[i] - now.gray[i])
    const weight = (left + right) / 2
    if (!(weight > 0)) continue
    total += weight
    rebound += Math.max(0, Math.min(left, right))
    const a = Math.sign(prior.depth?.[i]), b = Math.sign(before.depth?.[i]), c = Math.sign(now.depth?.[i])
    let kind
    if (!Number.isFinite(a + b + c)) kind = 'unknown'
    else if (a === b && b === c) kind = b === 0 ? 'sky' : b < 0 ? 'ship' : 'surface'
    else if (a < 0 || b < 0 || c < 0) kind = 'shipEdge'
    else if ((!a && prior.surface?.[i] > 0) || (!b && before.surface?.[i] > 0) || (!c && now.surface?.[i] > 0)) kind = 'cloudEdge'
    else kind = 'skyEdge'
    pulse[kind] += weight
  }
  for (const key in pulse) pulse[key] /= total || 1
  before.r.flashExposure = { sign, rebound: rebound / (total || 1), pulse }
}

// This approximate revisit describes a lens reversal within one recording.
// Never use it to admit an image pair or dismiss an alert.
function revisit(frames, i) {
  const b = frames[i], direction = b.distance - frames[i - 1]?.distance
  if (!direction || !b.controller) return
  const other = frames.find((f, j) => f.zoomLeg !== b.zoomLeg && Math.abs(j - i) >= 3 && f.t === b.t &&
    (f.distance - frames[j - 1]?.distance) * direction < 0 && Math.abs(f.distance / b.distance - 1) < .005 &&
    Math.abs(f.fov - b.fov) < .001 && f.view.slice(0, 12).every((x, k) => Math.abs(x - b.view[k]) < .004) &&
    Math.hypot(...f.eye.map((x, k) => x - b.eye[k])) < .005 * Math.hypot(...b.eye))
  if (other) return { at: other.at, meanDelta: other.mean - b.mean, detailDelta: other.detail - b.detail }
}

// With the flight clock held, the three camera centres use the same world
// axes. Bound all four corners by a cone around nadir. On a unit sphere a
// ray at angle a from nadir lands asin(r sin a) - a from the point below
// the eye. Only report gaps if all three cones lie entirely on the globe.
function groundGaps(left, pose, right) {
  if (!pose.controller || !Number.isFinite(pose.t) || left?.t !== pose.t || right?.t !== pose.t) return
  const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1,
    (a[0]*b[0] + a[1]*b[1] + a[2]*b[2]) / (Math.hypot(...a) * Math.hypot(...b)))))
  const cap = ({ planet: c, projection: p, view: v }) => {
    if (c?.length !== 3 || v?.length !== 16 || p?.[11] !== -1) return
    const r = Math.hypot(...c)
    const corner = Math.atan(Math.hypot((1 + Math.abs(p[8])) / p[0], (1 + Math.abs(p[9])) / p[5]))
    const a = corner + angle(c, [-v[2], -v[6], -v[10]])
    if (r > 1 && a < Math.asin(1/r)) return Math.asin(r * Math.sin(a)) - a
  }
  const centre = cap(pose)
  if (centre === undefined) return
  const gaps = [left, right].map(f => {
    const other = cap(f)
    return other === undefined ? 0 : Math.floor(1000 * (angle(f.planet, pose.planet) - centre - other))
  })
  if (gaps.every(n => n > 0)) return gaps
}

export function visualAlerts(frames) {
  const alerts = []
  for (const [i, b] of frames.entries()) {
    if (b.blacks) alerts.push({ at: b.at, kind: 'black block', blocks: b.blacks, darkPixels: b.blackExposure })
    if (!b.flash) continue
    const left = b.depth?.backward, right = frames[i + 1]?.depth?.forward
    const aligned = [left, right].every(s => s?.overlap >= 1000 && s.overlap >= .6 * s.surface)
    alerts.push({ at: b.at, kind: 'one-frame flash', ...b.flashExposure, revisit: revisit(frames, i),
      groundGapKm: groundGaps(frames[i - 1], b, frames[i + 1]),
      mean: frames.slice(Math.max(0, i - 1), i + 2).map(f => f.mean),
      surfaceBias: aligned ? [left.bias, right.bias] : undefined })
  }
  return alerts
}

export function describeAlert(event) {
  const parts = [event.kind + ' at ' + event.at]
  const { darkPixels, pulse, surfaceBias, revisit } = event
  if (darkPixels) {
    const sum = Object.values(darkPixels).reduce((n, count) => n + count, 0)
    parts.push(darkPixels.space + '/' + sum + ' dark samples crossed the limb into space',
      darkPixels.surface + ' on surfaces', darkPixels.ship + ' on ship', darkPixels.unknown + ' without depth')
  }
  if (pulse) {
    const fraction = x => Math.round(x * 100) + '%'
    const edges = pulse.skyEdge + pulse.shipEdge + pulse.cloudEdge
    parts.push(fraction(event.rebound) + ' local rebound', fraction(edges) + ' on depth class changes',
      fraction(pulse.sky) + ' sky, planet or cloud throughout', fraction(pulse.unknown) + ' without depth')
  }
  if (surfaceBias) parts.push('surface bias after reprojection ' + surfaceBias.map(x => x.toFixed(1)).join(' / '))
  if (event.groundGapKm) parts.push('sea-level footprints separated by at least ' + event.groundGapKm.join(' / ') + ' km')
  if (revisit) parts.push('nearby return at ' + revisit.at + ' with mean change ' + revisit.meanDelta.toFixed(1))
  return parts.join(', ')
}

// Encode after the flight. Keep at most four lossless triptychs per route,
// directly from the luma samples that triggered the detector.
export async function saveStrips(movie, out) {
  if (!movie.strips?.length) return
  const { default: sharp } = await import('sharp')
  for (const { frame, gray } of movie.strips) {
    const image = Buffer.alloc(768 * 144)
    for (const [i, value] of gray.entries()) {
      const src = Buffer.from(value, 'base64')
      for (let y = 0; y < 144; y++) src.copy(image, y * 768 + i * 256, y * 256, (y + 1) * 256)
    }
    const name = 'alert-' + frame + '.png'
    await sharp(image, { raw: { width: 768, height: 144, channels: 1 } }).png().toFile(join(out, name))
    movie.frames[frame].strip = name
  }
  delete movie.strips
}
