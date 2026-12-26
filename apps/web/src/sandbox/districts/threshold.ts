// Two independent openings in a shared pressure wall. The shutter is
// 63 cm behind the guide faces. The personnel door has its own return,
// sill, closer, kick plate, radio and pressure interlock.
import { X, Y, Z, tau, type Coating, type Shell, type V } from '../vessel/geometry'
import { steel, white, brass, glass, lantern, sides, type Region } from './engineering'
const amber: Coating = [0xff8425, 0.25, 7],
  tyre: Coating = [0x201f20, 0.73, 22],
  cast: Coating = [0x939691, 0.72, 14],
  port: Coating = [0x384147, 0.41, 19],
  panel: Coating = [0x676d70, 0.47, 15],
  seam: Coating = [0x242a2f, 0.54, 22],
  tube: Coating = [0x474f57, 0.42, 21]
export const service = {
  name: 'Transfer lock and canopy',
  size: [12.8, 6.71, 5.4] as V,
  draw(g: Shell, region: Region) {
    const fascia = region === 'ice' ? white : region === 'badlands' ? brass : steel
    // A genuine recess extends from beneath the awning to the shutter.
    g.box(cast, [0, 0.11, 0], [12.75, 0.22, 5.37])
    g.box(panel, [0, 2.56, 1.39], [12.38, 4.93, 2.42])
    g.box(panel, [-5.535, 2.56, -0.21], [1.31, 4.93, 0.83])
    g.box(panel, [3.865, 2.56, -0.21], [4.65, 4.93, 0.83])
    g.box(port, [-1.67, 2.29, -0.05], [6.42, 4.12, 0.47])
    g.box(glass, [3.98, 1.59, -0.703], [2.81, 2.77, 0.36])
    g.box(fascia, [0, 4.96, 0], [12.61, 0.37, 5.33])
    g.box(seam, [0, 4.71, -1.52], [12.14, 0.17, 1.7])
    g.box(lantern, [0, 4.58, -1.97], [11.94, 0.094, 0.17])
    for (const s of sides) {
      g.box(steel, [s * 5.92, 2.36, -1.69], [0.28, 4.61, 0.32])
      g.box(steel, [s * 5.96, 5.76, -1.63], [0.13, 1.73, 0.16])
      g.box(white, [s * 5.96, 6.56, -1.95], [0.31, 0.27, 0.94])
      g.box(lantern, [s * 5.96, 6.41, -2.17], [0.24, 0.087, 0.47])
      const x = -1.67 + s * 3.237
      g.box(tube, [x, 2.21, -0.61], [0.19, 4.18, 0.78])
      g.turn(
        caution,
        [x, 0.22, -1.51],
        [
          [0, 0.112],
          [1.04, 0.112],
          [1.101, 0.082],
          [1.102, 0],
        ],
        10,
        [Y, X, [0, 0, -1]],
      )
      g.turn(
        seam,
        [x, 0.22, -1.51],
        [
          [0.784, 0.113],
          [0.881, 0.113],
        ],
        10,
        [Y, X, [0, 0, -1]],
      )
    }
    g.box(seam, [3.98, 1.66, -0.89], [0.091, 2.68, 0.11])
    g.box(white, [3.98, 3.26, -0.82], [2.17, 0.41, 0.19])
    g.box(bluePanel, [2.97, 1.52, -0.91], [0.21, 0.19, 0.13])
  },
}

const bezel: Coating = [0xbcc3c3, 0.34, 21]
const ivory: Coating = [0xe7ddbf, 0.39, 21]
const caution: Coating = [0xd99432, 0.49, 21]
const rim: Coating = [0x465157, 0.49, 21]
const placard: Coating = [0x394a4f, 0.38, 23]
const opening: Coating = [0x1b262c, 0.47, 22]

