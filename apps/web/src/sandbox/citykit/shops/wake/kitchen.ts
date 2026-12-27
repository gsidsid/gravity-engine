import { metal, formedTube } from '../../../port/metalwork'
import { add, mul, Z, X, Y, type V } from '../../../vessel/geometry'
import { shade, socketHead, tau, strand, bezier } from '../../foundry/form.ts'
import { front, up, black, brass, bright, sides, type Shop } from '../joinery.ts'
import { copper, jade, dry, tin, presswork, pull, rivet, cornerBolts, milk, ember } from '../bench.ts'
import { dishes, lacquer } from './service.ts'

const stone = metal.grit(0x92573b)
const brushed = metal.satin(0x797675)
const hearth = -1.238,
  stack = -1.478

function hood(s: Shop) {
  const { g, fine, m, theme } = s,
    c: V = [hearth, 0, stack]
  const cooking = theme === 'alpine' ? copper : theme === 'ice' ? m.panel : brushed
  if (theme === 'alpine') {
    g.loft(
      cooking,
      [
        [2.124, 1.291, 0.473, 0.13],
        [2.281, 1.267, 0.451, 0.142],
        [2.442, 0.798, 0.353, 0.14],
        [2.614, 0.492, 0.329, 0.146],
        [2.718, 0.39, 0.301, 0.175],
      ],
      c,
      up,
    )
    for (const a of sides)
      g.beam(
        brass,
        [hearth + 0.839 * a, 2.128, stack + 0.47],
        [hearth + 0.233 * a, 2.666, stack + 0.3],
        0.031,
        0.046,
        0.007,
      )
  } else if (theme === 'ice') {
    g.loft(
      m.panel,
      [
        [2.121, 1.282, 0.445, 0.073],
        [2.319, 1.285, 0.483, 0.044],
        [2.411, 1.147, 0.486, 0.039],
        [2.698, 1.052, 0.378, 0.093],
      ],
      c,
      up,
    )
    presswork(
      s,
      m.frame,
      [hearth, 2.442, stack + 0.461],
      front,
      1.882,
      0.252,
      0.105,
      0.062,
      0.019,
      m.inlay,
    )
    presswork(s, m.seam, [hearth, 2.442, stack + 0.514], front, 1.704, 0.152, 0.027, 0.036, 0.006)
    for (let i = 0; i < (fine ? 18 : 6); i++) {
      const x = hearth + 1.614 * ((i + 0.5) / (fine ? 18 : 6) - 0.5)
      g.box(
        i > 12 ? m.accent : m.trim,
        [x, 2.442, stack + 0.531],
        [fine ? 0.058 : 0.182, 0.102, 0.023],
        0.004,
      )
    }
  } else {
    for (const d of sides) {
      const p = add(c, [0.62 * d, 0, 0])
      g.loft(
        m.inlay,
        [
          [2.11, 0.609, 0.46, 0.164],
          [2.204, 0.606, 0.451, 0.113],
          [2.56, 0.25, 0.238, 0.115],
          [2.746, 0.187, 0.2, 0.064],
        ],
        p,
        up,
      )
      g.beam(brushed, add(p, [0, 2.659, 0]), [hearth, 2.685, stack], 0.224, 0.271, 0.031)
    }
  }
  g.turn(
    m.frame,
    c,
    [
      [2.574, 0.225],
      [2.688, 0.283],
      [2.731, 0.277],
      [3.351, 0.261],
    ],
    fine ? 24 : 10,
    up,
  )
  g.turn(
    tin,
    c,
    [
      [2.702, 0.266],
      [2.77, 0.302],
      [2.815, 0.3],
      [2.828, 0.264],
    ],
    fine ? 20 : 8,
    up,
  )
  // Return trays with dark grease baffles and inset pass lights underneath.
  presswork(s, brushed, [hearth, 2.135, stack], up, 2.597, 1.006, 0.089, 0.112, 0.016, tin)
  presswork(s, black, [hearth, 2.097, stack], up, 2.461, 0.876, 0.033, 0.081, 0.006)
  const n = fine ? 16 : 5
  for (let k = 0; k < n; k++) {
    const x = hearth + 2.16 * ((k + 0.5) / n - 0.5)
    g.beam(
      brushed,
      [x - 0.032, 2.097, stack - 0.341],
      [x + 0.032, 2.074, stack + 0.152],
      0.051,
      0.067,
      0.006,
    )
  }
  for (const a of sides)
    presswork(
      s,
      m.glow,
      [hearth + 0.55 * a, 2.081, stack + 0.314],
      up,
      1.006,
      0.084,
      0.022,
      0.039,
      0.005,
    )
  if (!fine) return
  for (let i = 0; i < 11; i++) {
    const x = hearth + 0.204 * (i - 5)
    rivet(s, [x, 2.141, stack + 0.503], front, 0.007)
  }
  for (const a of sides) {
    const x = hearth + 1.151 * a
    formedTube(
      g,
      tin,
      [
        [x, 2.135, stack - 0.273],
        [x, 2.766, stack - 0.273],
        [x, 2.766, -2.11],
      ],
      0.018,
      0.071,
      10,
    )
    g.band(brushed, [x, 2.766, -2.057], -0.028, 0.014, 0.047, 0.016, 0.005, 14, front)
    g.box(black, [x, 2.139, stack + 0.493], [0.198, 0.053, 0.038], 0.008)
    for (let i = 0; i < 5; i++)
      g.band(
        i === 1 ? m.signal : brushed,
        [x + 0.029 * (i - 2), 2.139, stack + 0.514],
        -0.004,
        0.005,
        0.009,
        0,
        0.002,
        12,
        front,
      )
  }
}

