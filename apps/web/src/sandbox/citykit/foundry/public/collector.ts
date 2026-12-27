import { pour } from './casting.ts'
import { stain } from './stain.ts'
import { formedTube, metal, press } from '../../../port/metalwork'
import { type Coating, type V, tilt, Z } from '../../../vessel/geometry'
import { arc, front, pewter, pitch, rubber, sides, type Site, up } from './commons.ts'
import { brass, ivory, label, screw, tint, zinc } from './fabric.ts'

const steel = metal.satin(0x484e50),
  copper = metal.turned(0xad7950)
const spring = 2.13,
  axis = -1.814
const at = (x: number, a: number, r: number, z: number): V => [
  x + r * Math.cos(a),
  spring + r * Math.sin(a),
  axis + z,
]

// Hollow toroidal segment with four rolled corners. Shell.turn closes
// the radial saw cuts. Complete the inside face exposed to the nozzles.
// Each arc starts and stops on a gasket; it can be swapped independently.
function segment(
  { g }: Site,
  m: Coating,
  x: number,
  ri: number,
  ro: number,
  z0: number,
  z1: number,
  b: number,
  n: number,
  start = 0,
  end = Math.PI,
) {
  g.turn(
    m,
    [x, spring, axis],
    [
      [z0 + b, ri],
      [z0, ri + b],
      [z0, ro - b],
      [z0 + b, ro],
      [z1 - b, ro],
      [z1, ro - b],
      [z1, ri + b],
      [z1 - b, ri],
    ],
    n,
    front,
    start,
    end,
  )
  const inwards = (a: number): V => [-Math.cos(a), -Math.sin(a), 0]
  for (let i = 0; i < n; i++) {
    const a = start + ((end - start) * i) / n,
      q = start + ((end - start) * (i + 1)) / n,
      na = inwards(a),
      nq = inwards(q)
    g.face(
      [at(x, a, ri, z1 - b), at(x, q, ri, z1 - b), at(x, q, ri, z0 + b), at(x, a, ri, z0 + b)],
      m,
      inwards(0.5 * (a + q)),
      [na, nq, nq, na],
    )
  }
}

function collar(s: Site, x: number) {
  const { g, m, fine } = s
  if (!fine) {
    arc(s, m.panel, [x, spring, axis], 1.797, 0.386, 0.482, 16)
    arc(s, m.signal, [x, spring - 0.016, axis + 0.247], 1.763, 0.041, 0.026, 16)
    arc(s, copper, [x, spring - 0.012, axis + 0.063], 1.614, 0.081, 0.168, 16)
    return
  }
  const n = 64
  segment(s, pitch, x, 1.687, 1.926, -0.222, 0.217, 0.041, n)
  // Two independent courses support the separated service spine, leaving
  // a shadow line visible from the return walk as well as at street level.
  segment(s, m.trim, x, 1.674, 1.737, -0.238, 0.223, 0.009, n, 0.012, Math.PI - 0.012)
  segment(s, m.panel, x, 1.633, 1.702, -0.156, 0.166, 0.025, n, 0.016, Math.PI - 0.016)
  segment(s, copper, x, 1.591, 1.655, -0.049, 0.043, 0.015, n, 0.023, Math.PI - 0.023)
  segment(s, steel, x, 1.784, 1.945, -0.252, -0.201, 0.013, n, 0.004, Math.PI - 0.004)
  const count = 16
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI) / count,
      b = ((i + 1) * Math.PI) / count,
      d = (a + b) * 0.5
    const coat = tint(m.panel, 6 * Math.sin(i * 51.63))
    segment(s, coat, x, 1.904, 1.996, -0.187, 0.196, 0.022, n / count, a + 0.002, b - 0.002)
    segment(
      s,
      i === 0 || i === count - 1 ? m.inlay : coat,
      x,
      1.777,
      1.96,
      0.183,
      0.251,
      0.016,
      n / count,
      a + 0.003,
      b - 0.003,
    )
    segment(s, m.signal, x, 1.745, 1.759, 0.208, 0.229, 0.004, n / count, a + 0.009, b - 0.009)
    const axes = tilt(d)
    g.box(i % 4 === 1 ? brass : zinc, at(x, d, 1.91, 0.251), [0.026, 0.197, 0.013], 0, axes)
    g.box(rubber, at(x, d, 1.85, 0.253), [0.033, 0.105, 0.011], 0, axes)
    stain(s, at(x, d - 0.064, 1.897, 0.251), [-0.032 * Math.cos(d), -0.063, 0], Z, 0.052, i, 'rust')
    if (i % 2)
      stain(s, at(x, d + 0.053, 1.827, 0.251), [-0.04 * Math.cos(d), -0.037, 0], Z, 0.034, i, 'chips')
    for (const q of [a + 0.029, b - 0.029]) {
      const p = at(x, q, 1.814, 0.249)
      g.pipe(zinc, p, [p[0], p[1], p[2] + 0.011], 0.016, 6)
    }
    if (i % 2 === 0) {
      const j = at(x, a + Math.PI / count, 1.961, -0.137)
      g.box(brass, j, [0.118, 0.044, 0.324], 0, tilt(b))
      g.box(steel, at(x, b, 1.873, -0.26), [0.173, 0.057, 0.049], 0, tilt(b))
      screw(s, at(x, b, 1.894, -0.258), 0.021)
    }
  }
}

