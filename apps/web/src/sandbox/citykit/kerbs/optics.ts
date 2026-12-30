import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { X, Y, Z, type Coating, type V } from '../../vessel/geometry'
import { finishedWorks } from '../surface.ts'
import { back, die, rect, rivet, side } from '../mobility/machining.ts'

export const line = 5.52
export const lenses = [-4.04, -4.47, -4.9]
export const colours = [0xff3123, 0xffb91e, 0x27ffc4]

const seal = metal.elastic(0x10171c)
const casting = metal.carbon(0x323d43)
const trim = metal.turned(0x677076)
const mask = metal.satin(0x444e52)
const filter = [0x57201a, 0x554022, 0x11403e]
const bell = 2.223
const axis = -4.47
const face = side(-1),
  rear = side(1)

function returnPlate(g: Works, stripe: Coating) {
  const t = g.g
  die(g, seal, [0.165, line, axis], rear, rect(1.372, 0.443), 0.047, 0.045, 2)
  die(g, stripe, [0.19, line, axis], rear, rect(1.32, 0.391), 0.034, 0.043, 2)

  // Separate fin banks leave room for the feedthrough at the centre.
  for (const d of [-1, 1]) {
    const z = axis + d * 0.355
    die(g, casting, [0.208, line, z], rear, rect(0.431, 0.309), 0.024, 0.027, 2)
    for (let j = -2; j <= 2; j++) {
      const a = z + j * 0.069
      t.loft(
        mask,
        [
          [0.201, 0.121, 0.019, 0.013],
          [0.246, 0.097, 0.008, 0.006],
        ],
        [0, line, a],
      )
    }
    for (const k of [-1, 1]) {
      rivet(g, [0.19, line + k * 0.13, axis + d * 0.609], rear, 0.014)
      rivet(g, [-0.177, line + k * 0.171, axis + d * 0.618], face, 0.018)
    }
  }
  t.turn(
    trim,
    [0, line + 0.058, axis],
    [
      [0.169, 0.064],
      [0.216, 0.064],
      [0.234, 0.051],
      [0.234, 0],
    ],
    14,
  )
  t.turn(
    seal,
    [0, line + 0.058, axis],
    [
      [0.224, 0.034],
      [0.257, 0.029],
      [0.257, 0],
    ],
    12,
  )
}

// The driver sits below the horizontal light axis. The lower third is
// always open, including on the extended visors in the desert.
function head(g: Works, i: number, close: boolean, reach: number) {
  const t = g.g
  const seat: V = [0, line, lenses[i]]
  t.turn(
    metal.glass(filter[i]),
    seat,
    [
      [-0.201, 0],
      [-0.201, 0.162],
      [-0.166, 0.176],
    ],
    close ? 28 : 10,
  )
  if (close) {
    // A spun, tapered bezel, black anti-reflection ring and pressed brow.
    // Each profile terminates in the housing or in the adjacent ring.
    t.turn(
      trim,
      seat,
      [
        [-0.17, 0.158],
        [-0.222, 0.161],
        [-0.219, 0.174],
        [-0.181, 0.199],
        [-0.163, 0.203],
      ],
      28,
    )
    t.turn(
      seal,
      seat,
      [
        [-0.178, 0.156],
        [-0.215, 0.158],
        [-0.226, 0.162],
        [-0.218, 0.167],
      ],
      28,
    )
    t.turn(
      casting,
      seat,
      [
        [-0.186, 0.18],
        [-reach + 0.008, 0.173],
        [-reach, 0.176],
        [-reach, 0.184],
        [-reach + 0.007, 0.188],
        [-0.186, 0.195],
      ],
      20,
      [X, Y, Z],
      -1.88,
      1.88,
    )
    // A polished rolled edge cut away at the two lower tips.
    t.turn(
      mask,
      seat,
      [
        [-reach + 0.003, 0.179],
        [-reach - 0.003, 0.18],
        [-reach - 0.002, 0.185],
        [-reach + 0.006, 0.187],
      ],
      17,
      [X, Y, Z],
      -1.677,
      1.677,
    )
  } else {
    t.turn(
      casting,
      seat,
      [
        [-0.169, 0.17],
        [-reach, 0.177],
        [-reach, 0.188],
        [-0.169, 0.196],
      ],
      7,
      [X, Y, Z],
      -1.88,
      1.88,
    )
  }
}

