// A continuous public passage sits behind the shops. At street level the
// central entrance is set well back, between two independently let rooms.
import { core, limbs, panel, web, zinc, windows } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { legend, label } from '../../port/legends'
import { type V } from '../../vessel/geometry'
import { bed, type Block } from './section'

function passage(b: Block, s: number) {
  const { g, detail, theme, wall, day, beam, glass, frame, accent } = b
  const t = g.g
  const x = s * 47.16
  if (!detail) {
    // Four cheeks meet the next bridge precisely and the last door is
    // set back into the landing so a terminal bay may be used alone.
    const corner = (a: number, y: number, z: number): V => [s * a, y, z]
    for (const k of limbs) {
      const y = k > 0 ? 18 : 12
      t.face([corner(42, y, -4.5), corner(52, y, -4.5), corner(52, y, 4.5), corner(42, y, 4.5)], wall, [
        0,
        k,
        0,
      ])
      const z = k * 4.5
      t.face([corner(42, 12, z), corner(52, 12, z), corner(52, 18, z), corner(42, 18, z)], glass, [
        0,
        0,
        k,
      ])
      t.box(beam, [x, 15 + k * 2.697, 0], [9.436, 0.59, 9.478])
      t.box(accent, [s * 51.682, 15, z], [0.578, 5.982, 0.464])
    }
    t.box(frame, [s * 51.527, 15, 0], [0.318, 5.346, 8.921])
    t.beam(
      theme === 'alpine' ? wall : beam,
      [s * 40.81, 6.612, 2.349],
      [s * 49.811, 12.091, 2.349],
      1.334,
      1.59,
    )
  } else {
    g.face(tile.equipment, s * 51.716, 14.56, 0, 4.468, 3.894, s)
    for (const k of limbs) {
      t.box(day, [s * 51.792, 15.397, 2.866 * k], [0.154, 3.997, 0.197])
      t.box(zinc, [s * 51.678, 15.044, 4.041 * k], [0.388, 5.976, 0.276])
      t.beam(frame, [s * 46, 12.056, 4.536 * k], [s * 48.389, 17.721, 4.536 * k], 0.391, 0.282)
      t.beam(wall, [s * 43.591, 11.962, 4.648 * k], [s * 48.248, 15.216, 4.648 * k], 0.677, 0.432)
    }
  }
}

function stairs(b: Block, s: number, z: number) {
  const { g, detail, reveal, frame, accent, day } = b
  const t = g.g
  const p = (f: number, k = 0, h = 0): V => [s * (11 + f * 16.85), 0.093 + 8.178 * f + h, z + 2.032 * k]
  if (!detail) {
    t.beam(frame, p(0.009), p(0.991), 0.366, 4.39)
    t.box(reveal, [s * 30.66, 7.93, z - 1.138], [6.873, 0.744, 7.213])
    for (const k of limbs) t.beam(accent, p(0, k, 0.593), p(1, k, 0.593), 1.081, 0.273)
  } else {
    // The top flight meets the first sheltered landing. The individual
    // tread noses are visible from the side as well as from the road.
    const count = 44
    for (let i = 0; i < count; i++) {
      const [x, y, w] = p((i + 0.5) / count)
      t.box(i % 11 === 0 ? reveal : frame, [x, y + 0.176, w], [16.85 / count, 0.259, 3.834])
    }
    for (const k of limbs) {
      t.beam(day, p(0, k, 0.924), p(1, k, 0.924), 0.107, 0.32)
      t.beam(zinc, p(0, k, 1.222), p(1, k, 1.222), 0.163, 0.198)
      t.box(frame, [s * (30.03 + k * 1.858), 4.047, z + 0.796], [0.458, 8.046, 0.537])
    }
    t.box(frame, [s * 30.819, 8.924, z + 2.337], [6.522, 1.297, 0.239])
    t.box(zinc, [s * 30.819, 9.576, z + 2.337], [6.578, 0.116, 0.338])
  }
}