function column(s: Site, x: number, side: number) {
  const { g, m, slab, fine, ice, w } = s
  const c: V = [x, 0, axis]
  g.loft(
    slab,
    [
      [0.046, 0.419, 0.283, 0.081],
      [0.159, 0.427, 0.277, 0.091],
      [0.455, 0.371, 0.224, 0.074],
      [0.478, 0.345, 0.201, 0.052],
    ],
    c,
    up,
  )
  g.loft(
    steel,
    [
      [0.421, 0.328, 0.197, 0.056],
      [0.544, 0.392, 0.237, 0.063],
      [0.587, 0.369, 0.219, 0.046],
    ],
    c,
    up,
  )
  g.loft(
    m.frame,
    [
      [0.524, 0.265, 0.137, 0.041],
      [1.797, 0.227, 0.103, 0.032],
      [2.042, 0.274, 0.128, 0.046],
    ],
    [x + side * 0.052, 0, axis],
    up,
  )
  g.loft(
    m.panel,
    [
      [0.582, 0.117, 0.174, 0.032, 0.211],
      [1.651, 0.084, 0.163, 0.019, 0.244],
      [1.818, 0.113, 0.127, 0.026, 0.197],
      [1.961, 0.163, 0.13, 0.036, 0.144],
    ],
    c,
    up,
  )
  g.loft(
    m.trim,
    [
      [1.948, 0.233, 0.171, 0.033],
      [2.046, 0.352, 0.207, 0.064],
      [2.108, 0.337, 0.197, 0.052],
    ],
    c,
    up,
  )
  g.box(pitch, [x, 2.118, axis], [0.383, 0.068, 0.616], fine ? 0.019 : 0)
  pour(s, [x, 0.281, axis + 0.439], 0.472, 0.354, 0.167, side === 1 ? 29 : 42)
  const bore = x + side * 0.061
  g.pipe(
    ice ? m.inlay : copper,
    [bore, 0.542, axis - 0.278],
    [bore, 2.065, axis - 0.278],
    ice ? 0.092 : 0.075,
    fine ? 20 : 8,
  )
  g.pipe(
    pewter,
    [x + side * 0.187, 0.547, axis - 0.041],
    [x + side * 0.186, 2.056, axis - 0.042],
    0.047,
    fine ? 12 : 6,
  )
  if (ice) {
    g.loft(
      m.panel,
      [
        [0.631, 0.289, 0.209, 0.052],
        [1.279, 0.316, 0.212, 0.052],
        [1.392, 0.313, 0.175, 0.049],
      ],
      c,
      up,
    )
    g.pipe(
      m.glow,
      [x + side * 0.214, 0.694, axis - 0.117],
      [x + side * 0.214, 1.377, axis - 0.117],
      0.021,
      6,
    )
  }
  // Pressure face with raised bezel and separate laminated window.
  const dial: V = [x, 1.602, axis + 0.309]
  g.band(pitch, dial, -0.043, 0.061, 0.154, 0, 0.017, fine ? 24 : 10, front)
  g.band(zinc, dial, 0.046, 0.097, 0.143, 0.11, 0.007, fine ? 24 : 10, front)
  g.band(m.glass, dial, 0.051, 0.069, 0.119, 0, 0, fine ? 24 : 10, front)
  g.beam(m.glow, [x - 0.023, 1.579, dial[2] + 0.071], [x + 0.062, 1.662, dial[2] + 0.071], 0.009, 0.008)
  if (!fine) return
  for (let j = 0; j < 3; j++) {
    const y = 0.752 + j * 0.467
    g.band(zinc, [bore, y, axis - 0.278], -0.035, 0.038, ice ? 0.106 : 0.092, 0.069, 0.007, 12, up)
    g.box(m.trim, [x + side * 0.173, y, axis - 0.162], [0.07, 0.067, 0.281])
  }
  for (let j = 0; j <= 15; j++) {
    const a = -0.654 + (4.416 * j) / 15,
      r = j % 3 === 0 ? 0.078 : 0.094
    const p = (q: number): V => [x + q * Math.cos(a), 1.602 + q * Math.sin(a), dial[2] + 0.07]
    g.beam(j < 3 ? m.accent : ivory, p(r), p(0.103), 0.005, 0.005)
  }
  g.pipe(m.trim, [x, 1.602, dial[2] + 0.061], [x, 1.602, dial[2] + 0.086], 0.017, 10)
  const z = axis + 0.333
  g.box(pitch, [x, 1.148, z], [0.248, 0.539, 0.054], 0.021)
  press(
    g,
    m.trim,
    [x, 1.148, z + 0.02],
    [
      [0, 0.256, 0.54, 0.026],
      [0.019, 0.245, 0.528, 0.021],
      [0.021, 0.213, 0.486, 0.016],
      [0.004, 0.208, 0.48, 0.011, rubber],
    ],
    2,
  )
  label(s, side > 0 ? 'B2' : 'A1', [x, 1.3, z + 0.027], 0.084, ivory)
  for (const d of sides) screw(s, [x + 0.082 * d, 1.192, z + 0.027], 0.012)
  for (let j = 0; j < 6; j++) g.box(zinc, [x, 0.971 + j * 0.029, z + 0.032], [0.161, 0.013, 0.046])
  // Rear purge tube and a split gland at its return. Leave the rear
  // passage between the rail and the top of the duct clear.
  formedTube(
    g,
    rubber,
    [
      [x - side * 0.067, 0.513, axis - 0.23],
      [x - side * 0.067, 0.658, axis - 0.373],
      [x - side * 0.067, 1.651, axis - 0.373],
      [x - side * 0.067, 1.88, axis - 0.176],
    ],
    0.022,
    0.059,
    8,
  )
  g.box(steel, [x - side * 0.066, 0.814, axis - 0.268], [0.037, 0.052, 0.249])
  for (const t of sides) {
    g.box(steel, [x + side * 0.203, 0.651, axis + t * 0.164], [0.066, 0.211, 0.073], 0.013)
    g.pipe(
      pewter,
      [x + side * 0.195, 0.704, axis + t * 0.162],
      [x + side * 0.249, 0.704, axis + t * 0.162],
      0.022,
      6,
    )
    g.pipe(pewter, [x + 0.157 * t, 0.578, axis + 0.278], [x + 0.157 * t, 0.605, axis + 0.278], 0.026, 6)
  }
  stain(s, [x - side * 0.06, 1.124, z + 0.027], [0, -0.15, 0], Z, 0.074, 7 + side, 'rust')
  stain(s, [x - side * 0.057, 1.343, z + 0.027], [0.091, -0.018, 0], Z, 0.031, 46 + side, 'chips')
  w.lamp([x, 1.557, axis + 0.463], m.glow[0], 0.396, -0.77)
}