export const ID = {
  name: 'Dock identifier',
  size: [1.957, 0.32, 0.122] as V,
  draw(g: Shell) {
    // The printed surface closes the casing itself. A coplanar backing
    // plate becomes unstable after a long camera translation.
    const a = 0.9785,
      b = 0.32,
      depth = 0.061
    g.face(
      [
        [-a, 0, -depth],
        [a, 0, -depth],
        [a, b, -depth],
        [-a, b, -depth],
      ],
      placard,
      [0, 0, -1],
      undefined,
      0,
    )
    for (const s of sides) {
      const y = s < 0 ? 0 : b
      g.face(
        [
          [s * a, 0, -depth],
          [s * a, 0, depth],
          [s * a, b, depth],
          [s * a, b, -depth],
        ],
        rim,
        [s, 0, 0],
      )
      g.face(
        [
          [-a, y, -depth],
          [a, y, -depth],
          [a, y, depth],
          [-a, y, depth],
        ],
        rim,
        [0, s, 0],
      )
    }
  },
}

function bolt(g: Shell, x: number, y: number, z: number) {
  g.turn(
    bezel,
    [x, y, z],
    [
      [-0.032, 0],
      [-0.032, 0.027],
      [-0.026, 0.039],
      [0, 0.041],
    ],
    6,
    [Z, X, Y],
  )
}

