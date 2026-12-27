import { formedTube, metal, milled, press } from '../../../port/metalwork'
import { add, mul, X, Y, Z, type Axes, type V } from '../../../vessel/geometry'
import { chalk, front, pewter, pitch, rubber, salt, sides, type Site, up } from './commons.ts'
import { brass, ivory, label, screw, tint, zinc } from './fabric.ts'

const red = metal.elastic(0x9b4137),
  blue = metal.elastic(0x39596a),
  net = metal.cord(0x263234)
const skin = metal.ceramic(0xe0d6b9),
  steel = metal.satin(0x484e50)
const leather = metal.grit(0x815435),
  birch = metal.grit(0xb9986e)
const top = 0.798

// Opposed paddles have pressed birch cores and replaceable rubbers. The
// curved shoulder ends before the handle, exposing the laminate beneath it.
export function paddle({ g, fine, m }: Site, c: V, angle: number, home: boolean) {
  const localZ: V = [Math.sin(angle), 0, Math.cos(angle)],
    localX: V = [Math.cos(angle), 0, -Math.sin(angle)]
  const axes: Axes = [localZ, localX, Y]
  const p = (x: number, y: number, z: number): V =>
    add(c, add(mul(localZ, z), add(mul(localX, x), mul(Y, y))))
  if (!fine) {
    g.band(home ? red : blue, c, 0, 0.014, 0.078, 0, 0, 10, up)
    g.beam(birch, p(0, 0.008, 0.056), p(0, 0.008, 0.17), 0.017, 0.029)
    return
  }
  const contour: [number, number][] = [
    [-0.087, 0.006],
    [-0.082, 0.029],
    [-0.067, 0.053],
    [-0.039, 0.071],
    [-0.009, 0.079],
    [0.019, 0.076],
    [0.042, 0.064],
    [0.063, 0.048],
    [0.082, 0.024],
  ]
  g.loft(
    birch,
    contour.map(([u, r]) => [u, r, 0.0035, 0.0011, 0, 0.0058]),
    c,
    axes,
  )
  for (const d of sides) {
    const rubberFace = d === 1 ? (home ? red : rubber) : home ? rubber : red
    g.loft(
      rubberFace,
      contour
        .slice(0, 8)
        .map(([u, r]) => [u * 0.986, r - 0.0015, 0.0018, 0.0007, 0, 0.0058 + 0.0047 * d]),
      c,
      axes,
    )
  }
  g.loft(
    birch,
    [
      [0.049, 0.018, 0.007, 0.003, 0, 0.008],
      [0.062, 0.017, 0.01, 0.003, 0, 0.011],
      [0.119, 0.013, 0.011, 0.003, 0, 0.012],
      [0.169, 0.017, 0.012, 0.004, 0, 0.012],
      [0.176, 0.015, 0.01, 0.003, 0, 0.012],
    ],
    c,
    axes,
  )
  g.beam(leather, p(0, 0.02, 0.067), p(0, 0.024, 0.169), 0.003, 0.012)
  g.band(m.trim, p(0, 0, 0.147), 0.023, 0.025, 0.007, 0, 0, 9, up)
  g.beam(ivory, p(0, 0.012, 0.035), p(0.034, 0.012, 0.035), 0.0013, 0.003)
}

function ball({ g, fine }: Site, x: number, y: number, z: number) {
  const n = fine ? 10 : 5
  const sections: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * i) / n
    sections.push([-0.02 * Math.cos(a), i === 0 || i === n ? 0 : 0.02 * Math.sin(a)])
  }
  g.turn(skin, [x, y + 0.02, z], sections, n + 2, up)
}

