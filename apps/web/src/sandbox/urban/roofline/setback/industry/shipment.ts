import { metal } from '../../../../port/metalwork'
import type { Coating, V } from '../../../../vessel/geometry'
import { bronze, milk, seal, signs, X, Y, Z, zinc, type District } from '../../../commons/district'

const band = metal.satin(0x536261)
const strap = metal.cord(0x2f3134)
const zincPrimer = metal.grit(0x717b70)
const terracotta = metal.grit(0x9d5c3c)
const ash = metal.grit(0x987052)
const chalk = metal.grit(0xc4b59a)
const signal = metal.amber(0xbe792e)
const insulator = metal.ceramic(0x748d88)
const timber = [ash, metal.grit(0xa87e56), metal.grit(0x7f5a42)]
const bricks = [terracotta, metal.grit(0x854835), metal.grit(0xb56f4b)]
const load = 0.184
type Order = 'beam' | 'billet' | 'board' | 'brick' | 'setter' | 'rotor' | 'receiver' | 'bus' | 'wire'
type Pallet = { d: District; x: number; z: number; w: number; h: number; coat: Coating }

// A reusable steel shipping saddle. Two open fork slots, three cross feet,
// capped ends and inventory tabs are common to the line.
// The tenant supplies the actual tooling for restraining each shipment.
function shoe({ d, x, z, w }: Pallet) {
  const { box, fine } = d
  if (!fine) {
    box(d.iron, x, 0.091, z, w + 0.05, 0.182, 1.324)
    return
  }
  box(d.iron, x, 0.158, z, w + 0.05, 0.052, 1.324)
  for (const a of [x - w / 2 + 0.09, x, x + w / 2 - 0.09]) {
    box(band, a, 0.069, z, 0.178, 0.138, 1.308)
    box(seal, a, 0.017, z, 0.214, 0.034, 1.291)
    box(a === x ? zinc : signal, a, 0.084, z + 0.658, 0.128, 0.064, 0.021)
  }
  for (const k of signs) {
    for (const j of signs)
      box(steel, x + j * (w / 2 - 0.025), 0.082, z + k * 0.412, 0.129, 0.065, 0.183)
    const a = x + k * (w / 2 - 0.33)
    box(d.iron, a, 0.109, z + 0.608, 0.334, 0.066, 0.098)
    d.flat(chalk, a, 0.112, z + 0.659, 0.235, 0.039)
  }
}
const steel = metal.carbon(0x28333b)

// Each tie anchors to the carrier, runs over the load and closes at
// a cam buckle on the aisle side of the pack.
function ties({ d, x, z, w, h }: Pallet, depth: number, inside = 0.312) {
  if (!d.fine) return
  const { box, t } = d
  const lip = depth / 2 + 0.006
  for (const k of signs) {
    const u = x + k * (w / 2 - inside)
    const high = load + h
    for (const end of signs)
      box(strap, u, 0.148 + (high - 0.148) * 0.5, z + end * lip, 0.061, high - 0.146, 0.013)
    box(strap, u, high + 0.007, z, 0.061, 0.014, depth + 0.025)
    box(zinc, u, 0.302, z + lip + 0.011, 0.091, 0.128, 0.033)
    t.beam(band, [u, 0.347, z + lip + 0.019], [u, 0.247, z + lip + 0.054], 0.019, 0.068)
  }
}

