// The foundry's pad is cut into four flame races. Each feeds its own
// refractory expansion channel. The payload crane only travels above its
// loading dock, clear of the rocket's upward path.
import { airport } from '../citykit/letterpress/airport'
import { type Works, steel, tile, carbon, aluminium, night, oxide, safety } from '../port/kit'
import {
  type Yard,
  type Pose,
  course,
  facade,
  marker,
  truss,
  slab,
  handrail,
  fan,
  aerial,
  arc,
} from '../port/fabrication'
import { type V, add, mul, sub } from '../vessel/geometry'
import { sides, vertical } from '../port/arcticSkin'
import { brass, ochre, ember, porcelain } from '../copper/metal'
import { jack, line, travel } from './hardware'
import { freightColour, heavyStack } from './hammer'

const black = 0x2c2726,
  char = 0x4a423b,
  basalt = 0x716459,
  rust = 0x753e2c
const overhang = 0xa88d73,
  shadow = 0x201e1f,
  tin = 0xa39b8e,
  soot = 0x3e3b39

function lock(g: Works) {
  // Deck buttresses meet across the diagonal between two release stages.
  // The ground-level gap is a through channel. Keep it empty to the exit.
  course(
    g,
    char,
    [60, 0, 60],
    [0, 35, 35, 9],
    [8, 35, 35, 9],
    [19, 28, 28, 9, -5, 5],
    [29, 27, 27, 9, -8, 8],
  )
  course(g, black, [60, 0, 60], [27, 29, 29, 9, -8, 8], [32, 34, 34, 10, -8, 8])
  slab(g, basalt, [51, 32.94, 51], [71.96, 2.17, 71.96], 11.4)
  g.roof(tile.deck, 53, 34.08, 53, 64, 43)
  g.roof(tile.deck, 51, 34.09, 24, 46, 15)
  // A cradle on two axes reaches the flanking stage. The aft support
  // continues inboard to pick up the larger central thrust ring.
  for (const [x, z, y] of [
    [44, 17, 52],
    [17, 44, 52],
    [19, 19, 61],
  ]) {
    const p: V = [x, 0, z]
    course(g, steel, p, [0, 10, 10, 2.5], [28, 9, 9, 3], [y - 12, 6, 6, 1.2], [y - 4, 5, 5, 1.2])
    slab(g, rust, [x, y - 2.43, z], [10.5, 5.73, 10.5], 1.2)
    g.face(tile.checker, x + 5.34, y - 2.32, z, 7.61, 2.61, 1)
    jack(g, [x + 10, 34, z + 10], [x + 3, y - 6, z + 3], 1.22, ochre)
  }
  // A narrow triangular fence around the refractory plates.
  for (const s of sides) {
    const p = (r: number, u: number, y: number): V => [r, y, s * u]
    g.beam(carbon, p(57, 13, 23), p(178, 23, 2.46), 4.26, 3.53)
    g.beam(rust, p(79, 22, 28), p(171, 28, 3.1), 5.25, 2.62)
    g.beam(ochre, p(60, 27, 21), p(171, 32, 3.15), 1.97, 1.49)
    g.pipe(steel, p(97, 25, 18), p(163, 29, 5), 2.1, 8)
    // Tapered baffles retain the upper edge of each race.
    const a = p(80, 26, 25.3),
      b = p(171, 31, 3.1),
      c = p(171, 31, 0.11),
      d = p(80, 26, 0.11)
    g.sheet(tile.armour, 0x948370, [a, b, c, d], [0, 0, s])
    g.sheet(tile.metal, 0x8c7462, [a, b, c, d], [0, 0, -s])
    for (let i = 0; i < 5; i++) {
      const u = 82 + i * 16.32
      g.beam(char, p(u + 3, 33 + i, 1.17), p(u, 26 + i, 25.31 - i * 4), 1.61, 2.81)
    }
  }
  for (const [x, r, y, x2, r2, y2] of [
    [0, 0, 28, 58, 13.3, 21],
    [58, 13.3, 21, 93, 16, 12],
    [93, 16, 12, 143, 21.3, 3],
    [143, 21.3, 3, 193, 26, 1.18],
  ]) {
    if (!r) {
      // Central four-sided pyramidal deflector. The narrow quadrant of
      // each face overlaps a continuation below the neighbouring lock.
      g.g.face(
        [
          [0, 28, 0],
          [58, 21, -58],
          [58, 21, 58],
        ],
        [black, 0.62, 0.8],
        [0, 1, 0],
      )
      continue
    }
    g.sheet(
      x2 === 193 ? tile.grating : tile.armour,
      x < 93 ? 0x635149 : 0x927d6c,
      [
        [x, y, -r],
        [x, y, r],
        [x2, y2, r2],
        [x2, y2, -r2],
      ],
      [0, 1, 0],
    )
    g.beam(black, [x, y, -r], [x, y, r], 1.06, 1.21)
  }
  // Precast keystone, flue inspection bay and hatch.
  course(g, basalt, [92, 0, 92], [0, 26, 26, 6], [14, 26, 26, 6], [23, 21, 21, 4])
  slab(g, black, [92, 24, 92], [45, 2.61, 45], 5.1)
  slab(g, overhang, [92, 26.13, 92], [50, 2.42, 50], 5)
  g.roof(tile.platform, 92, 27.4, 92, 38, 38)
  g.face(tile.door, 118.11, 7.06, 92, 24.87, 12.74, 1)
  g.face(tile.orange, 117.05, 26.4, 92, 24.36, 0.48, 1)
  facade(g, tile.vent, [92, 8.44, 118.11], 32.96, 8.43, 'z', 1)
  g.lamp([118.64, 14, 92], ember, 4.91)
  g.lamp([82, 34.63, 53], arc, 3.71)
}

