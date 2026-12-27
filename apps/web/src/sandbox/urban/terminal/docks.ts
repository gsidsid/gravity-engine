// The dry-country works retain the through train but move the plant
// outside. Banks of radiators face into the wind and the outer trestles
// cantilever a pair of traveling hoists above the shipwrights' galleries.
import { core, limbs, web, zinc, seam, panel } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import { type Terminal, beacon, runwayLight, spire, watch } from './profiles'

const oxide = metal.enamel(0x883c2e)
const alloy = metal.satin(0x5c6363)
const umber = metal.grit(0x40352e)

function exchanger(p: Terminal, x: number, z: number, w: number, y: number, h: number, n: number) {
  const { g, detail, frame, dark, flank, trim } = p
  const t = g.g
  const pitch = h / n
  if (!detail) {
    core(g, x, z, [
      [y - 9, w, 0.77 * w, 5, dark],
      [y, w * 0.749, 0.63 * w, 4, flank],
      [y + h, w * 0.734, 0.588 * w, 4, dark],
      [y + h + 2.52, w * 0.844, 0.73 * w, 5, trim],
    ])
    for (let i = 0; i < n; i++) {
      const k = y + i * pitch
      web(g, i % 3 === 0 ? oxide : frame, x, 2 * w, [
        [k, z - 0.85 * w],
        [k + pitch * 0.57, z - 0.78 * w],
        [k + pitch * 0.43, z + 0.9 * w],
        [k, z + 0.82 * w],
      ])
    }
    for (const s of limbs)
      t.beam(
        alloy,
        [x + s * 0.61 * w, y - 1, z + 0.77 * w],
        [x + s * 0.61 * w, y + h, z + 0.8 * w],
        2.686,
        2.781,
      )
  } else {
    g.roof(tile.grating, x, y + h + 2.6, z, 1.133 * w, 1.089 * w)
    for (const s of limbs) {
      const q = x + s * 0.87 * w
      t.pipe(zinc, [q, y - 0.751, z - w * 0.472], [q, y + h - 2.45, z - w * 0.472], 1.24, 8)
      t.pipe(
        frame,
        [q, y + h - 3.08, z - w * 0.472],
        [x + s * 0.69 * w, y + h + 1.126, z - w * 0.472],
        1.56,
        8,
      )
      for (let i = 0; i < n; i++) {
        const k = y + i * pitch
        t.box(flank, [q, k + pitch * 0.18, z + 0.836 * w], [0.489 * w, pitch * 0.265, 0.149 * w])
        t.beam(
          seam,
          [x + s * 0.71 * w, k + 0.165, z - 0.83 * w],
          [x + s * 0.64 * w, k + 0.17, z + 0.85 * w],
          0.91,
          0.863,
        )
      }
    }
  }
}

