import { metal, formedTube } from '../../../port/metalwork'
import { X, Z, add, mul, sub, unit, type V, type Axes } from '../../../vessel/geometry'
import { bezier, strand, shade, tau, socketHead } from '../../foundry/form.ts'
import { scuff, weep } from '../../foundry/wear.ts'
import { black, up, sides, front, type Shop } from '../joinery.ts'
import { tin, copper, dry, presswork, rivet, numerals, cornerBolts, side } from '../bench.ts'
import { word } from '../signs.ts'
import { blade } from './botany.ts'

const rib = metal.satin(0x4b504e),
  lime = metal.grit(0x686458)
const algae = metal.grit(0x445332),
  bark = metal.grit(0x524237)
const lead = metal.enamel(0x304642)
const soot = metal.grit(0x35312c)

function house(s: Shop) {
  const { g, m, fine } = s
  // Reclaimed atmospheric sampler. The two pitches share a ridge but use
  // different glazing bays. Runoff on the steeper side supplies the reservoir.
  const ridge: V = [0.417, 3.927, -0.373]
  presswork(s, rib, ridge, up, 0.269, 3.411, 0.266, 0.059, 0.012, copper)
  for (const a of sides) {
    const edge: V = [a * 2.744, a < 0 ? 3.131 : 2.689, -0.373]
    const span = sub(edge, ridge)
    const axis = unit(span)
    const upSlope: V = [-axis[1] * a, axis[0] * a, 0]
    const along: Axes = [axis, upSlope, mul(Z, a)]
    const width = Math.hypot(...span)
    const n = a === -1 ? 6 : 5,
      step = 3.33 / n
    for (let j = 0; j < n; j++) {
      const p = add(add(ridge, mul(axis, 0.089)), [0, 0, (j - (n - 1) / 2) * step])
      const center = add(p, mul(axis, 0.5 * (width - 0.089)))
      const glass = j === 1 && a < 0 ? metal.glass(0x403f38) : m.glass
      g.box(glass, center, [width - 0.089, 0.067, step - 0.022], 0.011, along)
      g.box(rib, add(center, [0, 0, -step * 0.5]), [width - 0.072, 0.134, 0.059], 0.011, along)
      if (fine) {
        for (const d of sides) {
          const u = add(add(center, mul(upSlope, 0.037)), [0, 0, d * (step * 0.5 - 0.039)])
          g.box(d === 1 ? tin : lead, u, [width - 0.131, 0.018, 0.026], 0.005, along)
        }
        for (let k = 0; k < 3; k++) {
          const q = add(add(p, mul(span, 0.218 + 0.279 * k)), mul(upSlope, 0.034))
          g.box(lead, q, [0.027, 0.032, step - 0.064], 0.005, along)
        }
      }
    }
    for (const d of sides) {
      const z = -0.373 + d * 1.648
      const p: V = [ridge[0] + a * 0.082, ridge[1] - 0.027, z],
        q: V = [edge[0], edge[1] - 0.027, z]
      g.beam(lead, p, q, 0.187, 0.132, 0.022)
      g.beam(tin, add(p, [0, -0.314, 0]), add(q, [0, -0.214, 0]), 0.073, 0.063, 0.009)
      for (let j = 0; j < 5; j++) {
        const u = (j + 0.5) / 5,
          v = j / 5
        g.beam(
          rib,
          add(add(p, mul(sub(q, p), u)), [0, -0.039, 0]),
          add(add(p, mul(sub(q, p), v)), [0, -0.287, 0]),
          0.031,
          0.044,
          0.004,
        )
      }
    }
    presswork(s, dry, add(edge, [0, -0.046, 0.005]), up, 0.191, 3.41, 0.239, 0.056, 0.011, tin)
    const x = edge[0]
    g.loft(
      lime,
      [
        [0.072, 0.151, 1.611, 0.074],
        [0.451, 0.157, 1.576, 0.06],
        [0.911, 0.126, 1.439, 0.041],
        [1.156, 0.109, 1.333, 0.027],
      ],
      [a * 2.692, 0, -0.297],
      up,
    )
    g.box(m.frame, [x, 1.046, -0.315], [0.153, 0.164, 2.9], 0.019)
    const h = edge[1] - 1.147
    for (let j = 0; j < 4; j++) {
      const z = -1.541 + 0.786 * j
      const center: V = [2.692 * a, 1.056 + h * 0.5, z]
      g.box(m.glass, center, [0.106, h, 0.76], 0.011)
      g.box(rib, add(center, [0.019 * a, 0.011, -0.396]), [0.138, h + 0.102, 0.076], 0.009)
      if (fine) {
        for (const k of sides) {
          const p = add(center, [0.054 * k, 0, 0.348])
          g.box(tin, p, [0.019, h - 0.023, 0.019], 0.003)
        }
        const v: V = [2.745 * a, center[1] + h * 0.397, z - 0.236]
        weep(g, v, [0, -0.427, 0.009], mul(X, a), 0.044, j + 7, soot)
      }
    }
    // Raked rain channel with a closed base and axle plate.
    const y = edge[1]
    g.loft(
      lead,
      [
        [0.087, 0.166, 0.229, 0.044],
        [0.391, 0.136, 0.212, 0.051],
        [1.938, 0.094, 0.156, 0.029],
        [y - 0.211, 0.104, 0.231, 0.033],
        [y, 0.151, 0.278, 0.041],
      ],
      [a * 2.713, 0, 1.211],
      up,
    )
    g.pipe(copper, [a * 2.664, 0.151, 1.433], [a * 2.664, y + 0.014, 1.433], 0.071, fine ? 16 : 8)
    for (let j = 0; j < 4; j++) {
      const h = 0.361 + (j * (y - 0.611)) / 3
      g.band(rib, [a * 2.664, h, 1.433], -0.033, 0.031, 0.086, 0.062, 0.006, fine ? 14 : 7, up)
      g.box(rib, [a * 2.698, h, 1.331], [0.104, 0.058, 0.213], 0.006)
    }
  }
  // The sampler apron keeps the dense electrical service accessible.
  g.loft(
    rib,
    [
      [-2.747, 0.114, 0.117, 0.019, 3.028, 0],
      [0.337, 0.503, 0.113, 0.034, 3.307, 0],
      [2.676, 0.163, 0.083, 0.033, 2.771, 0],
    ],
    [0, 0, -1.922],
  )
  g.beam(rib, [-2.763, 2.951, -1.979], [2.708, 2.741, -1.966], 0.117, 0.107, 0.012)
}