function lockSystems(g: Works, fine: boolean) {
  g.beam(steel, [81, 35.1, 25], [81, 35.1, 72], 0.89, 0.78)
  g.beam(steel, [25, 35.1, 81], [72, 35.1, 81], 0.89, 0.78)
  if (!fine) return
  handrail(g, [81, 34.17, 24], [81, 34.17, 72], 11)
  handrail(g, [24, 34.17, 81], [72, 34.17, 81], 11)
  // Deluge manifold, pressure valve and lines along the trench.
  for (const s of sides) {
    line(
      g,
      [
        [58, 34.2, 34 + 5 * s],
        [65, 34.2, 34 + 5 * s],
        [73, 25, 34 + 5 * s],
        [96, 14, 32 + 5 * s],
        [165, 3, 36 + 5 * s],
      ],
      1.47,
      aluminium,
    )
    g.pipe(black, [58, 34.32, 34 + 5 * s], [58, 38.31, 34 + 5 * s], 2.46, 8)
    g.box(rust, [58, 39, 34 + 5 * s], [4.51, 1.83, 4.77])
    for (let j = 0; j < 7; j++) {
      const x = 107 + j * 10.51
      g.box(j % 2 ? char : brass, [x, 14.31 - j * 1.99, s * (26 + j * 0.69)], [1.67, 3.77, 8.13])
    }
  }
  for (let j = 0; j < 4; j++) {
    const p = 30 + j * 11
    g.box(char, [p, 35.17, 74], [8.6, 2.17, 7.64])
    g.roof(tile.turbine, p, 36.34, 74, 6.17, 6.17)
    g.face(tile.checker, p + 4.33, 35.03, 74, 6.14, 0.94, 1)
  }
}