function cooktop(s: Shop) {
  const { g, m, fine, theme } = s
  const paint = theme === 'alpine' ? jade : theme === 'ice' ? m.inlay : m.frame
  presswork(s, black, [hearth, 0.209, -1.633], up, 2.972, 0.702, 0.223, 0.069, 0.009)
  presswork(s, paint, [hearth, 0.616, -1.638], up, 3.048, 0.744, 0.663, 0.048, 0.012, brushed)
  presswork(s, tin, [hearth, 0.959, -1.638], up, 3.139, 0.862, 0.077, 0.041, 0.014, bright)
  for (const a of sides) {
    const x = hearth + 0.627 * a
    presswork(s, m.frame, [x, 0.594, -1.267], front, 1.207, 0.59, 0.061, 0.047, 0.01)
    presswork(s, brushed, [x, 0.565, -1.236], front, 1.129, 0.466, 0.052, 0.036, 0.009, bright)
    presswork(s, m.glass, [x, 0.533, -1.211], front, 0.912, 0.257, 0.022, 0.047, 0.005)
    if (fine) {
      pull(s, [x, 0.744, -1.212], 0.733, 0.014, 0.072, front, black)
      cornerBolts(s, [x, 0.567, -1.21], front, 1.043, 0.391, 0.008)
      for (let j = 0; j < 4; j++) {
        g.box(tin, [x, 0.459 + 0.049 * j, -1.2], [0.806, 0.009, 0.006], 0.002)
      }
    }
    // Heat seals in the potassium-glass induction plate.
    const c: V = [x, 0.995, -1.595]
    g.band(m.glass, c, 0, 0.024, 0.332, 0, 0.006, fine ? 24 : 10, up)
    g.band(tin, c, 0.013, 0.035, 0.269, 0.242, 0.005, fine ? 24 : 10, up)
    if (fine) g.band(ember, c, 0.023, 0.025, 0.293, 0.287, 0, 28, up)
    g.box(black, [x, 0.867, -1.231], [1.078, 0.094, 0.051], 0.009)
    for (let k = -1; k <= 1; k++) {
      const p: V = [x + 0.281 * k, 0.867, -1.213]
      g.turn(
        dry,
        p,
        [
          [0, 0.046],
          [0.014, 0.047],
          [0.023, 0.04],
          [0.05, 0.04],
          [0.055, 0.033],
          [0.055, 0],
        ],
        fine ? 14 : 6,
        front,
      )
      if (fine) {
        g.band(tin, p, 0.032, 0.045, 0.042, 0.038, 0.002, 12, front)
        const v = 0.028 * Math.sin(0.44 * k + a)
        g.beam(m.glow, add(p, [0, 0, 0.055]), add(p, [v, 0.021, 0.055]), 0.005, 0.006)
        for (let j = 0; j < 3; j++)
          g.box(
            j === k + 1 ? m.accent : brushed,
            add(p, [0.066 + 0.023 * j, 0, 0.009]),
            [0.014, 0.027, 0.011],
            0.003,
          )
      }
    }
  }
}

