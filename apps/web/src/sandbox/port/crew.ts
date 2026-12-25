import { jacket as anorak, sleeve, glove, footwear, helmet } from './suiting'
import type { Terminal } from '../motorpool/index'
import { add, along, sub, mul, type V } from '../vessel/geometry'
import { coat, up, type Works } from './kit'
import { course } from './fabrication'

const rubber = 0x17222b,
  fabric = 0x33424c,
  chrome = 0xb5bcac,
  alloy = 0x586268
const signed = [-1, 1] as const

/** A suited technician with rigid protectors over an articulated liner.
 * Joint pivots are measured from the boot soles. Poses are shared across
 * each location, with independent head tracking and marshalling gestures. */
export function technician(g: Works, site: Terminal, task: number, detail: boolean) {
  const signal = task === 0,
    testing = task === 1
  const lacquer = {
    frost: [0xd16734, 0xd2cbb3, 0x397387],
    range: [0xc7a34d, 0xb5613c, 0x668673],
    copper: [0x54a9a5, 0xb8834b, 0xd5c7aa],
  }[site][task % 3]
  const jacket = site === 'frost' ? 0.017 : 0
  const zip = detail ? 0.021 : 0
  const n = 6
  const limb = (a: V, b: V, r: number, tint: number, tip = r * 0.91, trim = 0) => {
    const l = Math.hypot(...sub(b, a)),
      frame = along(a, b)
    if (!detail) {
      g.g.turn(
        coat(tint),
        a,
        [
          [-0.037, r * 0.91],
          [l + 0.021, tip],
        ],
        5,
        frame,
      )
      return
    }
    sleeve(g, a, b, r, tip, tint)
    if (trim) {
      g.g.band(coat(trim), a, l * 0.44, l * 0.53, r * 1.021, 0, 0.004, 16, frame)
      g.g.band(coat(trim), a, l * 0.59, l * 0.606, r * 1.018, 0, 0, 16, frame)
    }
    for (const d of [0.79, 0.878])
      g.g.band(coat(rubber), a, l * d, l * d + 0.015, tip * 1.013, 0, 0.002, 16, frame)
  }
  const mid: V = [0, 0, 0]
  g.articulated(-2, () => {
    if (detail) {
      anorak(g, lacquer, jacket, task)
      for (const side of signed) {
        g.box(alloy, [side * 0.105, 1.22, -0.205], [0.057, 0.278, 0.091], 0.015)
        g.pipe(rubber, [side * 0.139, 1.421, -0.185], [side * 0.16, 1.017, -0.147], 0.02, 7)
        for (let j = 0; j < 5; j++)
          g.box(chrome, [side * 0.105, 1.272 + 0.012 * j, -0.251], [0.031, 0.006, 0.006])
      }
      g.pipe(rubber, [-0.145, 1.293, -0.226], [-0.174, 1.667, -0.221], 0.009, 6)
    } else {
      course(
        g,
        fabric,
        mid,
        [0.769, 0.172, 0.109, 0.066],
        [0.927, 0.209, 0.127, 0.067],
        [1.157, 0.157, 0.104, 0.045],
        [1.43, 0.238, 0.123, 0.066],
        [1.504, 0.197, 0.108, 0.052],
      )
      course(
        g,
        lacquer,
        mid,
        [0.982, 0.19 + jacket, 0.122, 0.055],
        [1.314, 0.227 + jacket, 0.15, 0.069],
        [1.43, 0.252 + jacket, 0.142, 0.058],
        [1.491, 0.173, 0.104, 0.048],
      )
      course(
        g,
        rubber,
        mid,
        [0.952, 0.208 + jacket, 0.139, 0.059],
        [1.036, 0.206 + jacket, 0.134, 0.058],
      )
    }
    g.box(fabric, [0, 1.262, -0.162], [0.272, 0.401, 0.118], zip)
    g.box(lacquer, [0, 1.324, -0.211], [0.143, 0.246, 0.047], zip)
    for (const s of signed) {
      const hip: V = [s * 0.106, 0.886, 0],
        knee: V = [s * (testing ? 0.123 : 0.16), 0.509, 0.052 + s * 0.043],
        ankle: V = [s * (testing ? 0.136 : 0.202), 0.137, s * 0.102 - 0.043]
      limb(hip, knee, 0.113, fabric, 0.082)
      limb(knee, ankle, 0.093, alloy, 0.067, chrome)
      g.box(rubber, add(knee, [0, 0, 0.058]), [0.136, 0.152, 0.089], zip)
      if (!detail) g.box(rubber, add(ankle, [0, -0.045, 0.052]), [0.159, 0.167, 0.267], zip)
      if (detail) {
        footwear(g, ankle, lacquer)
        g.pipe(chrome, add(knee, [0.061 * s, 0, 0.082]), add(knee, [0.072 * s, 0, 0.082]), 0.029, 12)
        g.g.loft(
          coat(alloy),
          [
            [0.077, 0.073, 0.081, 0.029],
            [0.091, 0.071, 0.079, 0.029],
            [0.114, 0.052, 0.062, 0.019, 0, 0.006],
            [0.119, 0.038, 0.054, 0.019, 0, 0.011],
          ],
          knee,
          [
            [0, 0, 1],
            [1, 0, 0],
            [0, 1, 0],
          ],
        )
        for (const d of [-1, 1]) {
          g.beam(
            rubber,
            add(knee, [-0.031, 0.033 * d, 0.121]),
            add(knee, [0.031, 0.033 * d, 0.121]),
            0.004,
            0.008,
          )
          g.pipe(
            chrome,
            add(knee, [0.042 * d, 0.021, 0.109]),
            add(knee, [0.042 * d, 0.021, 0.122]),
            0.007,
            8,
          )
        }
        g.box(lacquer, add(knee, [0.024 * s, 0.055, 0.119]), [0.022, 0.008, 0.007], 0.002)
        g.box(
          fabric,
          add(mul(add(hip, knee), 0.5), [s * 0.072, 0, 0.018]),
          [0.081, 0.141, 0.129],
          0.017,
        )
        g.box(lacquer, add(mul(add(hip, knee), 0.5), [s * 0.116, 0.031, 0.04]), [0.008, 0.039, 0.071])
      }
    }
  })
  for (const s of signed)
    g.articulated(signal && s > 0 ? -3.25 : -2, () => {
      const shoulder: V = [0.235 * s, 1.41, 0.013]
      const elbow: V =
        signal && s > 0
          ? [0.448, 1.534, 0.081]
          : testing
            ? [0.292 * s, 1.126, 0.144]
            : [0.291 * s, 1.149, -0.036]
      const hand: V =
        signal && s > 0
          ? [0.556, 1.76, 0.18]
          : testing
            ? [0.122 * s, 1.229, 0.321]
            : [0.274 * s, 0.927, 0.112]
      limb(shoulder, elbow, 0.094, lacquer, 0.073, chrome)
      limb(elbow, hand, 0.077, fabric, 0.057, lacquer)
      if (detail) {
        glove(g, hand, s, lacquer, testing || (signal && s > 0))
        g.box(chrome, add(shoulder, [0.091 * s, 0.006, 0.017]), [0.012, 0.047, 0.061], 0.004)
      } else g.box(rubber, hand, [0.106, 0.122, 0.133], zip)
      if (signal && s > 0) {
        g.pipe(alloy, add(hand, [0, -0.082, 0]), add(hand, [0, 0.139, 0]), 0.019, 7)
        g.pipe(0x0d2026, add(hand, [0, 0.071, 0]), add(hand, [0, 0.091, 0]), 0.028, detail ? 16 : 7)
      }
      if (testing && s > 0) {
        g.box(rubber, [0, 1.241, 0.339], [0.271, 0.203, 0.041], zip)
        g.box(0x69a0a4, [0, 1.241, 0.306], [0.224, 0.16, 0.008])
        if (detail)
          for (let i = 0; i < 6; i++)
            g.box(0xc1dbcb, [-0.036, 1.221 + i * 0.012, 0.299], [0.098, 0.005, 0.003])
      }
    })
  if (signal)
    g.articulated(-3.4, () => {
      g.pipe(0xff9c32, [0.556, 1.851, 0.18], [0.556, 1.983, 0.18], 0.023, detail ? 16 : 6)
    })
  if (detail) return helmet(g, lacquer, task)
  g.articulated(-2.5, () => {
    g.g.turn(
      coat(rubber),
      mid,
      [
        [1.44, 0.104],
        [1.515, 0.141],
        [1.647, 0.074],
      ],
      n,
      up,
    )
    g.g.turn(
      coat(task === 2 ? lacquer : 0xd5d4c4),
      mid,
      [
        [1.517, 0.071],
        [1.553, 0.117],
        [1.618, 0.151],
        [1.711, 0.154],
        [1.789, 0.126],
        [1.84, 0.081],
        [1.852, 0],
      ],
      n,
      up,
    )
  })
  g.articulated(-2.9, () => {
    g.g.turn(
      coat(0x182d39),
      [0, 0, 0.014],
      [
        [1.564, 0.117],
        [1.633, 0.164],
        [1.713, 0.164],
        [1.755, 0.143],
      ],
      5,
      [
        [0, 1, 0],
        [1, 0, 0],
        [0, 0, -1],
      ],
      -Math.PI * 0.832,
      -Math.PI * 0.168,
    )
  })
}