const arms = [
  [89, 61],
  [171, 57],
  [229, 19],
  [284, 14],
]
function mast(g: Works, height: number, paint: number) {
  const x = 113,
    z = -28
  const base: V = [x, 0, z]
  course(g, char, base, [0, 34, 41, 7], [32, 32, 38, 5], [61, 23, 27, 4])
  course(g, black, base, [49, 33, 32, 6], [56, 32, 32, 6], [59, 31, 30, 6])
  // Three legs surround the open lift well. The back face carries the
  // counterweight and heat exchangers, the other two expose the truss.
  const corners: V[] = [
    [92, 57, -52],
    [92, 57, -7],
    [133, 57, -28],
  ]
  const crown: V[] = [
    [101, height, -41],
    [101, height, -15],
    [124, height, -28],
  ]
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3,
      foot = corners[i],
      end = crown[i],
      step = sub(crown[j], end)
    const at = (t: number) => add(foot, mul(sub(end, foot), t))
    g.beam(paint, foot, end, 7.31, 8.14)
    g.beam(char, add(foot, [0, 0, -2]), add(end, [0, 0, -2]), 9.14, 2.61)
    for (let k = 0; k < 9; k++) {
      const a = k / 9,
        b = (k + 1) / 9
      const limb = k % 2 ? at(a) : at(b)
      const other = add(corners[j], mul(sub(crown[j], corners[j]), k % 2 ? b : a))
      g.beam(k % 3 ? steel : tin, limb, other, 2.31, 2.52)
      g.beam(steel, at(a), add(corners[j], mul(sub(crown[j], corners[j]), a)), 1.51, 2.22)
    }
    g.beam(char, end, add(end, step), 5.2)
  }
  g.box(shadow, [110, (height + 67) / 2, -28], [9.5, height - 55, 11.81])
  for (const u of sides) {
    g.pipe(tin, [108, 55, -28 + u * 7], [108, height, -28 + u * 7], 2.11, 8)
    line(
      g,
      [
        [107, 51, -28 + u * 12],
        [107, 63, -28 + u * 11],
        [107, 144, -28 + u * 11],
        [110, 157, -28 + u * 11],
        [110, height, -28 + u * 11],
      ],
      1.36,
      brass,
    )
  }
  for (const h of [113, 176, 245, height - 9]) {
    slab(g, steel, [110, h, z], [48.47, 2.69, 58.17], 6)
    g.face(tile.orange, 85.69, h, z, 36.22, 0.59, -1)
    g.lamp([85.64, h, z], ember, 3.68)
    for (const side of sides) {
      g.box(char, [110, h - 1.92, z + side * 24], [37, 2.42, 9])
      facade(g, tile.grating, [110, h - 1.94, z + side * 28.54], 31, 1.91, 'z', side)
    }
  }
  for (const [y, reach] of arms) {
    const pivot: V = [95, y, -8]
    const head: V = [reach, y, 0]
    g.beam(paint, head, pivot, 10.1, 8.9)
    g.beam(steel, add(head, [0, -7, 0]), add(pivot, [0, -7, 0]), 2.34, 12.54)
    truss(g, add(head, [0, -6.3, 6.5]), add(pivot, [0, -6.3, 6.5]), [0, 13.26, 0], 5, 1.42, porcelain)
    g.beam(ochre, add(pivot, [0, 23, -2]), add(head, [5, 7, 0]), 1.43, 2.41)
    g.box(carbon, head, [9.15, 16.32, 14.82], 0.87)
    facade(g, tile.glazing, [reach, y + 1.94, 7.51], 7.27, 5.26, 'z', 1)
    g.lamp([reach, y + 4.3, 7.63], arc, 3.8)
  }
  g.box(paint, [117, height + 7, z], [53, 14, 48], 2.47)
  airport(g, 'derrick', [90.203, height + 7, z], 'x', -1, 34.19, 9.62)
  for (const k of sides) {
    g.box(steel, [117, height + 13.71, z + k * 22], [47.67, 2.48, 4])
    g.beam(steel, [118, height - 5, z + k * 13], [143, height + 2, z + k * 13], 2.89, 3.96)
  }
  facade(g, tile.windows, [117, height + 7, -3.89], 42.7, 8.48, 'z', 1)
  g.roof(tile.turbine, 105, height + 14.13, -32, 18.12, 18.12)
  aerial(g, [102, height + 14, -21], 22.13)
  g.lamp([91, height + 14, -4], marker, 5.4, 1)
}
function derrick(g: Works, paint: number) {
  const x = 134,
    top = 318
  for (const s of sides) {
    const a: V = [x + 8 * s, top, -139],
      b: V = [x + 8 * s, top, 139]
    truss(g, a, b, [0, 14, 0], 14, 2.11, paint)
    g.beam(porcelain, add(a, [0, 0.7, 0]), add(b, [0, 0.7, 0]), 0.54, 0.84)
    for (const k of sides) {
      const c: V = [x, 344, -27]
      g.beam(steel, c, [x + s * 8, 332, k * 124], 1.29)
      g.beam(aluminium, c, [x + s * 8, 332, k * 75], 0.67)
      g.lamp([x + 8 * s, 333.14, k * 139], marker, 5.21, 1)
    }
  }
  for (let j = 0; j <= 14; j++) {
    const z = -139 + (j * 278) / 14
    g.beam(char, [x - 8, 318, z], [x + 8, 318, z], 1.97, 2.61)
  }
  g.beam(steel, [x, 318, -27], [x, 345, -27], 5.7)
  g.box(char, [x, 319, -119], [19, 20, 33], 0.81)
  g.box(tin, [x, 330, -119], [20.42, 3, 34.12])
  for (const s of sides) g.face(tile.grating, x + s * 9.55, 319, -119, 28, 17, s)
}
function trolley(g: Works) {
  g.box(night, [0, 0, 0], [16, 6.04, 13.81], 0.72)
  g.box(ochre, [0, -3.57, 0], [19.11, 4.98, 16.43], 0.77)
  for (const s of sides) {
    g.face(tile.checker, s * 9.59, -3.67, 0, 12, 3.23, s)
    g.lamp([s * 8.38, -6.1, 4], ember, 2.96)
  }
}
function hook(g: Works) {
  g.box(ochre, [0, 0, 0], [8.12, 5.97, 12.63], 0.72)
  g.box(carbon, [0, -4, 0], [3.5, 5.63, 3.51])
  for (const s of sides) {
    g.face(tile.checker, 4.11 * s, 0, 0, 10.91, 4.67, s)
    g.pipe(steel, [0, -7, s * 4], [0, -7, s * 1.72], 2.98, 10)
  }
  line(
    g,
    [
      [0, -8, 0],
      [0, -11, 0],
      [-2, -14, 0],
      [-1, -16.4, 0],
      [1, -17, 0],
      [3.51, -15.1, 0],
      [3.31, -13.1, 0],
    ],
    0.98,
    aluminium,
    8,
  )
}