function kettle(s: Shop, x: number, num: number) {
  const { g, fine, theme, m } = s,
    n = fine ? 28 : 10,
    c: V = [x, 1.026, -1.595]
  const p = (u: number, v: number, w: number) => add(c, [u, v, w])
  const jacket = theme === 'ice' ? m.inlay : theme === 'alpine' ? brushed : stone
  g.turn(
    brushed,
    c,
    [
      [-0.008, 0],
      [-0.008, 0.252],
      [0.026, 0.264],
      [0.049, 0.261],
      [0.054, 0.244],
    ],
    n,
    up,
  )
  if (theme === 'ice') {
    g.turn(
      jacket,
      c,
      [
        [0.037, 0.249],
        [0.073, 0.289],
        [0.122, 0.308],
        [0.419, 0.293],
        [0.459, 0.253],
      ],
      n,
      up,
    )
    g.turn(
      tin,
      c,
      [
        [0.439, 0.252],
        [0.451, 0.284],
        [0.481, 0.289],
        [0.517, 0.237],
        [0.538, 0.131],
        [0.548, 0.065],
        [0.55, 0],
      ],
      n,
      up,
    )
    g.band(m.seam, c, 0.452, 0.461, 0.292, 0.261, 0.003, n, up)
    // Vessel relief line, insulated return and a Bourdon pressure dial.
    formedTube(
      g,
      m.trim,
      [p(0, 0.532, 0), p(0, 0.741, 0), p(0.368, 0.741, 0), p(0.368, 0.221, 0), p(0.279, 0.221, 0)],
      0.023,
      0.06,
      fine ? 12 : 6,
    )
    const gauge = p(-0.095, 0.555, 0.147)
    g.turn(
      black,
      gauge,
      [
        [-0.075, 0.016],
        [-0.012, 0.016],
        [0.012, 0.01],
      ],
      10,
      up,
    )
    g.turn(
      bright,
      gauge,
      [
        [-0.024, 0.06],
        [0.018, 0.06],
        [0.022, 0.057],
        [0.022, 0.044],
      ],
      n,
      front,
    )
    g.turn(
      milk,
      gauge,
      [
        [0.014, 0.055],
        [0.021, 0.051],
        [0.021, 0],
      ],
      n,
      front,
    )
    if (fine) {
      g.beam(lacquer, add(gauge, [0, 0, 0.021]), add(gauge, [0.022 * num, 0.029, 0.021]), 0.004, 0.007)
      for (let j = 0; j < 11; j++) {
        const a = j * 0.403 - 2
        g.box(black, add(gauge, [0.04 * Math.sin(a), 0.04 * Math.cos(a), 0.021]), [0.003, 0.004, 0.005])
      }
      for (let k = 0; k < 7; k++) {
        const a = (k * tau) / 7
        const pt = p(0.269 * Math.cos(a), 0.457, 0.269 * Math.sin(a))
        g.band(bright, pt, -0.045, 0.036, 0.022, 0, 0.004, 12, up)
        socketHead(g, add(pt, [0, 0.037, 0]), Y, 0.01)
      }
    }
  } else if (theme === 'alpine') {
    g.turn(
      jacket,
      c,
      [
        [0.029, 0.246],
        [0.056, 0.263],
        [0.321, 0.27],
        [0.393, 0.272],
        [0.407, 0.278],
        [0.412, 0.281],
        [0.42, 0.28],
        [0.421, 0.268],
        [0.413, 0.261],
      ],
      n,
      up,
    )
    if (num > 0) {
      g.turn(
        copper,
        c,
        [
          [0.409, 0.258],
          [0.418, 0.273],
          [0.433, 0.276],
          [0.442, 0.257],
          [0.464, 0.106],
          [0.468, 0],
        ],
        n,
        up,
      )
      if (fine) pull(s, p(0, 0.461, 0), 0.163, 0.012, 0.063, up, black)
    } else {
      g.turn(
        tin,
        c,
        [
          [0.413, 0.261],
          [0.32, 0.258],
          [0.279, 0.248],
        ],
        n,
        up,
      )
      g.turn(
        metal.enamel(0x7b472a),
        c,
        [
          [0.303, 0.243],
          [0.317, 0.261],
          [0.321, 0.238],
          [0.321, 0],
        ],
        n,
        up,
      )
      g.pipe(copper, p(-0.062, 0.292, 0), p(0.213, 0.686, -0.12), 0.012, 10)
      if (fine) {
        g.pipe(dry, p(0.124, 0.559, -0.081), p(0.223, 0.704, -0.126), 0.018, 12, 0.021)
        g.turn(
          tin,
          p(-0.082, 0.304, 0),
          [
            [-0.029, 0.033],
            [-0.014, 0.064],
            [0.033, 0.082],
            [0.035, 0.078],
            [-0.002, 0.049],
          ],
          20,
          up,
        )
      }
    }
    for (const a of sides) {
      const points = [
        p(0.258 * a, 0.32, -0.082),
        p(0.377 * a, 0.32, -0.082),
        p(0.377 * a, 0.32, 0.082),
        p(0.258 * a, 0.32, 0.082),
      ]
      if (fine) formedTube(g, bright, points, 0.014, 0.031, 12)
      else g.box(tin, p(0.307 * a, 0.321, 0), [0.131, 0.026, 0.157], 0.006)
      if (fine) g.pipe(black, p(0.377 * a, 0.32, -0.054), p(0.377 * a, 0.32, 0.054), 0.022, 12)
    }
    if (fine) {
      for (const h of [0.071, 0.309, 0.368])
        g.turn(
          copper,
          c,
          [
            [h, 0.26],
            [h + 0.006, 0.273],
            [h + 0.011, 0.274],
            [h + 0.016, 0.262],
          ],
          n,
          up,
        )
      for (const a of sides)
        for (const z of [-0.083, 0.083])
          rivet(s, p(a * 0.258, 0.321, z), [mul(X, a), Y, mul(Z, a)], 0.018, brass)
    }
  } else {
    g.turn(
      stone,
      c,
      [
        [0.025, 0.208],
        [0.054, 0.253],
        [0.126, 0.292],
        [0.166, 0.294],
        [0.209, 0.315],
        [0.228, 0.309],
        [0.23, 0.274],
      ],
      n,
      up,
    )
    g.turn(
      num > 0 ? milk : jade,
      c,
      [
        [0.211, 0.273],
        [0.23, 0.302],
        [0.25, 0.292],
        [0.269, 0.251],
        [0.347, 0.17],
        [0.578, 0.092],
        [0.61, 0.079],
        [0.635, 0.088],
        [0.643, 0.08],
        [0.643, 0.054],
      ],
      n,
      up,
    )
    g.turn(
      black,
      c,
      [
        [0.608, 0.066],
        [0.643, 0.054],
        [0.643, 0],
      ],
      n,
      up,
    )
    if (fine) {
      for (let j = 0; j < 4; j++) {
        const r = 0.163 - 0.01 * j,
          h = 0.358 + j * 0.027
        g.turn(
          num > 0 ? m.inlay : brass,
          c,
          [
            [h, r - 0.008],
            [h + 0.005, r + 0.008],
            [h + 0.012, r + 0.005],
            [h + 0.018, r - 0.009],
          ],
          n,
          up,
        )
      }
      for (let j = 0; j < 23; j++) {
        const a = (j * tau) / 23
        const pt = (h: number, r: number) => p(r * Math.sin(a), h, r * Math.cos(a))
        g.pipe(copper, pt(0.112, 0.283), pt(0.164, 0.293), 0.007, 6, 0.011)
      }
    }
  }
}