// A second, short-range pass over the measured bay. The shutter is held
// in two box channels. Separate pickets, pressure rails, drains, lamps
// and a step with an access ramp share the survey plane of the large door.
export const locks = {
  name: 'Threshold mechanisms',
  size: [12.8, 6.71, 5.4] as [number, number, number],
  draw(g: Shell) {
    roller(g)
    canopy(g)
    attendant(g)
    // Header and segmented roller hood, with a chain drive on the left.
    g.box(rim, [-1.67, 4.39, -0.927], [6.89, 0.49, 0.414])
    g.box(steel, [-1.67, 4.23, -1.087], [6.48, 0.23, 0.29])
    g.box(lantern, [-1.67, 4.18, -1.241], [5.76, 0.045, 0.052])
    for (const s of sides) {
      const x = -1.67 + 3.24 * s
      g.box(opening, [x, 2.24, -0.968], [0.27, 4.11, 0.19])
      g.box(bezel, [x, 2.33, -1.084], [0.183, 4.21, 0.134])
      g.box(rim, [x + s * 0.126, 2.16, -1.09], [0.091, 3.93, 0.181])
      g.box(ivory, [x, 4.39, -1.111], [0.54, 0.54, 0.334], 0.047)
      g.box(steel, [x, 0.351, -1.073], [0.49, 0.289, 0.417])
      for (let i = 0; i < 5; i++) {
        const y = 1.11 + 0.622 * i
        g.box(rim, [x, y, -1.18], [0.274, 0.137, 0.083])
        bolt(g, x, y, -1.229)
      }
    }
    for (let i = 0; i < 13; i++) {
      const y = 0.41 + i * 0.291
      g.box(rim, [-1.67, y, -0.304], [6.27, 0.052, 0.044])
      if (i % 3 === 1)
        for (const s of sides) g.box(bezel, [-1.67 + 2.36 * s, y, -0.335], [0.19, 0.088, 0.041])
    }
    g.box(tyre, [-1.67, 0.327, -0.362], [6.25, 0.184, 0.132])
    g.box(caution, [-1.67, 0.416, -0.43], [6.18, 0.052, 0.049])
    // Panic bars and split stiles on the personnel doors.
    for (const s of sides) {
      const x = 3.98 + s * 0.686
      g.box(bezel, [x, 1.17, -0.936], [1.127, 0.083, 0.107])
      g.box(opening, [x, 0.468, -0.915], [1.229, 0.33, 0.066])
      g.box(rim, [x, 2.639, -0.928], [1.181, 0.152, 0.11])
      g.box(bezel, [x + s * 0.64, 1.71, -0.91], [0.084, 2.689, 0.084])
      g.box(ivory, [x, 2.432, -0.935], [1.147, 0.069, 0.065])
      g.pipe(bezel, [x - s * 0.452, 0.887, -1.051], [x - s * 0.452, 1.634, -1.051], 0.034, 8)
      for (const y of [0.913, 1.604]) g.box(steel, [x - s * 0.452, y, -0.983], [0.069, 0.074, 0.183])
    }
    g.box(steel, [3.98, 2.995, -0.91], [2.93, 0.187, 0.219])
    g.box(lantern, [3.98, 2.918, -1.032], [2.07, 0.021, 0.061])
    g.box(rim, [3.98, 3.261, -0.919], [2.211, 0.467, 0.154])
    // A recessed controller with replaceable, illuminated push buttons.
    g.box(rim, [2.931, 1.497, -0.919], [0.43, 0.465, 0.128], 0.023)
    for (const s of sides) {
      const axis: [V, V, V] = [[0, 0, -1], Y, X]
      const at: V = [2.931 + s * 0.068, 1.405, -0.977]
      g.turn(
        bezel,
        at,
        [
          [0, 0.056],
          [0.024, 0.056],
          [0.032, 0.051],
          [0.032, 0.043],
          [0.019, 0.04],
        ],
        24,
        axis,
      )
      g.turn(
        tyre,
        at,
        [
          [0.017, 0.045],
          [0.04, 0.043],
          [0.044, 0.037],
          [0.044, 0],
        ],
        20,
        axis,
      )
      g.turn(
        ivory,
        at,
        [
          [0.038, 0.037],
          [0.067, 0.037],
          [0.07, 0.036],
          [0.07, 0],
        ],
        24,
        axis,
      )
      for (const t of sides) {
        const x = 2.931 + s * 0.181,
          y = 1.497 + t * 0.194
        g.turn(
          bezel,
          [x, y, -0.98],
          [
            [0, 0.012],
            [0.005, 0.012],
            [0.009, 0.009],
            [0.009, 0],
          ],
          12,
          axis,
        )
        g.turn(
          tyre,
          [x, y, -0.989],
          [
            [0, 0.005],
            [0.001, 0],
          ],
          6,
          axis,
        )
      }
    }
    // Manifold and pressure-isolation panel alongside the drive housing.
    for (let k = 0; k < 2; k++) {
      const x = -5.864 + k * 0.218
      const material = k ? steel : caution
      g.pipe(material, [x, 0.24, -0.874], [x, 4.32, -0.874], 0.066, 8)
      g.pipe(material, [x, 4.32, -0.874], [-5.1, 4.32, -0.874], 0.07, 8)
      for (const y of [0.71, 2.34, 3.84]) g.box(rim, [x, y, -0.878], [0.182, 0.079, 0.196])
    }
    g.box(bezel, [-5.75, 1.55, -0.951], [0.71, 1.15, 0.346], 0.07)
    g.box(opening, [-5.75, 1.62, -1.161], [0.52, 0.62, 0.107])
    for (const s of sides)
      g.box(s < 0 ? amber : lantern, [-5.75 + s * 0.142, 1.74, -1.226], [0.17, 0.114, 0.053])
    g.box(caution, [-5.75, 1.123, -1.135], [0.38, 0.078, 0.077])
    for (const s of sides) {
      // Ribbed service canopy. Separate eaves and hoist anchors.
      g.box(rim, [s * 5.91, 4.571, -1.51], [0.41, 0.22, 1.81])
      g.beam(steel, [s * 5.91, 3.72, -1.791], [s * 5.91, 4.587, -2.413], 0.121)
      g.box(white, [s * 5.91, 0.422, -1.69], [0.47, 0.38, 0.52], 0.055)
      for (const t of sides) bolt(g, s * 5.91 + t * 0.121, 0.421, -1.955)
    }
    for (let i = 0; i < 8; i++) {
      const x = -5.47 + 1.56 * i
      g.box(steel, [x, 4.589, -1.41], [0.089, 0.126, 1.942])
      g.box(rim, [x, 4.529, -1.952], [0.072, 0.138, 0.294])
    }
    // Shallow access steps, a grating and high-friction edge strips.
    for (let i = 0; i < 2; i++) {
      const x = i ? 3.99 : -1.67,
        w = i ? 3.17 : 6.42
      const z = -2.31
      g.box(opening, [x, 0.232, z], [w, 0.031, 0.527])
      for (let j = -3; j <= 3; j++) g.box(steel, [x, 0.254, z + 0.073 * j], [w, 0.035, 0.036])
      for (let j = 0; j <= 4; j++)
        g.box(rim, [x + (j * 0.25 - 0.5) * w, 0.266, z], [0.043, 0.038, 0.573])
      g.box(caution, [x, 0.234, -2.623], [w, 0.031, 0.059])
    }
  },
}
const bluePanel: Coating = [0x4aa5b5, 0.22, 7]