const storage = (j: number, seed: number) => ({
  x: -169 + (j === 1 ? 22 : 0),
  z: 102 + 23 * (j - 1),
  h: 71 + ((seed >>> (j * 3)) & 7),
})
function works(g: Works, seed: number) {
  // A buried control room looks up the western race through three strips
  // of armoured glass. The inclined hood deflects stones and blowback.
  const site: V = [-219, 0, 0]
  course(g, char, site, [0, 39, 30, 7], [5, 39, 30, 7], [14, 31, 25, 4], [23, 21, 23, 3])
  course(g, shadow, site, [17, 26, 21, 3], [19, 29, 21, 4], [27, 29, 21, 4])
  g.face(tile.ribbon, -248.11, 22.38, 0, 34.71, 4.41, -1)
  g.face(tile.glazing, -189.89, 22.85, 0, 31.53, 6.49, 1)
  for (const k of sides) facade(g, tile.windows, [-219, 22.89, k * 21.06], 47, 5.17, 'z', k)
  slab(g, basalt, [-219, 27.12, 0], [67, 3.12, 49], 6)
  g.roof(tile.roof, -219, 28.73, 0, 56, 35)
  for (let j = 0; j < 3; j++) fan(g, -225, 28.82, (j - 1) * 13, 4.74)
  g.lamp([-248.33, 23.71, 0], ember, 3.29)
  // Eastern fuel plant and switching house under the crane.
  course(g, steel, [171, 0, -26], [0, 28, 37, 6], [33, 28, 37, 6], [45, 25, 34, 5], [64, 25, 34, 4])
  slab(g, ochre, [171, 65, -26], [56, 4.68, 75], 4)
  g.face(tile.cladding, 196.11, 53.34, -26, 58.64, 18.52, 1)
  for (const s of sides) {
    facade(g, tile.grating, [171, 21, -26 + s * 37.12], 36, 16, 'z', s)
    g.pipe(black, [176, 65, -26 + s * 17], [176, 85, -26 + s * 17], 9.11, 12)
    g.pipe(brass, [176, 81, -26 + s * 17], [176, 86, -26 + s * 17], 9.62, 12)
    g.roof(tile.turbine, 176, 86.12, -26 + s * 17, 12.6, 12.6)
    for (const t of sides)
      g.pipe(aluminium, [176 + t * 6, 65, -26 + s * 29], [176 + t * 6, 89, -26 + s * 29], 1.31)
    g.lamp([181, 89, -26 + s * 29], marker, 3.64, 1)
  }
  // Sump heat exchangers on the lee corner. Insulated pressure tanks only
  // occur here. The other corners carry flues, vent screens and loading bays.
  const p: V = [-157, 0, 102]
  course(g, char, p, [0, 36, 41, 4], [22, 36, 41, 4], [28, 30, 36, 4])
  for (let j = 0; j < 3; j++) {
    const { x, z, h } = storage(j, seed)
    vertical(
      g,
      x,
      z,
      1,
      [
        [26, 12, soot],
        [30, 14.13, tin],
        [35, 14.13, 0x897b6d],
        [h - 13, 14.13, brass],
        [h - 9, 14.13, tin],
        [h - 5, 12.51, tin],
        [h - 2, 8.33, porcelain],
        [h, 4.27, carbon],
        [h, 0, carbon],
      ],
      16,
    )
    g.pipe(black, [x, 26, z + 14.42], [x, h - 12, z + 14.42], 1.22, 7)
    g.pipe(char, [x, h - 2, z], [x, h + 3, z], 4.42, 10)
    g.lamp([x, h + 3.11, z], marker, 3.1, 1)
  }
  for (const k of sides) {
    const x = 163 * k,
      z = -105
    course(g, rust, [x, 0, z], [0, 29, 36, 6], [13, 29, 36, 6], [29, 23, 36, 4])
    g.face(tile.grating, x + k * 29.12, 8, z, 52, 9.11, k)
    for (let j = 0; j < 4; j++) {
      const v = z + (j - 1.5) * 16.1
      const h = 53 + (k === 1 ? 7 : ((j + 1) % 3) * 14) + ((seed >>> (j * 4)) & 7)
      g.box(char, [x, (h + 29) / 2, v], [26, h - 28.96, 11.72])
      for (const m of sides) g.face(tile.vent, x + 13.04 * m, (h + 31) / 2, v, 9.78, h - 34, m)
      if (j === 0 || j === 3) {
        const side = j === 0 ? -1 : 1
        facade(g, tile.rib, [x, (h + 29) / 2, v + side * 5.91], 23.49, h - 30, 'z', side, 0x9b8e82)
        for (const u of sides) {
          const a = x + 10 * u
          g.pipe(aluminium, [a, 6, v + side * 7.64], [a, h - 2, v + side * 7.64], 1, 7)
          g.beam(char, [a, 10, v + side * 7.64], [a + 3 * u, 2, v + side * 12], 2.68, 3.26)
        }
      }
      g.box(ochre, [x, h, v], [28, 2.73, 13])
      g.roof(tile.grating, x, h + 1.43, v, 25, 10.41)
      if (j === 0 || j === 3) g.lamp([x, h + 1.67, v], marker, 3.41, 1)
    }
  }
  for (const k of sides) {
    const x = 126 * k
    course(g, black, [x, 0, 163], [0, 39, 23, 3], [14, 39, 23, 3], [29, 35, 20, 5])
    for (let j = 0; j < 3; j++) {
      const u = x + (j - 1) * 21
      facade(g, tile.shutter, [u, 6.21, 186.08], 18.95, 11.91, 'z', 1)
      facade(g, tile.light, [u, 12.87, 186.11], 14.72, 0.51, 'z', 1)
      g.lamp([u, 13, 186.31], ember, 2.93)
    }
    for (const s of sides) {
      g.face(tile.vent, x + s * 38.1, 10, 163, 32, 14.8, s)
      g.box(char, [x + s * 38.5, 17, 163], [3.2, 1.5, 32])
    }
    facade(g, tile.grating, [x, 11, 139.8], 59, 14.1, 'z', -1)
    slab(g, oxide, [x, 29.52, 163], [78, 4, 43], 4)
    g.roof(tile.roof, x, 31.61, 163, 68, 37)
    for (let j = 0; j < 6; j++) {
      const u = x + (j - 2.5) * 11.61
      g.face(tile.vent, u + 5.17, 34.48, 163, 20, 5.34, 1)
      g.box(steel, [u, 33.94, 163], [10.23, 5.17, 29.53])
      g.roof(tile.equipment, u, 36.62, 163, 9.63, 28.13)
    }
  }
}

