import { metal, formedTube } from '../../../port/metalwork'
import { Z, add, type V } from '../../../vessel/geometry'
import { tau, shade, bezier, strand } from '../../foundry/form.ts'
import { scuff, weep } from '../../foundry/wear.ts'
import { up, front, bright, black, sides, type Shop } from '../joinery.ts'
import { presswork, cornerBolts, orderPad, pull, milk, tin, copper, dry, numerals } from '../bench.ts'
import { warning, gunmetal, blue } from './wheel.ts'

const cloth = metal.grit(0x655644)
const salt = metal.ceramic(0xaab5b1)
const tag = metal.grit(0x9c8b6f)
const gasket = metal.elastic(0x2c2621)

// Exploded bearing plus its actual race and split retaining ring. Indexed
// rollers are individually visible down the bore of the service sample.
function bearing(s: Shop, at: V, r: number, split = false) {
  const { g, fine } = s,
    n = fine ? 24 : 10
  const h = r * 0.383
  g.band(gunmetal, at, 0, h, r, 0.768 * r, r * 0.041, n, up)
  g.band(tin, at, 0, h, r * 0.632, 0.454 * r, r * 0.038, n, up)
  g.band(copper, at, h * 0.11, h * 0.43, r * 0.817, r * 0.572, r * 0.016, n, up)
  if (fine) {
    for (let i = 0; i < 14; i++) {
      const a = (tau * i) / 14
      const p = add(at, [r * 0.711 * Math.cos(a), h * 0.552, r * 0.711 * Math.sin(a)])
      const u = r * 0.106
      g.turn(
        bright,
        p,
        [
          [-u, 0],
          [-0.71 * u, 0.68 * u],
          [0, u],
          [0.71 * u, 0.68 * u],
          [u, 0],
        ],
        9,
        up,
      )
    }
    if (split)
      g.turn(
        black,
        at,
        [
          [h * 0.964, r * 0.766],
          [h * 0.966, r * 0.91],
          [h * 1.111, r * 0.91],
          [h * 1.111, r * 0.756],
        ],
        20,
        up,
        0.44,
        tau - 0.097,
      )
  }
}

function parts(s: Shop) {
  const { g, fine, m, theme } = s
  const top = 1.099
  orderPad(s, 3.077, top, 0.995)
  presswork(s, black, [1.936, top + 0.014, 1.001], up, 1.011, 0.781, 0.031, 0.031, 0.006)
  presswork(s, cloth, [1.937, top + 0.028, 1.001], up, 0.954, 0.743, 0.018, 0.025, 0.004)
  const base = top + 0.035
  if (theme === 'alpine') {
    bearing(s, [1.726, base, 1.002], 0.205, true)
    bearing(s, [2.137, base, 0.974], 0.137)
    bearing(s, [2.179, base, 1.233], 0.081)
  } else if (theme === 'ice') {
    // Warm test block for thawing a seized bearing.
    presswork(s, blue, [1.751, base + 0.073, 0.998], up, 0.421, 0.594, 0.149, 0.041, 0.01, tin)
    bearing(s, [1.751, base + 0.147, 1.028], 0.189, true)
    const cells = [0.872, 1.05, 1.228]
    for (const z of cells) {
      const c: V = [2.183, base, z]
      g.turn(
        salt,
        c,
        [
          [0, 0.061],
          [0.214, 0.064],
          [0.242, 0.048],
          [0.251, 0],
        ],
        fine ? 14 : 7,
        up,
      )
      g.band(m.frame, c, 0.117, 0.17, 0.067, 0.059, 0.004, fine ? 14 : 7, up)
    }
    if (fine)
      for (let j = 0; j < 5; j++)
        g.box(
          j === 3 ? m.glow : gunmetal,
          [1.63 + 0.064 * j, base + 0.078, 1.294],
          [0.05, 0.017, 0.009],
          0.002,
        )
  } else {
    bearing(s, [2.176, base, 1.136], 0.133)
    const p: V = [1.747, base, 0.973]
    g.turn(
      tin,
      p,
      [
        [0, 0.171],
        [0.061, 0.174],
        [0.077, 0.119],
        [0.094, 0.061],
        [0.239, 0.061],
        [0.256, 0.048],
        [0.256, 0],
      ],
      fine ? 18 : 8,
      up,
    )
    for (let i = 0; i < (fine ? 13 : 6); i++) {
      const h = 0.095 + i * (fine ? 0.01 : 0.021)
      g.band(i % 4 ? blue : dry, p, h, h + 0.005, 0.074, 0.057, 0.001, fine ? 16 : 7, up)
    }
    g.band(black, p, 0.018, 0.033, 0.179, 0.166, 0.004, fine ? 21 : 9, up)
  }
  if (!fine) return
  // Oil-stained docket and a short scriber on a coil from the terminal.
  const c: V = [2.691, top + 0.003, 1.095]
  g.box(tag, c, [0.247, 0.008, 0.334], 0.002)
  for (let i = 0; i < 11; i++) {
    const w = 0.107 + 0.084 * Math.cos(i * 5.243) ** 2
    g.box(i % 3 === 0 ? black : gunmetal, add(c, [w * 0.5 - 0.098, 0.004, -0.111 + 0.021 * i]), [
      w,
      0.002,
      0.005,
    ])
  }
  for (let j = 0; j < 18; j++)
    g.box(j % 2 ? black : m.frame, add(c, [-0.086 + 0.009 * j, 0.004, 0.133]), [
      0.003 + 0.002 * Math.sin(j * 3.148) ** 2,
      0.002,
      0.026,
    ])
  g.pipe(tin, [2.827, top + 0.009, 1.17], [2.813, top + 0.011, 0.967], 0.01, 9)
  strand(
    g,
    dry,
    bezier(
      [2.818, top + 0.012, 0.968],
      [2.973, top + 0.092, 0.856],
      [3.241, top + 0.039, 0.848],
      [3.081, top + 0.033, 0.958],
      18,
    ),
    0.005,
    7,
  )
  for (let j = 0; j < 8; j++) {
    const u = 1.683 + j * 0.048
    g.turn(
      gunmetal,
      [u, base, 0.747],
      [
        [0, 0.013],
        [0.014, 0.015],
        [0.026, 0.007],
        [0.061, 0.006],
        [0.061, 0],
      ],
      6,
      up,
      0,
      tau,
      true,
    )
  }
}

