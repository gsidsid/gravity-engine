// Copper ships refinery modules under a four-leaf cargo fairing. The
// charcoal return stages stand on independent locks around the spine.
import { type V, add, mul, tau } from '../vessel/geometry'
import { type Works, carbon, cream, steel, aluminium, night, tile, coat, up } from '../port/kit'
import { type Yard, type Pose, marker, running, facade, course } from '../port/fabrication'
import { brass, here, porcelain } from '../copper/metal'
import { vertical, sides } from '../port/arcticSkin'
import { exhaust, line } from './hardware'

const shadow = 0x201e1f,
  soot = 0x3e3b39,
  tin = 0xaaa99d,
  lime = 0xe2ded0
const ferrite = 0x90401f,
  orange = 0xc46232,
  charcoal = 0x383839
const origin: V = [0, 0, 0]
const tankSteps = 40,
  recoverySteps = 24

// Pressure vessels use seamless stock from cell zero. Their welds follow
// the actual tank hoops at its section joints, independent of port bearing.
function pressureShell(g: Works, profile: [number, number, number][], steps: number) {
  g.articulated(0.026, () => vertical(g, 0, 0, 1, profile, steps))
}

function welds(g: Works, r: number, steps: number, paint: number, stations: number[]) {
  g.articulated(0.026, () => {
    for (const y of stations) {
      g.g.turn(
        coat(paint),
        origin,
        [
          [y - 0.13, r + 0.04],
          [y + 0.01, r + 0.104],
        ],
        steps,
        up,
      )
      g.g.turn(
        coat(0xb7aaa0),
        origin,
        [
          [y + 0.01, r + 0.104],
          [y + 0.078, r + 0.02],
        ],
        steps,
        up,
      )
    }
  })
}

// Profiles are segmented at every change of finish. Keep circumferential
// seams tied to the actual radius rather than floating wraps around a cone.
function stage(g: Works, livery: number) {
  pressureShell(
    g,
    [
      [59, 0, night],
      [59, 23.18, carbon],
      [61, 25, soot],
      [71, 25, carbon],
      [77, 24.21, tin],
      [81, 24.15, shadow],
      [88, 24.15, ferrite],
      [127, 24.15, steel],
      [129, 24.15, ferrite],
      [174, 24.15, livery],
      [195, 24.15, shadow],
      [198, 24.15, porcelain],
      [208, 22, shadow],
      [214, 22, steel],
      [217, 21.73, shadow],
      [226, 21.73, tin],
      [229, 21.73, soot],
      [230, 0, soot],
    ],
    tankSteps,
  )
  for (let j = 0; j < 8; j++) {
    const a = ((j + 0.5) * tau) / 8
    const p = (y: number, r: number, d = 0) => here(a + d, r, y)
    const outward = p(0, 1)
    g.beam(j % 2 ? charcoal : steel, p(79, 24.15), p(196, 24.15), 1.96, 3.24)
    for (const y of [84, 134, 186]) {
      g.beam(cream, p(y, 25, -0.061), p(y, 25, 0.061), 1.53, 0.89)
    }
    g.sheet(
      tile.grating,
      tin,
      [p(225, 22, -0.138), p(225, 22, 0.138), p(218, 22, 0.138), p(218, 22, -0.138)],
      outward,
    )
    g.beam(tin, p(226, 23, -0.15), p(209, 23, 0.15), 1.21, 1.67)
    g.beam(steel, p(226, 23, 0.15), p(209, 23, -0.15), 1.21, 1.67)
  }
  // The exposed interstage is a true gap across the shoulders. Only the
  // coupler and the load frame continue up to the payload hardpoints.
  g.pipe(shadow, [0, 229, 0], [0, 243, 0], 12.1, 20)
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8
    g.beam(steel, here(a, 19.41, 227), here(a, 21.9, 245), 3.1, 3.46)
    g.beam(aluminium, here(a, 19.4, 228), here(a + 0.38, 22, 243), 1.68, 1.98)
    g.beam(aluminium, here(a + 0.38, 22, 243), here(a + 0.79, 19.4, 228), 1.68, 1.98)
  }
}