// Hoses follow a shallow catenary between actual fittings. Keep bend
// radius large enough for the armoured sheath and clips at each end.
function cable(g: Shell, coat: Coating, a: V, b: V, sag: number, r: number) {
  let p = a
  for (let j = 1; j <= 10; j++) {
    const t = j * 0.1,
      q: V = [
        a[0] + t * (b[0] - a[0]),
        a[1] + t * (b[1] - a[1]) - 4 * sag * t * (1 - t),
        a[2] + t * (b[2] - a[2]),
      ]
    g.pipe(coat, p, q, r, 6)
    p = q
  }
  for (const end of [a, b]) g.box(rim, end, [r * 3.4, r * 4.9, r * 4.9], r * 0.69)
}

function roller(g: Shell) {
  // Lipped steel tracks with rollers and individual cast terminals.
  for (const s of sides) {
    const x = -1.67 + 3.237 * s
    g.box(tyre, [x, 2.239, -0.592], [0.264, 4.076, 0.657], 0.047)
    for (const z of [-0.458, -0.736]) {
      g.box(bezel, [x, 2.21, z], [0.33, 4.09, 0.083], 0.018)
    }
    g.box(caution, [x - s * 0.143, 2.248, -0.937], [0.044, 3.753, 0.187])
    for (let i = 0; i < 6; i++) {
      const y = 0.584 + i * 0.611
      g.box(rim, [x - s * 0.134, y, -0.595], [0.084, 0.236, 0.42], 0.018)
      g.pipe(steel, [x - s * 0.111, y, -0.6], [x - s * 0.206, y, -0.6], 0.084, 9)
    }
    // Flanged bollard foot with four concrete anchor studs.
    const leg: V = [x, 0.223, -1.51]
    g.box(tube, [x, 0.259, -1.51], [0.39, 0.073, 0.393], 0.019)
    g.turn(
      rim,
      leg,
      [
        [0, 0.161],
        [0.093, 0.142],
        [0.176, 0.118],
        [0.176, 0.093],
      ],
      14,
      [Y, X, [0, 0, -1]],
    )
    for (const i of sides)
      for (const j of sides)
        g.turn(
          alloy,
          [x + i * 0.137, 0.29, -1.51 + j * 0.137],
          [
            [0, 0.021],
            [0.028, 0.021],
            [0.033, 0.018],
            [0.033, 0],
          ],
          6,
          [Y, X, [0, 0, -1]],
        )
    for (const y of [0.241, 0.649, 0.982])
      g.turn(
        y === 0.649 ? ivory : tube,
        leg,
        [
          [y, 0.115],
          [y + 0.061, 0.115],
        ],
        16,
        [Y, X, [0, 0, -1]],
      )
    g.turn(
      amber,
      leg,
      [
        [1.083, 0.091],
        [1.11, 0.071],
        [1.11, 0],
      ],
      14,
      [Y, X, [0, 0, -1]],
    )
  }
  // Fireproof edge seals stop short of a replaceable tread plate.
  g.box(tyre, [-1.67, 4.024, -0.509], [6.21, 0.084, 0.362])
  g.box(bezel, [-1.67, 4.078, -0.659], [6.198, 0.083, 0.799])
  g.box(amber, [-1.67, 4.015, -0.589], [5.911, 0.023, 0.041])
  for (let i = 0; i < 8; i++) {
    const x = -4.372 + i * 0.77
    g.box(alloy, [x, 4.421, -1.156], [0.044, 0.374, 0.063])
    bolt(g, x, 4.482, -1.191)
  }
  for (let i = 0; i < 4; i++) {
    const x = -3.955 + i * 1.522
    g.box(tube, [x, 0.27, -0.878], [1.501, 0.043, 0.947])
    for (let j = -4; j <= 4; j++) g.box(steel, [x + j * 0.16, 0.297, -0.875], [0.082, 0.014, 0.911])
  }
}
const alloy: Coating = [0xa6a4a0, 0.296, 21]

