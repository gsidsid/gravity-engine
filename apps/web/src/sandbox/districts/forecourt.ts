import { X, Y, type Coating, type Shell } from '../vessel/geometry'
import { graphite, steel, white, lantern, marking, sides } from './engineering'

const tyre: Coating = [0x1e2120, 0.83, 22],
  metal: Coating = [0x808686, 0.51, 21],
  tile: Coating = [0x424743, 0.82, 14],
  opening: Coating = [0x1b262c, 0.47, 22],
  caution: Coating = [0xd99432, 0.49, 21],
  rim: Coating = [0x465157, 0.49, 21]

export const stall = {
  name: 'Loading stand',
  size: [14.8, 0.225, 8.12] as [number, number, number],
  draw(g: Shell) {
    g.box(tile, [0, 0.042, 0], [14.8, 0.084, 8.12], 0.024)
    for (const s of sides) {
      const x = s * 6.84
      g.box(white, [x, 0.089, -1.52], [0.121, 0.011, 4.51])
      g.box(white, [x - s * 1.46, 0.089, -3.71], [3.06, 0.011, 0.112])
      g.box(steel, [x, 0.151, 2.83], [0.44, 0.14, 2.31])
      g.box(lantern, [x, 0.196, 1.46], [0.31, 0.048, 0.47])
    }
    for (let j = 0; j < 7; j++)
      g.beam(marking, [-6.41 + j * 0.43, 0.091, -1.13], [-6.06 + j * 0.43, 0.091, -0.58], 0.136, 0.013)
    g.box(graphite, [0, 0.123, 0.31], [13.92, 0.043, 0.29])
  },
}

// The stand sits on an approach lane. A two-piece ramp bridges the 219 mm
// dock curb for wheeled cargo. Its right edge clears the tender's nose.
// The pedestrian entrance has a short stair and a raised tread.
export const approach = {
  name: 'Dock ramp and drainage',
  size: [14.8, 0.413, 8.12] as [number, number, number],
  draw(g: Shell) {
    const front: [number, number, number] = [0, 0, -1]
    const riser: Coating = [0x737a7b, 0.48, 21]
    // Thick downstands at each end carry the grating without a floating lip.
    for (let i = 0; i < 2; i++) {
      const z = -0.613 + 0.412 * i,
        y = i ? 0.247 : 0.166
      g.box(riser, [3.98, (y + 0.072) * 0.5, z], [3.012, y - 0.072, 0.437], 0.017)
      g.box(opening, [3.98, y, z], [2.947, 0.023, 0.384])
      for (let k = -3; k <= 3; k++) g.box(metal, [3.98, y + 0.012, z + k * 0.044], [2.94, 0.017, 0.024])
      for (let j = -3; j <= 3; j++) g.box(riser, [3.98 + j * 0.41, y + 0.029, z], [0.029, 0.017, 0.358])
      g.box(caution, [3.98, y + 0.006, z - 0.198], [2.917, 0.026, 0.041])
    }
    for (let k = 0; k < 2; k++) {
      const left = -4.681 + 2.628 * k,
        right = left + 2.611
      const low = -2.498,
        high = 0.255
      g.face(
        [
          [left, 0.086, low],
          [right, 0.086, low],
          [right, 0.306, high],
          [left, 0.306, high],
        ],
        metal,
        Y,
      )
      g.face(
        [
          [left, 0.086, low],
          [left, 0.305, high],
          [left, 0.079, high],
        ],
        rim,
        [-1, 0, 0],
      )
      g.face(
        [
          [right, 0.086, low],
          [right, 0.305, high],
          [right, 0.079, high],
        ],
        rim,
        X,
      )
      for (let j = 0; j < 13; j++) {
        const a = (j + 0.5) / 13
        g.box(
          steel,
          [(left + right) * 0.5, 0.091 + 0.218 * a, low + (high - low) * a],
          [2.496, 0.026, 0.054],
        )
      }
      g.box(caution, [(left + right) * 0.5, 0.106, low + 0.049], [2.56, 0.021, 0.08])
      for (const x of [left + 0.041, right - 0.041])
        g.beam(riser, [x, 0.089, low], [x, 0.322, high], 0.05, 0.078)
    }
    // A catch basin and guard strip run around the outside of the stand.
    for (const s of sides) {
      const x = s * 6.31
      g.box(opening, [x, 0.093, -1.942], [0.317, 0.044, 3.523])
      for (let k = -2; k <= 2; k++) g.box(steel, [x + 0.059 * k, 0.127, -1.942], [0.032, 0.033, 3.479])
      for (let k = -6; k <= 6; k++) g.box(steel, [x, 0.121, -1.942 + 0.267 * k], [0.31, 0.039, 0.043])
      g.face(
        [
          [x - 0.216, 0.153, 0.199],
          [x + 0.216, 0.153, 0.199],
          [x + 0.216, 0.29, 0.199],
          [x - 0.216, 0.29, 0.199],
        ],
        rim,
        front,
      )
      g.box(steel, [x, 0.218, 0.229], [0.498, 0.243, 0.157], 0.01)
    }
    // A low guide and parking wheel stop on the outboard side.
    g.box(tyre, [6.407, 0.157, -2.257], [0.24, 0.158, 2.11], 0.034)
    for (let i = -2; i <= 2; i++)
      g.box(caution, [6.407, 0.229, -2.257 + i * 0.399], [0.212, 0.018, 0.144])
  },
}

// A short, solid transfer gallery between the staffed entrance module
// and the actual lower facade. Its footprint follows the measured gap.
// Only the walls and continuous edge flashings are extruded.
export function gallery(g: Shell) {
  const skin: Coating = [0x676d72, 0.58, 15]
  g.box(rim, [0, 1.71, 0], [20, 3.42, 20])
  g.box(skin, [0, 10.586, 0], [19.86, 15.94, 20])
  g.box(opening, [0, 18.552, 0], [19.96, 0.714, 20])
  g.box(metal, [0, 19.371, 0], [20, 1.258, 20])
}