function trestle(s: Site, d: number) {
  const { g, m, fine } = s,
    z = d * 0.745
  g.loft(
    m.frame,
    [
      [0.064, 0.083, 0.603, 0.045],
      [0.095, 0.087, 0.611, 0.031],
      [0.153, 0.067, 0.524, 0.027],
    ],
    [0, 0, z],
    up,
  )
  for (const t of sides) {
    const x = 0.506 * t
    g.band(rubber, [x, 0, z], 0.036, 0.076, 0.082, 0, fine ? 0.011 : 0, fine ? 12 : 6, up)
    g.beam(m.panel, [x, 0.118, z], [0.223 * t, 0.686, z], 0.112, 0.084)
    g.box(steel, [x, 0.152, z], [0.129, 0.069, 0.12], fine ? 0.018 : 0)
    if (!fine) continue
    g.beam(zinc, [x, 0.149, z + 0.047], [0.249 * t, 0.644, z + 0.047], 0.051, 0.015)
    g.beam(m.frame, [0.362 * t, 0.376, z], [0.549 * t, 0.643, z], 0.042, 0.079)
    g.beam(pewter, [0.323 * t, 0.491, z], [0.595 * t, 0.66, z], 0.029, 0.038)
    const bearing: V = [0.226 * t, 0.659, z]
    g.band(steel, bearing, -0.084, 0.085, 0.079, 0, 0.009, 14, front)
    for (const q of sides)
      g.pipe(brass, add(bearing, [0, 0, q * 0.081]), add(bearing, [0, 0, q * 0.096]), 0.038, 8)
    g.box(pitch, [x, 0.113, z + d * 0.074], [0.142, 0.059, 0.039], 0.014)
    g.pipe(zinc, [x, 0.112, z + d * 0.073], [x, 0.112, z + d * 0.102], 0.018, 6)
    g.band(pewter, [x, 0, z], 0.072, 0.093, 0.064, 0.031, 0.004, 10, up)
  }
  g.box(pitch, [0, 0.679, z], [1.303, 0.084, 0.127])
  g.box(m.trim, [0.646 * d, 0.7, 0], [0.076, 0.052, 2.569])
  if (fine) {
    g.box(steel, [0.674 * d, 0.687, 0], [0.033, 0.067, 2.601])
    g.box(pitch, [0.653 * d, 0.654, 0], [0.079, 0.015, 2.576])
    for (let i = -3; i <= 3; i++)
      g.pipe(m.trim, [0.683 * d, 0.68, i * 0.363], [0.697 * d, 0.68, i * 0.363], 0.009, 6)
  }
}

function divider(s: Site) {
  const { g, m, fine } = s
  for (const d of sides) {
    const x = d * 0.846
    g.box(m.frame, [d * 0.792, 0.747, 0], [0.173, 0.054, 0.061], fine ? 0.009 : 0)
    g.pipe(m.trim, [x, 0.751, 0], [x, 0.977, 0], 0.017, fine ? 12 : 6)
    g.pipe(rubber, [x, 0.966, 0], [x, 0.988, 0], 0.021, 7, 0.011)
    if (!fine) continue
    g.box(m.frame, [d * 0.739, 0.716, 0], [0.047, 0.156, 0.057], 0.007)
    g.box(rubber, [d * 0.729, 0.796, 0], [0.061, 0.017, 0.071])
    g.band(steel, [x, 0, 0], 0.826, 0.886, 0.026, 0.012, 0.004, 12, up)
    g.band(brass, [x, 0, 0], 0.855, 0.872, 0.033, 0.021, 0.004, 12, up)
    g.pipe(steel, [x, 0.614, 0], [x, 0.736, 0], 0.012, 8)
    g.pipe(m.trim, [x - 0.049, 0.618, 0], [x + 0.049, 0.618, 0], 0.009, 7)
    g.box(m.frame, [x, 0.705, 0], [0.057, 0.071, 0.062], 0.006)
    for (const h of [0.78, 0.925]) {
      const p = (r: number): V => [x - r * d, h, 0]
      g.pipe(rubber, p(0.012), p(0.045), 0.008, 6)
    }
  }
  // A tension tape carries the load. The woven filaments have their own
  // thickness and cross at different depths. Fine playfield stays visible.
  g.box(salt, [0, 0.948, 0], [1.681, 0.012, 0.007])
  if (!fine) {
    g.box(net, [0, 0.874, 0], [1.668, 0.134, 0.008])
    return
  }
  g.box(net, [0, 0.804, 0], [1.673, 0.005, 0.006])
  for (let i = -54; i <= 54; i++)
    g.pipe(net, [i * 0.0154, 0.804, -0.0004], [i * 0.0154, 0.943, -0.0004], 0.00086, 4)
  for (let i = 1; i < 10; i++)
    g.pipe(net, [-0.841, 0.804 + i * 0.0141, 0.0005], [0.841, 0.804 + i * 0.0141, 0.0005], 0.00085, 4)
}