function pass(s: Shop) {
  const { g, m, w, fine } = s
  const left = -0.671,
    right = 2.752
  // Cantilevered shade across the work surface. The glazing at the
  // entrance hinges from the inner steel flange of the reservoir side.
  g.loft(
    rib,
    [
      [0.211, 1.67, 0.098, 0.021, 1.021, 2.774],
      [1.211, 1.652, 0.117, 0.027, 1.021, 2.627],
      [1.616, 1.578, 0.092, 0.021, 1.021, 2.492],
    ],
    [0, 0, 0],
    front,
  )
  g.beam(black, [left, 2.743, 0.353], [left, 3.661, 0.357], 0.064, 0.089, 0.007)
  g.beam(rib, [right - 0.033, 2.207, 0.524], [right - 0.221, 2.566, 1.593], 0.097, 0.073, 0.011)
  for (let i = 0; i < (fine ? 11 : 5); i++) {
    const x = left + 0.169 + i * (fine ? 0.309 : 0.764)
    g.beam(i === 3 ? copper : lead, [x, 2.851, 0.339], [x, 2.546, 1.623], 0.077, 0.106, 0.009)
  }
  presswork(s, black, [0.699, 2.412, 1.278], up, 2.043, 0.299, 0.231, 0.037, 0.009, tin)
  presswork(s, m.glow, [0.699, 2.296, 1.278], up, 1.898, 0.169, 0.035, 0.047, 0.006)
  w.lamp([0.699, 2.244, 1.278], 0xdcc798, 1.027, -0.973)
  const sign: V = [-2.549, 1.919, 1.561]
  presswork(s, ink, sign, front, 0.371, 1.864, 0.094, 0.039, 0.011, rib)
  presswork(s, shade(lime, 1.073), add(sign, [0, 0, 0.057]), front, 0.316, 1.777, 0.037, 0.021, 0.006)
  for (let i = 0; i < 4; i++)
    word(w, 'MOTE'[i], add(sign, [0, 0.617 - i * 0.393, 0.0755]), 0.267, i === 3 ? paper : m.glow, fine)
  for (const a of sides) {
    const h = 1.916 + 0.721 * a
    g.box(black, [-2.593, h, 1.472], [0.291, 0.089, 0.161], 0.011)
    if (fine) for (const d of sides) rivet(s, [-2.549 + d * 0.139, h, 1.637], front, 0.011)
  }
  if (!fine) return
  const terminal: V = [1.971, 2.505, 1.639]
  presswork(s, ink, terminal, front, 0.549, 0.271, 0.137, 0.031, 0.009, tin)
  presswork(s, m.glass, add(terminal, [0, 0, 0.071]), front, 0.454, 0.19, 0.03, 0.027, 0.007)
  numerals(s, '021', add(terminal, [0, 0.011, 0.086]), 0.107, m.glow)
  scuff(g, [1.766, 2.62, 1.7075], [2.036, 2.624, 1.7075], Z, 0.007, 7)
  formedTube(
    g,
    copper,
    [
      [-0.392, 2.501, 1.559],
      [-0.392, 2.501, 1.728],
      [1.593, 2.501, 1.728],
      [1.593, 2.501, 1.554],
    ],
    0.023,
    0.063,
    11,
  )
}
const ink = metal.carbon(0x1e2826),
  paper = metal.grit(0x92885e)