function pantry(s: Shop) {
  const { g, m, theme, fine } = s
  const finish = theme === 'alpine' ? jade : theme === 'ice' ? m.panel : m.inlay
  // Drainboard and caddy. The steel splashback is carried up the back wall.
  presswork(s, m.frame, [1.606, 0.494, -1.733], up, 2.185, 0.616, 0.795, 0.056, 0.015, tin)
  presswork(s, tin, [1.606, 0.906, -1.723], up, 2.276, 0.664, 0.078, 0.051, 0.012, bright)
  presswork(s, m.glass, [1.235, 0.945, -1.721], up, 0.857, 0.505, 0.014, 0.058, 0.004)
  formedTube(
    g,
    bright,
    [
      [1.235, 0.91, -1.969],
      [1.235, 1.345, -1.969],
      [1.235, 1.345, -1.703],
      [1.235, 1.258, -1.703],
    ],
    0.022,
    0.065,
    fine ? 12 : 6,
  )
  g.band(black, [1.235, 1.261, -1.703], -0.005, 0.038, 0.028, 0.018, 0.003, 12, up)
  for (let j = 0; j < 3; j++) {
    const x = 0.934 + 0.664 * j
    presswork(s, finish, [x, 0.511, -1.429], front, 0.644, 0.682, 0.034, 0.021, 0.004)
    if (fine) {
      pull(s, [x, 0.749, -1.415], 0.249, 0.012, 0.049)
      cornerBolts(s, [x, 0.511, -1.412], front, 0.566, 0.576, 0.007)
    }
  }
  if (fine) {
    for (let i = 0; i < 11; i++)
      g.box(bright, [1.768 + 0.079 * i, 0.943, -1.743], [0.019, 0.012, 0.41], 0.004)
    for (const a of sides) {
      const p: V = [1.235 + a * 0.114, 0.938, -1.953]
      g.turn(
        bright,
        p,
        [
          [0, 0.033],
          [0.052, 0.029],
          [0.056, 0.024],
          [0.073, 0.011],
        ],
        12,
        up,
      )
      g.box(a < 0 ? lacquer : m.inlay, add(p, [0, 0.069, 0]), [0.09, 0.016, 0.02], 0.003)
    }
    g.turn(
      black,
      [1.235, 0.952, -1.631],
      [
        [0, 0.06],
        [0.001, 0.051],
        [0.001, 0],
      ],
      18,
      up,
    )
  }
  dishes(s, [1.884, 0.945, -1.694], 4)
  dishes(s, [2.214, 0.945, -1.694], 6)
  for (const x of [0.684, 1.652, 2.596]) {
    g.box(black, [x, 1.857, -2.056], [0.063, 1.63, 0.067], 0.009)
    if (fine)
      for (let i = 0; i < 6; i++)
        g.box(bright, [x, 1.191 + i * 0.239, -2.036], [0.059, 0.018, 0.035], 0.003)
  }
  if (theme === 'ice') {
    for (let i = 0; i < 3; i++) {
      const x = 0.953 + 0.684 * i
      presswork(s, m.panel, [x, 2.054, -1.864], front, 0.666, 1.12, 0.459, 0.068, 0.01, m.inlay)
      presswork(s, black, [x, 2.063, -1.631], front, 0.571, 0.963, 0.036, 0.039, 0.007)
      presswork(s, m.glass, [x, 2.063, -1.609], front, 0.524, 0.924, 0.029, 0.033, 0.004, m.trim)
      g.box(m.glow, [x, 2.474, -1.596], [0.42, 0.017, 0.011], 0.004)
      if (fine) {
        pull(s, [x, 1.674, -1.601], 0.286, 0.011, 0.043)
        for (let j = 0; j < 8; j++) g.box(m.trim, [x, 1.781 + 0.023 * j, -1.598], [0.421, 0.006, 0.01])
      }
    }
  } else {
    for (let j = 0; j < 2; j++) {
      const y = 1.581 + j * 0.544
      presswork(s, finish, [1.646, y, -1.863], up, 2.172, 0.492, 0.054, 0.049, 0.009, copper)
      for (const x of [0.684, 1.652, 2.596])
        g.beam(tin, [x, y - 0.213, -2.041], [x, y, -1.682], 0.022, 0.041, 0.004)
      for (let k = 0; k < 6; k++) {
        const x = 0.819 + k * 0.326
        const h = 0.2 + 0.092 * Math.cos(k * 2.903 + j * 0.364) ** 2
        const c: V = [x, y + 0.024, -1.834]
        if (theme === 'badlands' && j === 0) {
          // Open strings of peppers suspended from a steel picket.
          g.pipe(tan, c, add(c, [0, 0.5, 0]), 0.004, 6)
          for (let l = 0; l < (fine ? 7 : 3); l++) {
            const t = l * 2.4 + k
            const a = add(c, [0, 0.455 - 0.047 * l, 0])
            const b = add(a, [0.059 * Math.sin(t), -0.047, 0.059 * Math.cos(t)])
            g.pipe(shade(lacquer, 1 + 0.31 * Math.cos(k * 2.942 + l)), a, b, 0.024, fine ? 9 : 5, 0.006)
            if (fine)
              strand(
                g,
                metal.grit(0x53663c),
                bezier(
                  add(a, [0, 0.017, 0]),
                  a,
                  a,
                  add(a, [0.009 * Math.sin(t), -0.02, 0.009 * Math.cos(t)]),
                  5,
                ),
                0.006,
                6,
              )
          }
          continue
        }
        const jar = [milk, metal.glass(0x654224), m.inlay, metal.glass(0x3e563f), milk, lacquer][
          (k + 3 * j) % 6
        ]
        g.turn(
          jar,
          c,
          [
            [0, 0.087],
            [0.013, 0.101],
            [h - 0.029, 0.103],
            [h, 0.081],
            [h + 0.021, 0.078],
          ],
          fine ? 16 : 7,
          up,
        )
        g.turn(
          copper,
          c,
          [
            [h + 0.012, 0.075],
            [h + 0.017, 0.085],
            [h + 0.035, 0.084],
            [h + 0.04, 0.073],
            [h + 0.04, 0],
          ],
          fine ? 16 : 7,
          up,
        )
        if (fine) {
          g.turn(
            k % 2 ? milk : tan,
            c,
            [
              [0.067, 0.098],
              [0.073, 0.104],
              [0.154, 0.105],
              [0.162, 0.101],
            ],
            16,
            up,
          )
          g.box(m.frame, add(c, [0, 0.128, 0.105]), [0.078, 0.012, 0.018], 0.004)
          for (let i = 0; i < 3; i++)
            g.box(k % 2 ? jade : black, add(c, [0, 0.113 - 0.01 * i, 0.103]), [
              0.064 - 0.007 * i,
              0.004,
              0.015,
            ])
        }
      }
    }
  }
}
const tan = metal.grit(0xab885c)

export function kitchen(s: Shop) {
  hood(s)
  cooktop(s)
  for (const a of sides) kettle(s, hearth + 0.627 * a, a)
  pantry(s)
}
