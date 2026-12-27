import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { Y, cross, sub, unit, tau, type Coating, type V } from '../../vessel/geometry'
import type { Part } from './motion'

const black = metal.elastic(0x182328)
const leather = metal.carbon(0x594235)
const cord = metal.cord(0x413d38)
const steel = metal.satin(0xa7a594)
const shell = metal.ceramic(0xd4c5ab)
const slate = metal.grit(0x414f59)
const twill = metal.grit(0x38434b)
const vest = metal.grit(0x31515c)
const down: V = [0, -1, 0]
const hands = [-1, 1]
type Cut = [height: number, width: number, depth: number, forward?: number, lateral?: number]

// Fit the local pattern to the joint. Darts gather in the cloth at
// the cuff. Do not wrinkle the sharp lip of a visor or a boot sole.
function pattern(g: Works, paint: Coating, cut: Cut[], steps = 10, seam = 0) {
  const rings = cut.map(([y, w, d, z = 0, x = 0], i) =>
    Array.from({ length: steps }, (_, j): V => {
      const a = (j * tau) / steps
      const fold =
        i && i + 1 < cut.length ? seam * (Math.sin(5 * a + 34 * y) + 0.54 * Math.cos(53 * y + a)) : 0
      return [x + (w + fold) * Math.cos(a), y, z + (d + fold) * Math.sin(a)]
    }),
  )
  const t = g.g
  const start = t.pos.length / 3
  for (let i = 0; i < rings.length; i++) {
    const a = rings[Math.max(0, i - 1)],
      b = rings[Math.min(i + 1, rings.length - 1)]
    const row = rings[i]
    for (let j = 0; j < steps; j++) {
      const next = (j + 1) % steps
      const n = unit(cross(sub(b[j], a[j]), sub(row[next], row[(j + steps - 1) % steps])))
      t.vertex(row[j], n, paint)
      if (!i) continue
      const l = start + i * steps + j,
        r = start + i * steps + next
      t.idx.push(l - steps, r - steps, r, l - steps, r, l)
    }
  }
  t.face(rings[0], paint, down)
  t.face(rings[rings.length - 1], paint, Y)
}

function legs(g: Works, part: Part) {
  if (part === 'boot') {
    // Origin is at the ankle. The outsole is flat on the common datum.
    pattern(
      g,
      black,
      [
        [-0.11, 0.071, 0.147, 0.057],
        [-0.092, 0.077, 0.156, 0.061],
        [-0.073, 0.076, 0.155, 0.062],
      ],
      14,
    )
    pattern(
      g,
      leather,
      [
        [-0.074, 0.074, 0.154, 0.062],
        [-0.055, 0.077, 0.154, 0.062],
        [-0.02, 0.072, 0.129, 0.043],
        [0.013, 0.069, 0.096, 0.013],
        [0.047, 0.065, 0.074],
        [0.078, 0.066, 0.073],
      ],
      14,
    )
    pattern(
      g,
      cord,
      [
        [0.033, 0.068, 0.079, 0.004],
        [0.054, 0.069, 0.079, 0.004],
        [0.082, 0.066, 0.074],
      ],
      10,
    )
    for (let j = 0; j < 3; j++) {
      const a = 0.131 - j * 0.022
      g.g.beam(
        black,
        [-0.034, -0.019 + j * 0.017, a],
        [0.035, -0.016 + j * 0.017, a - 0.005],
        0.011,
        0.009,
      )
    }
    g.g.box(steel, [0, 0.041, 0.079], [0.029, 0.016, 0.009])
  } else if (part === 'calf') {
    pattern(
      g,
      twill,
      [
        [-0.394, 0.056, 0.052],
        [-0.359, 0.073, 0.071],
        [-0.333, 0.061, 0.061],
        [-0.312, 0.079, 0.077],
        [-0.277, 0.069, 0.07],
        [-0.176, 0.081, 0.092, -0.011],
        [-0.121, 0.079, 0.087, -0.005],
        [-0.041, 0.076, 0.079],
        [0.004, 0.079, 0.08],
        [0.039, 0.056, 0.063],
      ],
      10,
      0.003,
    )
    pattern(
      g,
      cord,
      [
        [-0.344, 0.073, 0.071],
        [-0.328, 0.074, 0.072],
      ],
      10,
    )
    pattern(
      g,
      slate,
      [
        [-0.081, 0.055, 0.029, 0.06],
        [-0.039, 0.076, 0.036, 0.063],
        [0.004, 0.07, 0.033, 0.057],
        [0.031, 0.047, 0.023, 0.049],
      ],
      8,
    )
  } else {
    pattern(
      g,
      twill,
      [
        [-0.483, 0.059, 0.056],
        [-0.444, 0.079, 0.076],
        [-0.388, 0.077, 0.08],
        [-0.364, 0.085, 0.081],
        [-0.343, 0.081, 0.079],
        [-0.282, 0.086, 0.092],
        [-0.141, 0.098, 0.107],
        [-0.04, 0.102, 0.109],
        [0.047, 0.089, 0.091],
      ],
      12,
      0.0034,
    )
    pattern(
      g,
      slate,
      [
        [-0.314, 0.084, 0.091],
        [-0.281, 0.09, 0.096],
        [-0.221, 0.097, 0.106],
        [-0.193, 0.091, 0.105],
      ],
      10,
      0.001,
    )
    g.g.box(cord, [0, -0.221, 0.095], [0.091, 0.064, 0.023], 0.009)
    g.g.box(leather, [0, -0.196, 0.105], [0.101, 0.026, 0.018], 0.007)
  }
}

