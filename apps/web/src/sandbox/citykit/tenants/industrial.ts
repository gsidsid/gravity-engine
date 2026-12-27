import { tile } from '../../port/kit'
import { type Point, plate, rect, rail } from '../transfer/folds'
import { both, type Work, weather } from './millwork'

// KERN. Double T shoes set into the same two deep transfer girders.
// At Gantry a long steel clevis accommodates the existing wall taper.
// The street workshop at Cinder uses a much taller, split central spine.
export function kern(d: Work) {
  const { family, mid, near, front, top, zinc, trim, base, edge, dark, signal, shadow,
    channel, fin, mark, run, clad } = d
  const gantry = family === 58
  const c = gantry ? -13.361 : -13.812
  const bottom = gantry ? 211.91 : 32.983
  const cap = gantry ? 260.217 : 148.13
  const back = gantry ? 12.616 : 11.712
  const face = gantry ? 21.056 : 19.716
  const half = gantry ? 15.039 : 13.931
  const key = gantry ? 7.321 : 6.327
  const deck = gantry ? 224.138 : 72.041
  const sign = cap - (gantry ? 9.07 : 17.441)
  for (const s of both) {
    const x = c + s * key
    const outer = c + s * half
    const low = bottom + (s < 0 ? 1.919 : 0)
    const high = sign - 6.135
    fin(outer, 1.533, low, cap, back, face - 1.163, zinc, 0.301)
    fin(x, 3.156, low, high, back, face, base, 0.458)
    for (const q of both) {
      const e = x + q * 1.212
      channel([[e, low + 0.766], [e, high - 0.116]], 0.631,
        face - 0.573, face + 0.417, trim, edge)
    }
    channel([[x - key + 0.743, high], [x + key - 0.743, high]], 3.03,
      back, face + 0.496, trim, base)
    const height = high - low
    for (const q of both) {
      const end = x + q * (key - 2.197)
      const foot = x + q * 1.26
      channel([[foot, high - key + 3.395], [end, high - 0.062]],
        1.697, back, face - 0.266, edge, base)
    }
    if (mid) {
      const n = Math.ceil(height / (near ? 6.254 : 10.338))
      for (let j = 0; j < n; j++) {
        const y = low + height * (j + 0.5) / n
        clad(x - 1.674, x + 1.674, y - 0.463, y + 0.463, face - 0.469,
          face + 0.633, 0.207, zinc, dark, 0.101)
        run(x, y, 1.929, face + 0.742, 0.316, j === n - 1 ? signal : base)
        if (near) for (const q of both) {
          d.g.g.pipe(shadow, [x + q * 1.318, y, face + 0.607],
            [x + q * 1.318, y, face + 0.882], 0.21, 12)
        }
      }
    }
  }
  // The deep lock crosses the hoist. Its stepped shoulder exposes
  // the painted vertical seam from both sides of the street.
  const beam: Point[] = [
    [c - half - 0.42, deck - 2.914], [c - half + 2.494, deck],
    [c + half - 1.983, deck], [c + half + 0.173, deck + 2.156],
  ]
  channel(beam, 3.293, back, face + 0.094, base, zinc)
  channel(beam, 0.726, face + 0.072, face + 0.671, edge, dark, 0.788)
  clad(c - half + 0.843, c + half - 0.842, sign - 4.217, cap - 0.187,
    back, face - 0.638, 1.379, base, dark, 0.429)
  mark(c, sign, gantry ? 23.823 : 21.771, 6.148, face - 0.911, face + 0.579)
  weather(d, c - half + 1.831, c + half - 1.6, cap - 0.196, face - 0.97, 3.712)
  if (!mid) return
  const x = c + half - 0.937
  const y = gantry ? 234.271 : 106.837
  clad(x - 1.043, x + 1.872, y - 3.71, y + 3.341, back, face - 0.433, 0.79, zinc, dark, 0.237)
  front.applique(tile.vent, 0x5d5548, x - 0.667, x + 1.481, y - 2.636, y + 2.471, face - 0.371)
  if (!gantry) {
    for (let j = 0; j < 5; j++) {
      const q = c - 9.182 + j * 4.661
      plate(top, rect(q - 1.846, q + 1.846, -face - 0.102, -back, 0.361),
        136.47, 146.224, zinc, trim, near ? 0.126 : 0, zinc, dark)
      front.applique(tile.rib, 0x7a643f, q - 1.331, q + 1.331, 137.116, 145.317, face + 0.176)
    }
  }
}