function jet(s: Site, x: number, low: number, high: number) {
  const { g, m, fine, ice } = s
  const c: V = [x, low, axis],
    n = fine ? 18 : 8
  g.pipe(steel, [x, low + 0.303, axis], [x, high, axis], ice ? 0.052 : 0.041, n)
  if (!fine) {
    g.turn(
      ice ? m.inlay : brass,
      c,
      [
        [0, 0],
        [0, 0.067],
        [0.136, 0.106],
        [0.293, 0.095],
        [0.342, 0.067],
        [0.342, 0],
      ],
      7,
      up,
    )
    g.pipe(m.glass, [x, 1.331, axis], [x, low + 0.014, axis], ice ? 0.031 : 0.017, 6, 0.029)
    return
  }
  g.band(m.trim, [x, high, axis], -0.224, -0.105, 0.084, 0.034, 0.008, n, up)
  g.turn(
    ice ? m.inlay : brass,
    c,
    [
      [0, 0],
      [0, 0.066],
      [0.013, 0.077],
      [0.031, 0.077],
      [0.046, 0.062],
      [0.11, 0.068],
      [0.142, 0.099],
      [0.237, 0.099],
      [0.283, 0.081],
      [0.331, 0.079],
      [0.344, 0.065],
      [0.344, 0],
    ],
    n,
    up,
  )
  g.band(m.frame, c, 0.132, 0.169, 0.114, 0.082, 0.004, n, up)
  g.band(m.glow, c, 0.165, 0.186, 0.106, 0.093, 0, n, up)
  g.band(zinc, c, 0.272, 0.306, 0.107, 0.07, 0.011, 8, up)
  if (fine) {
    for (let j = 0; j < 4; j++) {
      g.band(
        j === 3 ? rubber : copper,
        c,
        0.184 + j * 0.019,
        0.193 + j * 0.019,
        0.111,
        0.094,
        0.001,
        12,
        up,
      )
    }
    g.band(m.frame, c, 0.031, 0.044, 0.08, 0.057, 0, 14, up)
    // Sensor lead leaves the flow meter and enters the rear of the ring.
    formedTube(
      g,
      rubber,
      [
        [x, low + 0.219, axis - 0.085],
        [x, low + 0.236, axis - 0.146],
        [x, high - 0.194, axis - 0.146],
        [x, high - 0.109, axis - 0.101],
      ],
      0.012,
      0.038,
      6,
    )
    g.box(zinc, [x, low + 0.489, axis - 0.091], [0.03, 0.046, 0.143])
    g.band(zinc, c, 0.418, 0.447, 0.065, 0.031, 0.003, 12, up)
  }
  // The jet contracts as it accelerates. Frost installations
  // contain the flow in a narrow quartz jacket.
  if (ice) {
    g.pipe(m.glass, [x, 1.341, axis], [x, low + 0.01, axis], 0.03, n)
    g.band(m.trim, [x, 1.33, axis], -0.031, 0.078, 0.063, 0.012, 0, 10, up)
  } else {
    const profile: [number, number][] = []
    for (let j = 0; j <= 6; j++) {
      const h = ((low - 1.331) * j) / 6
      profile.push([-h + 0.006, 0.029 / Math.pow(1 + 19.62 * h, 0.25)])
    }
    g.turn(m.glass, c, profile.reverse(), n, up)
  }
}