export function table(s: Site) {
  const { g, m, fine, ice, dry } = s
  const resin = metal.enamel(ice ? 0x425c66 : dry ? 0x406163 : 0x354d61)
  for (const d of sides) trestle(s, d)
  g.beam(steel, [0, 0.654, -0.748], [0, 0.654, 0.748], 0.117, 0.096)
  for (const d of sides) {
    const z = 0.686 * d
    g.loft(
      pitch,
      [
        [0.709, 0.65, 0.726, 0.033],
        [0.726, 0.68, 0.761, 0.023],
        [0.763, 0.68, 0.76, 0.022],
      ],
      [0, 0, z],
      up,
    )
    g.loft(
      pewter,
      [
        [0.756, 0.682, 0.761, 0.027],
        [0.767, 0.681, 0.762, 0.024],
      ],
      [0, 0, z],
      up,
    )
    g.loft(
      resin,
      [
        [0.766, 0.68, 0.757, 0.024],
        [0.793, 0.683, 0.762, 0.019],
        [top, 0.679, 0.759, 0.015],
      ],
      [0, 0, z],
      up,
    )
    g.box(chalk, [d * 0.734, top, 0], [0.019, 0.003, 2.653])
    g.box(chalk, [0, top - 0.0005, d * 1.337], [1.481, 0.0031, 0.017])
    if (fine) {
      g.box(rubber, [0, 0.738, d * 1.364], [1.421, 0.032, 0.012])
      g.box(m.glow, [0, 0.738, d * 1.372], [0.464, 0.007, 0.009])
      label(s, d === 1 ? 'C12' : 'C21', [d * 0.432, 0.739, d * 1.37], 0.024, ivory, [d, 0, 0], Y, 0.001)
      for (const t of sides) {
        g.box(m.trim, [t * 0.697, 0.746, d * 1.368], [0.097, 0.035, 0.027], 0.006)
        g.pipe(pitch, [t * 0.701, 0.746, d * 1.379], [t * 0.701, 0.746, d * 1.385], 0.009, 7)
      }
    }
  }
  g.box(chalk, [0, top, 0], [0.005, 0.003, 2.633])
  divider(s)
  paddle(s, [0.383, top, 0.996], -0.91, true)
  paddle(s, [-0.247, top, -0.829], 2.697, false)
  ball(s, 0.431, top, 0.025)
  if (fine) {
    formedTube(
      g,
      rubber,
      [
        [-0.642, 0.689, 0.024],
        [-0.719, 0.682, 0.152],
        [-0.719, 0.594, 0.379],
        [-0.626, 0.693, 0.473],
      ],
      0.007,
      0.041,
      6,
    )
    g.box(m.frame, [-0.712, 0.696, 0.338], [0.079, 0.046, 0.282], 0.009)
    for (let i = 0; i < 4; i++)
      g.pipe(
        i === 1 ? m.signal : zinc,
        [-0.738, 0.689, 0.262 + i * 0.052],
        [-0.756, 0.689, 0.262 + i * 0.052],
        0.011,
        8,
      )
  }
}