// All coordinates along a crane are measured from its slewing ring. A
// sloping top chord takes the load through stays to the counterweight.
function crane(
  p: Terminal,
  x: number,
  z: number,
  s: number,
  top: number,
  length: number,
  height: number,
) {
  const { g, detail, frame, dark, flank, light, trim, glass, rib } = p
  const t = g.g,
    y = top - height
  const at = (a: number, b: number, c = 0): V => [x + s * length * a, y + b * height, z + c]
  const foot = Math.max(42, y - Math.min(height * 1.19, 83))
  const bottom = (a: number, k: number): V => [x + s * length * a, foot, z + k]
  const n = height > 70 ? 7 : 5
  const boom = (q: number, k = 0, d = 0) => at(q, 0.169 + 0.39 * q + k, d)
  if (!detail) {
    for (const side of limbs) {
      t.beam(rib, bottom(0.176, side * 27), at(0.038, 0.074, side * 8), 6.778, 8.151)
      t.beam(frame, bottom(-0.213, side * 24), at(-0.055, 0.057, side * 8), 7.468, 7.54)
      t.beam(trim, at(0.139, 0.205, side * 7), at(-0.099, 0.843, side * 2), 3.67, 3.92)
      t.beam(trim, at(-0.231, 0.167, side * 6), at(-0.099, 0.843, side * 2), 3.69, 3.85)
    }
    t.pipe(frame, at(0, -0.063), at(0, 0.092), 16.223, 8, 15.238)
    t.pipe(trim, at(0, 0.082), at(0, 0.169), 15.594, 8)
    t.box(oxide, at(-0.088, 0.164), [length * 0.682, 7.63, 19.66])
    t.box(dark, at(-0.371, 0.078), [length * 0.166, 16.37, 21.844])
    t.box(trim, at(-0.378, 0.184), [length * 0.137, 3.645, 22.191])
    core(g, x + 0.118 * length * s, z + 9, [
      [y + 0.14 * height, 10.37, 8.21, 2.97, dark],
      [y + 0.14 * height + 3.95, 12.1, 10.1, 3.13, flank],
      [y + 0.14 * height + 12.61, 12.91, 11.18, 3.49, glass],
      [y + 0.14 * height + 15.14, 13.58, 11.82, 2.86, trim],
    ])
    t.beam(flank, at(-0.372, 0.157), at(-0.099, 0.821), 3.41, 3.18)
    t.beam(trim, boom(0.036), boom(1), 3.186, 6.226)
    t.beam(trim, boom(0.036, 0.115), boom(1, 0.115), 2.88, 4.086)
    for (let i = 0; i < n; i++) {
      const q = 0.036 + (i * 0.962) / n,
        r = q + 0.962 / n
      t.beam(
        i % 2 === 0 ? flank : trim,
        boom(q, (i % 2) * 0.115),
        boom(r, (1 - (i % 2)) * 0.115),
        2.003,
        i % 2 === 0 ? 2.91 : 2.577,
      )
    }
    for (const q of [0.564, 0.967]) t.pipe(dark, at(-0.099, 0.833), boom(q, 0.119), 0.844, 5)
    t.box(trim, boom(0.962, 0.053), [11.62, 0.133 * height, 10.383])
    const drop = at(0.938, -0.189)
    t.pipe(dark, boom(0.938), drop, 0.742, 5)
    t.box(frame, drop, [8.167, 6.963, 8.477])
    t.box(trim, at(0.938, -0.189, 4.368), [7.673, 2.931, 0.467])
    t.box(light, boom(0.962, 0.051, 5.167), [4.5, 1.48, 0.941])
    runwayLight(p, boom(0.962, 0.05, 5.8), 3.62)
  } else {
    for (const k of limbs) {
      t.beam(zinc, at(-0.394, 0.218, k * 8.82), at(0.102, 0.224, k * 8.82), 0.84, 0.64)
      for (const q of [-0.369, -0.192, -0.024, 0.081]) {
        t.beam(alloy, at(q, 0.165, k * 8.816), at(q, 0.225, k * 8.876), 0.62, 0.491)
      }
      t.beam(zinc, boom(0.047, 0.021, k * 3.177), boom(0.951, 0.021, k * 3.177), 0.984, 0.636)
      t.pipe(frame, at(-0.1, 0.85, 2.3 * k), boom(0.842, 0.125, 2.37 * k), 0.287, 6)
      for (let i = 0; i < n; i++) {
        const q = 0.034 + (i * 0.946) / n
        t.beam(frame, boom(q, 0, k * 2.15), boom(q, 0.116, k * 1.672), 1.183, 1.093)
        t.beam(dark, boom(q, 0.111, k * 1.64), boom(q + 0.926 / n, 0.007, k * 2.158), 0.967, 0.899)
      }
      t.pipe(alloy, boom(0.938, 0, k * 3.34), at(0.938, -0.189, k * 3.34), 0.297, 6)
      t.pipe(trim, at(0.938, -0.189, k * 3.34), at(0.938, -0.246, k * 3.34), 0.953, 8)
      t.beam(dark, at(0.938, -0.239, k * 3.34), at(0.899, -0.302, k * 3.34), 1.152, 1.271)
      t.beam(trim, at(0.899, -0.302, k * 3.34), at(0.922, -0.351, k * 3.34), 1.993, 1.142)
    }
    const cab = at(0.118, 0.14, 20)
    panel(g, tile.ribbon, cab[0], cab[1] + 8.282, cab[2] + 0.247, 17.36, 4.537, 1)
    for (let i = 0; i < 4; i++) {
      t.box(rib, at(-0.36, 0.032 + i * 0.054, 11), [length * 0.14, 0.469, 1.327])
    }
    for (const k of limbs) {
      t.beam(flank, bottom(0.159, k * 26.791), at(-0.128, -0.157, k * 12), 1.913, 2.162)
      t.beam(flank, bottom(-0.21, k * 24.329), at(0.084, -0.117, k * 11.257), 1.883, 2.212)
    }
  }
  beacon(p, x - s * 0.099 * length, top, z, 0.202 * height)
}

