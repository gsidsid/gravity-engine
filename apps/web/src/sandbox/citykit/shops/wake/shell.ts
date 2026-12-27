import { formedTube, metal } from '../../../port/metalwork'
import { Y, add, type V } from '../../../vessel/geometry'
import { shade, socketHead, tau } from '../../foundry/form.ts'
import { black, brass, bright, sides, up, front, type Shop } from '../joinery.ts'
import { copper, jade, dry, rear, tin, presswork, cornerBolts, feed } from '../bench.ts'

const roofX = -1.238,
  roofZ = -1.478
const brick = metal.ceramic(0x975736)
const slate = metal.grit(0x686558)

function floor(s: Shop) {
  const { g, m, fine, theme } = s
  // The 100 mm deck is a drip tray with the removable wearing courses above.
  // Keep 7 mm between the walkable surface and the lower clearance limit.
  if (theme === 'alpine') {
    presswork(s, m.frame, [0, 0.0475, 0], up, 6.4, 4.8, 0.095, 0.379, 0.009, tin)
    presswork(s, slate, [0, 0.096, 0], up, 6.294, 4.692, 0.008, 0.343, 0.002)
    if (fine) {
      // Honed arcadia-pattern wet floor tiles in a staggered bond.
      for (let row = 0; row < 8; row++)
        for (let i = 0; i < 10; i++) {
          const x = -2.569 + i * 0.541 + (row % 2) * 0.27,
            z = -1.78 + row * 0.532
          g.box(
            shade(slate, 0.91 + 0.067 * Math.sin(row * 53 + i * 17.04)),
            [x, 0.0992, z],
            [0.534, 0.005, 0.525],
            0.001,
          )
        }
      for (let k = 0; k < 2; k++)
        g.box(k ? brass : tin, [0, 0.097, 2.23 + k * 0.046], [5.528, 0.012, 0.009], 0.002)
      for (const x of [-2.677, -2.054, -1.431, -0.808, -0.185, 0.438, 1.061, 1.684]) {
        g.box(black, [x, 0.1, 2.105], [0.594, 0.006, 0.112], 0.002)
        for (let j = 0; j < 13; j++)
          g.box(tin, [x + 0.043 * (j - 6), 0.103, 2.105], [0.023, 0.005, 0.104], 0.001)
      }
    }
  } else if (theme === 'ice') {
    g.loft(
      m.frame,
      [
        [0, 3.136, 2.336, 0.262],
        [0.018, 3.2, 2.4, 0.248],
        [0.082, 3.2, 2.4, 0.248],
        [0.098, 3.15, 2.364, 0.218],
      ],
      [0, 0, 0],
      up,
    )
    for (let i = 0; i < 5; i++) {
      const x = 1.162 * (i - 2)
      presswork(s, m.tread, [x, 0.097, 0.031], up, 1.151, 4.512, 0.01, 0.046, 0.002, black, 2)
      if (fine) {
        g.box(tin, [x, 0.102, 2.106], [1.065, 0.005, 0.156], 0.002)
        for (let k = 0; k < 9; k++)
          g.box(m.seam, [x + 0.111 * (k - 4), 0.104, 2.106], [0.081, 0.004, 0.132], 0.001)
      }
    }
  } else {
    g.loft(
      m.tread,
      [
        [0, 3.2, 2.4, 0.463],
        [0.081, 3.171, 2.365, 0.453],
        [0.1, 3.123, 2.321, 0.422],
      ],
      [0, 0, 0],
      up,
    )
    if (fine) {
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 9; j++) {
          const x = (i - 2.5) * 0.929,
            z = 0.497 * (j - 4)
          g.box(
            shade(brick, 0.76 + 0.11 * Math.sin(i * 9.53 + j * 11.83)),
            [x, 0.099, z],
            [0.922, 0.007, 0.491],
            0.0015,
          )
        }
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 4; i++) {
          g.box(m.inlay, [2.041 + 0.17 * i, 0.103, 2.041 + 0.069 * j], [0.125, 0.006, 0.034], 0.002)
        }
    }
  }
}