function fieldLines(g: Works, fine: boolean) {
  for (const s of sides) {
    if (s === 1)
      for (const z of [33, 122]) {
        course(g, char, [134, 0, z], [0, 11, 11, 2.1], [11, 10.75, 10.75, 2.1], [16, 8, 8, 1])
        g.box(ochre, [134, 17, z], [17.5, 2.46, 18])
        g.roof(tile.grating, 134, 18.32, z, 14.24, 14.24)
        for (const k of sides) {
          g.roof(tile.checker, 134, 18.41, z + 7.7 * k, 16.75, 1.41)
          g.face(tile.vent, 134 + 10.94 * k, 7, z, 13, 5.21, k)
        }
      }
    const p: V = [s * 77, 7, -56]
    const q: V = [s * 153, 12, -74]
    g.beam(shadow, p, q, 6.43, 13.74)
    g.beam(rust, [s * 68, 9, 56], [s * 176, 16, 81], 7.71, 14.12)
    g.beam(steel, [s * 111, 8, 79], [s * 111, 12, 158], 5.42, 13.54)
    for (let j = 0; j < 4; j++) {
      g.box(char, [s * 111, 6.8, 94 + j * 13], [14, 13.6, 2.86])
      g.box(shadow, [s * 111, 10.21, 94 + j * 13], [14, 3, 3.11])
    }
    for (const u of [86, 126]) {
      g.box(steel, [s * u, 7, -66], [6, 14, 13])
      g.box(steel, [s * u, 6, 67], [6, 12, 13])
    }
    if (s === 1) {
      // Covered berth for a spare pump above the manifold.
      g.box(char, [166, 8.52, 83], [27.81, 17, 22.16], 1.27)
      g.face(tile.equipment, 179.96, 8.33, 83, 19.31, 13, 1)
      facade(g, tile.vent, [166, 8.22, 94.14], 22.72, 12.62, 'z', 1)
      g.box(ochre, [166, 17.52, 83], [32, 2.92, 24])
      g.roof(tile.grating, 166, 19.04, 83, 23.1, 20)
    }
    if (!fine) continue
    for (const k of sides) {
      line(
        g,
        [
          [s * 77, 12, -56 + k * 3],
          [s * 112, 16, -64 + k * 3],
          [s * 151, 19, -74 + k * 3],
        ],
        1.46,
        k === 1 ? safety : tin,
      )
      line(
        g,
        [
          [s * 68, 15, 56 + k * 3],
          [s * 129, 20, 64 + k * 3],
          [s * 150, 20, 70 + k * 3],
          [s * 161, 15, 81 + k * 3],
        ],
        1.58,
        steel,
        8,
      )
      line(
        g,
        [
          [s * 111 + k * 3, 9, 79],
          [s * 111 + k * 3, 14, 91],
          [s * 111 + k * 3, 18, 157],
        ],
        1.53,
        k === 1 ? tin : safety,
      )
    }
  }
}
// Maintenance access follows each of the four crew arms. Sealed booms
// retain their floor even where the exposed pipe racks stop. The supply
// lines terminate at the stage couplings rather than under the driveway.
function umbilicals(g: Works, paint: number, fine: boolean) {
  for (const [y, reach] of arms) {
    const pivot: V = [95, y, -8],
      head: V = [reach, y, 0]
    const p = (t: number, dy: number, dz: number): V =>
      add(add(mul(head, 1 - t), mul(pivot, t)), [0, dy, dz])
    g.beam(tin, p(0.03, -4, -5.16), p(0.99, -4, -5.16), 0.84, 1.23)
    const w = reach < 30 ? 9 : 5
    for (let i = 0; i < w; i += 2) {
      g.beam(steel, p(i / w, -5, -5.32), p((i + 1) / w, 6, -5.32), 0.88, 1.43)
    }
    if (!fine) continue
    for (const s of sides) {
      g.beam(black, p(0.03, -6, s * 6), p(0.99, -6, s * 6), 0.98, 1.27)
      g.beam(steel, p(0.04, 6, s * 5), p(0.98, 6, s * 5), 0.37, 0.56)
      line(
        g,
        [p(1.02, 10, s * 3.31), p(0.91, 7, s * 3.31), p(0.17, 7, s * 3.31), p(0, 9, s * 3.31)],
        0.85,
        s === 1 ? soot : brass,
      )
    }
    line(
      g,
      [p(0.97, -5, 0), p(0.82, -8, -2), p(0.53, -12, -3), p(0.29, -11, 0), p(0.07, -7, 0)],
      1.08,
      shadow,
    )
    for (let i = 0; i < w; i++) {
      g.beam(steel, p(i / w, -4.56, -5.19), p(i / w, 5.17, -5.19), 0.68, 0.92)
      g.sheet(
        tile.grid,
        0xc7c1b3,
        [
          p((i + 0.04) / w, 2, -4.82),
          p((i + 0.96) / w, 2, -4.82),
          p((i + 0.96) / w, -3, -4.82),
          p((i + 0.04) / w, -3, -4.82),
        ],
        [0, 0, -1],
      )
    }
    g.roof(tile.turbine, reach, y + 8.22, 0, 7.29, 7.29)
    g.box(steel, [reach, y + 0.11, -7.51], [8.52, 10.9, 1.6])
    facade(g, tile.grating, [reach, y + 0.11, -8.39], 7.13, 8.12, 'z', -1)
    g.face(tile.checker, reach + 4.67, y + 0.11, 0, 10.82, 4.82, 1)
  }
  if (!fine) return
  for (const h of [113, 176, 245, 292]) {
    for (const s of sides) {
      handrail(g, [93, h + 1.47, -28 + 26.51 * s], [127, h + 1.47, -28 + 26.51 * s], 11)
      const u = 111 + s * 11
      g.box(char, [u, h + 4.27, -43], [7.61, 6.04, 11.83], 0.43)
      g.face(tile.equipment, u + s * 3.9, h + 4.53, -43, 9.75, 4.86, s)
      g.roof(tile.grating, u, h + 7.43, -43, 6.41, 10.14)
      g.beam(steel, [u, h - 2, -47], [111 + s * 9, h - 16, -36], 1.3, 2.4)
    }
    g.box(paint, [106, h + 4.21, -52], [12.81, 5.37, 3.26])
    facade(g, tile.grating, [106, h + 4.23, -53.71], 10.86, 3.13, 'z', -1)
  }
  for (const s of sides) {
    for (let j = 0; j < 5; j++) {
      const h = 64 + j * 47.42
      const x = 122 + s * 5.8
      g.beam(carbon, [x, h, -29], [x, h + 48.21, -29], 1.63, 1.71)
      for (const y of [h + 3.12, h + 24]) {
        g.box(ochre, [x, y, -29], [3.1, 2.2, 3.4])
        g.face(tile.checker, x + s * 1.6, y, -29, 3, 1.87, s)
      }
    }
    handrail(g, [134 + s * 7.1, 332.91, -139], [134 + s * 7.1, 332.91, 139], 35)
    for (let j = -3; j <= 3; j++) {
      g.box(steel, [134 + s * 7.1, 318.53, j * 36], [3.4, 3, 6.46])
      g.face(tile.orange, 134 + s * 8.87, 318.53, j * 36, 4.36, 0.62, s)
    }
  }
}