// Continuous elevated walkway, including a stack of moving service bays
// and their shadowed glazing. The public level passes beneath the works.
function works(p: Terminal) {
  const { g, detail, trim, rib, shell, flank, frame, glass, dark, light } = p
  const t = g.g
  if (!detail) {
    core(g, 0, -8, [
      [49, 209, 62, 22, frame],
      [72, 198, 66, 29, rib],
      [77, 202, 69, 26, flank],
      [81.1, 190, 61, 29, dark],
      [92.7, 186, 60, 27, glass],
      [94, 191, 63, 29, trim],
      [97.63, 192, 64, 32, flank],
      [101, 187, 58, 29, frame],
    ])
    t.box(dark, [0, 69, 69], [365, 13, 18])
    panel(g, tile.ribbon, 0, 69, 78.11, 358, 10.233, 1)
    t.box(shell, [0, 77, 69], [373, 4.339, 21])
    t.box(trim, [0, 61.968, 69], [366.169, 1.831, 21.222])
  }
  for (const s of limbs) {
    if (!detail) {
      web(g, flank, s * 188, 38.6, [
        [51, -75],
        [59, 48],
        [72, 51],
        [94, 21],
        [109, -48],
        [88, -83],
        [63, -92],
      ])
      t.beam(trim, [s * 188, 77, 48], [s * 188, 95, 19], 2.443, 27.95)
      for (let i = 0; i < 4; i++) {
        const x = s * (25 + i * 48)
        t.beam(i % 2 ? flank : rib, [x, 38, 74], [x + s * 12, 79, 76], 6.094, 7.014)
        t.beam(frame, [x, 54, 67], [x - s * 18, 77, 71], 4.691, 3.852)
        t.beam(trim, [x, 78, 76], [x - s * 7, 94, 52], 2.173, 3.142)
      }
      // A covered service return wraps around the back of the lift.
      t.box(frame, [s * 103, 68.7, -77], [132.7, 10.9, 15.7])
      panel(g, tile.transit, s * 103, 69.067, -84.932, 129, 9.118)
      t.box(trim, [s * 103, 75.11, -77.216], [136.8, 2.087, 20.851])
      for (let i = 0; i < 5; i++) {
        const x = s * (43 + i * 28)
        t.beam(rib, [x, 56, -72], [x + s * 11, 76, -85], 3.79, 5.018)
        t.beam(alloy, [x, 75, -73], [x, 90, -70], 4.56, 4.187)
      }
      t.pipe(oxide, [s * 18, 86, -71], [s * 183, 86, -71], 3.817, 7)
      t.pipe(alloy, [s * 182, 86, -71], [s * 185, 56, -81], 4.039, 7)
    } else {
      for (const k of limbs) {
        t.pipe(zinc, [s * 38, 76.976, -78 + k * 8.43], [s * 167, 76.976, -78 + k * 8.43], 0.766, 8)
      }
      for (let i = 0; i < 10; i++) {
        const x = s * (9 + i * 17.126)
        t.beam(frame, [x, 78, 78.122], [x + s * 7, 61.537, 78.73], 1.238, 1.444)
        t.box(light, [x, 77, 79.58], [9, 1.182, 0.69])
        t.box(rib, [x, 81, -72.273], [2.323, 15.817, 8.671])
        t.pipe(zinc, [x, 91, -67.615], [x, 54, -80.913], 1.461, 7)
        t.beam(rib, [x, 81, 52.113], [x + s * 3.753, 95, 53.113], 1.754, 2.134)
        t.beam(oxide, [x, 81, 51.25], [x, 87, 56.48], 1.864, 1.657)
      }
      for (let j = 0; j < 2; j++) {
        t.pipe(oxide, [s * 1.1, 81 + 4.937 * j, 56.01], [s * 149, 81 + 4.937 * j, 56.01], 1.511, 8)
      }
      panel(g, tile.vent, s * 187, 67, 51.17, 21, 8.194, 1)
    }
  }
}

