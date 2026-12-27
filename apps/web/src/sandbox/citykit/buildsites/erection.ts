import { bearings, core, floors, hoistRail } from './structure'
import { bronze, chalk, coal, deck, hazard, iron, rail, sides, zinc, type Yard } from './yard'

/** Bolted steel has crossed the transfer deck. Deep staggered chevrons
 * stabilise the unfilled bays. Only the east wing has decking throughout. */
function cage(q: Yard, x: number, z: number, u: number, v: number, y: number, n: number, bays: number) {
  const { box, rod, post, lod, fine, mix, coat, ice, dust } = q
  const pitch = 7.8, end = y + pitch * n, start = x - u, span = 2 * u / bays
  const fresh = dust ? bronze : ice ? zinc : post
  for (const s of sides) {
    const b = z + s * v
    for (let i = 0; i <= bays; i++) {
      const a = start + i * span
      const tip = end + (i === bays || i % 3 === 0 ? 2.49 : 5.689)
      box(post, a, (tip + y) * .5, b, .848, tip - y, 1.099)
      if (lod) {
        for (const k of sides) {
          box(fresh, a + k * .391, (tip + y) * .5 + .017, b, .21, tip - y - .174, 1.308)
          if (fine) box(iron, a + k * .47, tip - .824, b, .23, .847, 1.514)
        }
        box(coat, a, end - .45, b, 1.291, 1.826, 1.534)
      }
      if (i === 0 || i === bays) {
        for (let j = 0; j + 1 < n; j += 2) {
          const a1 = y + pitch * j, a2 = y + pitch * (j + 2)
          const axis = i === 0 ? a + span : a - span
          rod(post, [a, a1 + .49, b], [axis, a2 - .46, b], .506, .46)
          if (lod) rod(fresh, [a, a2 - .63, b + .515 * s], [axis, a1 + .33, b + .515 * s], .423, .36)
        }
      }
    }
    for (let j = 1; j <= n; j++) {
      const h = y + j * pitch
      box(j + 1 >= n ? fresh : post, x, h - .37, b, 2 * u + .522, 1.151, .664)
      if (lod) {
        box(iron, x, h + .162, b, 2 * u + .773, .205, .917)
        box(iron, x, h - .878, b, 2 * u + .709, .174, .895)
      }
    }
    for (let j = 0; j + 2 < n; j += 3) {
      const k = j % 2 ? -1 : 1
      const a = x + s * u
      rod(fresh, [a, y + j * pitch, z - v * k], [a, y + (j + 3) * pitch - .27, z + v * k], .728, j % 2 ? .516 : .465)
    }
  }
  for (let j = 1; j <= n; j++) {
    const h = y + j * pitch
    for (let i = 0; i <= bays; i++) {
      if (!lod && i && i < bays && j < n) continue
      box(post, start + i * span, h - .392, z, .659, .896, 2 * v + .211)
    }
    if (j <= 2 || (j === n - 1 && x < 0)) {
      const w = j <= 2 ? 2 * u - .41 : span * 1.91
      box(mix, start + w * .5, h + .193, z, w, .316, 2 * v - .42)
    }
  }
  if (lod) {
    rail(q, x, end + .2645, z + v, 2 * u - .86)
    for (const s of sides)
      box(chalk, x + u * .427 * s, end - .625, z + v + .34, 3.557, .264, .312)
    if (fine) {
      for (let i = 0; i < bays; i++) {
        const a = start + i * span
        rod(iron, [a, end - .27, z - v], [a + span, end - .27, z + v], .232, .18)
      }
    }
  }
}
export function erection(q: Yard) {
  const { box, rod, post, coat, lod, fine } = q
  const base = floors(q, { x: 8, z: -4, u: 57, v: 29, low: deck, pitch: 7.1, floors: 4, bays: 8 })
  const east = floors(q, { x: 23, z: -8, u: 37, v: 22, low: base, pitch: 7.8, floors: 8, bays: 6 })
  bearings(q, [-44.79, -17.22], -3.23, 16.9, base, base)
  bearings(q, [-11.36, 34.45, 57.36], -8, 12.61, base, east)
  core(q, 16, -9, 10, 11, 128.4)
  cage(q, 23, -8, 34.36, 19.286, east, 3, 6)
  cage(q, -31, -3.23, 13.8, 16.9, base, 7, 3)
  for (const s of sides) {
    // Through-trusses follow the long elevation, interrupted by the
    // access lift on the street side.
    const b = -8 + 21.247 * s
    for (let k = 0; k < 4; k++) {
      const a = k % 2 ? 35.38 : 56.821
      const lower = base + 15.6 * k
      rod(post, [a, lower + .31, b], [92.201 - a, lower + 15.2, b], .85, .572)
      if (lod) for (const x of [-9.37, 13.371]) {
        if (!k) box(iron, x, base + 31, b, 1.217, 62.431, .731)
        box(hazard, x, lower + 14.716, b, 1.561, 1.29, .932)
      }
    }
    if (lod) rail(q, 23, east, -8 + s * 21.71, 68)
  }
  // Raise a partial, bolted wind shield before taking the glass up.
  const h = q.ice ? 23.4 : q.dust ? 8.18 : 15.6
  const span = q.dust ? 29.71 : 20.28
  box(coat, -31.35, base + .215 + h * .5, 13.88, span, h, .384)
  if (lod) {
    for (let j = 0; j < 5; j++)
      box(zinc, -31.35 + (j - 2) * span * .235, base + h * .5, 14.071, .33, h + .359, .23)
    if (fine) for (const s of sides)
      box(coal, -31.35, base + h * (.5 + s * .36), 14.08, span - .59, .449, .54)
  }
  hoistRail(q, 2, 25, [7.5, 14.6, 21.7, 28.8], 3)
}