// Suspended service rail, lights in segmented opaline covers, conduit
// sweeps, eaves troughs, wiring, tie-downs and a rotatable survey camera.
function canopy(g: Shell) {
  g.box(seam, [0, 4.963, -2.661], [11.998, 0.249, 0.058], 0.018)
  g.box(bezel, [0, 5.129, -2.637], [12.52, 0.043, 0.119], 0.014)
  g.box(alloy, [0, 4.787, -2.669], [12.347, 0.064, 0.047], 0.014)
  for (let i = 0; i < 8; i++) {
    const x = -5.353 + i * 1.524
    g.box(tube, [x, 4.943, -2.681], [1.416, 0.162, 0.027], 0.009)
    for (const s of sides) g.box(bezel, [x + s * 0.67, 4.596, -1.993], [0.038, 0.168, 0.304])
    if (i % 2 === 1) for (const s of sides) bolt(g, x + s * 0.533, 4.944, -2.658)
  }
  for (const s of sides) {
    const x = s * 5.912
    g.box(tube, [x, 2.306, -1.691], [0.277, 3.74, 0.41], 0.036)
    for (const y of [0.622, 3.614, 4.37]) {
      g.box(bezel, [x, y, -1.692], [0.349, 0.087, 0.452], 0.019)
      for (const t of sides) bolt(g, x + t * 0.091, y, -1.927)
    }
    g.pipe(tube, [x - s * 0.095, 5.146, -1.617], [x - s * 0.095, 6.48, -1.617], 0.043, 8)
    g.box(tube, [x, 5.373, -1.626], [0.288, 0.431, 0.23], 0.047)
    g.box(tube, [x, 6.543, -1.927], [0.383, 0.197, 1.071], 0.041)
    g.box(seam, [x, 6.422, -2.17], [0.31, 0.041, 0.527])
    for (let i = -2; i <= 2; i++) g.box(bezel, [x, 6.369, -2.17 + i * 0.076], [0.26, 0.048, 0.018])
    g.beam(rim, [x, 5.861, -1.627], [x, 6.485, -2.047], 0.069)
  }
  g.pipe(seam, [-5.707, 4.476, -1.31], [5.736, 4.476, -1.31], 0.044, 9)
  g.pipe(alloy, [-5.707, 4.482, -2.252], [5.736, 4.482, -2.252], 0.037, 9)
  cable(g, tyre, [-5.91, 4.531, -2.285], [-4.892, 4.443, -1.176], 0.51, 0.027)
  cable(g, tube, [1.731, 4.322, -1.204], [3.738, 4.547, -2.272], 0.387, 0.024)
  cable(g, tyre, [1.776, 4.354, -1.224], [3.778, 4.547, -2.309], 0.341, 0.013)
  g.pipe(steel, [5.231, 4.612, -2.19], [5.231, 4.214, -2.19], 0.064, 9)
  g.box(tube, [5.231, 4.191, -2.191], [0.316, 0.22, 0.421], 0.047)
  g.turn(
    slate,
    [5.231, 4.19, -2.395],
    [
      [0, 0.092],
      [0.067, 0.096],
      [0.113, 0.076],
      [0.113, 0],
    ],
    16,
    [[0, 0, -1], Y, X],
  )
  g.pipe(amber, [5.332, 4.246, -2.395], [5.332, 4.246, -2.43], 0.016)
}
const slate: Coating = [0x182128, 0.115, 21]

