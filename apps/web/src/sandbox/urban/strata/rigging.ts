import { type V, add, X, Y, Z } from '../../vessel/geometry'
import { metal, formedTube } from '../../port/metalwork'
import { inscription } from '../estates/front'
import { type District, signs, mix, stainless, reed, line } from './station'

// The drive housings on the inclined slip and the lifting block share
// a turned cover, annular stop, recessed hub and eight retaining lugs.
function gear(b: District, c: V, r: number) {
  const { t, p, dry, fine } = b
  if (!fine) {
    t.pipe(p.frame, add(c, [0, 0, -0.586]), add(c, [0, 0, 0.53]), r, 7, 0.883 * r)
    return
  }
  const local = (x: number, y: number, z: number) => add(c, [x, y, z])
  t.turn(
    p.frame,
    c,
    [
      [-0.586, 0],
      [-0.586, r],
      [0.206, r],
      [0.314, 0.927 * r],
      [0.314, 0.771 * r],
      [0.141, 0.731 * r],
      [0.141, 0],
    ],
    14,
    [Z, X, Y],
  )
  t.turn(
    stainless,
    c,
    [
      [0.133, 0],
      [0.129, 0.349 * r],
      [0.374, 0.349 * r],
      [0.479, 0.294 * r],
      [0.479, 0],
    ],
    12,
    [Z, X, Y],
  )
  for (let i = 0; i < 8; i++) {
    const q = (i * Math.PI) / 4
    const a = Math.cos(q) * r,
      d = Math.sin(q) * r
    t.beam(
      i === 0 ? b.accent : p.flank,
      local(a * 0.282, d * 0.282, 0.172),
      local(a * 0.744, d * 0.744, 0.172),
      0.137 * r,
      0.133,
    )
    t.pipe(
      dry ? p.trim : p.rib,
      local(a * 0.822, d * 0.822, 0.282),
      local(a * 0.822, d * 0.822, 0.371),
      r * 0.061,
      5,
    )
  }
}

function runningBoard(b: District, c: V, u: number) {
  const { t, p, fine } = b
  const at = (x: number, y: number, z: number) => add(c, [x, y, z])
  t.box(p.flank, c, [u * 2, 0.279, 2.247])
  t.beam(p.trim, at(-u, 1.261, 1.029), at(u, 1.261, 1.029), 0.141, 0.14)
  const n = fine ? Math.ceil(u * 0.79) : 3
  for (let i = 0; i <= n; i++) {
    const x = ((2 * i) / n - 1) * (u - 0.144)
    t.beam(p.frame, at(x, 0.06, 1.024), at(x, 1.308, 1.024), 0.116, 0.107)
    if (fine && i % 2 === 0) t.beam(p.rib, at(x, -0.972, -1.213), at(x, -0.037, 0.871), 0.143, 0.198)
  }
  if (!fine) return
  t.pipe(stainless, at(-u, 0.716, 0.983), at(u, 0.716, 0.983), 0.053, 8)
  for (const i of signs) {
    const x = i * (u - 0.173)
    formedTube(t, p.rib, [at(x, 0.116, -0.81), at(x, 1.29, -0.81), at(x, 1.29, 1.067)], 0.066, 0.16, 8)
  }
}

function planter(b: District, x: number, y: number, z: number, r: number) {
  const { t, p, fine, ice, dry } = b
  t.box(p.rib, [x, y + 0.539, z], [r * 2, 1.143, 3.163])
  t.box(b.walk, [x, y + 1.119, z], [r * 2 - 0.206, 0.147, 2.741])
  const leaf = metal.grit(ice ? 0x738449 : dry ? 0x98814a : 0x4d754d)
  const n = Math.max(1, fine ? Math.floor(r * 0.499) : Math.ceil(r * 0.307))
  for (let i = 0; i < n; i++) {
    const a = x - r + (2 * r * (i + 0.5)) / n
    const h = y + 3.236 + (i % 3) * 0.661
    t.pipe(leaf, [a, y + 0.923, z], [a + 0.441, h, z], 1.51, fine ? 7 : 4, 0.623)
    if (!fine) continue
    for (const s of signs) {
      t.pipe(reed, [a, y + 1.133, z], [a + 0.723 * s, h - 0.584, z], 0.153, 5, 0.086)
      const u = a + 0.638 * s
      t.pipe(leaf, [u, h - 1.184, z], [u + 0.239 * s, h + 0.288, z], 0.739, 6, 0.256)
    }
  }
}

