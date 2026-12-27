import { formedTube, metal } from '../../../port/metalwork'
import { Z, Y, add, sub, along, unit, mul, type V } from '../../../vessel/geometry'
import { socketHead, strand, bezier, tau, coordinate } from '../../foundry/form.ts'
import { scuff, weep } from '../../foundry/wear.ts'
import { black, up, front, bright, sides, type Shop } from '../joinery.ts'
import { copper, tin, dry, presswork, numerals, cornerBolts } from '../bench.ts'
import { blue, warning, gunmetal } from './wheel.ts'

const tar = metal.cord(0x212020)
const aging = metal.enamel(0x644533)
const iron = metal.satin(0x464440)
const wrapped = metal.cord(0x876032)
const label = metal.ceramic(0xb1a180)
const oil = metal.grit(0x27221c)

// The high-frequency blower clears pooled water from the tread before a
// reading. Its flexible return has a corrugated jacket and two bands where
// the hose is pinched against the wet ledge.
function dryer(s: Shop) {
  const { g, fine } = s,
    n = fine ? 24 : 9
  const c: V = [0.288, 2.409, 1.083]
  const q = (x: number, y: number, z: number) => add(c, [x, y, z])
  g.beam(iron, q(0.059, 0.032, -0.137), q(0.528, -0.016, -0.138), 0.159, 0.133, 0.018)
  g.beam(tin, q(0.141, 0.071, -0.138), q(0.442, 0.338, -0.149), 0.053, 0.063, 0.009)
  g.turn(
    blue,
    c,
    [
      [-0.218, 0.088],
      [-0.181, 0.216],
      [-0.132, 0.253],
      [0.074, 0.258],
      [0.097, 0.213],
      [0.137, 0.213],
      [0.159, 0.179],
      [0.159, 0.112],
    ],
    n,
    front,
  )
  g.turn(
    black,
    c,
    [
      [0.097, 0.173],
      [0.152, 0.136],
      [0.153, 0],
    ],
    n,
    front,
  )
  g.band(aging, c, 0.137, 0.176, 0.193, 0.158, 0.006, n, front)
  const members = fine ? 12 : 5
  for (let j = 0; j < members; j++) {
    const t = (tau * j) / members
    const a = (r: number, k = 0) => q(r * Math.cos(t + k), r * Math.sin(t + k), 0.166)
    g.beam(j === 1 ? warning : iron, a(0.04), a(0.167, 0.509), 0.028, 0.049, 0.006)
  }
  g.turn(
    gunmetal,
    c,
    [
      [0.147, 0.068],
      [0.206, 0.074],
      [0.219, 0.048],
      [0.219, 0],
    ],
    n,
    front,
  )
  // The flattened air knife aims between the gauge dial and the fork.
  const b: V = [-0.192, 2.007, 1.079]
  const axis = along(c, b)
  g.loft(
    iron,
    [
      [0.112, 0.112, 0.164, 0.046],
      [0.327, 0.092, 0.136, 0.033],
      [0.532, 0.139, 0.064, 0.021],
      [0.643, 0.163, 0.044, 0.014],
    ],
    c,
    axis,
  )
  g.loft(
    black,
    [
      [0.613, 0.167, 0.049, 0.014],
      [0.661, 0.164, 0.048, 0.012],
    ],
    c,
    axis,
  )
  const head = q(0.031, 0.221, -0.026),
    tail = q(0.249, 0.952, -0.049)
  const path = bezier(head, q(0.038, 0.807, -0.308), q(-0.064, 0.664, 0.051), tail, fine ? 37 : 9)
  strand(g, tar, path, 0.069, fine ? 16 : 8)
  if (!fine) return
  for (let j = 2; j < path.length - 2; j += 2)
    g.band(
      j === 4 || j === 24 ? tin : iron,
      path[j],
      -0.007,
      0.007,
      0.076,
      0.061,
      0.002,
      12,
      along(path[j - 1], path[j + 1]),
    )
  for (const a of sides) {
    const p = q(0.141 * a, -0.028, 0.171)
    socketHead(g, p, Z, 0.018)
    const r = coordinate(c, axis, 0.516, 0.101 * a, 0.063)
    g.pipe(tin, r, q(0.179 * a, 0.044, 0.136), 0.012, 8)
  }
  g.turn(
    black,
    c,
    [
      [0.213, 0.029],
      [0.223, 0.029],
      [0.223, 0],
    ],
    6,
    front,
  )
  for (let k = 0; k < 4; k++) {
    const p = coordinate(c, axis, 0.544 + 0.017 * k, 0.009, 0.059)
    g.box(k === 0 ? warning : tin, p, [0.008, 0.171, 0.013], 0.003, axis)
  }
  // Hanging return lines, protected by a bolted guard over the elbows.
  const plate = q(0.391, -0.399, 0.269)
  presswork(s, aging, plate, front, 0.354, 0.257, 0.171, 0.039, 0.009, black)
  cornerBolts(s, add(plate, [0, 0, 0.0855]), front, 0.297, 0.189, 0.011)
  for (let j = 0; j < 3; j++) {
    const z = 0.063 + 0.037 * j
    strand(
      g,
      j === 2 ? copper : tar,
      bezier(
        q(0.412, -0.396, 0.249),
        q(0.181, -0.765, 0.121),
        q(-0.516 + 0.139 * j, -0.544, z),
        q(-0.117, -0.139, z),
        21,
      ),
      0.012,
      8,
    )
  }
  numerals(s, '088', add(plate, [0, 0.014, 0.0855]), 0.081, label)
  weep(g, add(plate, [-0.141, 0.089, 0.0855]), [0.006, -0.189, 0], Z, 0.03, 3, oil)
}

