import { type V, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { label, legend } from '../../port/legends'
import type { Stall } from './plans'
import { type Site, sides, warm, mint, bronze, paper, wood, rubber, green, nickel } from './site'

const leaf = metal.grit(0x92a657),
  sage = metal.grit(0x72915d),
  clay = metal.grit(0xc3623e)
const dyes = [clay, sage, paper, metal.enamel(0x627a98), metal.enamel(0xb48340)]

// Displays are real cavities with an open counter and a recessed back.
// Nothing projects in front of the frame into the walking strip.
function nursery(b: Site, x: number, y: number, w: number) {
  const { t, box } = b
  box(wood, x, y + 0.079, -0.863, w, 0.164, 0.74)
  for (let i = 0; i < 5; i++) {
    const a = x + (i - 2) * w * 0.183,
      z = i % 2 ? -0.743 : -0.924
    const h = y + 0.472 + (i % 3) * 0.057
    t.turn(
      i % 2 ? paper : clay,
      [a, y + 0.154, z],
      [
        [0, 0.161],
        [h - y - 0.257, 0.242],
        [h - y - 0.241, 0.273],
        [h - y - 0.153, 0.254],
        [h - y - 0.173, 0],
      ],
      7,
      [Y, Z, X],
    )
    for (let k = 0; k < 6; k++) {
      const f = i * 0.866 + k * 2.36,
        r = 0.112 + 0.047 * k
      const u = Math.cos(f),
        v = Math.sin(f),
        d = 0.139 - k * 0.006
      const height = 0.55 + (4 - k) * 0.118 + (i % 2) * 0.327
      const base: V = [a, h - 0.061, z],
        tip: V = [a + u * r, h + height, z + v * r]
      const point = (s: number): V => [
        a + u * r * 0.347 + d * v * s,
        h + height * 0.584,
        z + v * r * 0.347 - d * u * s,
      ]
      const mid: V = [a + u * r * 0.639, h + height * 0.584, z + v * r * 0.639]
      for (const s of sides) {
        const skin = k % 2 ? green : k % 3 ? leaf : sage
        t.face([base, point(s), mid], skin, [s * v, 0.15, 1])
        t.face([mid, point(s), tip], skin, [s * v, 0.18, 1])
      }
    }
  }
}

function books(b: Site, x: number, y: number, w: number) {
  const { box, plate, t, p } = b
  for (let i = 0; i < 3; i++) {
    const h = y + 0.07 + i * 0.619
    box(wood, x, h, -0.982, w, 0.104, 0.589)
    box(nickel, x, h + 0.017, -0.664, w + 0.045, 0.058, 0.067)
    for (let j = 0; j < 4; j++) {
      const a = x + w * (j - 1.5) * 0.239
      if ((i + j) % 3 === 2) {
        const q = a - w * 0.065
        box(dyes[(i + j) % 5], q, h + 0.275, -0.834, 0.359, 0.463, 0.158)
        plate(paper, q, h + 0.317, -0.746, 0.221, 0.064)
        plate(p.frame, q, h + 0.163, -0.743, 0.216, 0.101)
        continue
      }
      for (let k = 0; k < 4; k++) {
        const q = a + w * (k - 1.5) * 0.052
        const scale = 0.323 + 0.052 * ((i + j + k) % 4)
        box(dyes[(i + j + k) % 5], q, h + 0.05 + scale * 0.5, -0.876, w * 0.048, scale, 0.336)
        plate(paper, q, h + 0.167, -0.694, w * 0.032, 0.052)
      }
    }
  }
  for (const d of sides)
    t.beam(p.frame, [x + d * w * 0.502, y, -1.16], [x + d * w * 0.502, y + 1.943, -1.16], 0.113, 0.512)
}

function cutlery(b: Site, x: number, y: number, w: number, cafe: boolean) {
  const { t, p, box } = b
  const inset = cafe ? 0.321 : 0.148
  box(cafe ? wood : nickel, x, y + 0.126, -0.784, w, 0.244, 0.725)
  for (let i = 0; i < 3; i++) {
    const a = x + w * (i - 1) * 0.311
    // Glazed cups and footed bowls on a service rail.
    const radius = cafe ? 0.137 : 0.213
    t.turn(
      i === 1 ? clay : paper,
      [a, y + 0.244, -0.713],
      [
        [0, 0.064],
        [0.032, 0.064],
        [0.047, radius * 0.61],
        [inset * 0.722, radius * 0.946],
        [inset, radius],
        [inset, radius - 0.032],
        [0.068, 0.049],
        [0.062, 0],
      ],
      7,
      [Y, Z, X],
    )
    t.pipe(bronze, [a, 3.425, -0.983], [a, 2.806, -0.983], 0.038, 6)
    t.turn(
      cafe ? b.ink : bronze,
      [a, 2.81, -0.983],
      [
        [-0.226, 0.296],
        [-0.093, 0.283],
        [0, 0.132],
        [0.037, 0],
      ],
      8,
      [Y, Z, X],
    )
    t.turn(
      warm,
      [a, 2.589, -0.983],
      [
        [0, 0],
        [0, 0.295],
      ],
      8,
      [Y, Z, X],
    )
  }
  if (!cafe) {
    box(p.frame, x, 2.033, -1.549, w * 0.677, 0.642, 0.595)
    box(bronze, x, 2.294, -1.221, w * 0.741, 0.108, 0.174)
    box(warm, x, 1.873, -1.232, w * 0.593, 0.067, 0.077)
  }
}

function textile(b: Site, x: number, w: number) {
  const { t, p, box } = b
  const rail = 2.863
  t.pipe(nickel, [x - w * 0.5, rail, -0.884], [x + w * 0.5, rail, -0.884], 0.049, 6)
  for (const s of sides) {
    const a = x + s * w * 0.461
    t.beam(p.frame, [a, rail, -0.87], [a, rail, -1.69], 0.127)
  }
  for (let i = 0; i < 5; i++) {
    const a = x + w * (i - 2) * 0.179
    const q = i % 2 ? 0.816 : 1
    for (const s of sides)
      t.beam(bronze, [a, rail + 0.01, -0.869], [a + s * 0.283, rail - 0.257, -0.863], 0.036)
    t.loft(
      dyes[i],
      [
        [1.145 + q * 0.117, 0.139, 0.294, 0.067],
        [2.207, 0.135, 0.191, 0.042],
        [2.594, 0.162, 0.321, 0.078],
        [2.689, 0.136, 0.126, 0.04],
      ],
      [a, 0, -0.858],
      [Y, Z, X],
    )
    box(paper, a, 2.281, -0.695, 0.063, 0.168, 0.021)
    box(p.frame, a, 1.766, -0.718, 0.421, 0.087, 0.057)
  }
}

function repair(b: Site, x: number, y: number, w: number, parts: boolean) {
  const { t, box, p, plate } = b
  const h = y + 1.042
  box(p.rib, x, h, -1.557, w, 0.439, 0.422)
  if (parts) {
    for (let j = 0; j < 3; j++) {
      const a = x + w * (j - 1) * 0.309,
        r = j === 1 ? 0.582 : 0.428
      t.turn(
        j === 1 ? bronze : nickel,
        [a, h, -1.349],
        [
          [0, r],
          [0.284, r],
          [0.347, r * 0.841],
          [0.347, r * 0.561],
          [0.284, r * 0.457],
          [0.074, r * 0.457],
        ],
        10,
        [Z, X, Y],
      )
      t.turn(
        p.dark,
        [a, h, -1.349],
        [
          [0.087, r * 0.456],
          [0.087, 0],
        ],
        10,
        [Z, X, Y],
      )
      t.pipe(p.trim, [a, h, -1.302], [a, h, -0.928], r * 0.181, 7)
    }
  } else {
    for (let j = 0; j < 8; j++) {
      const a = x + (j - 3.5) * 0.112 * w
      t.pipe(nickel, [a, h + 0.271, -1.267], [a, h - 0.641, -1.267], 0.069, 6)
      box(j % 3 ? b.ink : p.trim, a, h - 0.552, -1.27, 0.175, 0.416, 0.147)
      box(p.rib, a, h + 0.217, -1.256, 0.288, 0.118, 0.157)
    }
  }
  box(p.frame, x, y + 0.169, -0.821, w, 0.331, 0.673)
  for (let j = 0; j < 3; j++) {
    const a = x + (j - 1) * 0.308 * w
    plate(p.rib, a, y + 0.145, -0.471, w * 0.263, 0.201)
    box(nickel, a, y + 0.196, -0.452, w * 0.128, 0.063, 0.081)
  }
}

function wicket(b: Site, x: number, y: number, w: number, trade: Stall) {
  const { t, p, box, plate } = b
  const clinic = trade === 'clinic'
  box(p.frame, x, y + 0.083, -0.701, w, 0.182, 0.852)
  for (const s of sides) {
    const q = x + s * w * 0.312
    box(p.rib, q, y + 0.293, -0.64, 0.592, 0.319, 0.375)
    plate(p.glass, q, y + 0.328, -0.441, 0.519, 0.219)
    plate(b.light, q, y + 0.339, -0.424, 0.272, 0.045)
    box(nickel, q, 2.108, -0.72, 0.062, 2.623, 0.064)
  }
  box(clinic ? b.ink : p.dark, x, 2.258, -1.462, w * 0.491, 0.944, 0.639)
  if (clinic) {
    let a = x - 1.182,
      last = 2.212
    for (const [dx, on] of [
      [-0.549, 0],
      [-0.314, 0.287],
      [-0.082, -0.289],
      [0.181, 0.317],
      [0.364, 0],
      [1.182, 0],
    ]) {
      t.face(
        [
          [a, last - 0.041, -1.122],
          [a, last + 0.041, -1.122],
          [x + dx, 2.253 + on, -1.122],
          [x + dx, 2.171 + on, -1.122],
        ],
        mint,
        Z,
      )
      a = x + dx
      last = 2.212 + on
    }
  } else {
    legend(
      t,
      trade === 'ticket' ? label.identity : label.return,
      [x, 2.259, -1.124],
      Math.min(2.63, w * 0.429),
      0.531,
      0.349,
    )
    for (const a of sides) box(warm, x + a * w * 0.217, 2.261, -1.142, 0.071, 0.495, 0.069)
  }
}

export function display(b: Site, trade: Stall, x: number, w: number, y: number) {
  const width = Math.min(6.81, w - 0.574)
  if (trade === 'garden') nursery(b, x, y, width)
  else if (trade === 'tailor') textile(b, x, width)
  else if (trade === 'reader') books(b, x, y, width)
  else if (trade === 'kitchen' || trade === 'cafe') cutlery(b, x, y, width, trade === 'cafe')
  else if (trade === 'repair' || trade === 'parts') repair(b, x, y, width, trade === 'parts')
  else wicket(b, x, y, width, trade)
  b.box(rubber, x, y - 0.09, -0.556, w - 0.213, 0.168, 1.267)
}