function hatch(s: Shop) {
  const { g, m, fine, theme } = s
  const x = 2.235
  if (theme === 'alpine') {
    g.loft(
      gunmetal,
      [
        [0.091, 1.061, 0.371, 0.047],
        [0.22, 1.061, 0.393, 0.044],
        [0.364, 0.981, 0.334, 0.02],
        [0.922, 0.982, 0.338, 0.041],
        [1.052, 1.123, 0.419, 0.038],
      ],
      [x, 0, 0.847],
      up,
    )
    presswork(s, dry, [x, 0.602, 1.168], front, 1.696, 0.664, 0.102, 0.051, 0.007, tin)
    presswork(s, blue, [x, 0.604, 1.223], front, 1.547, 0.561, 0.051, 0.032, 0.007)
    if (fine) {
      for (let i = 0; i < 3; i++) {
        const q = x - 0.482 + i * 0.482
        g.box(black, [q, 0.621, 1.248], [0.416, 0.433, 0.028], 0.008)
        for (let j = 0; j < 8; j++)
          g.box(tin, [q, 0.462 + 0.045 * j, 1.261], [0.366, 0.019, 0.018], 0.004)
      }
      cornerBolts(s, [x, 0.604, 1.2485], front, 1.464, 0.48, 0.012)
      for (const y of [0.521, 0.712])
        formedTube(
          g,
          tin,
          [
            [x - 0.953, y, 1.108],
            [x - 0.953, y, 1.331],
            [x + 0.952, y, 1.331],
            [x + 0.952, y, 1.103],
          ],
          0.023,
          0.077,
          10,
        )
    }
  } else if (theme === 'ice') {
    presswork(s, blue, [x, 0.554, 0.838], up, 2.164, 0.886, 0.922, 0.124, 0.031)
    for (const a of sides) {
      const p: V = [x + 0.549 * a, 0.599, 1.267]
      presswork(s, m.panel, p, front, 1.053, 0.819, 0.227, 0.142, 0.024, m.trim)
      presswork(s, black, add(p, [0, 0.043, 0.111]), front, 0.761, 0.549, 0.061, 0.079, 0.009)
      presswork(
        s,
        m.glass,
        add(p, [0, 0.043, 0.136]),
        front,
        0.691,
        0.461,
        0.042,
        0.048,
        0.006,
        m.inlay,
      )
      if (fine) {
        pull(s, add(p, [0, -0.298, 0.106]), 0.474, 0.016, 0.061)
        g.box(m.glow, add(p, [0, 0.173, 0.147]), [0.61, 0.017, 0.034], 0.004)
        for (let i = 0; i < 11; i++)
          g.box(m.trim, add(p, [-0.293 + 0.059 * i, -0.021, 0.158]), [0.021, 0.174, 0.013], 0.005)
      }
    }
  } else {
    // An old tyre press carries a replacement counter, with the original
    // arms sawn short and the dead conveyor exposed in the open base.
    for (const a of sides) {
      const p: V = [x + 0.816 * a, 0, 0.924]
      g.turn(
        gunmetal,
        p,
        [
          [0.086, 0.211],
          [0.17, 0.238],
          [0.204, 0.167],
          [0.368, 0.107],
          [0.39, 0.126],
          [0.682, 0.126],
          [0.767, 0.186],
          [0.924, 0.188],
          [0.981, 0.211],
        ],
        fine ? 18 : 9,
        up,
      )
      for (let i = 0; i < 4; i++)
        g.band(
          i === 1 ? warning : black,
          p,
          0.393 + i * 0.064,
          0.429 + i * 0.064,
          0.144,
          0.113,
          0.004,
          13,
          up,
        )
    }
    g.box(black, [x, 0.271, 0.894], [1.738, 0.139, 0.557], 0.024)
    g.box(blue, [x, 0.93, 0.889], [2.157, 0.213, 0.753], 0.037)
    for (let i = 0; i < 4; i++) {
      const p: V = [x, 0.332 + 0.124 * i, 0.923]
      g.band(i === 2 ? dry : gasket, p, 0, 0.124, 0.386, 0.244, 0.021, fine ? 19 : 10, up)
      if (fine) g.band(tin, p, 0.007, 0.027, 0.393, 0.378, 0.005, 18, up)
    }
  }
  const edge = theme === 'badlands' ? metal.grit(0x866546) : theme === 'ice' ? salt : gunmetal
  presswork(s, tin, [x, 0.993, 0.921], up, 2.249, 0.986, 0.092, 0.082, 0.019)
  presswork(s, edge, [x, 1.061, 0.929], up, 2.333, 1.053, 0.076, 0.109, 0)
  if (fine) {
    for (const k of sides) {
      const v = x + k * 0.986
      scuff(g, [v - 0.101, 1.078, 1.4555], [v + 0.041, 1.067, 1.4555], Z, 0.009, 83 + k)
      g.box(dry, [v, 0.996, 1.412], [0.141, 0.044, 0.019], 0.003)
    }
  }
}

