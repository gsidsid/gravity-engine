// A valley of compact city blocks seen from the air. The relief in each
// block faces its main avenue: low shop rows, a multi-storey transit spine,
// glazed towers, then an exposed roof plant and the upper navigation beacon.
import { type Coating, type Shell, type V } from '../vessel/geometry'
import {
  sides,
  up,
  graphite,
  steel,
  nav,
  lantern,
  utility,
  truss,
  type Builder,
  type Drawing,
} from './engineering'

const mirror: Coating = [0x244354, 0.174, 13],
  nickel: Coating = [0xbec6c6, 0.32, 14],
  ceramic: Coating = [0xd9d6be, 0.41, 14],
  slate: Coating = [0x414d53, 0.57, 15],
  brass: Coating = [0x926344, 0.42, 12],
  strip: Coating = [0x84bdd5, 0.56, 7],
  carmine: Coating = [0x90372b, 0.53, 14]

// Densely occupied street frontage. Vary the width of leasing bays along
// the service court instead of stretching a single podium to cover the lot.
function frontage(g: Shell, main: boolean, d: Drawing) {
  const rise = 1.52 + 0.23 * d.gauge
  if (main) {
    g.loft(
      utility,
      [
        [0, 9.93, 9.84, 1.17],
        [rise, 9.46, 9.48, 1.72],
      ],
      [0, 0, 0],
      up,
    )
    g.box(slate, [0, rise, 0.1], [16.71, 0.19, 18.97])
    g.box(steel, [0, rise + 0.21, 0], [18.9, 0.32, 8.33])
  } else {
    const pitch = 16.28 / d.bays
    for (const side of sides) {
      for (let i = 0; i < d.bays; i++) {
        const x = -8.14 + pitch * (i + 0.5),
          h = 0.36 + 1.27 * (0.5 + 0.5 * Math.sin(i * 3.71 + side + d.offset))
        g.box(i % 2 === 0 ? nickel : steel, [x, rise + h * 0.5, side * 8.56], [pitch * 0.91, h, 2.06])
        g.box(slate, [x, rise + h + 0.068, side * 8.62], [pitch * 0.78, 0.19, 1.51])
        g.box(mirror, [x, rise + h * 0.54, side * 9.575], [pitch * 0.769, h * 0.59, 0.16])
        g.box(i % 3 ? lantern : strip, [x, rise - 0.23, side * 9.683], [pitch * 0.73, 0.066, 0.132])
      }
      g.box(graphite, [0, rise + 0.1, side * 9.68], [14.94, 0.091, 0.57])
    }
  }
}

// Chamfered, discontinuous office blades supported by a single external
// shear wall. Open ends leave the view through to the hills behind.
export const gateway: Builder = (g, main, d) => {
  frontage(g, main, d)
  const bridge = 11.1 + 1.61 * d.offset
  for (const s of sides) {
    const x = 4.87 * s,
      z = 0.98 * s,
      h = s < 0 ? 19.41 : 15.38 + 1.82 * d.offset
    if (main) {
      g.loft(
        mirror,
        [
          [1.73, 3.28, 6.63, 0.95],
          [h - 2.31, 3.14, 5.52, 0.64],
          [h, 2.88, 4.72, 0.59],
        ],
        [x, 0, z],
        up,
      )
      g.box(nickel, [x + s * 2.94, h * 0.5 + 0.65, z - 1.51], [1.45, h - 1.3, 4.37])
      g.box(slate, [x, h - 0.1, z], [5.91, 0.22, 9.55])
    } else {
      for (let i = 0; i < 4; i++) {
        const p = x - 2.46 + 1.64 * i
        for (const t of sides)
          g.beam(
            nickel,
            [p, 1.77, z + t * 6.66],
            [p, h - 2.25, z + t * 5.56],
            i === 0 ? 0.214 : 0.108,
            0.17,
          )
      }
      for (const t of sides)
        g.box(brass, [x + s * 3.65, h * 0.492 + 0.96, z - 1.51 + t * 2.18], [0.113, h - 2.56, 0.17])
      for (let i = 0; i < 3; i++)
        g.box(strip, [x + s * 3.67, h - 0.38 - i * 0.27, z - 1.51], [0.117, 0.079, 3.89])
    }
  }
  if (main) {
    g.box(slate, [0, bridge, 0], [7.4, 1.54, 5.12])
    g.box(mirror, [0, bridge + 0.06, 0], [7.4, 0.92, 5.21])
    g.box(nickel, [0, 5.64, -3], [9.72, 0.93, 3.88])
    g.box(nickel, [-4.23, 19.74, 1.43], [0.6, 0.52, 1.79])
  } else {
    for (const s of sides)
      truss(g, nickel, [-2.61, bridge - 0.71, 2.69 * s], [2.61, bridge - 0.71, 2.69 * s], 1.39, d.bays)
    g.box(nav, [-4.23, 19.91, 1.43], [0.29, 0.18, 0.32])
  }
}