function spindle({ d, x, z, w, h, coat }: Pallet, rotor: boolean) {
  const { t, box, fine } = d
  const r = h * 0.415
  const at: V = [x, load + 0.533 * h, z]
  const a = w * 0.494
  const journal = rotor ? 0.47 : 0.59
  const post = journal * a
  for (const k of signs) {
    const q = x + k * post
    t.loft(
      d.iron,
      [
        [load - 0.01, 0.574, 0.112, 0],
        [at[1] - 0.034, r + 0.054, 0.107, 0],
      ],
      [q, 0, z],
      [Y, Z, X],
    )
  }
  if (!fine) {
    t.pipe(coat, [x - a, at[1], z], [x + a, at[1], z], r, 8)
    return
  }
  const tip = rotor ? 0.119 : 0.174
  t.turn(
    rotor ? zinc : coat,
    at,
    [
      [-a, 0],
      [-a, tip * 0.78],
      [-a + 0.031, tip],
      [-a * 0.912, tip],
      [-a * 0.881, tip + 0.042],
      [-a * 0.823, tip + 0.042],
      [-a * 0.771, r * 0.921],
      [-a * 0.704, r],
      [a * 0.704, r],
      [a * 0.771, r * 0.921],
      [a * 0.823, tip + 0.042],
      [a * 0.881, tip + 0.042],
      [a * 0.912, tip],
      [a - 0.031, tip],
      [a, tip * 0.78],
      [a, 0],
    ],
    16,
  )
  for (const k of signs) {
    const p = k * post
    t.turn(
      steel,
      at,
      [
        [p - 0.104, r * 0.989],
        [p - 0.096, r + 0.02],
        [p + 0.096, r + 0.02],
        [p + 0.104, r * 0.989],
      ],
      10,
      [X, Y, Z],
      -1.7,
      1.7,
    )
    for (const side of signs) {
      box(band, x + p, at[1] - 0.027, z + side * (r + 0.016), 0.23, 0.08, 0.057)
      t.pipe(
        zinc,
        [x + p, at[1] - 0.04, z + side * (r + 0.028)],
        [x + p, at[1] + 0.037, z + side * (r + 0.028)],
        0.032,
        6,
      )
    }
    const face: V = [x + k * (a - 0.023), at[1], z]
    t.pipe(seal, face, [x + k * (a + 0.012), at[1], z], tip * 0.54, 11)
  }
  if (rotor) {
    // Laminations run axially. Two copper end windings sit clear
    // of the bearing saddles and the short compression rings.
    for (let j = 0; j < 12; j++) {
      const theta = (Math.PI * j) / 6
      t.box(
        band,
        [x, at[1] + r * Math.cos(theta), z + r * Math.sin(theta)],
        [2 * post - 0.283, 0.051, 0.103],
        0,
        [X, [0, Math.cos(theta), Math.sin(theta)], [0, -Math.sin(theta), Math.cos(theta)]],
      )
    }
    for (const k of signs) {
      const p = k * 0.625 * a
      t.turn(
        bronze,
        at,
        [
          [p - 0.109, r * 0.99],
          [p - 0.082, r + 0.031],
          [p + 0.082, r + 0.031],
          [p + 0.109, r * 0.99],
        ],
        14,
      )
    }
  } else {
    t.pipe(bronze, [x, at[1] + r - 0.027, z], [x, at[1] + r + 0.057, z], 0.117, 10)
    t.pipe(d.iron, [x, at[1] + r + 0.047, z], [x, at[1] + r + 0.078, z], 0.145, 10)
    box(band, x, at[1], z + r - 0.006, 0.684, 0.169, 0.042)
    d.flat(chalk, x - 0.11, at[1], z + r + 0.017, 0.331, 0.088)
  }
}

