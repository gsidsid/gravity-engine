import { type Shell, type Coating, Z } from '../vessel/geometry'
import type { Works } from '../port/kit'
import { metal, formedTube, press } from '../port/metalwork'
import { legend, label } from '../port/legends'
import {
  joint,
  dark,
  frame,
  trim,
  zinc,
  steel,
  white,
  gold,
  red,
  amber,
  vertical,
  both,
  cover,
  face,
  ink,
  stud,
  serial,
  wheel,
  type Paint,
} from './shop'

function dolly(g: Shell, p: Paint, fine: boolean) {
  g.loft(
    frame,
    [
      [0.342, 0.759, 1.519, 0.187],
      [0.494, 0.987, 1.667, 0.161],
      [0.572, 0.988, 1.667, 0.159],
    ],
    [0, 0, 0],
    vertical,
  )
  g.loft(
    zinc,
    [
      [0.572, 1.062, 1.756, 0.111],
      [0.649, 1.062, 1.756, 0.111],
    ],
    [0, 0, 0],
    vertical,
  )
  for (const s of both)
    face(g, s === 1 ? 0 : 2, () => {
      for (const t of both) {
        const x = t * 1.129
        wheel(g, x, 0.941, 0.246, fine)
        if (!fine) continue
        g.pipe(joint, [x, 0.246, 0], [x, 0.246, 0.949], 0.079, 12)
        g.beam(trim, [x, 0.246, 0.71], [x + t * 0.269, 0.454, 0.767], 0.063, 0.089, 0.012)
        g.box(frame, [x, 0.518, 1.022], [0.714, 0.074, 0.247], 0.017)
        g.box(p.body, [x, 0.563, 1.106], [0.677, 0.092, 0.099], 0.018)
        for (const n of both) stud(g, [x + 0.247 * n, 0.568, 1.158], 0.019)
      }
      if (!fine) {
        ink(g, gold, 0, 0.611, 1.065, 2.816, 0.069)
        return
      }
      // Load stops fold away from the latch bars, leaving a free path
      // over the roller bed when the ULD is transferred off the dolly.
      for (const x of [-0.641, 0.641]) {
        cover(g, joint, [x, 0.628, 1.071], 0.236, 0.169, 0.063, 0.031)
        g.pipe(zinc, [x - 0.115, 0.666, 1.118], [x + 0.115, 0.666, 1.118], 0.028, 12)
        cover(g, gold, [x, 0.732, 1.117], 0.112, 0.157, 0.043, 0.018)
        stud(g, [x, 0.757, 1.14])
      }
      cover(g, trim, [0, 0.468, 0.962], 1.412, 0.197, 0.126, 0.051)
      for (let j = -3; j <= 3; j++)
        ink(g, j % 2 ? gold : dark, 0.172 * j, 0.468, 1.027, 0.151, 0.124, 0.05)
      g.pipe(trim, [0, 0.263, 0.521], [0, 0.435, 0.521], 0.066)
      for (const x of [-1.583, 1.583]) cover(g, amber, [x, 0.614, 1.058], 0.101, 0.038, 0.039, 0.013)
    })
  // The raised A-frame is mechanically linked to the parking brake.
  // No unattended drawbar protrudes at shin height.
  if (fine) {
    g.pipe(trim, [1.691, 0.437, -0.658], [1.691, 0.437, 0.658], 0.06, 12)
    for (const s of both) {
      g.beam(frame, [1.462, 0.467, 0.557 * s], [1.719, 0.437, 0.557 * s], 0.115, 0.119, 0.021)
      g.beam(gold, [1.688, 0.432, 0.486 * s], [1.981, 1.522, 0], 0.084, 0.069, 0.016)
      g.pipe(steel, [1.692, 0.431, 0.399 * s], [1.692, 0.431, 0.543 * s], 0.083, 16)
      g.beam(red, [1.721, 0.533, 0.339 * s], [1.761, 0.721, 0.279 * s], 0.087, 0.032, 0.012)
    }
    g.band(zinc, [2.006, 1.637, 0], -0.045, 0.045, 0.142, 0.072, 0.017, 20)
    g.beam(zinc, [1.841, 0.988, -0.241], [1.841, 0.988, 0.241], 0.048)
    // The rear pintle is captive between fixed thrust plates.
    for (const t of both) g.box(trim, [-1.681, 0.414 + t * 0.069, 0], [0.282, 0.042, 0.197], 0.011)
    g.pipe(gold, [-1.761, 0.288, 0], [-1.761, 0.539, 0], 0.041, 12)
  } else {
    for (const s of both) g.beam(gold, [1.688, 0.431, 0.486 * s], [2.008, 1.707, 0], 0.079, 0.074)
  }
}