// The tall lance has a divided crown and a long, raking east facade.
// A lower exchange floor occupies the triangular space at its foot.
export const needle: Builder = (g, main, d) => {
  frontage(g, main, d)
  const knee = 11.76 + 1.74 * d.offset
  if (main) {
    g.loft(
      mirror,
      [
        [1.73, 6.54, 6.96, 0.83],
        [knee, 5.17, 5.43, 0.57, -1.36],
        [17.6, 3.17, 4.58, 0.31, -3.36],
        [19.25, 2.23, 3.84, 0.23, -4.27],
      ],
      [0, 0, 0.46],
      up,
    )
    g.box(steel, [-6.37, 10.55, 1.74], [1.38, 18.9, 3.32])
    g.box(nickel, [-4.22, 19.38, 0.01], [4.91, 0.37, 7.06])
    g.loft(
      slate,
      [
        [1.74, 4.62, 6.2, 0.52],
        [7.37, 3.53, 5.72, 0.52, 0.73],
      ],
      [4.31, 0, -0.92],
      up,
    )
    g.box(mirror, [7.61, 4.67, -0.87], [1.11, 4.76, 10.24])
    g.box(carmine, [3.32, 7.3, -1.81], [9.73, 0.41, 4.39])
    g.box(nickel, [-1.62, 9.3, -5.26], [1.61, 15.27, 1.13])
  } else {
    for (const s of sides) {
      const a: V = [6.54, 1.82, s * 5.58 + 0.46],
        b: V = [3.82, knee, s * 4.62 + 0.46]
      g.beam(nickel, a, b, 0.29, 0.42)
      g.beam(nickel, b, [-2.01, 19.31, s * 3.27 + 0.46], 0.29, 0.42)
      for (let j = 0; j < 5; j++) {
        const x = -5.29 + j * 2.31
        g.beam(
          steel,
          [x, 1.77, s * 7.03 + 0.46],
          [-5.31 + j * 0.779, 19.21, s * 3.93 + 0.46],
          0.132,
          0.16,
        )
      }
      g.box(graphite, [-7.12, 10.92, 1.74 + s * 1.19], [0.29, 17.38, 0.45])
      g.box(strip, [-7.27, 14.51, 1.74 + s * 1.19], [0.095, 8.36, 0.127])
    }
    g.box(nav, [-6.37, 19.91, 0.28], [0.42, 0.18, 0.61])
  }
}

export const cascade: Builder = (g, main, d) => {
  frontage(g, main, d)
  // Long terraces share a circulation core. Smaller roof volumes aggregate
  // into stepped silhouettes and service courts from distant approaches.
  const n = d.bays - 1,
    pitch = 16.22 / n
  if (main) g.box(graphite, [-4.1, 7.09, 0], [3.36, 12.39, 13.22])
  for (let k = 0; k < n; k++) {
    const z = (k - (n - 1) * 0.5) * pitch,
      top = k === 0 ? 19.41 : 19.1 - (k * 13.16) / n + d.offset * 0.72,
      x = (k / (n - 1) - 0.5) * 2.12,
      span = 6.37 + 0.68 * Math.cos(k * 3.31)
    if (main) {
      g.box(mirror, [x, top * 0.5 + 1, z], [2 * span, top - 1.72, pitch * 0.84])
      g.box(k === 1 ? brass : nickel, [x, top - 0.01, z], [2 * span + 0.31, 0.31, pitch * 0.95])
      g.box(slate, [x + span - 0.57, top * 0.5 + 0.7, z], [1.57, top - 1.57, pitch * 0.91])
    } else {
      for (const s of sides) {
        g.box(nickel, [x + s * span, top * 0.5 + 1.04, z - pitch * 0.33], [0.37, top - 2.25, 0.28])
        g.box(strip, [x + s * (span + 0.24), top - 1.47, z - pitch * 0.33], [0.097, 1.84, 0.176])
      }
      for (let y = 4; y < top - 2.2; y += 3.11)
        g.box(nickel, [x - span, y, z], [0.98, 0.135, pitch * 0.91])
    }
  }
  if (main) g.box(steel, [-6.21, 19.76, -(n - 1) * pitch * 0.5], [2.41, 0.48, 1.56])
}