function sleeve(g: Works, part: Part, trim: Coating) {
  if (part === 'upper') {
    pattern(
      g,
      vest,
      [
        [-0.357, 0.047, 0.05],
        [-0.326, 0.066, 0.07],
        [-0.255, 0.071, 0.069],
        [-0.213, 0.067, 0.067],
        [-0.179, 0.074, 0.076],
        [-0.078, 0.085, 0.085],
        [-0.015, 0.087, 0.092],
        [0.024, 0.072, 0.081],
        [0.058, 0.041, 0.057],
        [0.063, 0.021, 0.024],
      ],
      12,
      0.0026,
    )
    pattern(
      g,
      slate,
      [
        [-0.173, 0.078, 0.079],
        [-0.122, 0.087, 0.086],
        [-0.096, 0.086, 0.086],
      ],
      10,
    )
    pattern(
      g,
      shell,
      [
        [-0.142, 0.086, 0.089],
        [-0.13, 0.087, 0.089],
      ],
      10,
    )
    return
  }
  pattern(
    g,
    vest,
    [
      [-0.247, 0.046, 0.047],
      [-0.211, 0.059, 0.064],
      [-0.189, 0.051, 0.051],
      [-0.144, 0.061, 0.063],
      [-0.082, 0.071, 0.072],
      [-0.047, 0.067, 0.065],
      [0.019, 0.061, 0.065],
      [0.041, 0.05, 0.048],
    ],
    10,
    0.003,
  )
  pattern(
    g,
    black,
    [
      [-0.273, 0.044, 0.043],
      [-0.259, 0.056, 0.056],
      [-0.222, 0.057, 0.058],
    ],
    10,
  )
  pattern(
    g,
    steel,
    [
      [-0.232, 0.059, 0.06],
      [-0.223, 0.058, 0.06],
    ],
    10,
  )
  pattern(
    g,
    leather,
    [
      [-0.398, 0.019, 0.029, -0.014],
      [-0.38, 0.032, 0.048, -0.011],
      [-0.328, 0.032, 0.055],
      [-0.291, 0.036, 0.046],
      [-0.256, 0.03, 0.033],
    ],
    10,
  )
  pattern(
    g,
    cord,
    [
      [-0.355, 0.014, 0.022, 0.042],
      [-0.311, 0.021, 0.024, 0.045],
      [-0.3, 0.015, 0.019, 0.033],
    ],
    8,
  )
  if (part === 'reader') {
    // Local -Y is along the forearm, +Z toward its cupped palm.
    g.g.box(black, [-0.056, -0.373, 0.029], [0.145, 0.107, 0.022], 0.009)
    g.g.box(steel, [-0.056, -0.375, 0.038], [0.131, 0.094, 0.012], 0.005)
    g.g.box(metal.glass(0x163839), [-0.056, -0.375, 0.046], [0.117, 0.082, 0.006])
    for (let j = 0; j < 3; j++) {
      g.g.box(
        j === 0 ? trim : metal.optic(0x78c3bd),
        [-0.056 - j * 0.009, -0.405 + 0.021 * j, 0.05],
        [0.087 - 0.021 * j, 0.006, 0.004],
      )
    }
  }
}