function scoreboard(s: Site) {
  const { g, m, w, fine } = s
  const center: V = [0, 2.262, -4.094]
  if (fine) {
    milled(g, m.panel, center, 2.546, 0.982, 0.247, 0.151, 0.031, 4)
    press(
      g,
      steel,
      add(center, [0, 0, 0.099]),
      [
        [0, 2.478, 0.934, 0.123],
        [0.062, 2.415, 0.902, 0.114],
        [0.088, 2.406, 0.883, 0.093],
        [0.089, 2.307, 0.79, 0.077, zinc],
        [0.029, 2.296, 0.766, 0.064, rubber],
      ],
      3,
    )
  } else g.box(m.panel, center, [2.546, 0.982, 0.247], 0.078)
  const face = -3.939
  g.box(m.glass, [0, 2.262, face - 0.022], [2.331, 0.819, 0.044], fine ? 0.017 : 0)
  // Warm and cool LEDs remain distinct from the service tags at both ends.
  for (const d of sides) {
    const optic = d < 0 ? m.glow : m.signal
    g.box(d < 0 ? red : blue, [d * 0.921, 2.293, face], [0.287, 0.38, 0.012], fine ? 0.006 : 0)
    label(s, d < 0 ? 'A1' : 'B2', [d * 0.921, 2.319, face + 0.006], 0.119, salt)
    for (const h of [-1, 0, 1])
      g.box(optic, [d * 0.453, 2.26 + h * 0.263, face + 0.005], [0.279, 0.054, 0.017], fine ? 0.006 : 0)
    for (const u of sides)
      for (const v of sides)
        if (d > 0 || u !== v)
          g.box(
            optic,
            [d * 0.453 + u * 0.152, 2.26 + v * 0.132, face + 0.005],
            [0.054, 0.187, 0.019],
            fine ? 0.005 : 0,
          )
    g.pipe(ivory, [0, 2.26 + d * 0.093, face - 0.009], [0, 2.26 + d * 0.093, face + 0.011], 0.029, 8)
    if (!fine) continue
    for (let j = 0; j < 4; j++) {
      const x = d * (0.831 + j * 0.061)
      g.pipe(j < 2 || d < 0 ? optic : steel, [x, 2.178, face], [x, 2.178, face + 0.011], 0.014, 8)
    }
    for (const t of sides) screw(s, [d * 1.169, 2.262 + t * 0.331, -3.918], 0.017)
    g.box(pitch, [d * 0.903, 2.031, face], [0.33, 0.061, 0.019])
    g.box(optic, [d * 0.904, 2.031, face + 0.01], [d < 0 ? 0.257 : 0.125, 0.023, 0.011])
    // Rear lid, folded cooling louvres and a captive junction gland.
    g.box(pitch, [d * 0.573, 2.242, -4.216], [0.996, 0.718, 0.041], 0.017)
    g.box(tint(m.panel, -7), [d * 0.573, 2.235, -4.238], [0.939, 0.654, 0.028], 0.012)
    for (let j = 0; j < 6; j++)
      g.box(zinc, [d * 0.574, 2.288 + j * 0.034, -4.256], [0.714, 0.017, 0.031])
    g.pipe(rubber, [d * 0.821, 1.974, -4.239], [d * 0.821, 1.974, -4.319], 0.031, 8)
    formedTube(
      g,
      rubber,
      [
        [d * 0.821, 1.974, -4.307],
        [d * 0.791, 1.751, -4.364],
        [d * 1.682, 1.649, -4.274],
        [d * 2.213, 1.702, -4.111],
      ],
      0.014,
      0.062,
      8,
    )
  }
  g.beam(m.frame, [-1.361, 2.761, -4.012], [1.361, 2.761, -4.012], 0.053, 0.47)
  g.box(m.trim, [0, 2.759, -3.782], [2.643, 0.066, 0.04])
  w.lamp([0, 2.178, -3.871], m.glow[0], 0.984, -0.393)
}