// Stepped open web sections, with a timber separation strip and
// anti-roll chocks. Extruded alloy and rolled steel travel differently.
function sections(p: Pallet, beam: boolean) {
  const { d, x, z, w, h, coat } = p
  const { box, fine, t } = d
  if (!fine) {
    for (const k of signs) box(coat, x, load + h / 2, z + k * 0.302, w, h, 0.577)
    return
  }
  for (const k of signs) box(ash, x + k * (w * 0.5 - 0.472), load + 0.026, z, 0.142, 0.054, 1.276)
  const bottom = load + 0.051
  if (beam) {
    for (let j = -1; j <= 1; j++) {
      const v = z + 0.397 * j
      const length = w - (j === 1 ? 0.136 : 0.013)
      box(steel, x, bottom + (h - 0.051) / 2, v, length, h - 0.064, 0.043)
      for (const y of [bottom + 0.019, load + h - 0.019]) {
        box(j === 0 ? zincPrimer : coat, x, y, v, length, 0.038, 0.375)
        box(band, x, y + (y > bottom + 0.05 ? -0.031 : 0.031), v, length - 0.003, 0.043, 0.086)
      }
      for (const k of signs)
        box(ash, x + k * (w / 2 - 0.256), bottom + (h - 0.051) / 2, v, 0.112, h - 0.119, 0.361)
    }
  } else {
    const pitch = (h - 0.049) / 4
    for (let i = 0; i < 4; i++) {
      const y = bottom + (i + 0.5) * pitch
      for (let j = -1; j <= 1; j++) {
        const length = w / 2 - 0.015 - 0.036 * ((i + j + 2) % 3)
        t.loft(
          i % 2 ? zinc : coat,
          [
            [-length, pitch * 0.5, 0.192, 0.031],
            [length, pitch * 0.5, 0.192, 0.031],
          ],
          [x, y, z + j * 0.396],
        )
      }
    }
  }
  ties(p, 1.17, beam ? 0.251 : 0.401)
}

// Ceramic setters are separated on kiln wadding. Common bricks travel in
// bonded courses. The strap rides on edge boards to protect the corners.
function stock(p: Pallet, boards: boolean, setters: boolean) {
  const { d, x, z, w, h, coat } = p
  const { box, fine, t } = d
  const layers = boards ? 4 : 3
  const pitch = h / layers
  if (!fine) {
    box(coat, x, load + h / 2, z, w, h, 1.217)
    return
  }
  for (let row = 0; row < layers; row++) {
    const y = load + (row + 0.5) * pitch
    if (setters) {
      for (let j = -1; j <= 1; j++) {
        const a = x + (w / 3) * j
        t.loft(
          milk,
          [
            [-w / 6 + 0.012, 0.38 * pitch, 0.604, 0.019],
            [w / 6 - 0.012, 0.38 * pitch, 0.604, 0.019],
          ],
          [a, y - 0.12 * pitch, z],
        )
        for (const k of signs)
          box(ash, a + k * w * 0.108, y + 0.38 * pitch, z, 0.102, 0.244 * pitch, 1.156)
      }
    } else if (boards) {
      for (let j = -2; j <= 2; j++) {
        const len = w * 0.5 - 0.031 * ((j + row + 3) % 3)
        t.loft(
          timber[(j + row + 2) % 3],
          [
            [-len, pitch * 0.5, 0.118, 0.007],
            [len, pitch * 0.5, 0.118, 0.007],
          ],
          [x, y, z + 0.242 * j],
        )
      }
    } else {
      const n = Math.floor(w / 0.323)
      for (let j = 0; j < n; j++) {
        const a = x - w * 0.5 + ((j + 0.5) * w) / n
        box(bricks[(j + row) % 3], a, y, z + 0.483, w / n - 0.009, pitch + 0.001, 0.237)
      }
      for (let j = 0; j < 4; j++)
        box(bricks[(j + row) % 3], x, y, z + 0.241 * (j - 1.979), w - 0.008, pitch + 0.001, 0.236)
    }
  }
  for (const k of signs)
    box(boards ? steel : ash, x + k * (w * 0.5 - 0.354), load + h, z, 0.19, 0.029, 1.223)
  ties({ ...p, h: h + 0.011 }, 1.217, 0.354)
}