function closure(g: Shell, x: number) {
  // Cams at both ends of the rod turn behind the sill and header.
  g.turn(
    steel,
    [x, 0, 1.064],
    [
      [0.834, 0.026],
      [2.612, 0.026],
    ],
    12,
    vertical,
  )
  for (const y of [0.902, 1.273, 2.131, 2.556]) {
    cover(g, trim, [x, y, 1.015], 0.142, 0.098, 0.063, 0.026)
    for (const t of both) stud(g, [x + t * 0.054, y, 1.049], 0.012)
    g.band(zinc, [x, 0, 1.065], y - 0.051, y + 0.051, 0.041, 0.026, 0.007, 12, vertical)
  }
  const j = Math.sign(x)
  for (const y of [0.831, 2.609]) {
    g.box(frame, [x, y, 1.045], [0.118, 0.061, 0.099], 0.009)
    g.box(gold, [x + j * 0.042, y, 1.087], [0.143, 0.044, 0.061], 0.011)
  }
  cover(g, frame, [x + j * 0.22, 1.378, 1.023], 0.513, 0.163, 0.071, 0.029)
  g.beam(zinc, [x, 1.374, 1.066], [x + j * 0.396, 1.361, 1.11], 0.051, 0.037, 0.012)
  cover(g, pull, [x + j * 0.383, 1.362, 1.083], 0.112, 0.121, 0.081, 0.024)
  stud(g, [x + j * 0.383, 1.361, 1.124], 0.019)
  g.turn(
    gold,
    [x, 0, 1.065],
    [
      [1.337, 0.04],
      [1.414, 0.04],
      [1.419, 0.026],
    ],
    14,
    vertical,
  )
}
const pull = metal.enamel(0xc75a2b)

function sidewalls(g: Shell, p: Paint, s: number) {
  face(g, s, () => {
    // Upright flutes have a flat crown and a shallow rolled return.
    // The lower part follows the angled airline profile to the pallet.
    for (let j = -4; j <= 4; j++) {
      const a = 0.189 * j
      g.loft(
        p.freight,
        [
          [0.781, 0.029, 0.06, 0.013, 1.305],
          [1.279, 0.031, 0.063, 0.022, 1.711],
          [2.535, 0.031, 0.063, 0.02, 1.711],
        ],
        [a, 0, 0],
        vertical,
      )
    }
    for (const t of both) {
      const u = t * 0.913
      g.beam(zinc, [u, 0.719, 1.271], [u, 1.293, 1.735], 0.087, 0.084, 0.018)
      g.beam(zinc, [u, 1.271, 1.735], [u, 2.628, 1.735], 0.093, 0.104, 0.018)
      for (let j = 0; j < 6; j++) stud(g, [u, 1.34 + j * 0.241, 1.789], 0.016)
    }
    cover(g, frame, [0, 2.147, 1.754], 1.167, 0.401, 0.053, 0.064)
    legend(g, label.identity, [0, 2.144, 1.783], 1.026, 0.265, 0.087)
    for (const u of both) g.box(p.body, [u * 0.798, 2.613, 1.733], [0.41, 0.153, 0.136], 0.023)
  })
}