const fairing = [
  // height, half-width, corner cut, longitudinal lean
  [240, 21.6, 9, 0],
  [245, 21.6, 9, 0],
  [252, 20.5, 7.6, -1.1],
  [257, 20.5, 7.6, -1.1],
  [281, 18.2, 6.3, -3.4],
  [286, 16.35, 5.61, -5.14],
  [298, 12.17, 4.41, -8.65],
  [312, 7.82, 3.21, -12.21],
  [325, 4.07, 1.88, -15.27],
  [331, 2.61, 1.01, -16.71],
  [332, 1.51, 0.49, -17.2],
]
function panel(side: number, i: number, j: number): V {
  const [h, w, cut, lean] = fairing[i]
  const r = w - cut
  const vertices = [
    [w, -r],
    [w, r],
    [r, w],
    [-r, w],
    [-w, r],
    [-w, -r],
    [-r, -w],
    [r, -w],
  ]
  const [x, z] = vertices[(side * 2 + j) % 8]
  return [x + lean, h, z]
}
function crown(g: Works, paint: number, fine: boolean) {
  // The keel of each shell follows the outer corner break. Separate petals
  // run to the nose and meet a dark replaceable thermal cap.
  for (let side = 0; side < 4; side++) {
    for (let j = 0; j < 2; j++) {
      const n = here(((side * 2 + j) * tau) / 8, 1, 0)
      for (let i = 0; i < fairing.length - 1; i++) {
        const a = panel(side, i, j),
          b = panel(side, i, j + 1)
        const c = panel(side, i + 1, j + 1),
          d = panel(side, i + 1, j)
        const at = (u: number, v: number, depth = 0.11) => {
          const low = add(mul(a, 1 - u), mul(b, u)),
            high = add(mul(d, 1 - u), mul(c, u))
          return add(add(mul(low, 1 - v), mul(high, v)), mul(n, depth))
        }
        function patch(
          id: number,
          tint: number,
          left: number,
          right: number,
          bottom: number,
          top: number,
          shift = 0.11,
        ) {
          g.sheet(
            id,
            tint,
            [
              at(right, top, shift),
              at(left, top, shift),
              at(left, bottom, shift),
              at(right, bottom, shift),
            ],
            n,
          )
        }
        if (!fine) {
          const main =
            i === 0
              ? shadow
              : i === 1
                ? tin
                : i === 2
                  ? paint
                  : i >= 8
                    ? soot
                    : side === 2 && j === 0
                      ? charcoal
                      : j === 1
                        ? porcelain
                        : lime
          g.g.face([a, d, c, b], coat(main), n)
          if (i > 7) continue
          if (!j) g.beam(shadow, b, c, 0.87, 0.74)
          if (j === 0 && i === 3 && side === 0) patch(tile.company, 0xf6ede2, 0.15, 0.85, 0.27, 0.72)
          if (j === 1 && i === 2) patch(tile.vent, cream, 0.23, 0.77, 0.27, 0.66, 0.34)
          if (i >= 3 && i <= 5 && j) g.beam(paint, at(0.72, 0), at(0.72, 1), 0.88, 2.72)
        } else {
          if (i > 7 || i < 1) continue
          g.beam(steel, at(0.05, 0.012), at(0.97, 0.012), 0.19, 0.14)
          if (!j && i <= 6) {
            for (const t of [0.16, 0.84]) {
              g.beam(carbon, at(0.92, t - 0.036), at(1.03, t - 0.036), 0.61, 0.83)
              g.beam(aluminium, at(0.92, t + 0.021), at(1.03, t + 0.021), 0.46, 0.85)
            }
          }
          if (j === 1 && i === 3) {
            patch(tile.equipment, 0xd7cdbd, 0.14, 0.57, 0.114, 0.816, 0.294)
            patch(tile.light, 0xffbe88, 0.18, 0.4, 0.84, 0.873, 0.28)
            g.beam(steel, at(0.11, 0.08), at(0.11, 0.884), 1.42, 1.36)
            g.beam(steel, at(0.62, 0.08), at(0.62, 0.884), 1.42, 1.36)
          }
          if (i === 4 && j === 0) patch(tile.grating, cream, 0.24, 0.76, 0.11, 0.43, 0.4)
          if (i === 6 && j === 1) patch(tile.vent, tin, 0.13, 0.54, 0.07, 0.74, 0.46)
        }
      }
    }
  }
  if (fine) return
  const cap = (i: number) => Array.from({ length: 8 }, (_, j) => panel(0, i, j))
  g.g.face(cap(0), coat(steel), [0, -1, 0])
  g.g.face(cap(fairing.length - 1), coat(soot), [0, 1, 0])
}