function attendant(g: Shell) {
  // Exposed hydraulic door closer, push strip and brushed kick panels.
  g.box(tube, [3.98, 2.824, -0.952], [1.118, 0.124, 0.148], 0.023)
  g.pipe(steel, [3.609, 2.812, -1.016], [4.142, 2.734, -1.067], 0.021, 6)
  g.pipe(steel, [4.142, 2.734, -1.067], [4.743, 2.717, -0.965], 0.019, 6)
  for (const s of sides) {
    const x = 3.98 + s * 1.429
    g.box(seam, [x, 1.562, -0.855], [0.171, 2.738, 0.513], 0.039)
    g.box(bezel, [x, 1.585, -1.11], [0.112, 2.654, 0.076], 0.023)
    g.box(caution, [x, 1.258, -1.151], [0.035, 0.469, 0.02])
    for (const y of [0.446, 1.854, 2.478]) {
      g.box(tube, [x, y, -1.15], [0.122, 0.178, 0.069], 0.014)
      bolt(g, x, y, -1.186)
    }
  }
  g.box(tube, [2.934, 1.583, -1.042], [0.261, 0.181, 0.037], 0.014)
  g.box(bluePanel, [2.934, 1.591, -1.064], [0.22, 0.133, 0.013])
  g.box(tube, [-5.747, 2.332, -0.884], [0.32, 0.38, 0.424], 0.049)
  g.pipe(caution, [-5.742, 2.468, -1.015], [-5.742, 3.747, -1.015], 0.038, 9)
  g.pipe(steel, [-5.68, 3.917, -1.015], [-5.164, 3.917, -1.015], 0.038, 9)
  g.turn(
    rim,
    [-5.742, 3.866, -1.024],
    [
      [0, 0.107],
      [0.061, 0.112],
      [0.072, 0],
    ],
    14,
    [[0, 0, -1], Y, X],
  )
  g.turn(
    caution,
    [-5.742, 3.866, -1.082],
    [
      [0, 0.144],
      [0.021, 0.144],
      [0.021, 0.112],
      [0, 0.112],
      [0, 0.144],
    ],
    24,
    [[0, 0, -1], Y, X],
    0,
    tau,
  )
  for (let j = 0; j < 6; j++) g.box(seam, [-5.742, 1.17 + j * 0.018, -1.143], [0.392, 0.009, 0.036])
}

// Unstaffed loading posts share the 6.42 m shutter and pressure tracks.
// A bank of sliding switchgear cabinets replaces the lobby and signage.
export const freight = {
  name: 'Unstaffed cargo shutters',
  size: service.size,
  draw(g: Shell, region: Region) {
    const rim = region === 'badlands' ? brass : region === 'ice' ? white : steel
    g.box(cast, [0, 0.107, 0], [12.728, 0.214, 5.352])
    g.box(panel, [0, 2.483, 1.321], [12.417, 4.819, 2.554])
    g.box(port, [-1.67, 2.29, -0.033], [6.42, 4.12, 0.47])
    g.box(tube, [3.917, 2.22, -0.211], [4.534, 4.221, 0.577])
    g.box(tube, [-5.51, 2.216, -0.211], [1.232, 4.22, 0.577])
    g.box(rim, [0, 4.721, -0.019], [12.48, 0.532, 5.193])
    g.box(steel, [-1.67, 4.293, -0.673], [7.274, 0.471, 1.658])
    g.box(seam, [-1.67, 4.042, -1.101], [6.223, 0.143, 0.464])
    g.box(amber, [-1.67, 3.952, -1.161], [5.854, 0.049, 0.144])
    for (const s of sides) {
      const x = -1.67 + 3.242 * s
      g.box(tube, [x, 2.158, -0.631], [0.309, 4.279, 0.973])
      g.box(rim, [x, 2.188, -1.169], [0.236, 4.339, 0.168])
      g.box(caution, [x, 0.519, -1.313], [0.469, 0.591, 0.583], 0.032)
      g.box(blackRubber, [x, 0.854, -1.327], [0.352, 0.137, 0.411])
      g.box(tube, [s * 5.994, 2.531, -1.216], [0.318, 4.472, 0.339])
      g.beam(rim, [s * 5.994, 3.178, -1.218], [s * 5.994, 4.507, -2.468], 0.213)
    }
    for (let k = 0; k < 3; k++) {
      const x = 2.57 + 1.223 * k
      g.box(seam, [x, 2.191, -0.61], [1.158, 3.921, 0.454])
      g.box(panel, [x, 1.853, -0.84], [1.091, 3.127, 0.112])
      for (let j = 0; j < 4; j++) g.box(steel, [x, 3.521 + 0.118 * j, -0.864], [1.046, 0.062, 0.133])
      g.box(rim, [x + 0.419, 1.926, -0.927], [0.066, 0.671, 0.112])
      g.box(amber, [x - 0.362, 3.219, -0.931], [0.192, 0.071, 0.06])
    }
  },
}
const blackRubber: Coating = [0x192428, 0.76, 22]