/** Contoured lower hold container on a braked apron dolly. */
export function can(w: Works, p: Paint, fine: boolean) {
  const g = w.g
  dolly(g, p, fine)
  g.loft(
    p.freight,
    [
      [0.648, 0.948, 1.256, 0.057],
      [1.237, 0.949, 1.707, 0.078],
      [2.601, 0.949, 1.707, 0.078],
      [2.692, 0.881, 1.631, 0.107],
    ],
    [0, 0, 0],
    vertical,
  )
  g.loft(
    p.housing,
    [
      [2.584, 0.992, 1.766, 0.113],
      [2.693, 0.991, 1.766, 0.111],
      [2.747, 0.908, 1.667, 0.111],
    ],
    [0, 0, 0],
    vertical,
  )
  if (!fine) {
    ink(g, joint, 0, 1.694, 0.951, 2.316, 1.909)
    for (const s of both) {
      ink(g, p.housing, s * 0.561, 1.697, 0.963, 1.101, 1.816)
      ink(g, trim, s * 0.19, 1.697, 0.974, 0.06, 1.833)
      ink(g, p.body, s * 0.553, 2.39, 0.979, 1.137, 0.185)
      g.box(zinc, [s * 1.681, 1.93, 0], [0.098, 1.318, 1.983])
    }
    ink(g, dark, 0.678, 2.043, 0.986, 0.703, 0.434)
    return
  }
  w.relief = { width: 4.302, height: 2.84, bottom: -1.225, top: 1.239 }
  for (const s of both) {
    sidewalls(g, p, s)
    for (const i of both) {
      const z = 0.927 * i
      g.beam(trim, [1.241 * s, 0.719, z], [1.672 * s, 1.282, z], 0.075, 0.082, 0.012)
      g.beam(zinc, [1.664 * s, 1.261, z], [1.664 * s, 2.601, z], 0.074, 0.083, 0.012)
    }
  }
  // The rear skin is pressed in five wide bays, with separate side
  // extensions above the bevel and corner blocks for stacking.
  face(g, 2, () => {
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.541
      cover(g, trim, [x, 1.725, 0.949], 0.48, 1.611, 0.066, 0.103)
      cover(g, p.freight, [x, 1.73, 0.976], 0.417, 1.543, 0.029, 0.087)
      for (const j of both) stud(g, [x, 1.725 + 0.729 * j, 0.992], 0.018)
    }
    g.box(frame, [0, 2.06, 0.993], [1.828, 0.436, 0.088], 0.031)
    serial(g, white, 'C23', [0, 2.06, 1.043], 0.309)
    for (const s of both) {
      g.beam(p.housing, [1.456 * s, 1.21, 0.945], [1.456 * s, 2.417, 0.945], 0.055, 0.067, 0.014)
      for (const i of [-1, 0, 1])
        ink(g, gold, s * (0.495 + 0.136 * i), 2.066, 1.041, 0.079, 0.306, 0.057)
    }
  })
  for (let i = -4; i <= 4; i++) g.box(zinc, [i * 0.343, 2.747, 0], [0.113, 0.036, 1.451], 0.012)
  for (const s of both) {
    const x = 0.564 * s
    g.box(dark, [x, 1.701, 0.952], [1.144, 1.914, 0.043], 0.019)
    cover(g, p.housing, [x, 1.701, 0.971], 1.098, 1.843, 0.056, 0.057)
    for (const j of both) {
      const y = 1.697 + j * 0.427
      press(
        g,
        zinc,
        [x + 0.081 * s, y, 1.001],
        [
          [0, 0.771, 0.71, 0.088],
          [0.016, 0.747, 0.685, 0.086],
          [0.016, 0.694, 0.632, 0.074],
          [0, 0.674, 0.613, 0.066],
        ],
        4,
      )
    }
    g.box(p.body, [x, 2.48, 1.013], [1.105, 0.154, 0.024], 0.009)
    for (const z of [0.913, 1.763, 2.517]) {
      cover(g, trim, [1.139 * s, z, 1.021], 0.412, 0.139, 0.041, 0.025)
      for (const h of both) stud(g, [1.147 * s + 0.157 * h, z, 1.044], 0.018)
      g.turn(
        steel,
        [1.131 * s, z, 1.054],
        [
          [-0.091, 0],
          [-0.091, 0.035],
          [0.091, 0.035],
          [0.091, 0],
        ],
        12,
        vertical,
      )
    }
    closure(g, 0.178 * s)
    for (let j = 0; j < 5; j++) stud(g, [1.531 * s, 1.427 + 0.218 * j, 0.954], 0.019)
  }
  cover(g, dark, [0.642, 2.093, 1.021], 0.648, 0.41, 0.047, 0.042)
  serial(g, white, 'C23', [0.642, 2.113, 1.046], 0.213)
  ink(g, gold, 0.642, 1.948, 1.048, 0.543, 0.022)
  cover(g, trim, [-0.642, 2.093, 1.018], 0.668, 0.413, 0.042, 0.031)
  legend(g, label.cargo, [-0.642, 2.131, 1.041], 0.608, 0.176, 0.048)
  legend(g, label.identity, [-0.642, 1.982, 1.041], 0.442, 0.104)
  for (const s of both) {
    for (const j of both) ink(g, dark, 0.654 * s + j * 0.087, 1.112, 1.003, 0.029, 0.191)
    for (const j of both)
      g.face(
        [
          [0.654 * s + 0.087 * j - 0.056, 1.201, 1.003],
          [0.654 * s + 0.087 * j + 0.056, 1.201, 1.003],
          [0.654 * s + 0.087 * j, 1.282, 1.003],
        ],
        dark,
        Z,
      )
    ink(g, dark, 0.654 * s, 0.996, 1.003, 0.326, 0.023)
    g.box(frame, [1.507 * s, 2.597, 0.991], [0.376, 0.178, 0.117], 0.019)
    g.box(p.body, [1.506 * s, 2.598, 1.052], [0.333, 0.157, 0.033], 0.015)
    cover(g, joint, [1.503 * s, 2.596, 1.069], 0.178, 0.079, 0.013, 0.036)
  }
}