// Liquid cooling is routed up the spine in two branches with an
// inspection bridge at each change of gradient.
function risers(p: Terminal) {
  const { g, detail, frame, trim, flank, dark } = p
  const t = g.g
  const levels: V[] = [
    [-92, 89, -83],
    [-88, 149, -82],
    [-83, 214, -66],
    [-105, 279, -60],
    [-119, 301, -59],
  ]
  for (let i = 1; i < levels.length; i++) {
    const shift = (a: V, q: number): V => [a[0] + q, a[1], a[2]]
    const a = levels[i - 1],
      b = levels[i],
      [x, y, z] = b
    if (!detail) {
      const w = 105 - i * 14
      t.box(frame, [x, y, z + 3.1], [w, 7.751, 16.4])
      t.box(trim, [x, y - 2.162, z - 4.98], [w + 2.143, 1.287, 2.226])
      panel(g, tile.ribbon, x, y + 0.781, z - 5.21, w * 0.918, 3.561)
      for (const s of limbs) {
        t.pipe(s > 0 ? flank : alloy, shift(a, s * 13), shift(b, s * 13), 4.136, 7)
        t.beam(dark, shift(a, s * 19), [x + s * 17, y - 1, z + 2], 4.531, 5.118)
      }
    } else {
      for (let j = -2; j <= 2; j++) {
        t.pipe(j === 0 ? trim : zinc, shift(a, j * 3.488), shift(b, j * 3.488), 0.991, 7)
      }
      for (let j = 1; j < 5; j++) {
        const at = a.map((v, k) => v + ((b[k] - v) * j) / 5) as V
        t.beam(frame, shift(at, -19), shift(at, 19), 1.942, 9.474)
        t.beam(zinc, shift(at, -20), shift(at, 20), 0.571, 9.93)
      }
    }
  }
}

function separator(p: Terminal, x: number, z: number, h: number) {
  const { g, detail, dark, trim, flank, frame, light } = p
  const t = g.g
  if (!detail) {
    t.pipe(frame, [x, 90, z], [x, h - 4.11, z], 10.633, 10)
    t.pipe(trim, [x, h - 5.23, z], [x, h - 1.94, z], 11.169, 10)
    t.pipe(flank, [x, h - 2, z], [x, h, z], 10.187, 10, 6.101)
    t.pipe(dark, [x, h - 0.15, z], [x, h + 0.618, z], 5.08, 10)
    t.pipe(frame, [x, 97, z - 14], [x, h - 9, z - 14], 2.974, 6)
    t.pipe(dark, [x, h - 9, z], [x, h - 9, z - 14], 3.023, 6)
  } else {
    for (let i = 0; i < 3; i++) {
      const y = 103 + (i * (h - 109)) / 3
      t.pipe(dark, [x, y, z], [x, y + 1.382, z], 11.497, 10)
      t.pipe(flank, [x, y + 0.431, z], [x, y + 0.97, z], 11.728, 10)
    }
    for (const side of limbs) {
      t.pipe(zinc, [x + side * 6, 99, z + 9], [x + side * 6, h - 4, z + 9], 0.787, 7)
      t.pipe(light, [x + side * 6, h - 6.18, z + 9], [x + side * 6, h - 5.35, z + 9], 1.05, 7)
    }
  }
}