function climber(s: Shop) {
  const { g, fine } = s
  const basket: V = [-0.586, 2.095, 0.326]
  g.turn(
    copper,
    basket,
    [
      [0, 0],
      [0.034, 0.081],
      [0.121, 0.169],
      [0.177, 0.162],
      [0.184, 0.141],
      [0.164, 0.126],
    ],
    fine ? 22 : 8,
    up,
  )
  g.turn(
    bark,
    basket,
    [
      [0.151, 0.116],
      [0.161, 0.137],
      [0.167, 0],
    ],
    fine ? 20 : 8,
    up,
  )
  for (let i = 0; i < 3; i++) {
    const t = (tau * i) / 3
    const anchor = add(basket, [0.131 * Math.sin(t), 0.128, 0.131 * Math.cos(t)])
    g.pipe(black, anchor, add(basket, [-0.023, 0.623, 0.018]), 0.009, fine ? 8 : 6)
  }
  // Drain-side cuttings trail over the rail. Their leaves use the same
  // sealed blade as the propagated crop but have different aspect ratios.
  const count = fine ? 4 : 2
  for (let k = 0; k < count; k++) {
    const a = (k * tau) / count + 0.08
    const q = (r: number, h: number): V => add(basket, [r * Math.cos(a), h, r * Math.sin(a)])
    const pts = bezier(
      q(0.06, 0.139),
      q(0.219, 0.579),
      q(0.346, -0.301),
      q(0.244, -0.408 + 0.071 * k),
      fine ? 21 : 9,
    )
    strand(g, bark, pts, 0.005, fine ? 7 : 6)
    for (let j = 0; j < (fine ? 5 : 3); j++) {
      const idx = Math.floor(((j + 1) * (pts.length - 1)) / (fine ? 6 : 4))
      blade(
        s,
        pts[idx],
        a + (j % 2 ? 1 : -1) * 0.77,
        0.103 + 0.044 * Math.cos(1.71 * j + k) ** 2,
        j === 0 ? 0.074 : -0.108,
        0.029 + 0.019 * Math.cos(k * 2.13 + j) ** 2,
        0.69,
        0.92 + idx,
        shade(algae, 0.856 + 0.14 * j),
      )
    }
  }
}