function coat(g: Works, kind: Part, dye: Coating, trim: Coating, cold: boolean) {
  const t = g.g
  const flare = kind === 'cape',
    signal = kind === 'signal'
  const fallen = flare ? -0.154 : kind === 'liner' ? -0.01 : -0.058
  const waist = kind === 'liner' ? 0.167 : 0.188
  const collar = cold || flare ? 0.664 : 0.622
  pattern(
    g,
    dye,
    [
      [fallen, 0.196 + (flare ? 0.034 : 0), 0.142, -0.008],
      [fallen + 0.032, 0.205 + (flare ? 0.034 : 0), 0.148, -0.007],
      [0.078, 0.195, 0.136],
      [0.13, 0.185, 0.124],
      [0.216, waist, 0.118],
      [0.255, waist + 0.009, 0.121],
      [0.271, waist, 0.113],
      [0.362, 0.188, 0.133],
      [0.458, 0.208, 0.147],
      [0.526, 0.213, 0.133],
      [0.566, 0.186, 0.124],
      [0.604, 0.115, 0.101],
    ],
    16,
    0.0023,
  )
  if (signal || kind === 'anorak') {
    pattern(
      g,
      signal ? trim : slate,
      [
        [0.351, 0.195, 0.136],
        [0.381, 0.202, 0.141],
        [0.475, 0.214, 0.154],
        [0.51, 0.217, 0.146],
      ],
      14,
    )
    pattern(
      g,
      signal ? shell : cord,
      [
        [0.371, 0.204, 0.144],
        [0.387, 0.204, 0.145],
      ],
      14,
    )
    for (const hand of hands) {
      t.box(slate, [0.123 * hand, 0.308, 0.103], [0.091, 0.108, 0.036], 0.017)
      t.box(trim, [0.123 * hand, 0.348, 0.124], [0.087, 0.027, 0.018], 0.007)
    }
  }
  pattern(
    g,
    flare ? dye : leather,
    [
      [0.079, 0.2, 0.139],
      [0.103, 0.197, 0.141],
      [0.141, 0.189, 0.131],
    ],
    14,
  )
  pattern(
    g,
    flare ? trim : slate,
    [
      [0.548, 0.146, 0.103],
      [0.579, 0.159, 0.126],
      [collar, 0.144, 0.116],
    ],
    14,
    0.002,
  )
  t.box(steel, [0, 0.107, 0.135], [0.072, 0.039, 0.022], 0.008)
  // Storm flap sewn through the chest seam, with a narrow metal pull.
  const zip: V[] = [
    [0, 0.14, 0.13],
    [0, 0.251, 0.124],
    [0, 0.391, 0.146],
    [0, 0.462, 0.154],
    [0, 0.564, 0.127],
  ]
  for (let i = 1; i < zip.length; i++) t.beam(cord, zip[i - 1], zip[i], 0.021, 0.014)
  t.box(steel, [0.003, 0.516, 0.152], [0.012, 0.044, 0.009], 0.003)
  if (flare) {
    for (const side of hands)
      t.beam(trim, [side * 0.09, 0.581, 0.102], [side * 0.142, 0.158, 0.092], 0.022, 0.026)
    pattern(
      g,
      trim,
      [
        [fallen + 0.029, 0.242, 0.15, -0.006],
        [fallen + 0.049, 0.241, 0.149, -0.005],
      ],
      14,
    )
  } else {
    t.box(black, [-0.084, 0.471, 0.138], [0.085, 0.061, 0.017], 0.007)
    t.box(signal ? metal.optic(0xf2d494) : shell, [-0.082, 0.483, 0.146], [0.052, 0.014, 0.006])
    for (let i = 0; i < 3; i++) t.box(steel, [-0.106 + 0.019 * i, 0.454, 0.146], [0.011, 0.011, 0.006])
  }
}