function plantSystems(g: Works, seed: number) {
  // Three feed tanks in series, each with its own relief line, valve
  // cover and level sight. Their heights are taken from the tank recipe.
  for (let j = 0; j < 3; j++) {
    const { x, z, h } = storage(j, seed)
    for (const k of sides) {
      const n = j === 1 ? 1 : -1
      line(
        g,
        [
          [x + n * 17, 21, z + 4 * k],
          [x + n * 15, 33, z + 4 * k],
          [x + n * 15, h - 6, z + 4 * k],
          [x + n * 8, h + 3, z + 4 * k],
          [x + n * 1.7, h + 3, z + 4 * k],
        ],
        0.76,
        k === -1 ? carbon : tin,
      )
      g.box(ochre, [x + n * 15, 37, z + 4 * k], [3.14, 6.83, 2.67])
      g.box(carbon, [x + n * 15, h - 11, z + 4 * k], [2.61, 1.1, 3.27])
    }
    for (const y of [41, h - 19]) {
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6,
          b = ((i + 1) * Math.PI) / 6
        g.beam(
          char,
          [x + 14.7 * Math.cos(a), y, z + 14.7 * Math.sin(a)],
          [x + 14.7 * Math.cos(b), y, z + 14.7 * Math.sin(b)],
          0.47,
          0.49,
        )
      }
    }
  }
  // Dry cooling banks and the feed head on which the crane lands pumps.
  for (const s of sides) {
    const x = 163 * s
    const h = 29.23
    for (const b of sides) {
      g.box(steel, [x + b * 18, h, -105], [5.11, 2.61, 65.21])
      handrail(g, [x + b * 19.77, h + 1.32, -132], [x + b * 19.77, h + 1.32, -78], 13)
    }
    for (let j = 0; j < 4; j++) {
      g.box(char, [x + 21 * s, 12, -128 + 15 * j], [18, 22, 11])
      g.face(tile.equipment, x + 30.11 * s, 12, -128 + 15 * j, 8.31, 17.53, s)
    }
    for (const t of sides) {
      g.beam(steel, [x + 27 * s, 27, -104 + t * 30], [x + 16 * s, 52, -104 + t * 30], 1.76)
    }
  }
}