// Pair the data vaults with a low, double-height interchange hall, sky
// terraces and an independent service elevator.
export const exchange: Builder = (g, main, d) => {
  frontage(g, main, d)
  const mid = 10.34 + d.offset
  if (main) {
    g.loft(
      mirror,
      [
        [1.66, 6.84, 6.21, 0.92],
        [mid, 6.84, 6.21, 0.92],
        [mid + 0.31, 5.46, 4.61, 0.41],
        [19.31, 5.46, 4.61, 0.41],
      ],
      [-1, 0, 0],
      up,
    )
    g.box(steel, [6.41, 10, 1.09], [2.21, 20, 3.75])
    g.box(ceramic, [0, mid, -0.53], [17.42, 0.67, 14.11])
    g.box(slate, [-0.37, 19.41, 0.19], [12.64, 0.28, 9.72])
    g.box(graphite, [-4.52, 10.63, -4.81], [2.67, 18.36, 2.01])
    g.box(mirror, [0.27, 4.52, -7.36], [11.77, 4.43, 1.83])
  } else {
    for (const s of sides) {
      for (let i = 0; i < 4; i++)
        g.box(nickel, [-5.67 + i * 3.24, 14.71, 4.66 * s], [0.234, 8.76, 0.41])
      g.box(nickel, [-1, mid - 1.86, 6.26 * s], [12.71, 0.32, 0.59])
      g.box(strip, [-1, mid - 0.37, 6.76 * s], [12.71, 0.071, 0.14])
      for (let j = 0; j < 4; j++)
        g.box(graphite, [7.62, 2.29 + j * 4.77, 1.09 + s * 1.49], [0.27, 4.17, 0.32])
    }
    g.box(nav, [6.41, 19.93, 2.69], [0.35, 0.14, 0.24])
  }
}

export const canyon: Builder = (g, main, d) => {
  frontage(g, main, d)
  const deck = 14.22 + d.offset * 2
  for (const s of sides) {
    const z = s * 5.36
    if (main) {
      g.loft(
        mirror,
        [
          [1.73, 6.87, 2.61, 0.67],
          [deck, 5.84, 2.68, 0.67],
          [19.41, 4.46, 2.3, 0.67],
        ],
        [s * 1.31, 0, z],
        up,
      )
      g.box(slate, [s * 5.22, 10.74, z], [1.73, 18.52, 5.51])
      g.box(nickel, [s * 1.31, 19.46, z], [9.56, 0.24, 4.81])
      g.box(steel, [-s * 3.14, 4.19, z], [6.21, 4.76, 7.76])
    } else {
      for (let j = 0; j < 4; j++) {
        const x = s * 1.31 + (j - 1.5) * 3.07
        g.box(nickel, [x, deck * 0.5 + 1.03, s * 8.1], [0.31, deck - 1.37, 0.41])
      }
      g.beam(nickel, [-s * 5.41, 2.1, s * 6.73], [-s * 3.22, 19.42, s * 6.73], 0.69, 0.57)
      g.box(strip, [s * 5.22, 11.48, z + s * 2.81], [0.34, 13.3, 0.22])
    }
  }
  if (main) {
    g.box(nickel, [0, deck, 0], [10.61, 2.88, 9.81])
    g.box(mirror, [0, deck + 0.19, 0], [11.74, 1.82, 9.96])
    g.box(slate, [0, deck + 1.61, 0], [10.93, 0.41, 9.74])
    g.box(mirror, [1.37, 6.16, 0], [5.41, 1.26, 9.4])
  } else {
    for (const s of sides)
      truss(g, steel, [5.91 * s, deck - 1.03, -4.2], [5.91 * s, deck - 1.03, 4.2], 2.19, d.bays)
  }
}