export function collector(s: Site, center: number) {
  if (s.ice) exchange(s, center)
  else collar(s, center)
  for (const d of sides) column(s, center + 1.81 * d, d)
  for (let j = -2; j <= 2; j++) {
    const dx = j * 0.438
    jet(
      s,
      center + dx,
      s.ice ? 1.788 + 0.09 * Math.abs(j) : 1.762 + Math.abs(j) * 0.254 + 0.052 * j,
      s.ice ? 2.911 : spring + Math.sqrt(1.74 ** 2 - dx ** 2),
    )
  }
  s.w.lamp([center, 1.678, axis + 0.17], s.m.signal[0], 1.21, -0.59)
}

// A winter header encloses the feed in a glycol loop. The deep service
// drawer sits above the landing; the pull chain and the replaceable
// radial fan cartridges remain visible from the ramp.
function exchange(s: Site, x: number) {
  const { g, m, fine } = s,
    z = axis
  for (const t of sides) {
    const u = x + t * 1.81
    g.loft(
      m.inlay,
      [
        [2.092, 0.296, 0.172, 0.052],
        [2.296, 0.389, 0.191, 0.049],
        [2.734, 0.434, 0.14, 0.039, 0, -0.089 * t],
        [3.035, 0.449, 0.213, 0.059, 0, -0.169 * t],
      ],
      [u, 0, z],
      up,
    )
    g.beam(steel, [u, 2.163, z], [u - 0.772 * t, 2.867, z], 0.122, 0.172)
    g.box(pewter, [u, 2.397, z + 0.361], [0.232, 0.397, 0.119], fine ? 0.017 : 0)
    if (fine) {
      g.pipe(zinc, [u, 2.259, z + 0.383], [u, 2.259, z + 0.462], 0.066, 10)
      g.pipe(m.frame, [u, 2.259, z + 0.416], [u, 2.259, z + 0.478], 0.038, 6)
      for (let j = 0; j < 5; j++)
        g.box(m.inlay, [u, 2.394 + 0.038 * j, z + 0.423], [0.121, 0.016, 0.017])
      formedTube(
        g,
        rubber,
        [
          [u, 2.253, z - 0.308],
          [u + 0.187 * t, 2.326, z - 0.426],
          [u + 0.209 * t, 2.848, z - 0.412],
          [u + 0.166 * t, 2.951, z - 0.209],
        ],
        0.048,
        0.117,
        9,
      )
    }
  }
  g.loft(
    steel,
    [
      [-2.11, 0.252, 0.358, 0.076],
      [-1.854, 0.312, 0.491, 0.073],
      [1.866, 0.312, 0.491, 0.073],
      [2.14, 0.235, 0.347, 0.076],
    ],
    [x, 3.161, z],
  )
  g.box(m.inlay, [x, 2.897, z + 0.47], [3.788, 0.134, 0.142], fine ? 0.023 : 0)
  g.box(m.glow, [x, 2.833, z + 0.49], [3.369, 0.031, 0.077])
  for (let j = 0; j < 3; j++) {
    const u = x + 1.161 * (j - 1)
    const skin = j === 1 ? m.inlay : tint(m.panel, -24 - j * 16)
    g.box(skin, [u, 3.222, z + 0.479], [1.133, 0.487, 0.117], fine ? 0.038 : 0)
    g.box(pitch, [u, 3.226, z + 0.531], [0.879, 0.344, 0.049], fine ? 0.013 : 0)
    if (j === 1) {
      label(s, 'T3', [u, 3.236, z + 0.5555], 0.197, ivory)
      g.box(m.glow, [u - 0.288, 3.153, z + 0.558], [0.117, 0.039, 0.016])
    } else
      for (let k = 0; k < (fine ? 9 : 4); k++)
        g.box(pewter, [u, 3.093 + k * (fine ? 0.035 : 0.084), z + 0.563], [0.834, 0.018, 0.043])
    if (!fine) continue
    for (const t of sides) {
      g.box(zinc, [u + 0.491 * t, 3.234, z + 0.533], [0.049, 0.389, 0.046])
      screw(s, [u + 0.491 * t, 3.397, z + 0.556], 0.016)
      stain(s, [u + 0.48 * t, 3.318, z + 0.5375], [0, -0.189, 0], Z, 0.089, j * 7 + t, 'rust')
    }
  }
  for (let i = 0; i < 6; i++) {
    const u = x + (i - 2.5) * 0.615
    g.box(i % 2 ? m.panel : pewter, [u, 3.57, z], [0.583, 0.263, 0.768], fine ? 0.021 : 0)
    g.box(steel, [u, 3.615, z + 0.379], [0.489, 0.059, 0.053])
    if (fine)
      for (let j = -3; j <= 3; j++) g.box(m.inlay, [u + j * 0.073, 3.692, z], [0.031, 0.042, 0.592])
  }
  for (const d of sides) {
    g.pipe(
      m.trim,
      [x - 1.902, 3.765, z + d * 0.244],
      [x + 1.973, 3.765, z + d * 0.244],
      0.077,
      fine ? 13 : 7,
    )
    for (let i = -2; i <= 2; i++)
      g.box(steel, [x + 0.851 * i, 3.761, z + d * 0.244], [0.074, 0.19, 0.191])
  }
  if (fine) {
    for (let j = 0; j < 4; j++) {
      const u = x - 1.377 + j * 0.933
      g.box(m.frame, [u, 3.117, z - 0.482], [0.873, 0.432, 0.083], 0.013)
      g.box(steel, [u, 3.126, z - 0.524], [0.799, 0.389, 0.017])
      for (let i = 0; i < 6; i++) g.box(pitch, [u, 2.987 + 0.048 * i, z - 0.535], [0.597, 0.021, 0.021])
    }
    formedTube(
      g,
      m.inlay,
      [
        [x - 1.511, 3.774, z - 0.259],
        [x - 1.271, 3.999, z - 0.257],
        [x + 0.942, 4.024, z - 0.228],
        [x + 1.144, 3.743, z - 0.233],
      ],
      0.059,
      0.147,
      10,
    )
  }
}