function casework(g: Shell, m: Coating, x: number, bottom: number, fine: boolean) {
  const y = bottom + 0.361
  g.loft(
    m,
    [
      [bottom, 0.739, 0.791, 0.109],
      [bottom + 0.074, 0.784, 0.822, 0.114],
      [bottom + 0.488, 0.783, 0.819, 0.107],
      [bottom + 0.537, 0.761, 0.799, 0.101],
    ],
    [x, 0, 0],
    vertical,
  )
  g.loft(
    joint,
    [
      [bottom + 0.535, 0.77, 0.811, 0.101],
      [bottom + 0.564, 0.77, 0.811, 0.101],
    ],
    [x, 0, 0],
    vertical,
  )
  g.loft(
    m,
    [
      [bottom + 0.564, 0.796, 0.834, 0.117],
      [bottom + 0.662, 0.79, 0.831, 0.117],
      [bottom + 0.71, 0.757, 0.796, 0.095],
    ],
    [x, 0, 0],
    vertical,
  )
  if (!fine) return
  for (const s of both)
    face(g, s < 0 ? 2 : 0, () => {
      const u = x * s
      // Recessed lifting grip with a steel return through a rubber sleeve.
      cover(g, dark, [u, y - 0.033, 0.784], 0.474, 0.232, 0.047, 0.058)
      formedTube(
        g,
        steel,
        [
          [u - 0.174, y + 0.012, 0.805],
          [u - 0.174, y + 0.012, 0.908],
          [u + 0.174, y + 0.012, 0.908],
          [u + 0.174, y + 0.012, 0.805],
        ],
        0.016,
        0.038,
        8,
      )
      g.pipe(joint, [u - 0.127, y + 0.012, 0.908], [u + 0.127, y + 0.012, 0.908], 0.025, 10)
      for (const j of both) {
        const a = u + j * 0.621
        cover(g, m, [a, y - 0.04, 0.79], 0.161, 0.517, 0.085, 0.047)
        cover(g, trim, [a, y + 0.114, 0.844], 0.121, 0.197, 0.041, 0.025)
        cover(g, gold, [a, y + 0.111, 0.866], 0.082, 0.149, 0.026, 0.023)
        stud(g, [a, y + 0.066, 0.883], 0.014)
        g.box(joint, [a, bottom + 0.626, 0.792], [0.133, 0.066, 0.041], 0.011)
      }
      for (const j of both)
        g.box(trim, [u + j * 0.206, bottom + 0.618, 0.789], [0.296, 0.084, 0.042], 0.013)
      legend(g, label.identity, [u, bottom + 0.136, 0.791], 0.417, 0.101)
    })
  // Moulded rub ribs clear the stack pads.
  for (const t of both)
    for (const j of [-1, 0, 1]) {
      const u = x + t * 0.82
      g.box(m, [u, y - 0.058, 0.527 * j], [0.069, 0.39, 0.159], 0.033)
    }
}

export function pallet(w: Works, p: Paint, fine: boolean) {
  const g = w.g
  // Two clear forkways run all the way through the transport skid.
  for (const a of [-1.581, 0, 1.581]) {
    g.loft(
      frame,
      [
        [0, 0.868, 0.093, 0.046],
        [0.032, 0.871, 0.096, 0.043],
        [0.162, 0.861, 0.092, 0.044],
      ],
      [a, 0, 0],
      vertical,
    )
  }
  g.loft(
    trim,
    [
      [0.161, 0.928, 1.775, 0.081],
      [0.214, 0.93, 1.774, 0.079],
      [0.237, 0.914, 1.748, 0.067],
    ],
    [0, 0, 0],
    vertical,
  )
  for (const s of both) {
    const x = s * 0.866,
      hi = s > 0 ? 1.657 : 0.947
    casework(g, s < 0 ? p.housing : p.freight, x, 0.237, fine)
    if (s > 0) casework(g, p.body, x, 0.947, fine)
    for (const t of both) {
      const u = x + t * 0.436
      // A continuous tensioned webbing path over each stack. Feed the
      // tail back through the ratchet above the pallet's outside rail.
      const web = s > 0 ? metal.cord(0x192327) : metal.cord(0xeb802d)
      g.box(web, [u, hi + 0.008, 0], [0.079, 0.016, 1.623])
      for (const j of both) {
        g.beam(web, [u, hi + 0.008, 0.809 * j], [u, hi - 0.055, 0.86 * j], 0.021, 0.079)
        g.beam(web, [u, hi - 0.046, 0.857 * j], [u, 0.167, 0.926 * j], 0.019, 0.079)
        g.box(zinc, [u, 0.201, 0.931 * j], [0.086, 0.067, 0.054], fine ? 0.011 : 0)
      }
      if (!fine) continue
      cover(g, joint, [u, 0.543, 0.915], 0.141, 0.231, 0.051, 0.027)
      cover(g, steel, [u, 0.548, 0.943], 0.096, 0.171, 0.039, 0.014)
      g.pipe(gold, [u - 0.073, 0.504, 0.967], [u + 0.073, 0.504, 0.967], 0.023, 10)
      g.box(red, [u, 0.611, 0.968], [0.067, 0.037, 0.021], 0.008)
    }
  }
}
