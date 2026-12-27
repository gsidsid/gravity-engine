// The public room continues under cover onto the street. Each of the
// four uses has its own circulation path between the same two shops.
import { limbs, panel, zinc, seam, web } from '../../headhouses/section'
import { letters } from '../../frontage/sign'
import { tile } from '../../port/kit'
import { legend, label } from '../../port/legends'
import { foil, spire } from '../terminal/profiles'
import { bed, type Block } from './section'

function dining(b: Block) {
  const { g, detail, wall, accent, frame, day, wood, evening } = b
  const t = g.g
  if (!detail) {
    foil(
      g,
      [
        [-16, 6.631, 16, 25, 1.034],
        [-10, 8.213, 12, 29.591, 1.37],
        [0, 9.52, 9, 30.551, 1.481],
        [9, 8.412, 12, 29.232, 1.113],
        [16, 7.031, 16, 26, 1.092],
      ],
      wall,
      accent,
      wood,
    )
    for (const s of limbs) {
      t.beam(wood, [s * 6.79, 0.439, 23.493], [s * 12.221, 7.872, 24.287], 0.77, 0.797)
      t.box(frame, [s * 6.79, 0.419, 23.522], [1.431, 0.822, 1.368])
      t.beam(frame, [s * 6.291, 8.677, 15.033], [s * 10.196, 7.896, 29.061], 0.563, 0.612)
      t.beam(day, [s * 0.431, 9.497, 30.58], [s * 9.156, 8.327, 29.209], 0.277, 0.224)
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 1.794,
        y = 8.861 - 0.124 * Math.abs(x)
      t.beam(wood, [x, y, 14.514], [x, y + 0.417, 29.562], 0.247, 0.341)
      t.pipe(frame, [x, y + 0.71, 23.481], [x, 6.139, 23.481], 0.044, 6)
      t.pipe(i % 2 === 0 ? evening : day, [x, 5.711, 23.481], [x, 6.324, 23.481], 0.347, 7, 0.166)
    }
    for (const s of limbs) {
      const x = s * 4.89
      t.box(frame, [x, 0.499, 24.151], [0.312, 0.998, 2.777])
      t.box(wood, [x, 1.039, 24.151], [1.008, 0.158, 3.183])
      for (const k of limbs) {
        t.box(frame, [x + k * 1.137, 0.267, 24.139], [0.314, 0.534, 2.71])
        t.box(wall, [x + k * 1.137, 0.534, 24.139], [0.613, 0.126, 2.903])
        for (const z of [23.114, 24.17, 25.226])
          t.pipe(zinc, [x + k * 0.31, 1.091, z], [x + k * 0.31, 1.225, z], 0.093, 7)
      }
    }
  }
  for (const s of limbs) bed(b, s * 5.728, 0.0765, 28.462, 5.064, s + 4)
}

function hall(b: Block) {
  const { g, detail, wall, frame, day, evening, accent, beam, glass, reveal } = b
  const t = g.g
  if (!detail) {
    // Two inclined fare gates frame a double-height departure board.
    for (const s of limbs) {
      spire(
        g,
        [
          [0.004, s * 5.679, 24.927, 1.513, 2.792],
          [8.322, s * 6.742, 24.291, 1.137, 2.174],
          [16.672, s * 10, 21.533, 1.495, 3.133],
        ],
        beam,
        reveal,
        accent,
      )
      t.beam(frame, [s * 8.449, 2, 18.442], [s * 8.366, 14.511, 24.788], 1.257, 1.947)
      t.beam(day, [s * 5.193, 1.088, 27.21], [s * 6.484, 8.13, 26.32], 0.317, 0.376)
    }
    web(g, wall, 0, 26.458, [
      [12.784, 15.187],
      [14.327, 28.528],
      [15.388, 29.749],
      [18.967, 17.207],
      [17.935, 13.117],
    ])
    t.box(frame, [0, 10.912, 25.413], [15.487, 7.14, 2.598])
    t.box(glass, [0, 11.81, 26.608], [14.269, 4.522, 0.473])
    panel(g, tile.transit, 0, 11.847, 26.901, 13.99, 4.039, 1)
    t.box(evening, [0, 8.244, 26.757], [12.634, 0.315, 0.193])
  } else {
    legend(t, label.transit, [0, 8.913, 26.824], 4.059, 0.924, 0.483)
    for (const s of limbs) {
      t.box(beam, [s * 5.411, 8.912, 26.868], [3.137, 0.907, 0.432])
      legend(t, s < 0 ? label.stairs : label.lift, [s * 5.411, 8.905, 27.146], 2.84, 0.738, 0.216)
      for (let i = 0; i < 4; i++) {
        const x = s * (1.412 + 1.383 * i)
        t.beam(zinc, [x, 13.843, 14.119], [x, 14.218, 28.13], 0.744, 0.318)
        t.box(day, [x, 7.337, 25.463], [0.291, 0.321, 1.353])
      }
      t.box(beam, [s * 4.822, 0.842, 27.147], [0.893, 1.684, 1.084])
      t.box(glass, [s * 4.822, 1.332, 27.683], [0.712, 0.462, 0.169])
      t.box(day, [s * 4.822, 1.369, 27.772], [0.273, 0.187, 0.031])
    }
  }
}