function luggage(g: Works, trim: Coating) {
  const t = g.g
  pattern(
    g,
    leather,
    [
      [0.064, 0.083, 0.053, -0.166],
      [0.094, 0.139, 0.094, -0.177],
      [0.341, 0.144, 0.084, -0.176],
      [0.418, 0.119, 0.077, -0.155],
      [0.433, 0.087, 0.044, -0.154],
    ],
    12,
  )
  t.box(cord, [0, 0.216, -0.247], [0.203, 0.22, 0.077], 0.031)
  t.box(trim, [0, 0.301, -0.278], [0.182, 0.061, 0.029], 0.014)
  for (const s of hands) {
    const strap: V[] = [
      [0.095 * s, 0.33, -0.207],
      [0.129 * s, 0.563, -0.082],
      [0.133 * s, 0.594, 0.012],
      [0.136 * s, 0.536, 0.117],
      [0.14 * s, 0.419, 0.117],
      [0.159 * s, 0.274, 0.086],
      [0.192 * s, 0.163, -0.018],
      [0.122 * s, 0.137, -0.154],
    ]
    for (let i = 1; i < strap.length; i++) t.beam(cord, strap[i - 1], strap[i], 0.029, 0.022)
    t.box(steel, [0.139 * s, 0.465, 0.122], [0.044, 0.042, 0.014], 0.005)
    t.box(leather, [0.058 * s, 0.236, -0.288], [0.03, 0.132, 0.014], 0.005)
    t.box(steel, [0.058 * s, 0.246, -0.296], [0.039, 0.031, 0.014], 0.004)
  }
}

// A fitted hood, gasketed goggles, ear cups and a small respirator.
// The visor sits on the head, clear of the scarf as the wearer turns.
function face(g: Works, kind: Part, dye: Coating, trim: Coating, cold: boolean) {
  const t = g.g
  const cap = kind === 'cap',
    hood = kind === 'cowl'
  const back = cap ? cord : cold ? shell : dye
  pattern(
    g,
    black,
    [
      [-0.044, 0.071, 0.075],
      [-0.009, 0.089, 0.089],
      [0.065, 0.091, 0.092],
      [0.091, 0.072, 0.069],
    ],
    12,
  )
  pattern(
    g,
    back,
    [
      [0.024, 0.087, 0.088],
      [0.061, 0.106, 0.116],
      [0.13, 0.115, 0.125],
      [0.199, 0.11, 0.113],
      [0.244, 0.081, 0.093],
      [0.262, 0.039, 0.052],
    ],
    16,
  )
  if (hood) {
    pattern(
      g,
      dye,
      [
        [0.01, 0.126, 0.104, -0.03],
        [0.068, 0.138, 0.125, -0.045],
        [0.187, 0.13, 0.143, -0.033],
        [0.247, 0.105, 0.12, -0.015],
        [0.275, 0.072, 0.071],
        [0.282, 0.032, 0.035],
      ],
      12,
      0.0018,
    )
  } else if (cap) {
    pattern(
      g,
      dye,
      [
        [0.182, 0.118, 0.125],
        [0.23, 0.111, 0.119],
        [0.264, 0.082, 0.084],
        [0.278, 0.042, 0.041],
      ],
      14,
      0.0022,
    )
    pattern(
      g,
      trim,
      [
        [0.164, 0.121, 0.127],
        [0.194, 0.122, 0.127],
      ],
      14,
    )
    pattern(
      g,
      cord,
      [
        [0.178, 0.104, 0.086, 0.073],
        [0.189, 0.108, 0.09, 0.075],
      ],
      14,
    )
  } else {
    pattern(
      g,
      shell,
      [
        [0.148, 0.121, 0.129],
        [0.207, 0.125, 0.124],
        [0.251, 0.103, 0.105],
        [0.278, 0.061, 0.061],
        [0.282, 0.037, 0.033],
      ],
      16,
    )
    pattern(
      g,
      trim,
      [
        [0.196, 0.126, 0.126],
        [0.207, 0.127, 0.127],
      ],
      16,
    )
  }
  pattern(
    g,
    hood ? trim : slate,
    [
      [-0.019, 0.103, 0.103, 0.019],
      [0.022, 0.121, 0.126, 0.014],
      [0.058, 0.116, 0.118, 0.024],
      [0.099, 0.087, 0.083, 0.055],
    ],
    12,
    0.0014,
  )
  pattern(
    g,
    black,
    [
      [0.079, 0.083, 0.05, 0.079],
      [0.108, 0.108, 0.065, 0.081],
      [0.159, 0.108, 0.07, 0.078],
      [0.179, 0.086, 0.049, 0.08],
    ],
    14,
  )
  pattern(
    g,
    metal.glass(hood ? 0x26393f : cold ? 0x593c31 : 0x263746),
    [
      [0.093, 0.074, 0.036, 0.107],
      [0.106, 0.099, 0.056, 0.097],
      [0.154, 0.103, 0.057, 0.096],
      [0.168, 0.079, 0.044, 0.092],
    ],
    16,
  )
  for (const side of hands) {
    t.pipe(black, [side * 0.092, 0.107, -0.009], [side * 0.127, 0.107, -0.009], 0.046, 10)
    t.pipe(
      hood ? leather : steel,
      [side * 0.124, 0.107, -0.009],
      [side * 0.136, 0.107, -0.009],
      0.031,
      10,
    )
    t.beam(black, [side * 0.095, 0.131, 0.084], [side * 0.121, 0.116, 0.006], 0.021, 0.025)
    t.beam(cord, [side * 0.084, 0.079, 0.09], [side * 0.037, 0.069, 0.138], 0.024, 0.024)
  }
  t.box(black, [0, 0.066, 0.14], [0.082, 0.058, 0.039], 0.014)
  for (const y of [0.056, 0.068, 0.08]) t.box(steel, [0, y, 0.16], [0.046, 0.004, 0.004])
}

