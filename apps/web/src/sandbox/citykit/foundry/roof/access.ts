// Common harness interface. The climbing gauge fixes the rail centres,
// toe depth and eleven footholds independently of the stack section.
import { formedTube } from '../../../port/metalwork.ts'
import { add, Y, Z, type V } from '../../../vessel/geometry.ts'
import { sides, socketHead } from '../form.ts'
import { weep } from '../wear.ts'
import { ash, emergency, iron } from './field.ts'
import { black, bright, front, rubber, steel, type Plant } from './stock.ts'

export function serviceLadder(p: Plant, stand: number) {
  const { g, fine, n } = p
  for (const s of sides) {
    const x = s * 0.272
    g.beam(iron, [x, 0.145, 1.081], [x, 3.328, 1.081], 0.061, 0.068, 0.005)
    g.beam(black, [x, 0.189, 1.076], [x, 3.358, 1.076], 0.031, 0.086, 0.004)
    for (const y of [0.384, 1.761, 2.847]) {
      const base: V = [x, y, stand]
      g.beam(p.frame, base, [x, y, 1.084], 0.056, 0.071, 0.005)
      g.beam(steel, add(base, [0, -0.147, 0]), [x, y, 1.041], 0.022, 0.032)
      g.box(black, [x, y, 1.113], [0.094, 0.108, 0.032], 0.006)
      if (fine) {
        g.box(steel, base, [0.141, 0.19, 0.053], 0.008)
        for (const q of sides) socketHead(g, add(base, [q * 0.046, 0.061, 0.0265]), Z, 0.013)
        socketHead(g, [x, y, 1.129], Z, 0.017)
      }
    }
    formedTube(
      g,
      iron,
      [
        [x, 3.191, 1.082],
        [x, 3.451, 1.082],
        [s * 0.374, 3.534, 0.925],
        [s * 0.393, 3.327, stand + 0.029],
      ],
      0.028,
      0.078,
      fine ? 11 : 6,
    )
    g.pipe(rubber, [x, 3.134, 1.081], [x, 3.32, 1.081], 0.044, n)
    if (!fine) continue
    for (let i = 0; i < 11; i++) {
      const y = 0.293 + 0.275 * i
      g.box(p.frame, [x, y, 1.08], [0.091, 0.073, 0.082], 0.009)
      socketHead(g, [x, y, 1.121], Z, 0.012)
      if (i % 4 === 1) weep(g, [x, y, 1.121], [0.001, -0.026, 0], Z, 0.014, 786 + i)
    }
  }
  for (let i = 0; i < 11; i++) {
    const y = 0.293 + 0.275 * i
    g.beam(i === 0 || i === 10 ? emergency : steel, [-0.274, y, 1.081], [0.274, y, 1.081], 0.038, 0.04)
    if (fine) {
      for (const s of sides)
        g.box(s < 0 ? ash : iron, [0, y + 0.019, 1.081 + s * 0.011], [0.433, 0.008, 0.009], 0.002)
      for (let j = 0; j < 7; j++) {
        const x = -0.162 + 0.054 * j
        g.box(iron, [x, y + 0.004, 1.101], [0.019, 0.007, 0.003])
      }
    }
  }
  // Independent safety runner and top-stop eye, behind the step plane.
  g.pipe(bright, [0, 0.298, 1.048], [0, 3.271, 1.048], 0.009, fine ? 12 : 6)
  for (const y of [0.293, 3.043]) {
    g.box(p.trim, [0, y, 1.056], [0.042, 0.084, 0.042], 0.006)
    g.pipe(steel, [0, y + 0.014, 1.047], [0, y + 0.118, 1.047], 0.017, n)
    if (fine) socketHead(g, [0, y + 0.042, 1.056], Y, 0.008)
  }
  g.band(iron, [0, 3.307, 1.048], -0.018, 0.018, 0.059, 0.027, 0.005, n, front)
}