export function optics(g: Works, close: boolean, stripe: Coating, reach: number) {
  const t = g.g
  if (close) {
    die(g, casting, [-0.155, line, axis], face, rect(1.502, 0.578), 0.31, 0.088, 4)
    die(g, seal, [-0.177, line, axis], face, rect(1.41, 0.496), 0.042, 0.073, 3)
    returnPlate(g, stripe)
    die(g, mask, [0, bell, -0.312], back, rect(0.429, 0.485), 0.256, 0.062, 3)
    die(g, seal, [0, bell, -0.333], back, rect(0.386, 0.446), 0.052, 0.044, 2)
    die(g, metal.glass(0x132329), [0, bell, -0.338], back, rect(0.342, 0.387), 0.011, 0.03, 2)
  } else {
    t.loft(
      casting,
      [
        [-0.177, 0.271, 0.728, 0.061],
        [0.155, 0.289, 0.751, 0.081],
      ],
      [0, line, axis],
    )
    t.loft(
      mask,
      [
        [-0.315, 0.214, 0.242, 0],
        [-0.069, 0.198, 0.237, 0],
      ],
      [0, bell, 0],
      [Z, X, Y],
    )
    t.box(seal, [0, bell, -0.319], [0.363, 0.415, 0.038])
  }
  for (let i = 0; i < lenses.length; i++) head(g, i, close, reach)
  // The low repeater is on the same side of the pole as the main
  // head so a driver stopped under the arm sees the current aspect.
  if (close) {
    t.box(casting, [-.148, 3.371, 0], [.178, .449, .221], .029)
    t.box(seal, [-.237, 3.371, 0], [.051, .416, .198], .016)
    for (let i = 0; i < 3; i++) {
      const y = 3.371 + (1 - i) * .124
      t.turn(metal.glass(filter[i]), [0, y, 0], [[-.272, 0], [-.272, .051], [-.26, .051]], 16)
    }
    t.box(mask, [-.266, 3.591, 0], [.112, .027, .225], .007)
    for (const u of [-1, 1]) t.pipe(trim, [-.262, 3.371, u * .079], [-.276, 3.371, u * .079], .011, 6)
  } else {
    t.box(seal, [-.166, 3.371, 0], [.212, .449, .221])
  }
  // Hood is cropped above the crossing indication's entire sight cone.
  t.loft(
    mask,
    [
      [-0.456, 0.2, 0.014, close ? .008 : 0, 0, 0.219],
      [-0.258, 0.228, 0.031, close ? .016 : 0, 0, 0.232],
    ],
    [0, bell, 0],
    [Z, X, Y],
  )
}

function chevron(g: Works, ink: Coating, height: number) {
  // Taper the end of each arm into the backing. Both mitres share an
  // exact vertical joint so there is no overlapping cap at the apex.
  for (const d of [-1, 1]) {
    const point = (x: number, y: number, z: number): V => [x * d, bell + y + height, z]
    const v = (z: number) => [
      point(0, 0.073, z),
      point(0.111, -0.015, z),
      point(0.111, -0.068, z),
      point(0, 0.02, z),
    ]
    const f = v(-0.348),
      b = v(-0.335)
    g.g.face(f, ink, [0, 0, -1])
    for (let i = 0; i < 3; i++)
      g.g.face([f[i], f[i + 1], b[i + 1], b[i]], ink, [d * (i === 2 ? -1 : 1), 1 - i, 0])
  }
}

// Keep the active diffuser centred on the haze emitter. Its skirt cuts
// into the inactive glass by 2 mm, including on the simplified head.
export function indication(source: Works, state: number) {
  // Optic stock bypasses weathering in every theme. Only its equipment
  // UVs are needed here, to keep both displays in the emitting material.
  const g = finishedWorks(source, 'alpine', 'crossing-diffuser')
  const walk = state === 3
  const i = walk ? 0 : state
  const t = g.g,
    seat: V = [0, line, lenses[i]]
  // A hot core, a darker Fresnel step and a continuous luminous return.
  // Both rings share the meridian of the active plate, without decals.
  const disk = metal.optic(colours[i])
  const hot = metal.optic([0xff6850, 0xffd663, 0x65ffdc][i])
  const edge = metal.optic([0xeb2b20, 0xf5961b, 0x1cd4a8][i])
  t.turn(
    hot,
    seat,
    [
      [-0.225, 0],
      [-0.223, 0.076],
    ],
    20,
  )
  t.turn(
    edge,
    seat,
    [
      [-0.223, 0.076],
      [-0.22, 0.084],
    ],
    20,
  )
  t.turn(
    disk,
    seat,
    [
      [-0.22, 0.084],
      [-0.211, 0.149],
      [-0.199, 0.152],
    ],
    20,
  )
  const repeat: V = [0, 3.371 + (1 - i) * .124, 0]
  t.turn(hot, repeat, [[-.281, 0], [-.279, .026]], 10)
  t.turn(disk, repeat, [[-.279, .026], [-.277, .043], [-.27, .043]], 10)
  const ink = metal.optic(walk ? 0x53ffd4 : 0xff4729)
  if (walk) {
    chevron(g, ink, 0.067)
    chevron(g, ink, -0.063)
  } else {
    // A barred ring is readable when the display is a few pixels wide.
    t.turn(
      ink,
      [0, bell, 0],
      [
        [-0.335, 0.101],
        [-0.349, 0.097],
        [-0.349, 0.136],
        [-0.335, 0.138],
      ],
      16,
      [Z, X, Y],
    )
    t.box(ink, [0, bell, -0.342], [0.15, 0.041, 0.013])
  }
}