// The cold side has a replaceable heat shield. The other faces carry
// two exposed freight cassettes. Lashing frames leave the load visible
// under a swept entry ramp from the common shoulder to the chisel tip.
function cassettes(g: Works, paint: number) {
  for (const k of sides) {
    const z = k * 18
    for (let i = 0; i < 3; i++) {
      const y = 254.67 + i * 8.2
      g.box(steel, [-2, y, z], [21.83, 7.36, 9.17], 0.63)
      facade(
        g,
        i === 2 ? tile.container : tile.metal,
        [-2, y, k * 22.69],
        20.63,
        6.41,
        'z',
        k,
        i === 1 ? 0xc18455 : 0xe5dcca,
      )
    }
    for (const x of [-12.95, 8.74]) {
      g.box(charcoal, [x, 265, z], [3.14, 32.28, 12.6])
      facade(g, tile.grating, [x, 265, k * 24.4], 2.35, 24.16, 'z', k)
      g.beam(tin, [x, 277, k * 23.17], [x, 281, k * 17.51], 1.26, 2.6)
      for (const y of [252, 261, 269, 277]) {
        g.box(paint, [x, y, k * 24.3], [3.7, 1.4, 1.36])
      }
    }
    g.beam(carbon, [-13.6, 278.45, k * 23.21], [8.83, 278.45, k * 23.21], 2.12, 1.82)
    g.beam(tin, [-13.6, 251.61, k * 23.21], [8.83, 251.61, k * 23.21], 2.13, 1.82)
    g.sheet(
      0,
      tin,
      [
        [-13, 278, k * 24],
        [10, 278, k * 24],
        [6, 287, k * 16],
        [-12, 287, k * 16],
      ],
      [0, 1, k],
    )
    g.sheet(
      tile.vent,
      cream,
      [
        [-9, 279, k * 23.21],
        [5, 279, k * 23.21],
        [3, 285, k * 17.83],
        [-9, 285, k * 17.83],
      ],
      [0, 1, k],
    )
    // Strakes run all the way to the tip and tie both halves to the
    // windward sill, where the external module receives its serial.
    for (let i = 4; i <= 8; i++)
      g.beam(
        steel,
        panel(k > 0 ? 1 : 2, i, k > 0 ? 1 : 2),
        panel(k > 0 ? 1 : 2, i + 1, k > 0 ? 1 : 2),
        0.68,
        0.85,
      )
  }
  course(
    g,
    shadow,
    [-21.51, 0, 0],
    [242, 2.2, 12.07, 0.94],
    [270, 2.76, 10.7, 0.94],
    [306, 1.69, 6.2, 0.7, 1.19],
    [322, 0.82, 2.52, 0.26, 2.64],
  )
  g.face(tile.number, -24.32, 267, 0, 16.72, 12.63, -1)
  g.beam(paint, [-24.37, 253, -8.17], [-24.37, 253, 8.17], 1.76, 1.26)
  g.face(tile.grating, -24.3, 258, 0, 16.81, 3.93, -1)
}
function booster(g: Works, paint: number) {
  pressureShell(
    g,
    [
      [50, 0, night],
      [50, 13.45, steel],
      [54, 15.69, soot],
      [65, 15.69, shadow],
      [69, 15.19, carbon],
      [74, 15.19, tin],
      [76, 14.7, shadow],
      [81, 14.7, porcelain],
      [112, 14.7, shadow],
      [117, 14.7, paint],
      [154, 14.7, porcelain],
      [174, 14.7, carbon],
      [179, 14.7, steel],
      [182, 14.27, paint],
      [185, 13.67, porcelain],
      [192, 10.71, porcelain],
      [201, 6.87, lime],
      [213, 2.03, shadow],
      [217, 1.01, carbon],
      [217.43, 0, shadow],
    ],
    recoverySteps,
  )
  for (const k of sides) {
    // Nested thrust links meet the deck lugs on the stage below. Their
    // upper lips meet the hull through a shear tab rather than a point.
    for (const y of [70, 166]) {
      g.beam(steel, [-11, y - 9, k * 7], [-25, y + 3, k * 4], 2.79, 3.15)
      g.box(paint, [-18.4, y + 2, k * 5.1], [12.9, 4.42, 5.61], 0.43)
    }
    g.pipe(carbon, [5, 64, k * 13.62], [5, 172, k * 13.62], 1.38, 7)
    g.beam(shadow, [11, 57, k * 9], [12, 86, k * 8.82], 4.61, 4.72)
    g.beam(steel, [19, 68, k * 10], [11, 99, k * 8.82], 2.29, 2.65)
  }
  // Fixed landing strakes protect the folded braking fins and the fuel
  // transfer line on the outboard face of the booster.
  for (const k of sides) {
    const at: V[] = [
      [13.17, 59, 2.61 * k],
      [25.91, 56, 1.3 * k],
      [25.73, 65, 1.29 * k],
      [14.2, 105, 1.81 * k],
    ]
    g.g.face(at, coat(k === 1 ? tin : steel), [0, 0, k])
    g.beam(carbon, at[0], at[1], 1.46, 1.24)
    g.beam(shadow, at[1], at[2], 1.5, 1.41)
    g.beam(soot, at[2], at[3], 1.27, 1.32)
  }
  g.g.face(
    [
      [25.91, 56, -1.3],
      [25.91, 56, 1.3],
      [25.73, 65, 1.29],
      [25.73, 65, -1.29],
    ],
    coat(shadow),
    [1, 0, 0],
  )
  g.g.face(
    [
      [25.73, 65, -1.29],
      [25.73, 65, 1.29],
      [14.2, 105, 1.81],
      [14.2, 105, -1.81],
    ],
    coat(steel),
    [1, 1, 0],
  )
  g.g.face(
    [
      [13.17, 59, -2.61],
      [13.17, 59, 2.61],
      [25.91, 56, 1.3],
      [25.91, 56, -1.3],
    ],
    coat(night),
    [0, -1, 0],
  )
  g.beam(charcoal, [14, 64, 0], [14, 176, 0], 2.33, 7.21)
  g.face(tile.equipment, 15.21, 131, 0, 6.6, 16, 1)
  g.face(tile.ribbon, 15.21, 160, 0, 6.51, 1.29, 1)
  g.lamp([15.71, 162, 0], running, 2.12)
  g.lamp([15.37, 67, 0], marker, 2.71, 1)
}
function fittings(g: Works, paint: number, fine: boolean) {
  for (const k of sides) {
    g.beam(aluminium, [12.71, 96, k * 8.51], [12.71, 171, k * 8.51], 1.68, 1.94)
    if (!fine) continue
    line(
      g,
      [
        [10.14, 54, k * 12.5],
        [7.1, 72, k * 14.9],
        [7.1, 113, k * 14.9],
        [8.21, 121, k * 14.91],
        [8.21, 150, k * 14.93],
        [7.12, 164, k * 14.7],
        [7.12, 176, k * 11],
      ],
      0.55,
      tin,
      7,
    )
    for (const y of [72, 84, 106, 153, 167]) {
      g.box(steel, [5, y, k * 13.79], [5.21, 0.924, 3.21])
      g.box(cream, [12.71, y + 5, k * 8.53], [2.19, 0.92, 2.26])
    }
    for (let j = 0; j < 5; j++) {
      const y = 83.5 + 6.09 * j
      g.beam(carbon, [13.8, y, k * 4.31], [13.8, y + 1.2, k * 5.29], 0.94, 0.41)
    }
    g.box(shadow, [14.6, 114, k * 4.39], [2.95, 13, 1.98])
    g.face(tile.checker, 16.12, 114, k * 4.39, 1.51, 11.47, 1)
  }
  if (!fine) return
  welds(g, 14.7, recoverySteps, 0x83766b, [89.16, 97.4, 105.64, 160.13, 166.21])
  welds(g, 14.7, recoverySteps, 0x712e1c, [121.38, 130.18, 138.98, 147.78])
  for (let i = 0; i < recoverySteps; i++) {
    const a = (i * tau) / recoverySteps,
      b = ((i + 1) * tau) / recoverySteps
    g.sheet(
      i % 4 ? tile.grating : tile.equipment,
      0xd0c6b4,
      [here(b, 15.77, 64.7), here(a, 15.77, 64.7), here(a, 15.77, 55.7), here(b, 15.77, 55.7)],
      here(a, 1, 0),
    )
    g.beam(steel, here(a, 15.89, 54), here(a, 15.89, 65), 0.54, 0.42)
    const lip = here(a, 14.04, 184)
    if (i % 2 === 0) g.beam(i % 6 ? aluminium : paint, lip, here(a, 11.36, 191), 0.37, 0.38)
    // Attitude jets are inset in the taper, with a dark ceramic liner
    // visible just inside the raised socket.
    if (i % 6 === 3) {
      for (const offset of [-0.071, 0.071]) {
        const base = here(a + offset, 11.39, 188.35)
        const rim = here(a + offset, 13.07, 189.06)
        g.pipe(tin, base, rim, 0.89, 7, 0.73)
        g.pipe(shadow, rim, here(a + offset, 13.14, 189.09), 0.53, 7)
      }
    }
  }
  for (const [h, r] of [
    [65, 15.9],
    [74.2, 15.29],
    [81, 14.91],
    [112, 14.91],
    [153, 14.96],
    [178, 14.91],
  ]) {
    g.g.turn(
      coat(steel),
      origin,
      [
        [h, r - 0.36],
        [h + 0.21, r],
        [h + 0.58, r],
        [h + 0.73, r - 0.31],
      ],
      recoverySteps,
      up,
    )
  }
}