// Retracted de-icing wand. A double braid suspension and a long coiled
// umbilical keep the hot end well clear of the bore when the tire is turning.
function lance(s: Shop) {
  const { g, fine, m } = s,
    n = fine ? 18 : 8
  const c: V = [0.244, 3.237, 1.094]
  const q = (x: number, y: number, z: number) => add(c, [x, y, z])
  presswork(s, gunmetal, c, front, 0.651, 0.372, 0.514, 0.087, 0.019, black)
  presswork(s, m.inlay, q(0.009, -0.011, 0.237), front, 0.568, 0.305, 0.126, 0.064, 0.011, tin)
  presswork(s, m.glass, q(0.007, 0.021, 0.303), front, 0.387, 0.133, 0.039, 0.023, 0.005)
  g.turn(
    blue,
    c,
    [
      [-0.279, 0.016],
      [-0.279, 0.117],
      [-0.222, 0.137],
      [-0.066, 0.152],
    ],
    n,
    up,
  )
  const low = q(-0.018, -1.096, 0.023)
  g.pipe(tin, q(0, -0.217, 0), low, 0.021, n)
  const count = fine ? 164 : 39
  const pts = Array.from({ length: count + 1 }, (_, j) => {
    const t = j / count,
      a = tau * t * (fine ? 9 : 5)
    return q(-0.018 * t + 0.079 * Math.cos(a), -0.209 - 0.883 * t, 0.023 * t + 0.079 * Math.sin(a))
  })
  strand(g, wrapped, pts, 0.016, fine ? 9 : 5)
  g.band(black, low, -0.074, 0.051, 0.108, 0, 0.008, n, up)
  const nozzle = q(-0.443, -1.493, 0.018)
  const ax = along(low, nozzle)
  g.turn(
    blue,
    low,
    [
      [-0.078, 0.049],
      [0.039, 0.102],
      [0.186, 0.098],
      [0.218, 0.069],
      [0.271, 0.065],
      [0.271, 0.033],
    ],
    n,
    ax,
  )
  g.turn(
    bright,
    low,
    [
      [0.216, 0.036],
      [0.291, 0.042],
      [0.33, 0.026],
      [0.491, 0.027],
      [0.507, 0.049],
      [0.558, 0.038],
      [0.564, 0.023],
    ],
    n,
    ax,
  )
  g.turn(
    dry,
    low,
    [
      [0.541, 0.023],
      [0.554, 0.04],
      [0.556, 0.021],
      [0.556, 0],
    ],
    n,
    ax,
  )
  const grip = add(low, [0.078, -0.219, 0.011])
  g.beam(dry, add(low, [-0.057, -0.036, 0]), grip, 0.068, 0.079, 0.014)
  if (!fine) return
  numerals(s, '162', q(-0.014, 0.021, 0.3225), 0.086, m.signal)
  for (const d of sides) {
    formedTube(
      g,
      d === 1 ? copper : tin,
      [
        q(0.217, 0.042, d * 0.083),
        q(0.647, 0.042, d * 0.083),
        q(0.647, -0.302, d * 0.083),
        q(1.026, -0.302, d * 0.083),
      ],
      0.024,
      0.084,
      11,
    )
    const x = 0.121 * d
    g.pipe(tar, q(x, -0.147, -0.124), add(low, [x * 0.629, -0.069, -0.039]), 0.009, 8)
    g.beam(tin, q(x, -0.248, -0.013), q(x, -0.066, 0.194), 0.042, 0.053, 0.006)
    g.band(blue, q(0.646, -0.141, 0.083 * d), -0.037, 0.033, 0.039, 0.021, 0.004, n, up)
  }
  for (let j = 0; j < 5; j++) {
    const h = 0.065 + 0.023 * j
    g.band(j === 0 ? warning : iron, low, h, h + 0.013, 0.112, 0.091, 0.004, n, ax)
  }
  for (let j = 0; j < 4; j++) {
    const u = -0.168 + 0.069 * j
    g.box(j === 2 ? m.signal : marker, q(u, -0.084, 0.299), [0.042, 0.022, 0.012], 0.003)
  }
  formedTube(
    g,
    black,
    [
      add(low, [-0.076, -0.059, 0.026]),
      add(low, [-0.122, -0.127, 0.026]),
      add(low, [0.031, -0.184, 0.024]),
      grip,
    ],
    0.011,
    0.037,
    9,
  )
}
const marker = metal.enamel(0x6c402d)