// Returnable switchgear cabinets. The two phase terminals are locked out
// for transport under a mechanically latched, recessed service cover.
function batteries(p: Pallet) {
  const { d, x, z, w, h, coat } = p
  const { box, t, fine } = d
  const count = w > 3.6 ? 3 : 2
  const step = w / count
  for (let i = 0; i < count; i++) {
    const a = x + step * (i + 0.5 - count * 0.5)
    if (!fine) {
      box(coat, a, load + h / 2, z, step - 0.062, h, 1.219)
      continue
    }
    t.loft(
      coat,
      [
        [load - 0.004, 0.529, step / 2 - 0.095, 0.098],
        [load + 0.083, 0.602, step / 2 - 0.031, 0.124],
        [load + h - 0.092, 0.602, step / 2 - 0.031, 0.124],
        [load + h - 0.036, 0.56, step / 2 - 0.074, 0.116],
      ],
      [a, 0, z],
      [Y, Z, X],
    )
    t.loft(
      band,
      [
        [load + h - 0.049, 0.57, step / 2 - 0.065, 0.118],
        [load + h, 0.542, step / 2 - 0.093, 0.118],
      ],
      [a, 0, z],
      [Y, Z, X],
    )
    box(steel, a, load + h * 0.614, z + 0.596, step - 0.378, 0.31, 0.061)
    box(zincPrimer, a, load + h * 0.614, z + 0.626, step - 0.495, 0.225, 0.044)
    box(signal, a, load + h * 0.614, z + 0.655, 0.207, 0.066, 0.032)
    for (const k of signs) {
      const v = z + k * 0.302
      t.pipe(steel, [a, load + h - 0.011, v], [a, load + h + 0.022, v], 0.156, 10)
      t.pipe(
        k > 0 ? insulator : terracotta,
        [a, load + h + 0.019, v],
        [a, load + h + 0.055, v],
        0.119,
        9,
      )
      box(zinc, a + k * (step * 0.5 - 0.212), load + 0.169, z + 0.603, 0.104, 0.212, 0.046)
    }
  }
}

function wire(p: Pallet) {
  const { d, x, z, w, h } = p
  const { t, box, fine } = d
  for (const k of signs) {
    const a = x + k * w * 0.235
    const at: V = [a, load, z]
    if (!fine) {
      t.pipe(bronze, at, [a, load + h, z], 0.586, 7)
      continue
    }
    t.turn(
      bronze,
      at,
      [
        [0, 0.204],
        [0, 0.493],
        [0.036, 0.563],
        [h - 0.042, 0.563],
        [h, 0.514],
        [h, 0.206],
        [h - 0.029, 0.183],
        [0.03, 0.183],
        [0, 0.204],
      ],
      14,
      [Y, Z, X],
    )
    for (const j of signs) {
      box(steel, a + j * 0.042, load + h / 2, z + j * 0.566, 0.081, h + 0.014, 0.025)
      box(steel, a + j * 0.042, load + h + 0.009, z + j * 0.366, 0.081, 0.024, 0.424)
      box(steel, a + j * 0.042, load + h / 2, z + j * 0.166, 0.081, h + 0.019, 0.024)
      box(signal, a + j * 0.042, load + h / 2, z + j * 0.574, 0.113, 0.148, 0.022)
    }
    for (const f of [0.235, 0.777])
      t.turn(
        zinc,
        at,
        [
          [f * h, 0.565],
          [f * h + 0.017, 0.565],
        ],
        14,
        [Y, Z, X],
      )
  }
}

export function skid(d: District, x: number, z: number, w: number, h: number, order: Order) {
  const coat =
    order === 'brick'
      ? terracotta
      : order === 'board'
        ? ash
        : order === 'setter'
          ? milk
          : order === 'bus'
            ? d.ice
              ? chalk
              : d.dry
                ? terracotta
                : insulator
            : order === 'receiver'
              ? zincPrimer
              : order === 'beam'
                ? d.dry
                  ? bronze
                  : band
                : zinc
  const p = { d, x, z, w, h, coat }
  shoe(p)
  switch (order) {
    case 'rotor':
    case 'receiver':
      return spindle(p, order === 'rotor')
    case 'beam':
    case 'billet':
      return sections(p, order === 'beam')
    case 'brick':
    case 'board':
    case 'setter':
      return stock(p, order === 'board', order === 'setter')
    case 'bus':
      return batteries(p)
    case 'wire':
      return wire(p)
  }
}