export function heavyStack(yard: Yard, x: number, z: number, paint: number) {
  const at: Pose = [x, 0, z]
  yard.order(
    'Copper • freighter spine',
    (g) => {
      stage(g, paint)
      crown(g, paint, false)
      cassettes(g, paint)
    },
    at,
  )
  const shell = 'Copper • petal latches'
  yard.order(shell, (g) => g.g.band(coat(brass), origin, 221, 224, 22.3, 20.83, 0, 20, up), at)
  yard.detail(
    shell,
    (g) => {
      g.g.band(coat(brass), origin, 221, 224, 22.3, 20.83, 0.23, tankSteps, up)
      welds(
        g,
        24.15,
        tankSteps,
        0x702e1f,
        [96.85, 105.71, 114.58, 123.44, 132.31, 141.17, 150.04, 158.91, 167.77, 176.64, 185.5],
      )
      crown(g, paint, true)
    },
    590,
  )
  const bodies: Pose[] = [],
    jets: Pose[] = []
  for (let j = 0; j < 4; j++) {
    const a = (tau * j) / 4
    const [u, , v] = here(a, 44, 0)
    bodies.push([x + u, 0, z + v, -j])
    for (const p of sides) for (const q of sides) jets.push([x + u + p * 5.76, 38.23, z + v + q * 5.76])
  }
  for (let j = 0; j < 10; j++) {
    const [u, , v] = here((tau * j) / 10, 16.29, 0)
    jets.push([x + u, 47.27, z + v, 0, 1.07, 1.07, 1.07])
  }
  jets.push([x, 47.27, z, 0, 1.27, 1.12, 1.27])
  yard.order('Copper • recovery cores', (g) => booster(g, paint), ...bodies)
  const service = 'Copper • brake gear'
  yard.order(service, (g) => fittings(g, paint, false), ...bodies)
  yard.detail(service, (g) => fittings(g, paint, true), 471)
  const bells = 'Copper • thrust bells'
  yard.order(bells, (g) => exhaust(g, false), ...jets)
  yard.detail(bells, (g) => exhaust(g, true), 367)
}

export function freightColour(seed: number) {
  return [orange, 0xa64727, 0xac512d, 0xb5532e][(seed >>> 4) & 3]
}