// Reclaimed hand pump and a tin for the recovered oil. The floor keys
// engage the base of the jib instead of standing in the transfer aisle.
function pump(s: Shop) {
  const { g, fine } = s,
    n = fine ? 21 : 8
  const c: V = [0.424, 0, 1.828]
  const q = (x: number, y: number, z: number) => add(c, [x, y, z])
  presswork(s, iron, q(0, 0.152, -0.09), up, 0.714, 0.817, 0.114, 0.069, 0.012, black)
  const p = q(0.081, 0, 0.033)
  g.turn(
    aging,
    p,
    [
      [0.189, 0.191],
      [0.238, 0.213],
      [0.686, 0.212],
      [0.722, 0.199],
      [0.742, 0.173],
      [0.746, 0.073],
      [0.751, 0],
    ],
    n,
    up,
  )
  for (const h of [0.294, 0.663]) g.band(tin, p, h - 0.019, h + 0.021, 0.223, 0.196, 0.007, n, up)
  g.turn(
    dry,
    p,
    [
      [0.684, 0.114],
      [0.781, 0.123],
      [0.793, 0.079],
      [1.137, 0.074],
      [1.164, 0.05],
    ],
    n,
    up,
  )
  g.turn(
    bright,
    p,
    [
      [1.104, 0.039],
      [1.281, 0.027],
    ],
    n,
    up,
  )
  const a = q(0.172, 1.302, 0.037),
    b = q(-0.357, 1.119, 0.036)
  const t = unit(sub(a, b))
  g.pipe(iron, a, b, 0.017, 9)
  g.pipe(black, add(b, mul(t, -0.009)), add(b, mul(t, 0.163)), 0.029, n)
  g.pipe(iron, q(0.189, 0.706, 0.033), a, 0.017, 8)
  const pin = add(a, [0, 0, 0.018])
  g.band(warning, pin, -0.052, 0.021, 0.048, 0, 0.004, n, front)
  formedTube(
    g,
    copper,
    [add(p, [0, 1.053, 0]), q(-0.16, 1.053, 0.033), q(-0.16, 0.791, 0.033), q(-0.216, 0.791, 0.033)],
    0.024,
    0.039,
    n,
  )
  const catchCan = q(-0.206, 0, 0.071)
  g.turn(
    gunmetal,
    catchCan,
    [
      [0.202, 0.074],
      [0.231, 0.091],
      [0.416, 0.09],
      [0.429, 0.103],
      [0.436, 0.099],
      [0.436, 0.081],
      [0.348, 0.082],
      [0.347, 0],
    ],
    n,
    up,
  )
  g.turn(
    oil,
    catchCan,
    [
      [0.359, 0.067],
      [0.39, 0.085],
      [0.391, 0],
    ],
    n,
    up,
  )
  if (!fine) return
  for (const d of sides) {
    socketHead(g, q(0.282 * d, 0.209, 0.204), Y, 0.013)
    g.pipe(black, q(-0.206 + 0.084 * d, 0.417, 0.071), q(-0.206 + 0.041 * d, 0.481, 0.071), 0.006, 7)
  }
  g.pipe(tin, q(-0.254, 0.481, 0.071), q(-0.163, 0.481, 0.071), 0.007, 7)
  const face = add(p, [0, 0.546, 0.209])
  presswork(s, dry, face, front, 0.258, 0.143, 0.089, 0.016, 0.004)
  numerals(s, '070', add(face, [0, 0, 0.0445]), 0.068, label)
  for (let j = 0; j < 4; j++) {
    const x = 0.011 + j * 0.081
    scuff(g, q(x, 0.209, 0.158), q(x + 0.127, 0.209, 0.206), Y, 0.015, j, oil)
  }
  const hose = bezier(
    add(p, [0.037, 0.787, -0.073]),
    q(0.639, 0.461, -0.306),
    q(0.487, 1.728, -0.564),
    q(0.336, 1.909, -0.493),
    29,
  )
  strand(g, tar, hose, 0.022, 9)
  for (let k = 0; k < 5; k++) {
    const j = k * 5 + 3
    g.band(
      k === 0 ? aging : iron,
      hose[j],
      -0.023,
      0.021,
      0.028,
      0.019,
      0.003,
      12,
      along(hose[j - 1], hose[j + 1]),
    )
  }
}

export function processRig(s: Shop) {
  if (s.theme === 'alpine') dryer(s)
  else if (s.theme === 'ice') lance(s)
  else pump(s)
}