export function copperLaunch(yard: Yard, x: number, z: number, seed: number) {
  const paint = freightColour(seed)
  const at: Pose = [x, 0, z]
  heavyStack(yard, x, z, paint)
  const sockets = [0, 1, 2, 3].map((turn): Pose => [x, 0, z, turn])
  yard.order('Copper • arresting locks', lock, ...sockets)
  const fittings = 'Copper • deluge'
  yard.order(fittings, (g) => lockSystems(g, false), ...sockets)
  yard.detail(fittings, (g) => lockSystems(g, true), 479)
  yard.order(
    'Copper • high bay',
    (g) => {
      mast(g, 301, paint)
      derrick(g, paint)
    },
    at,
  )
  yard.order('Copper • compressor train', (g) => works(g, seed), at)
  const piping = 'Copper • transfer lines'
  yard.order(
    piping,
    (g) => {
      fieldLines(g, false)
      umbilicals(g, paint, false)
    },
    at,
  )
  yard.detail(
    piping,
    (g) => {
      fieldLines(g, true)
      umbilicals(g, paint, true)
      plantSystems(g, seed)
    },
    574,
  )
  // The cable endpoints use exactly the same absolute-time path as the
  // trolley and hook, even after a replay seek. The hook rises clear of
  // the dock before crossing between its two service positions.
  const phase = (seed % 71) / 71
  const reach = (t: number) => 33 + 89 * travel(t, 336, phase, 0.36, 0.64)
  const drop = (t: number) => 39 + 229 * travel(t, 168, phase * 2, 0.28, 0.875)
  yard.motion('Copper • bridge trolley', trolley, (t) => [x + 134, 316, z + reach(t)])
  yard.motion('Copper • crane hook', hook, (t) => [x + 134, 311 - drop(t), z + reach(t)])
  yard.motion(
    'Copper • reeving',
    (g) => {
      for (const k of sides) g.box(steel, [0, -0.5, k * 4], [0.39, 1, 0.41])
    },
    (t) => [x + 134, 311, z + reach(t), 0, 1, drop(t), 1],
  )
  yard.imprints.push([x, 0.15, z, 0, 206, 201, 0.45])
  for (const s of sides) {
    yard.imprints.push(
      [x + 147 * s, 0.15, z - 78, 0, 62, 97, 0.46],
      [x + 145 * s, 0.15, z + 101, 0, 71, 92, 0.44],
    )
  }
}
