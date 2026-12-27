import { metal } from '../../port/metalwork'
import { type V, Y } from '../../vessel/geometry'
import type { Plan } from './plan'
import type { Finish } from './folds'

// Kept out of the signal paint and window ranges. Weathered saltbush,
// waxed rush and willow are matte, with the pale side of the leaf up.
const salt = [0x414532, 0x717350, 0x989267, 0x746343].map(x => metal.grit(x))
const rush = [0x2b403b, 0x4e6759, 0x718775, 0x899278].map(x => metal.grit(x))
const willow = [0x1f332b, 0x3b553c, 0x63764e, 0x788559].map(x => metal.grit(x))
const down: V = [0, -1, 0]

// A sprung leaf with a ridge, a bent tip and a continuous darker
// underside. Both faces are visible from the elevated boarding deck.
function blade(
  d: Plan, root: V, angle: number, radius: number, height: number,
  width: number, curl: number, face: Finish, back: Finish,
) {
  const [x, y, z] = root
  const a = Math.cos(angle), b = Math.sin(angle)
  const tip: V = [x + a * radius, y + height, z + b * radius]
  const l = x + a * radius * 0.544, r = z + b * radius * 0.544
  const k = y + height * 0.544 + curl
  const A: V = [l - b * width, k, r + a * width]
  const B: V = [l + b * width, k, r - a * width]
  const rib: V = [l, k + width * 0.541, r]
  const t = d.t
  t.face([root, A, rib], face, Y)
  t.face([rib, A, tip], face, Y)
  t.face([root, rib, B], face, Y)
  t.face([rib, tip, B], face, Y)
  t.face([root, tip, A], back, down)
  t.face([root, B, tip], back, down)
  return rib
}

// Seed by bed and station. The first shoots, size and wind direction
// survive every level. Later growth fills the lower tiers and joints.
export function scrub(d: Plan, l: number, r: number, z: number, y: number, seed: number) {
  const { fine, mid, ice, dry } = d
  const stock = ice ? rush : dry ? salt : willow
  const n = Math.max(5, Math.round((r - l) / (dry ? 5.641 : ice ? 5.219 : 4.761)))
  const stride = (r - l) / n
  const bias = dry ? -0.477 : ice ? 0.228 : 0.117
  for (let i = 0; i < n; i++) {
    const k = seed * 5.734 + i * 2.916
    const x = l + (i + 0.5 + 0.148 * Math.cos(k * 5.38)) * stride
    const v = z + 1.648 * Math.cos(k * 2.388) + 0.416 * Math.sin(k)
    const size = 1.098 + 0.194 * Math.sin(k * 1.735) + 0.111 * Math.cos(k * 8.129)
    if (!mid) {
      // On approach two irregular crests share a root. Use opposing
      // angled surfaces, so a clump has a canopy from either side as
      // well as from above. No upright cards or cone silhouettes.
      const w = size * 1.749
      const a = 0.542 * Math.sin(2.874 * k)
      const u = Math.cos(a), q = Math.sin(a)
      const base = (r: number, j: number): V => [
        x + w * (u * r - q * j), y, v + w * (q * r + u * j),
      ]
      const height = size * (dry ? 2.32 : ice ? 2.639 : 3.129)
      const b = base(-0.513, 0.084), c = base(0.217, -0.118)
      b[1] += height * (0.78 + 0.119 * Math.sin(k))
      c[1] += height * (0.931 + 0.122 * Math.cos(k))
      const A = base(-1.264, -0.112), B = base(1.249, 0.173)
      for (const s of [-1, 1]) {
        const L = base(-0.419, s * 0.913), R = base(0.468, s * 0.889)
        d.t.face([A, b, L], stock[0], Y)
        d.t.face([L, b, c], stock[(i + s + 1) % 3 + 1], Y)
        d.t.face([L, c, R], stock[1], Y)
        d.t.face([R, c, B], stock[s > 0 ? 2 : 1], Y)
      }
      continue
    }
    // Wind and the drip line encourage low spreading growth in an
    // uneven second row. Leave a gap on the driest downwind patches.
    const stations = dry && Math.cos(k * 4.016) < -0.739 ? 1 : 2
    for (let b = 0; b < stations; b++) {
      const sign = b === 0 ? 1 : -1
      const u = x + sign * stride * (0.256 + 0.153 * Math.sin(k * 7.441))
      const c = z - (v - z) * 0.737 + sign * (1.381 + 0.378 * Math.sin(k * 5.141))
      const scale = 0.871 + 0.253 * Math.sin(k * 6.759 + sign * 1.947)
      const m = fine ? 9 : 6
      for (let j = 0; j < m; j++) {
        const a = 2.398 * j + k * sign + 0.491 * Math.cos(j * 3.475)
        const h = scale * (1.424 + 0.664 * Math.sin(a * 3.767))
        const w = scale * (j < 4 ? 0.419 : 0.192)
        const extent = scale * (1.329 + 0.442 * Math.cos(a * 2.291))
        const base: V = [u + 0.324 * Math.cos(a), y, c + 0.327 * Math.sin(a)]
        blade(d, base, a, extent, h, w, dry ? 0.251 : 0.461, stock[(i + j) % 3 + 1], stock[0])
      }
    }
    const shoots = fine ? 12 : 8
    for (let j = 0; j < shoots; j++) {
      const a = k + j * 2.399 + 0.276 * Math.sin(0.338 * k + j * 2.817)
      const side = a + 1.917
      const across = size * (j < 5 ? 0.402 : 1.396)
      const root: V = [x + across * Math.cos(side), y, v + across * Math.sin(side)]
      const tall = j === 1 || j === 4
      const h = size * (tall ? 1.197 : j < 5 ? 0.773 : 0.367) * (1 + 0.239 * Math.sin(k + j * 3.183))
      const height = Math.min(dry ? 4.517 : ice ? 5.692 : 4.917, h * (dry ? 2.182 : ice ? 2.574 : 3.262))
      const radius = size * (tall ? 1.136 : j < 5 ? 2.036 : 1.372)
      const bend = dry ? 0.274 : ice ? 0.346 : 0.712
      const angle = a + bias * Math.sin(a)
      const width = size * (j < 5 ? 0.491 : 0.277)
      const node = blade(d, root, angle, radius, height, width, bend * h,
        stock[(j + i) % 3 + 1], stock[0])
      if (j > (fine ? 7 : 2)) continue
      // Fork near the first bend. The alpine tips droop towards the
      // collector, while the sheltered rush grows against the screen.
      const count = fine ? 3 : 1
      for (let q = 0; q < count; q++) {
        const delta = (q === 0 ? 0.974 : q === 1 ? -1.197 : 1.722) + 0.298 * Math.sin(a * 5)
        const span = size * (q === 2 ? 0.766 : 1.034)
        const rise = size * (dry ? 0.673 : ice ? 0.863 : 0.288) + 0.329 * Math.cos(q + a)
        blade(d, node, angle + delta, span, rise, span * 0.16, span * bend * 0.38,
          stock[(i + j + q + 1) % 3 + 1], stock[1])
      }
    }
  }
}
