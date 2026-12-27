import { bearings, core, floors, hoistRail } from './structure'
import { bone, bronze, coal, deck, hazard, iron, rail, sides, zinc, type Yard } from './yard'

/** A three-section concrete distributor on the service shaft, independent
 * of the crane. The free hose ends over the most recent infill pour. */
function pump(q: Yard) {
  const { t, box, rod, lod, fine, coat } = q
  const y = 57.8
  box(coal, 4, y + 3.74, -12, 3.78, 7.48, 3.221)
  t.pipe(iron, [4, y + 7.31, -12], [4, y + 8.04, -12], 2.5, lod ? 16 : 8)
  box(coat, 2, y + 9.29, -12, 8.9, 2.61, 3.708, lod ? .63 : 0)
  box(q.joint, -1.93, y + 9.56, -12, 3.18, 3.891, 3.744, lod ? .46 : 0)
  const path = [[5, 67], [18, 80], [33, 65], [25, 51]]
  for (let i = 0; i < path.length; i++) {
    const [x, h] = path[i]
    const [a, b] = path[i + 1] ?? [0, 0]
    if (i + 1 < path.length) {
      rod(i % 2 ? bone : hazard, [x, h, -12], [a, b, -12], 1.49 - i * .31, 1.29 - i * .21)
      if (lod) {
        // The feed stops at the tangents of the knuckle castings.
        const dx = (a - x) * .028, dy = (b - h) * .028
        rod(zinc, [x + dx, h + dy, -11.33], [a - dx, b - dy, -11.33], .316, .346)
      }
    }
    t.pipe(iron, [x, h, -13.01], [x, h, -10.99], 1.15 - .155 * i, fine ? 12 : 8)
    if (fine) {
      t.pipe(zinc, [x, h, -11.17], [x, h, -10.84], .479, 12)
      box(coat, x, h, -10.815, .523, .449, .21)
    }
  }
  rod(coal, [25, 51, -12], [25, 40.1, -12], .43)
  if (lod) for (const y of [41, 47.3])
    box(zinc, 25, y, -12, .58, .458, .589, .13)
}

/** The last lift is only partly poured. A shore forest supports the
 * joists, edge form, wet concrete and exposed reinforcing mat. */
export function casting(q: Yard) {
  const { box, rod, slab, mix, joint, post, lod, fine, ice, dust } = q
  const top = floors(q, { x: -2, z: -5, u: 46, v: 20, low: deck, pitch: 6.5, floors: 5, bays: 7 })
  bearings(q, [18.44, 37.04], -5, 8.16, top, top)
  core(q, -28, -5, 10, 11, 71.4)
  core(q, 4, -12, 9, 8, 57.8, true)
  const next = top + 6.5, n = lod ? 7 : 4
  for (let i = 0; i <= n; i++) {
    const a = 16.22 + i * 24.5 / n
    const depth = lod ? 5 : 2
    for (let j = 0; j <= depth; j++) {
      const b = -20.33 + j * 29 / depth
      box(post, a, top + 2.39, b, .32, 4.78, .336)
      if (fine) {
        box(iron, a, top + .193, b, .55, .416, .56)
        box(hazard, a, top + 4.11, b, .392, .37, .403)
      }
    }
    box(bronze, a, top + 4.78, -5.79, .54, .579, 32.73)
    if (lod && i < n && i % 2 === 0) {
      rod(hazard, [a, top + .48, 8.67], [a + 24.5 / n, top + 4.4, 8.67], .185)
      rod(post, [a, top + 4.4, -20.33], [a + 24.5 / n, top + .48, -20.33], .173)
    }
  }
  slab(bronze, 28.5, -5.76, top + 5.41, 28.45, 33.36, .36, .584)
  slab(joint, 28.5, -11.78, next, 28.27, 21.2, 1.09, .52)
  for (const s of sides) {
    box(hazard, 28.5 + 14.039 * s, next - .298, -6, .489, 1.617, 32.263)
    if (lod) rail(q, 28.5 + 13.553 * s, next, -11.78, 19.9, true)
  }
  const line = lod ? (fine ? 23 : 15) : 6
  for (let i = 0; i <= line; i++) {
    const x = 15.11 + i * 26.83 / line
    box(iron, x, top + 5.48, 4.47, .086, .147, 11.362)
  }
  for (let j = 0; j < line / 2; j++)
    box(zinc, 28.533, top + 5.577, -.942 + j * 22 / line, 27.14, .087, .123)
  // Exposed reinforcement on the next line of columns.
  for (const a of [-43.42, -15.31, 1.14]) {
    const h = 4.17 + (a < 0 ? 1.39 : 0)
    box(mix, a, top + 1.19, 11.63, 2.03, 2.38, 2.11)
    for (const i of sides) for (const j of sides)
      box(bronze, a + i * .644, top + 2.38 + h * .5, 11.63 + j * .685, .165, h, .174)
    if (lod) for (let y = 2.82; y < 2 + h; y += fine ? .999 : 2.069) {
      for (const s of sides) {
        box(iron, a + s * .703, top + y, 11.63, .134, .119, 1.53)
        box(iron, a, top + y + .034, 11.63 + s * .713, 1.467, .112, .137)
      }
    }
  }
  if (ice) {
    // A heated curing enclosure over the pour. The hose comes through
    // the return; the reinforcing mat stays open on the next bay.
    for (const x of [18.8, 33.09])
      box(q.coat, x, next + 1.61, -12.42, x < 25 ? 7.69 : 15.46, 3.22, 17.142, lod ? .62 : 0)
    box(bone, 27.78, next + 1.618, -19.88, 21.1, 3.306, 2.834)
  } else if (dust) {
    for (let j = 0; j < 5; j++) {
      const a = 16.77 + j * 5.79
      box(post, a, next + 1.81, -21.691, .23, 3.62, .315)
      if (j < 4) box(q.coat, a + 2.895, next + 1.736, -21.783, 5.74, 3.32, .135)
    }
  } else {
    box(post, 29.6, next + .452, -19.79, 19.99, .91, 2.051)
    for (const s of sides)
      box(zinc, 29.6 + 8.83 * s, next + 1.017, -19.79, .45, .305, 2.11)
  }
  if (lod) {
    rail(q, -16.37, top, 14.28, 57.34)
    rail(q, -47.22, top, -5, 33.84, true)
  }
  hoistRail(q, -16, 15, [6.9, 13.4, 19.9, 26.4, 32.9], 2)
  pump(q)
}