export function rebound(s: Site) {
  const { g, m, fine } = s
  for (const d of sides) {
    const x = d * 2.225
    g.loft(
      steel,
      [
        [0.029, 0.177, 0.12, 0.05],
        [0.17, 0.151, 0.103, 0.04],
        [0.228, 0.091, 0.065, 0.019],
      ],
      [x, 0, -4.106],
      up,
    )
    g.pipe(m.frame, [x, 0.113, -4.106], [x, 1.992, -4.106], 0.059, fine ? 14 : 7)
    g.beam(m.trim, [x, 0.043, -4.466], [x, 1.369, -4.108], 0.077, 0.069)
    g.beam(m.frame, [x, 1.676, -4.106], [d * 1.083, 2.214, -4.113], 0.085, 0.153)
    g.beam(steel, [x, 1.81, -4.096], [d * 1.164, 2.576, -4.114], 0.066, 0.098)
    // A pitched U-section feeds balls out of the rebound screen.
    g.beam(m.panel, [d * 2.174, 0.289, -3.951], [d * 0.218, 0.122, -3.951], 0.056, 0.311)
    g.beam(m.trim, [d * 2.181, 0.346, -3.814], [d * 0.219, 0.177, -3.814], 0.098, 0.044)
    g.beam(pitch, [d * 2.175, 0.384, -4.076], [d * 0.214, 0.24, -4.076], 0.187, 0.041)
    for (const h of [0.811, 1.547, 1.916])
      g.band(zinc, [x, h, -4.106], -0.04, 0.04, 0.071, 0.051, 0, fine ? 10 : 6, up)
    if (fine) {
      for (let i = 0; i < 3; i++) {
        const u = d * (0.616 + i * 0.638)
        g.box(steel, [u, 0.131 + i * 0.026, -3.966], [0.076, 0.2 + i * 0.053, 0.139])
        g.box(zinc, [u, 0.184 + i * 0.049, -3.945], [0.099, 0.043, 0.329])
      }
      g.box(m.accent, [x, 1.665, -4.084], [0.14, 0.094, 0.168], 0.023)
      screw(s, [x, 1.663, -4.0], 0.024)
    }
  }
  g.pipe(steel, [-2.23, 1.606, -4.092], [2.23, 1.606, -4.092], 0.048, fine ? 10 : 6)
  // A real open-weave rebound net. Vertical lines sag less near the
  // posts. Horizontal binding catches the cords as they meet the gutter.
  if (fine) {
    for (let i = -37; i <= 37; i++) {
      const x = i * 0.0587,
        y = 0.268 + 0.069 * Math.abs(x)
      g.pipe(net, [x, y, -4.067], [x, 1.614, -4.067], 0.0038, 4)
    }
    for (let i = 0; i < 20; i++) {
      const y = 0.499 + i * 0.055
      g.pipe(net, [-2.221, y, -4.071], [2.221, y, -4.071], 0.004, 4)
    }
    for (let j = -14; j <= 14; j++)
      g.band(rubber, [j * 0.153, 1.606, -4.092], -0.008, 0.008, 0.053, 0.036, 0, 7, [X, Y, Z])
  } else {
    for (let i = 0; i < 11; i++) g.box(net, [0, 0.444 + i * 0.104, -4.071], [4.424, 0.018, 0.024])
    for (let j = -11; j <= 11; j++) g.box(net, [j * 0.191, 1.006, -4.076], [0.012, 1.197, 0.018])
  }
  g.box(m.inlay, [0, 0.107, -3.947], [0.524, 0.143, 0.334], fine ? 0.025 : 0)
  g.box(rubber, [0, 0.18, -3.956], [0.409, 0.022, 0.21])
  for (let i = -2; i <= 2; i++) ball(s, i * 0.061, 0.191, -3.955 + 0.024 * Math.sin(i * 7.1))
  scoreboard(s)
}