function hotel(b: Block) {
  const { g, detail, theme, glass, day, wall, accent, frame, wood, reveal } = b
  const t = g.g
  if (!detail) {
    const x = 6.61
    spire(
      g,
      [
        [0.011, x, 21, 2.154, 5.91],
        [6, x, 22, 2.374, 6.015],
        [18, x, 20.491, 2.465, 5.183],
        [22.412, x, 16, 1.91, 5.471],
      ],
      reveal,
      accent,
      glass,
    )
    web(g, theme === 'ice' ? wall : wood, -1.19, 20.422, [
      [4.68, 15.373],
      [4.23, 24.756],
      [4.739, 30.561],
      [5.662, 30.884],
      [6.969, 15.416],
    ])
    t.box(frame, [-1.147, 5.224, 30.191], [19.814, 1.142, 1.869])
    t.box(day, [-1.041, 4.684, 30.598], [16.914, 0.234, 0.536])
    t.beam(wall, [-6.981, 0.424, 28.579], [-7.47, 5.34, 25.165], 0.871, 1.084)
    t.box(reveal, [-6.981, 0.416, 28.734], [1.563, 0.832, 1.6])
    t.beam(day, [x, 6.835, 27.961], [x, 17.213, 25.817], 0.137, 0.656)
    t.box(frame, [x, 8.291, 27.641], [4.031, 1.898, 1.083])
    letters(g, 'LIFT', [x, 8.291, 28.252], [1, 0, 0], [0, -1, 0], 0.974, 0xf7e5ca, true)
  } else {
    for (let j = -3; j <= 3; j++) {
      const q = j * 2.478 - 0.972
      t.beam(frame, [q, 4.738, 16.738], [q, 4.279, 25.262], 0.342, 0.319)
      t.box(day, [q, 4.301, 24.024], [0.146, 0.246, 2.719])
      t.beam(frame, [q, 4.256, 25.09], [q, 4.732, 30.319], 0.363, 0.286)
    }
    panel(g, tile.door, 6.61, 1.85, 27.16, 1.994, 3.146, 1)
    for (let i = 0; i < 5; i++) {
      t.beam(
        zinc,
        [6.011, 10.878 + 1.162 * i, 27.36 - 0.213 * i],
        [7.216, 10.878 + 1.162 * i, 27.36 - 0.213 * i],
        0.23,
        0.727,
      )
    }
    for (const z of [19.711, 23.251, 26.791]) {
      t.pipe(reveal, [-4.998, 0, z], [-4.998, 0.973, z], 0.158, 7)
      t.pipe(day, [-4.998, 0.759, z], [-4.998, 0.931, z], 0.17, 7)
    }
  }
}

function souk(b: Block) {
  const { g, detail, frame, accent, day, evening, wood, wall } = b
  const t = g.g
  // Both alleys have a high translucent strip above a deeper timber
  // canopy, with independent shutters at the front of each stall.
  for (const s of limbs) {
    if (!detail) {
      const x = s * 24.53
      web(g, s === 1 ? wall : wood, x, 33.46, [
        [7.127, 18.19],
        [5.798, 29.661],
        [6.214, 30.777],
        [9.351, 21.364],
        [9.052, 18.574],
      ])
      t.box(frame, [x, 6.367, 30.117], [34.513, 1.068, 1.442])
      t.box(s < 0 ? evening : day, [x, 6.211, 30.879], [32.753, 0.269, 0.174])
      for (const u of [11.51, 26.367, 39.77]) {
        t.box(wood, [s * u, 3.162, 29.834], [0.467, 6.324, 0.537])
        t.beam(frame, [s * u, 5.018, 29.861], [s * u, 7.351, 22.611], 0.493, 0.411)
      }
    } else {
      for (let i = 0; i < 7; i++) {
        const q = s * (11.268 + 4.437 * i)
        t.beam(frame, [q, 8.722, 20.185], [q, 6.573, 30.231], 0.316, 0.182)
        t.box(accent, [q, 6.424, 30.882], [1.499, 0.739, 0.352])
        t.pipe(seam, [q, 6.137, 29.088], [q, 4.987, 29.088], 0.054, 6)
        t.pipe(i % 2 ? day : evening, [q, 4.253, 29.088], [q, 5.387, 29.088], 0.248, 6)
      }
      for (const x of [14.449, 31.117]) {
        t.box(wood, [s * x, 0.541, 27.876], [3.997, 1.082, 1.267])
        t.box(wall, [s * x, 1.073, 27.876], [4.148, 0.137, 1.442])
        for (let i = -1; i <= 1; i++)
          t.box(accent, [s * x + i * 1.161, 1.236, 27.93], [0.979, 0.461, 0.878])
      }
    }
  }
}

export function doors(b: Block) {
  if (b.role === 0) dining(b)
  else if (b.role === 1) hall(b)
  else if (b.role === 2) hotel(b)
  else souk(b)
}