function back(s: Shop) {
  const { g, m, theme, fine } = s
  const paint = theme === 'ice' ? m.trim : theme === 'alpine' ? jade : brick
  // Insulated wall sandwich. The top meets each local roof system at a
  // different height. The central flange remains on the same rear datum.
  const top = theme === 'alpine' ? 3.144 : theme === 'ice' ? 3.054 : 2.884
  presswork(
    s,
    paint,
    [0, (top + 0.094) * 0.5, -2.167],
    front,
    5.969,
    top - 0.094,
    0.194,
    0.06,
    0.007,
    m.frame,
  )
  feed(s, 4.8, 0.136)
  if (fine) {
    if (theme !== 'ice') {
      for (let j = 0; j < 7; j++)
        for (let i = 0; i < 11; i++) {
          const x = -2.636 + 0.506 * i + 0.247 * (j % 2),
            y = 1.124 + j * 0.263
          const stock = theme === 'alpine' ? metal.ceramic(0x728883) : brick
          g.box(
            shade(stock, 0.9 + 0.085 * Math.cos(i * 5.476 + j * 1.94)),
            [x, y, -2.068],
            [0.498, 0.254, 0.017],
            0.005,
          )
        }
    } else {
      for (let i = 0; i < 10; i++) {
        const x = -2.567 + i * 0.571
        g.box(i % 3 === 0 ? m.frame : m.panel, [x, 1.918, -2.065], [0.558, 1.938, 0.027], 0.008)
      }
    }
  }
  for (const a of sides) {
    const x = a * 1.564
    presswork(s, black, [x, 0.612, -2.27], rear, 2.43, 0.784, 0.051, 0.087, 0.009)
    presswork(s, m.frame, [x, 0.611, -2.301], rear, 2.38, 0.745, 0.054, 0.081, 0.008, tin)
    if (fine) {
      cornerBolts(s, [x, 0.611, -2.328], rear, 2.239, 0.624, 0.012)
      for (let j = 0; j < 13; j++) {
        const q = x + (j - 6) * 0.127
        g.box(m.seam, [q, 0.566, -2.328], [0.049, 0.279, 0.024], 0.008)
        g.box(m.trim, [q - 0.009, 0.561, -2.337], [0.015, 0.233, 0.011], 0.005)
      }
    }
  }
  if (theme === 'alpine') {
    // Enameled service cupboards with a copper rain leader between the doors.
    for (let j = 0; j < 3; j++) {
      const x = -1.865 + j * 1.865
      presswork(s, m.frame, [x, 1.867, -2.272], rear, 1.809, 1.542, 0.064, 0.082, 0.018, brass)
      presswork(s, shade(jade, 1.18), [x, 1.867, -2.314], rear, 1.744, 1.482, 0.047, 0.076, 0.01)
      if (fine) {
        presswork(s, black, [x, 2.138, -2.333], rear, 1.274, 0.552, 0.028, 0.16, 0.004)
        presswork(s, m.glass, [x, 2.138, -2.351], rear, 1.203, 0.483, 0.019, 0.146, 0.004, tin)
        for (let i = 0; i < 3; i++)
          g.box(copper, [x, 1.314 + i * 0.083, -2.338], [1.192, 0.028, 0.026], 0.004)
        for (const a of sides)
          g.box(brass, [x + a * 0.748, 1.738, -2.343], [0.055, 0.237, 0.059], 0.011)
      }
    }
    g.pipe(copper, [-2.851, 0.119, -2.283], [-2.851, 3.164, -2.283], 0.069, fine ? 16 : 8)
    if (fine)
      for (const h of [0.564, 1.076, 2.273, 2.882])
        g.band(brass, [-2.851, h, -2.283], -0.031, 0.031, 0.083, 0.061, 0.004, 14, up)
  } else if (theme === 'ice') {
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 1.381
      g.loft(
        m.panel,
        [
          [1.062, 0.586, 0.061, 0.037],
          [1.144, 0.668, 0.064, 0.038],
          [2.674, 0.664, 0.061, 0.037],
          [2.954, 0.581, 0.062, 0.038],
        ],
        [x, 0, -2.305],
        up,
      )
      if (fine) {
        g.box(m.inlay, [x, 1.677, -2.363], [1.211, 0.145, 0.028], 0.011)
        for (let k = 0; k < 4; k++)
          g.box(tin, [x + (k - 1.5) * 0.255, 2.178, -2.366], [0.212, 0.703, 0.028], 0.011)
      }
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const x = 0.796 * (i - 3)
      g.beam(m.frame, [x - 0.204, 1.022, -2.298], [x + 0.206, 2.704, -2.298], 0.091, 0.09, 0.013)
    }
    for (let j = 0; j < (fine ? 13 : 5); j++) {
      const y = 1.16 + j * (fine ? 0.114 : 0.342)
      g.beam(
        m.inlay,
        [-2.737, y, -2.323],
        [2.737, y - 0.094, -2.323],
        fine ? 0.05 : 0.112,
        0.048,
        0.008,
      )
    }
    if (fine)
      for (const a of sides)
        formedTube(
          g,
          copper,
          [
            [2.832 * a, 0.1, -2.287],
            [2.832 * a, 2.766, -2.287],
            [2.349 * a, 2.766, -2.287],
            [2.349 * a, 2.766, -2.253],
          ],
          0.027,
          0.031,
          10,
        )
  }
}