function backStock(s: Shop) {
  const { g, m, fine, theme } = s,
    n = fine ? 20 : 8
  // Service stock is seen through the transactions opening, 1 m behind the
  // counter. The archive and charging cabinet share a structural rack.
  for (let i = 0; i < 3; i++) {
    const x = 1.473 + i * 0.796
    const jacket = theme === 'ice' ? m.panel : theme === 'badlands' ? gunmetal : blue
    presswork(s, m.frame, [x, 1.514, -2.079], front, 0.789, 2.841, 0.631, 0.054, 0.016, tin)
    if (theme === 'badlands' && i !== 0) {
      for (let j = 0; j < 4; j++) {
        const p: V = [x, 0.539 + 0.627 * j, -1.739]
        g.pipe(black, add(p, [0, 0, -0.088]), add(p, [0, 0, 0.173]), 0.031, n)
        g.band(j % 3 ? jacket : m.trim, p, -0.041, 0.14, 0.194 + 0.033 * i, 0.024, 0.032, n, front)
        g.band(warning, p, 0.127, 0.148, 0.213, 0.178, 0.004, n, front)
      }
    } else {
      const rack = i === 0 ? 2 : 3
      for (let j = 0; j < rack; j++) {
        const height = 2.626 / rack
        const p: V = [x, 0.213 + height * (j + 0.5), -1.747]
        presswork(
          s,
          shade(jacket, 0.867 + 0.076 * Math.cos(i * 4.773 + j)),
          p,
          front,
          0.734,
          height - 0.012,
          0.083,
          0.046,
          0.008,
        )
        if (fine) {
          g.box(dry, add(p, [0, height * 0.143, 0.04]), [0.561, 0.246, 0.026], 0.009)
          for (let k = 0; k < 4; k++)
            g.box(
              tin,
              add(p, [0, height * 0.143 - 0.079 + k * 0.053, 0.049]),
              [0.471, 0.024, 0.019],
              0.004,
            )
          pull(s, add(p, [0, -height * 0.251, 0.04]), 0.321, 0.012, 0.063)
          g.box(milk, add(p, [-0.197, height * 0.363, 0.04]), [0.233, 0.061, 0.013], 0.003)
          numerals(s, String(i * 10 + j + 31), add(p, [-0.197, height * 0.363, 0.0465]), 0.031, dry)
          weep(g, add(p, [0.29, 0.176, 0.0415]), [0.003, -0.254, 0], Z, 0.012, i * 4 + j, cloth)
        } else g.box(tin, add(p, [0, -0.13, 0.041]), [0.313, 0.033, 0.028])
      }
    }
  }
}

export function sales(s: Shop) {
  hatch(s)
  parts(s)
  backStock(s)
}