// Projecting shop signs are read from along the street as well as on
// approach. Different trades use a cup, a lantern, or a chevron.
function trade(b: Block, x: number, z: number, id: number) {
  const { g, detail, day, evening, wood, frame } = b
  const t = g.g,
    lip = id % 2 ? day : evening
  if (!detail) {
    t.box(frame, [x, 4.638, z], [1.937, 3.62, 0.617])
    t.box(wood, [x, 6.129, z - 0.633], [2.293, 0.416, 2.136])
    t.box(lip, [x, 6.249, z + 0.46], [1.839, 0.187, 0.207])
    t.box(lip, [x, 3.263, z + 0.308], [1.297, 0.154, 0.145])
    return
  }
  const at = (u: number, h: number): V => [x + u, 4.627 + h, z + 0.351]
  if (id % 3 === 0) {
    t.beam(lip, at(-0.504, 0.136), at(0.497, 0.136), 0.128, 0.167)
    t.beam(lip, at(-0.326, -0.673), at(0.326, -0.673), 0.127, 0.172)
    for (const k of limbs) {
      t.beam(lip, at(k * 0.51, 0.155), at(k * 0.324, -0.641), 0.138, 0.159)
      t.beam(lip, at(k * 0.13, 0.409), at(k * 0.236, 0.884), 0.118, 0.136)
    }
  } else if (id % 3 === 1) {
    for (const k of limbs) {
      t.beam(lip, at(0, 0.911), at(k * 0.618, 0), 0.179, k > 0 ? 0.216 : 0.181)
      t.beam(lip, at(k * 0.618, 0), at(0, -0.861), 0.178, k > 0 ? 0.137 : 0.195)
    }
    t.box(day, at(0, 0), [0.308, 0.481, 0.223])
  } else {
    for (const k of limbs)
      for (const j of [-0.481, 0.27]) {
        t.beam(lip, at(0, j + 0.459), at(k * 0.573, j - 0.168), 0.183, k > 0 ? 0.226 : 0.166)
      }
  }
}

function counter(b: Block, s: number, z: number) {
  const { g, role, detail, wood, beam, wall, day, frame, glass, evening, accent } = b
  const t = g.g,
    x = s * 36.39
  if (!detail) {
    web(g, role === 0 ? accent : wall, x, 12.273, [
      [3.96, z + 0.8],
      [3.99, z + 6.13],
      [4.451, z + 6.13],
      [5.241, z - 0.436],
      [4.144, z - 0.514],
    ])
    t.box(wood, [x, 1.0255, z + 3.556], [8.983, 2.051, 2.132])
    t.box(frame, [x, 2.106, z + 3.556], [9.272, 0.248, 2.44])
    for (const k of limbs) t.box(beam, [x + k * 4.808, 2.089, z + 3.261], [0.231, 4.161, 0.348])
    return
  }
  for (const k of limbs) {
    t.beam(zinc, [x + k * 4.819, 3.216, z + 3.297], [x + k * 4.819, 4.167, z + 5.871], 0.176, 0.151)
    t.box(day, [x + k * 2.692, 3.981, z + 5.413], [4.014, 0.155, 0.249])
    t.box(frame, [x + k * 2.279, 1.116, z + 4.647], [3.938, 1.547, 0.174])
    t.box(glass, [x + k * 2.279, 1.103, z + 4.724], [3.515, 0.994, 0.091])
    for (let j = 0; j < 3; j++) {
      const q = x + k * (1.099 + j * 0.978)
      t.box((j + role) % 2 ? beam : accent, [q, 2.406, z + 3.89], [0.749, 0.461, 0.737])
      t.box(j === 2 ? day : evening, [q, 2.315, z + 4.251], [0.526, 0.071, 0.119])
    }
  }
}