export function garment(g: Works, part: Part, theme: PortTheme) {
  const cold = theme === 'ice',
    hot = theme === 'badlands'
  const trim = metal.enamel(cold ? 0xe68835 : hot ? 0x57978f : 0xc29547)
  switch (part) {
    case 'boot':
    case 'calf':
    case 'trouser':
      return legs(g, part)
    case 'tote': {
      const t = g.g
      // The handle meets the palm. It hangs vertically as the elbow
      // flexes, leaving the reinforced bottom outboard of the knee.
      for (const a of hands) {
        t.beam(leather, [-0.043, -0.169, a * 0.096], [0, -0.006, a * 0.045], 0.018, 0.022)
        t.beam(leather, [0.035, -0.169, a * 0.096], [0, -0.006, a * 0.045], 0.018, 0.022)
      }
      t.box(leather, [0, 0, 0], [0.028, 0.024, 0.111])
      t.loft(
        metal.grit(hot ? 0x9e6c46 : cold ? 0xb4ae91 : 0x9f764c),
        [
          [-0.091, 0.108, 0.119, 0.014],
          [-0.075, 0.128, 0.15, 0.022],
          [0.064, 0.122, 0.146, 0.021],
          [0.075, 0.105, 0.114, 0.012],
        ],
        [0, -0.266, 0],
      )
      t.box(black, [-0.003, -0.388, 0], [0.157, 0.043, 0.291], 0.014)
      t.box(trim, [-0.089, -0.255, 0], [0.012, 0.174, 0.056])
      return
    }
    case 'case':
      return luggage(g, trim)
    case 'reader':
    case 'cuff':
    case 'upper':
      return sleeve(g, part, trim)
    case 'mask':
    case 'cowl':
    case 'cap':
      return face(
        g,
        part,
        part === 'cap' ? metal.grit(cold ? 0x924b36 : hot ? 0xb78b56 : 0x703b36) : vest,
        trim,
        cold,
      )
    default: {
      const colour =
        part === 'liner'
          ? cold
            ? 0x4a697d
            : hot
              ? 0x904831
              : 0x467368
          : part === 'cape'
            ? cold
              ? 0x895352
              : hot
                ? 0xb9a585
                : 0xbcac89
            : part === 'signal'
              ? cold
                ? 0xd6cdb1
                : hot
                  ? 0x43595e
                  : 0xc97939
              : cold
                ? 0xc07838
                : hot
                  ? 0x58616e
                  : 0x596578
      return coat(g, part, metal.grit(colour), trim, cold)
    }
  }
}