export function crossing(b: District) {
  if (!b.mid) return
  const { t, p, ice, fine } = b
  for (const x of [-76.1, -33.1]) {
    for (const z of [-7.69, 2.74]) {
      t.beam(p.rib, [x, 12, z], [x, 22.11, z], 1.62, 1.36)
      t.box(p.flank, [x, 21.53, z], [3.6, 1.09, 1.7])
    }
  }
  t.box(p.frame, [-52, 21.363, 0.733], [59, 1.398, 7.662])
  planter(b, 34, 12, 17, 11.635)
  if (!fine) return
  for (const x of [-66, -55, -44]) {
    const at: V = [x, 21.873, 2.981]
    t.beam(p.frame, at, add(at, [0, 9.934, 0]), 0.284, 0.263)
    t.beam(p.trim, add(at, [0, 0.073, 0]), add(at, [0, 1.287, 0]), 0.327, 0.304)
    if (ice) t.box(b.glow, [x, 30.471, 3.128], [0.176, 1.381, 0.153])
  }
  for (const y of [20.623, 21.173]) t.pipe(stainless, [-74, y, 4.478], [-39, y, 4.478], 0.162, 7)
}

// Crane rails sit well outside the recessed closure plane. A loaded
// lifting block hangs on two parts of line from a traversing carriage.
export function derrick(b: District) {
  const { mid, t, p, ice, fine } = b
  t.box(b.accent, [-3, 133, 15.4], [84, 7.628, 8.158])
  if (!mid) return
  for (const x of [-38, 27]) {
    t.beam(p.rib, [x, 15.731, 12], [x, 197, 12], 3.721, 3.616)
    t.beam(p.frame, [x, 15.827, 14], [x, 195, 14], 1.756, 1.951)
    for (let i = 0; i < 5; i++) {
      const y = 29 + 35 * i
      t.beam(p.flank, [x, y, -2.5], [x, y + 6.7, 12], 2.123, 1.707)
    }
  }
  t.box(p.frame, [-6, 140.545, 16.28], [19.128, 7.967, 9.317])
  t.box(b.screen, [-6, 140.48, 20.972], [17.348, 4.719, 0.732])
  t.box(p.trim, [-3, 130.78, 19.625], [79.622, 1.054, 0.824])
  for (const s of signs)
    t.pipe(b.iron, [-6 + s * 4, 131.28, 15], [-6 + s * 3, 81.9, 15], 0.382, mid ? 6 : 4)
  t.box(ice ? p.trim : line, [-6, 82.144, 15], [15.246, 4.834, 6.128])
  for (const s of signs) gear(b, [-6 + 5.632 * s, 82.271, 18.398], 1.642)
  runningBoard(b, [-6, 136.883, 21.743], 11.981)
  if (!fine) return
  for (const x of [-12, -5, 1]) t.beam(p.rib, [x, 137.176, 21.41], [x, 143.912, 21.41], 0.317, 0.415)
  for (let i = 0; i < 5; i++) t.box(p.frame, [-9 + i * 1.491, 82.417, 18.13], [0.638, 3.592, 0.481])
  for (const s of signs) {
    t.pipe(stainless, [-6 + 5.9 * s, 80.317, 15], [-6 + 5.9 * s, 77.911, 15], 0.591, 9)
    t.beam(b.band, [-6 + 5.9 * s, 78.233, 15], [-6 + 3.8 * s, 77.812, 15], 0.67, 0.916)
  }
}

export function outlets(b: District) {
  if (!b.mid) return
  const { t, p, fine, dry } = b
  for (const [x, r] of [
    [-43, 7.18],
    [37, 4.321],
  ]) {
    const lo: V = [x, 18, 20.325],
      hi: V = [x, 99, 20.325]
    t.beam(p.frame, lo, hi, 4.631, r * 2)
    for (const s of signs) {
      const u = r * 0.783 * s
      t.pipe(b.bearing, add(lo, [u, 0.318, 0.42]), add(hi, [u, 2, 0.42]), r * 0.274, 6)
      if (fine) {
        t.pipe(stainless, add(lo, [u, 0.526, 3.057]), add(hi, [u, 1.73, 3.057]), 0.351, 8)
        for (let i = 0; i < 5; i++) {
          const at = add(mix(lo, hi, 0.126 + i * 0.187), [u, 0, 3.055])
          t.box(p.flank, at, [1.107, 1.063, 2.134])
        }
      }
    }
    if (fine) gear(b, add(mix(lo, hi, 0.247), [0, 0.548, 3.923]), 1.703)
    for (const k of [0.247, 0.827]) {
      const at = add(mix(lo, hi, k), [0, 0, 0.473])
      t.box(dry ? p.trim : p.rib, at, [r * 2 + 0.417, 3.631, 6.237])
      t.box(p.frame, add(at, [0, 0.547, 3.131]), [r * 1.839, 1.557, 0.446])
    }
  }
}

export function orchard(b: District) {
  if (!b.mid) return
  planter(b, -16, 56, 18.122, 12.632)
  planter(b, 37, 124, 7.813, 14.831)
  planter(b, -62, 186, -5.144, 7.633)
}