export function street(b: Block) {
  const { g, theme, role, detail, stone, frame, reveal, wall, wood, beam, accent, day, evening } = b
  const t = g.g,
    polar = theme === 'ice',
    dry = theme === 'badlands'
  const z = polar ? 21.917 : dry ? 20.021 : 19.237
  const platform = role === 1 || role === 2
  const color = dry ? 0xff95c8 : polar ? 0xffbf7d : 0xe7ebc5
  if (!detail) {
    core(g, 0, -4, [
      [0, 42, 16.18, 4.77, stone],
      [1.326, 41.6, 15.8, 4.426, stone],
      [9.718, 41.6, 15.8, 4.426, frame],
      [10.43, 43.87, 18.471, 5.317, beam],
      [11.131, 46, 20.334, 5.326, wall],
    ])
    core(g, 0, -1.081, [
      [10.911, 44.937, 20.417, 6.821, wall],
      [12.128, 44.873, 20.491, 6.713, reveal],
      [12.643, 43.681, 19.471, 6.49, frame],
      [17.149, 43.681, 19.471, 6.49, windows(tile.ribbon, tile.windows, tile.glazing, beam)],
      [17.658, 44.839, 20.023, 6.437, frame],
      [18.215, 45.093, 20.942, 6.713, wall],
    ])
    // The head of the entrance stays visible behind the upper walkway.
    panel(g, tile.glazing, 0, 5.456, 11.921, 15.587, 8.19, 1)
    t.box(frame, [0, 1.989, 12.131], [10.734, 3.963, 0.998])
    panel(g, tile.door, 0, 1.833, 12.686, 6.663, 3.558, 1)
    t.box(beam, [0, 4.851, 14.232], [13.138, 0.924, 5.085])
    t.box(day, [0, 4.427, 16.038], [9.631, 0.265, 0.438])
    panel(g, tile.offices, 0, 5.711, -19.935, 35.643, 7.678)
    g.lamp([0, 4.31, 16.424], color, 2.967, -1)
  } else {
    for (let j = -3; j <= 3; j++) {
      const q = j * 1.477
      t.box(zinc, [q, 2.062, 12.738], [0.13, 4.101, 0.284])
      t.box(day, [q + 0.369, 3.815, 12.691], [0.584, 0.116, 0.223])
    }
    legend(
      t,
      role === 1 ? label.transit : role === 2 ? label.lift : label.wayOut,
      [0, 4.894, 16.832],
      3.014,
      0.683,
      0.389,
    )
    for (const k of limbs) {
      t.box(frame, [k * 5.95, 2.237, 15.44], [0.41, 4.454, 0.451])
      t.box(wood, [k * 5.95, 0.63, 15.44], [0.59, 1.195, 0.596])
      t.box(wood, [k * 3.61, 0.303, 18.298], [2.911, 0.606, 0.867])
      t.box(reveal, [k * 3.61, 0.611, 18.298], [3.071, 0.153, 0.906])
    }
  }
  for (const s of limbs) {
    passage(b, s)
    const x = s * 25.323
    const steps = platform && s === (role === 2 ? -1 : 1)
    if (!detail) {
      core(g, x, z - 7.38, [
        [0.014, 16.67, 7.49, 2.66, stone],
        [0.52, 16.347, 7.38, 2.471, frame],
        [9.332, 16.347, 7.38, 2.471, windows(tile.glazing, tile.glazing, tile.glazing, beam)],
        [10.343, 17.489, 8.329, 3.061, wood],
        [11.272, 18.051, 9.881, 3.316, polar ? stone : wall],
      ])
      t.box(beam, [x, 5.656, z + 0.329], [28.379, 0.981, 1.217])
      t.box(s > 0 ? day : evening, [x, 5.595, z + 1.011], [24.764, 0.257, 0.264])
      t.box(wall, [x, 9.71, z + 1.39], [30.829, 0.742, 3.933])
      t.box(wood, [x, 9.586, z + 3.255], [28.418, 0.614, 0.456])
      panel(g, s > 0 ? tile.shutter : tile.vent, s * 28.055, 5.084, -19.963, 14.968, 7.687)
      t.box(stone, [s * 8.47, 0.371, z + 4.773], [2.127, 0.742, 1.996])
      t.beam(frame, [s * 7.972, 10.687, z + 1.868], [s * 16.517, 10.531, z + 0.741], 1.127, 1.846)
      t.beam(
        polar ? wall : beam,
        [s * 8.47, 0.411, z + 4.82],
        [s * 8.47, 10.871, z + 1.606],
        1.259,
        1.326,
      )
      g.lamp([s * 28.2, 5.181, z + 1.441], color, 2.062, -1)
    } else {
      for (const k of limbs) {
        t.box(reveal, [x + k * 12.111, 4.749, z + 0.711], [0.764, 9.487, 0.913])
        t.box(beam, [x + k * 5.268, 4.691, z + 0.711], [0.467, 9.366, 1.118])
        t.box(day, [x + k * 8.621, 9.349, z + 2.133], [6.387, 0.197, 0.324])
      }
      for (let i = 0; i < 6; i++) {
        const q = x + (i - 2.5) * 4.747
        t.beam(frame, [q, 8.662, z + 0.241], [q, 9.746, z + 2.947], 0.267, 0.541)
      }
      t.box(frame, [x, 1.937, z + 0.487], [5.567, 3.874, 1.146])
      panel(g, tile.door, x, 1.741, z + 1.113, 4.251, 3.384, 1)
      t.box(accent, [x, 3.943, z + 0.826], [6.026, 0.307, 1.211])
      t.box(frame, [s * 28.234, 9.293, -21.229], [17.067, 0.727, 4.628])
      for (const k of limbs)
        t.beam(
          reveal,
          [s * 28.3 + k * 6.76, 8.239, -19.708],
          [s * 28.3 + k * 6.76, 9.148, -23.441],
          0.257,
          0.452,
        )
    }
    trade(b, s * 14.87, z + 1.653, role + (s > 0 ? 1 : 3))
    if (steps) stairs(b, s, z + 4.924)
    else {
      counter(b, s, z)
      if (!polar) bed(b, s * 18.41, 0.0765, z + 5.638, 8.637, role + 2)
    }
  }
}