function flue(s: Shop) {
  const { g, m, fine, theme } = s
  const p: V = [roofX, 0, roofZ]
  const n = fine ? 32 : 10
  const foot = theme === 'alpine' ? 3.016 : theme === 'ice' ? 3.233 : 2.738
  g.turn(
    m.frame,
    p,
    [
      [foot, 0.247],
      [foot + 0.057, 0.335],
      [3.524, 0.318],
      [3.566, 0.254],
      [3.919, 0.259],
      [3.957, 0.221],
    ],
    n,
    up,
  )
  if (theme === 'alpine') {
    g.turn(
      copper,
      p,
      [
        [3.255, 0.369],
        [3.343, 0.481],
        [3.376, 0.475],
        [3.434, 0.386],
        [3.465, 0.37],
        [3.465, 0.305],
      ],
      n,
      up,
    )
    for (let j = 0; j < (fine ? 5 : 2); j++) {
      const y = 3.568 + j * (fine ? 0.065 : 0.18)
      g.turn(
        j === 4 ? tin : bright,
        p,
        [
          [y, 0.249],
          [y + 0.012, 0.315],
          [y + 0.033, 0.317],
          [y + 0.045, 0.253],
        ],
        n,
        up,
      )
    }
    g.turn(
      black,
      p,
      [
        [3.949, 0.233],
        [3.968, 0.195],
        [4.031, 0.207],
      ],
      n,
      up,
    )
    g.turn(
      jade,
      p,
      [
        [4.031, 0.207],
        [4.024, 0.405],
        [4.038, 0.423],
        [4.093, 0.409],
        [4.191, 0.192],
        [4.2, 0.146],
        [4.2, 0],
      ],
      n,
      up,
    )
  } else if (theme === 'ice') {
    g.loft(
      m.panel,
      [
        [3.344, 0.402, 0.397, 0.182],
        [3.674, 0.368, 0.373, 0.11],
        [3.921, 0.33, 0.341, 0.109],
        [4.013, 0.254, 0.258, 0.092],
      ],
      p,
      up,
    )
    g.band(dry, p, 3.988, 4.176, 0.223, 0, 0.016, n, up)
    g.loft(
      m.inlay,
      [
        [4.112, 0.442, 0.378, 0.12],
        [4.167, 0.412, 0.366, 0.11],
        [4.2, 0.336, 0.303, 0.098],
      ],
      p,
      up,
    )
    if (fine) {
      for (const a of sides) {
        const x = roofX + a * 0.215
        g.box(m.frame, [x, 3.728, roofZ + 0.348], [0.146, 0.375, 0.092], 0.016)
        for (let k = 0; k < 6; k++)
          g.box(
            k === 4 ? m.glow : tin,
            [x, 3.59 + k * 0.056, roofZ + 0.393],
            [0.113, 0.028, 0.028],
            0.004,
          )
      }
      g.band(tin, p, 3.664, 3.722, 0.467, 0.412, 0.01, 8, up)
    }
  } else {
    g.turn(
      m.panel,
      p,
      [
        [2.722, 0.224],
        [2.806, 0.326],
        [2.978, 0.411],
        [3.182, 0.394],
        [3.414, 0.353],
        [3.732, 0.235],
        [3.993, 0.223],
      ],
      n,
      up,
    )
    g.turn(
      black,
      p,
      [
        [3.993, 0.223],
        [4.003, 0.195],
        [4.042, 0.189],
      ],
      n,
      up,
    )
    g.turn(
      copper,
      p,
      [
        [4.042, 0.189],
        [4.051, 0.333],
        [4.118, 0.308],
        [4.174, 0.18],
        [4.2, 0.073],
        [4.2, 0],
      ],
      n,
      up,
    )
    if (fine) {
      for (let i = 0; i < 14; i++) {
        const a = (tau * i) / 14
        const pt = (h: number, r: number) => add(p, [r * Math.sin(a), h, r * Math.cos(a)])
        g.beam(m.inlay, pt(2.968, 0.416), pt(3.579, 0.312), 0.025, 0.042, 0.005)
      }
    }
  }
  if (!fine) return
  for (let j = 0; j < 13; j++) {
    const a = (j * tau) / 13
    const c = add(p, [0.236 * Math.cos(a), 4.007, 0.236 * Math.sin(a)])
    g.beam(brushed, add(c, [0, -0.147, 0]), add(c, [0, 0.117, 0]), 0.016, 0.023, 0.003)
  }
  if (theme === 'alpine')
    for (let j = 0; j < 12; j++) {
      const a = (tau * j) / 12
      socketHead(g, add(p, [0.417 * Math.cos(a), 3.407, 0.417 * Math.sin(a)]), Y, 0.012)
    }
}
const brushed = metal.satin(0x797675)

export function shell(s: Shop) {
  floor(s)
  back(s)
  flue(s)
}
