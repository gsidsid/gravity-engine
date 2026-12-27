// Utility access at the back lane. Separate plant housings leave the
// service doors on either side clear for carts and lift maintenance.
import { limbs, web, zinc, seam, panel } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { type Block } from './section'

export function plant(b: Block) {
  const { g, detail, theme, role, day, wall, reveal, accent, frame, stone, beam } = b
  const t = g.g
  const x = [7.64, -5.941, 10.613, -10.916][role]
  const cold = theme === 'ice',
    dry = theme === 'badlands'
  const y = cold ? 15.685 : dry ? 17.632 : 13.79
  if (!detail) {
    web(g, stone, x, 12.263, [
      [0.013, -27.819],
      [0.013, -18.627],
      [y, -17.681],
      [y, -25.914],
      [y * 0.461, -27.88],
    ])
    web(g, wall, x, 13.944, [
      [y - 0.791, -27.277],
      [y - 0.411, -17.691],
      [y + 1.026, -17.691],
      [y + 0.693, -26.674],
    ])
    t.box(frame, [x, 4.417, -27.69], [9.911, 8.413, 1.381])
    panel(g, tile.shutter, x, 4.11, -28.423, 8.537, 7.277)
    t.box(beam, [x, 8.737, -27.689], [10.872, 0.874, 3.489])
    t.box(day, [x, 8.448, -29.417], [6.784, 0.254, 0.177])
    for (const s of limbs) {
      t.beam(reveal, [x + s * 5.566, 0.162, -27.862], [x + s * 5.566, y, -25.988], 0.896, 0.883)
      const p = s * 29.28
      t.box(frame, [p, 11.16, -21.437], [19.856, 1.219, 5.417])
      t.box(accent, [p, 11.372, -24.07], [18.246, 0.519, 0.348])
      t.beam(wall, [p - s * 7.518, 9.224, -19.809], [p - s * 7.796, 11.261, -23.344], 0.691, 0.943)
      if (dry) t.pipe(beam, [p + s * 7.3, 1.663, -19.92], [p + s * 7.3, 10.661, -23.21], 0.923, 7)
    }
    return
  }
  for (const s of limbs) {
    const q = s * 29.28
    t.box(frame, [q, 11.469, -23.996], [18.711, 0.683, 0.291])
    for (let j = 0; j < 5; j++) {
      const c = q - 8.153 + j * 4.077
      t.box(zinc, [c, 12.249, -23.931], [0.113, 1.274, 0.147])
      t.box(day, [c, 10.533, -22.883], [1.574, 0.152, 0.279])
      t.beam(beam, [c, 8.979, -19.579], [c, 10.731, -23.634], 0.438, 0.247)
    }
    t.box(reveal, [q, 12.781, -23.931], [16.572, 0.116, 0.081])
    t.box(zinc, [q, 12.238, -23.931], [16.573, 0.087, 0.084])
    const p = x + s * 5.71
    t.pipe(frame, [p, 1.567, -26.915], [p, 8.831, -28.334], 0.442, 7)
    t.pipe(zinc, [p, 8.573, -28.351], [p, y - 0.429, -26.769], 0.387, 7)
    for (let j = 0; j < 6; j++) {
      const yy = y - 0.838 - j * 0.591
      const z = -26.097 - 0.221 * (y - yy)
      t.box(j === 0 ? accent : frame, [x + s * 2.144, yy, z], [3.415, 0.304, 0.546])
    }
    t.box(seam, [p, 0.327, -27.297], [1.321, 0.618, 1.737])
  }
}