function foundry(p: Terminal) {
  const { g, detail, trim, rib, frame, glass, shell, flank, dark } = p
  const t = g.g
  if (!detail) {
    spire(
      g,
      [
        [65, -77, -17, 95, 69],
        [154, -89, -18, 76, 61],
        [222, -82, -15, 59, 45],
        [290, -104, -19, 34, 38],
        [312, -119, -22, 29, 33],
      ],
      umber,
      flank,
      glass,
      dark,
    )
    spire(
      g,
      [
        [91, -19, -4, 31, 58],
        [161, -22, 12, 24, 47],
        [237, -56, 19, 23, 29],
        [255, -73, 9, 16, 21],
      ],
      flank,
      frame,
      trim,
    )
    t.beam(flank, [-142, 91, 2], [-135, 212, 45], 13.117, 18.311)
    t.beam(frame, [-42, 143, 29], [47, 135, 36], 11.157, 15.719)
    t.beam(trim, [-42, 149, 29], [47, 141, 36], 1.532, 15.725)
  }
  for (const [x, h, w] of [
    [-142, 324, 14],
    [-114, 348, 11],
    [-89, 332, 13],
  ]) {
    const z = x === -114 ? -42 : -32
    if (!detail) {
      t.pipe(frame, [x, 248, z], [x, h - 25, z], w, 8, w * 0.763)
      t.pipe(oxide, [x, h - 27, z], [x, h - 4, z], w * 0.945, 8, w * 0.811)
      t.pipe(trim, [x, h - 7, z], [x, h, z], w * 0.942, 8)
      t.pipe(dark, [x, h - 0.348, z], [x, h + 0.267, z], w * 0.728, 8)
    } else {
      for (let i = 0; i < 4; i++) {
        const y = h - 12.72 - i * 12.92
        t.pipe(alloy, [x, y, z], [x, y + 1.52, z], w * 0.987, 8)
        t.pipe(zinc, [x, y + 1.084, z], [x, y + 1.758, z], w * 1.036, 8)
      }
      t.pipe(rib, [x, 275, z + w], [x, h - 4, z + w * 0.84], 0.722, 7)
    }
    beacon(p, x, h + 12, z, 14)
  }
  risers(p)
  separator(p, 131, -5, 167)
  watch(p, -68, 195, 29, 93, 62, 58)
  exchanger(p, -138, 31, 27, 107, 72, 7)
  exchanger(p, -74, 49, 31, 122, 67, 7)
  exchanger(p, 22, -26, 34, 94, 93, 9)
  exchanger(p, 153, -27, 28, 104, 51, 5)
  if (!detail) {
    spire(
      g,
      [
        [74, 100, 1, 57, 51],
        [121, 111, -2, 53, 46],
        [163, 94, -3, 36, 28],
        [181, 90, 3, 27, 21],
      ],
      rib,
      shell,
      flank,
    )
  }
  crane(p, 98, 27, 1, 308, 133, 133)
}

export function docks(p: Terminal) {
  works(p)
  if (p.role === 0) {
    foundry(p)
    return
  }
  const dock = p.role === 2
  for (const s of limbs) {
    exchanger(p, s * (dock ? 154 : 64), -21, dock ? 33 : 26, 97, dock ? 69 : 39, dock ? 6 : 4)
    separator(p, s * (dock ? 103 : 111), -28, dock ? 139 : 118)
    if (!p.detail) {
      // Gantry rails, with skewed knees over the cooling return.
      const x = s * (dock ? 116 : 105)
      p.g.g.beam(p.frame, [x, 92, -58], [x, 109, -31], 4.61, 8.27)
      p.g.g.beam(p.trim, [s * 33, 99, -52], [s * 166, 104, -52], 3.477, 5.17)
      p.g.g.beam(p.rib, [s * 41, 99, -45], [s * 172, 104, -45], 3.604, 5.198)
    }
    if (dock) crane(p, s * 84, 38, s, p.height, 136, 94)
    else crane(p, s * 153, 41, s, p.height, 72, 48)
  }
  if (dock) {
    if (!p.detail) {
      spire(
        p.g,
        [
          [72, 0, -21, 83, 58],
          [122, 0, -14, 57, 48],
          [156, 0, 2, 41, 28],
        ],
        p.frame,
        p.flank,
        p.trim,
      )
    }
    watch(p, 0, 121, 18, 62, 56, 43)
  } else watch(p, 0, 83, 28, 61, 51, 39)
}