// The slip carriage moves on parallel guides secured to level saddles.
export function haulage(b: District) {
  if (!b.mid) return
  const { t, p, fine } = b
  const l: V = [-56.5, 52, 18.174],
    h: V = [-56.5, 260, 18.174]
  for (const s of signs) {
    const low = add(l, [8.23 * s, 0, 0]),
      high = add(h, [8.23 * s, 0, 0])
    t.beam(p.frame, low, high, 2.441, 2.742)
    t.beam(p.trim, add(low, [0, 0, 0.991]), add(high, [0, 0, 0.981]), 1.256, 1.274)
    for (const q of [0.157, 0.411, 0.783, 0.943]) {
      const anchor = mix(low, high, q)
      t.beam(b.bearing, anchor, add(anchor, [0, 0, -5.171]), 2.19, 1.776)
    }
  }
  const carrier = mix(l, h, 0.598)
  t.box(b.accent, carrier, [24.961, 18.355, 7.276])
  t.box(p.glass, add(carrier, [0, 4.19, 3.515]), [23.659, 5.312, 0.661])
  for (const x of [-6.887, 6.887]) gear(b, add(carrier, [x, -3.411, 4.063]), 2.465)
  runningBoard(b, add(carrier, [0, 1.178, 4.322]), 12.134)
  if (!fine) return
  for (const x of [-9, -3, 3, 9]) t.box(p.frame, add(carrier, [x, 3.274, 3.812]), [0.494, 8.713, 0.577])
  for (let i = 0; i < 4; i++)
    t.box(p.rib, add(carrier, [0, -6.668 + i * 1.182, 3.693]), [21.21, 0.398, 0.526])
}

export function stairs(b: District) {
  const { t, p, fine, g } = b
  if (!b.mid) return
  const a: V = [-53, 11, 19.847],
    c: V = [-11, 31.431, 19.847]
  t.beam(p.frame, a, c, 2.332, 3.211)
  t.box(p.rib, [-2.97, 31.33, 19.093], [18.673, 1.632, 3.86])
  for (const s of signs) {
    const u = add(a, [0, 1.442, s * 1.528]),
      v = add(c, [0, 1.442, s * 1.528])
    t.beam(b.accent, u, v, 1.791, 0.194)
    if (!fine) continue
    t.pipe(stainless, add(u, [0, 0.853, 0]), add(v, [0, 0.853, 0]), 0.08, 8)
  }
  for (let k = 0; k < 3; k++) {
    const low = mix(a, c, 0.216 + 0.321 * k)
    t.beam(b.concrete, [low[0] + 2, 11, 18.082], low, 1.521, 2.932)
  }
  const peaks: V[] = [-66, -45, -24, -3, 18, 39, 60].map(x => [x, 74.879, 18.039])
  for (let i = 1; i < peaks.length; i++) {
    const A = peaks[i - 1],
      B = peaks[i]
    t.beam(p.rib, A, B, 0.732, 0.923)
    if (!fine) continue
    const low: V = [0, -2.313, 0.043]
    t.beam(p.frame, add(A, low), add(B, low), 0.338, 0.584)
    for (let k = 0; k < 6; k++) {
      const first = mix(A, B, k / 6),
        last = mix(A, B, (k + 1) / 6)
      t.beam(
        k % 2 ? b.accent : p.shell,
        k % 2 ? add(first, low) : first,
        k % 2 ? last : add(last, low),
        0.244,
        0.368,
      )
    }
  }
  const frame: V = [-3.211, 35.146, 19.621]
  t.box(b.iron, frame, [15.218, 3.957, 1.358])
  for (const s of signs)
    t.beam(p.frame, [-3.211 + 6 * s, 35.11, 17.3], [-3.211 + 6 * s, 35.11, 19.189], 0.284, 0.261)
  if (!fine) return
  inscription(g, 'READING ROOM', add(frame, [0, 0, 0.706]), 13.487, 2.039, b.glow, true)
  for (let k = 0; k < 96; k++) {
    const step = add(mix(a, c, k / 96), [0, 1.173, 0])
    t.box(p.rib, step, [0.4375, 0.239, 2.897])
  }
}

export function screens(b: District) {
  if (!b.mid) return
  const { t, p, ice, dry, fine } = b
  // Two screen banks on separate, plumb bearing walls.
  for (const [left, right, z] of [[-106, -64, 22], [40, 99, 20.8]]) {
    for (let k = 0; k <= 6; k++) {
      const x = left + (right - left) * k / 6
      const low: V = [x, 54.38, z + 0.321], high: V = [x, 108.8, z + 0.321]
      const d = ice ? 2.312 : dry ? 1.736 : 1.641
      t.beam(k % 2 === 0 ? p.shell : p.flank, low, high, 1.511, d)
      if (fine) t.pipe(stainless, add(low, [0, 0, 0.716]), add(high, [0, 0, 0.716]), 0.138, 8)
    }
    for (const y of [55.74, 79.14, 107.45]) {
      t.beam(b.concrete, [left, y, z + 0.403], [right, y, z + 0.403], 1.891, 2.397)
    }
  }
}