function pressurePanel(s: Shop) {
  const { g, fine, m } = s
  // The ridge register vents above the apron. Its lower flange bears on
  // the pendant shaft, which is braced back to the reclaimed roof rib.
  g.loft(
    ink,
    [
      [-2.596, 0.086, 0.121, 0.027, 3.084, 0],
      [0.342, 0.382, 0.131, 0.034, 3.403, 0],
      [0.523, 0.368, 0.129, 0.021, 3.419, 0],
      [2.461, 0.078, 0.091, 0.024, 2.72, 0],
    ],
    [0, 0, 1.186],
  )
  const reg: V = [0.254, 3.417, 1.313]
  presswork(s, rib, reg, front, 1.222, 0.476, 0.129, 0.062, 0.014, tin)
  presswork(s, ink, add(reg, [0, 0, 0.071]), front, 1.088, 0.382, 0.049, 0.047, 0.008)
  for (let i = 0; i < (fine ? 11 : 5); i++) {
    const u = fine ? 0.087 : 0.196
    g.beam(
      i === 2 ? copper : lead,
      add(reg, [u * i - 0.43, -0.161, 0.103]),
      add(reg, [u * i - 0.392, 0.169, 0.092]),
      0.031,
      0.057,
      0.006,
    )
  }
  const pipe: V = [-1.771, 0, 0.847]
  g.turn(
    rib,
    pipe,
    [
      [3.071, 0.117],
      [3.204, 0.204],
      [3.378, 0.196],
      [3.466, 0.231],
      [3.488, 0.213],
      [3.517, 0.109],
      [3.517, 0],
    ],
    fine ? 22 : 10,
    up,
  )
  g.beam(tin, [-1.776, 3.206, 0.847], [-1.786, 3.193, 1.162], 0.134, 0.124, 0.011)
  if (!fine) return
  cornerBolts(s, add(reg, [0, 0, 0.0645]), front, 1.158, 0.407, 0.009)
  for (const a of sides) {
    const q: V = [a * 2.814, 0.612, -0.317]
    presswork(s, ink, q, side, 0.587, 2.554, 0.057, 0.044, 0.009, tin)
    for (let k = 0; k < 3; k++) {
      const z = q[2] + 0.792 * (k - 1)
      g.box(k === 1 ? rib : lead, [a * 2.846, 0.611, z], [0.031, 0.461, 0.714], 0.009)
      for (let i = 0; i < 4; i++)
        g.box(zinc, [a * 2.861, 0.496 + 0.077 * i, z], [0.028, 0.017, 0.598], 0.004)
    }
    for (const k of sides) socketHead(g, [a * 2.8425, 0.861, q[2] + k * 1.212], [a, 0, 0], 0.013)
  }
  // Repaired wash-down plinth. Only the lower brickwork remains exposed.
  const cover: V = [-0.234, 0.371, 1.042]
  presswork(s, rib, cover, front, 0.563, 0.347, 0.049, 0.025, 0.006, copper)
  cornerBolts(s, add(cover, [0, 0, 0.0245]), front, 0.507, 0.296, 0.008)
  for (let j = 0; j < 5; j++) {
    g.box(ink, add(cover, [0, 0.044 * j - 0.088, 0.024]), [0.433, 0.021, 0.019], 0.004)
  }
  weep(g, add(cover, [0.253, 0.147, 0.0245]), [-0.005, -0.176, 0], Z, 0.019, 14)
  g.box(m.frame, [0.777, 0.381, 1.046], [0.393, 0.271, 0.044], 0.011)
  for (const d of sides) {
    const p: V = [0.771 + 0.106 * d, 0.384, 1.063]
    g.band(copper, p, -0.036, 0.049, 0.073, 0.039, 0.005, 15, front)
    g.turn(
      dry,
      p,
      [
        [0.027, 0.052],
        [0.043, 0.051],
        [0.044, 0],
      ],
      15,
      front,
    )
  }
}
const zinc = metal.satin(0x5c5b56)

export function catchment(s: Shop) {
  house(s)
  pass(s)
  climber(s)
  pressurePanel(s)
}