// ORSINI. An opaque transfer belt clamps a row of recessed graphite
// window shields. Stagger the pressure joints between the two storeys.
export function orsini(d: Work) {
  const { mid, near, front, base, trim, edge, zinc, dark, shadow,
    fin, clad, channel, run, mark } = d
  const l = -5.151, r = 24.182, pitch = (r - l) / 6
  const z = 17.079
  for (let i = 0; i <= 6; i++) {
    const x = l + i * pitch
    const top = i % 2 ? 74.851 : 78.037
    const low = i % 3 ? 33.481 : 31.47
    fin(x, 1.74, low, top, 9.681, z - 1.131, trim, 0.443)
    const line: Point[] = [[x, low + 2.319], [x, 53.476], [x + 0.81, 54.286],
      [x + 0.81, top - 1.435]]
    channel(line, 0.894, 11.017, z - 0.411, base, trim)
    if (mid) {
      channel(line, 0.181, z - 0.47, z - 0.302, shadow, dark, 0.416)
      if (i % 3 === 1) channel(line.slice(0, 2), 0.316, z - 0.358, z - 0.221, edge, dark, 1.307)
    }
  }
  for (const [floor, n] of [[37.15, 3], [55.9, 4], [70.113, 3]]) {
    const span = (r - l + 1.871) / n
    for (let i = 0; i < n; i++) {
      const a = l - 0.911 + i * span
      const h = floor + (i === 1 ? 5.163 : 3.736)
      clad(a, a + span - 0.194, floor, h, 9.744, z, 0.716, i === 0 ? dark : base, trim, 0.188)
      if (!mid) continue
      const q = a + 0.873
      run(a + span * 0.5, h - 0.636, span - 2.036, z + 0.057, 0.189, trim)
      for (const u of [q, a + span - 1.123]) {
        channel([[u, floor + 0.717], [u, h - 1.07]], 0.303, z - 0.054, z + 0.161,
          i === 0 ? edge : zinc, dark)
        if (near) for (const y of [floor + 0.996, h - 1.383]) {
          d.g.g.pipe(shadow, [u, y, z + 0.143], [u, y, z + 0.237], 0.089, 9)
        }
      }
    }
  }
  clad(-6.067, 25.732, 77.421, 94.123, 9.752, 16.389, 2.749, base, dark, 0.447)
  mark(9.631, 85.267, 23.836, 6.673, 16.241, 18.127)
  const lock: Point[] = [[-5.481, 79.329], [-5.481, 90.937], [-2.78, 93.638], [16.775, 93.638]]
  channel(lock, 1.263, 15.174, 18.682, edge, base)
  weather(d, -1.311, 16.29, 93.831, 18.932, 3.307)
  if (!mid) return
  front.applique(tile.vent, 0x43474d, -1.638, 21.134, 90.654, 92.361, 16.469)
  for (let i = 0; i < 7; i++) {
    const x = 0.453 + 3.116 * i
    channel([[x, 90.414], [x, 92.6]], 0.439, 16.306, 17.149, trim, zinc)
  }
}

// Strait Union. Load corridors pass through a spliced frame. The gaps
// between container cassettes show the recessed roller deck and pan.
export function strait(d: Work) {
  const { family, mid, near, top, front, trim, base, zinc, edge, dark, signal,
    fin, run, clad, mark, channel } = d
  const tall = family === 63
  const x = tall ? -6.473 : -9.171
  const a = tall ? 18.169 : 12.627
  const low = tall ? 182.529 : 23.771
  const h = tall ? 259.221 : 54.631
  const z = tall ? 22.303 : 19.274
  const back = tall ? 10.692 : 11.446
  for (const s of both) {
    const q = x + s * a
    fin(q, 2.085, low, h, back, z - 0.739, trim, 0.479, dark)
    if (mid) {
      for (const u of both)
        channel([[q + u * 0.549, low + 0.712], [q + u * 0.549, h - 0.658]],
          0.317, z - 0.773, z - 0.426, u === s ? zinc : base, dark)
    }
  }
  for (const floor of tall ? [188.191, 211.831, 234.214] : [28.137]) {
    const n = tall ? 5 : 4
    const pitch = 2 * a / n
    rail(front, [[x - a - 0.928, floor], [x + a + 0.877, floor]], 1.327,
      back, z, base, zinc)
    for (let i = 0; i < n; i++) {
      const q = x - a + pitch * (i + 0.5)
      const f = z - (i === 1 ? 2.582 : i % 2 ? 1.392 : 0.883)
      const c = i === n - 1 ? edge : trim
      const lo = floor + 0.564
      clad(q - pitch * 0.476, q + pitch * 0.476, lo, lo + 4.194, back, f, 0.413, c, dark, 0.156)
      if (!mid) continue
      front.applique(i === 1 ? tile.ribbon : tile.shutter, i === 1 ? 0x434653 : c[0],
        q - pitch * 0.379, q + pitch * 0.379, lo + 0.473, lo + 3.911, f + 0.063)
      for (const s of both) {
        const u = q + s * pitch * 0.415
        channel([[u, lo + 0.113], [u, lo + 4.051]], 0.18, f - 0.129, f + 0.188, zinc, dark)
      }
      run(q, lo + 0.211, 0.847, f + 0.107, 0.241, i === 1 ? signal : edge)
      if (near) for (let j = 0; j < 4; j++) {
        const u = q - pitch * 0.286 + j * pitch * 0.19
        rail(top, [[u, -f - 0.192], [u, -z + 0.103]], 0.281, floor + 0.353, floor + 0.739, zinc, dark)
      }
    }
    for (const s of both) {
      const q = x + s * (a - 0.348)
      const brace: Point[] = [[q, floor - 2.633], [q, floor - 1.848],
        [q - s * 1.848, floor], [q - s * 3.116, floor]]
      channel(brace, 0.871, back, z + 0.226, edge, base)
    }
  }
  const y = h - (tall ? 8.733 : 6.171)
  const width = tall ? 29.449 : 20.163
  clad(x - a + 1.106, x + a - 1.106, y - 4.474, h - 0.182, back, z - 0.817,
    1.303, trim, dark, 0.31)
  mark(x, y, width, tall ? 7.893 : 5.968, z - 1.087, z + 0.962)
  weather(d, x - a + 1.459, x + a - 1.418, h - 0.291, z - 1.064, 3.631)
}
