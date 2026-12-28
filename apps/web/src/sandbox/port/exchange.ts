import { airport } from '../citykit/letterpress/airport'
import { trackside } from '../dispatch/bores'
import { type V } from '../vessel/geometry'
import { Works, carbon, steel, cream, aluminium, blue, tile } from './kit'
import {
  type Yard,
  type Pose,
  course,
  slab,
  facade,
  aerial,
  truss,
  fan,
  strip,
  handrail,
  zinc,
  armour,
  dawn,
  arc,
  marker,
  running,
  shale,
  elevation,
  place,
} from './fabrication'
import { districts } from './layout'

// Towers share a kit of floors, mechanical ledges and window cassettes.
// Their spines, cantilevers and vertical cutbacks give each family its
// own skyline. Only glazing and grilles repeat within a single floor.
function spire(g: Works, family: number) {
  const a: V = [0, 0, 0]
  const high = family === 0,
    transit = family === 1
  const cladding = high ? zinc : transit ? 0x8f8069 : 0x667179
  const cap = high ? 180 : transit ? 161 : 172
  const over = transit ? 1 : 0
  const shift = high ? -7 : transit ? 3.716 : 6.13
  course(g, shale, a, [-0.55, 47, 48, 11], [14, 46, 46, 11], [29, 38, 39, 8], [34, 37, 39, 7])
  slab(g, carbon, [0, 34, 0], [78, 3.713, 84], 8)
  slab(g, armour, [0, 36.18, 0], [81, 1.017, 86], 9)
  course(g, blue, a, [35, 34, 35, 6], [cap - 13, 29 - over * 3, 32, 8, shift], [cap, 24, 28, 7, shift])
  course(
    g,
    steel,
    a,
    [28, 19, 15, 4, 3, 26],
    [cap + 2, 16, 14, 3, shift + 3, 23],
    [cap + 8, 12, 12, 3, shift + 3, 20],
  )
  // The retracted service floors read as deep slots between office belts.
  for (let k = 0; k < 5; k++) {
    const h = 38 + (k * (cap - 42)) / 5,
      t = (cap - 42) / 5 - 3.17
    const xc = (shift * (h - 38)) / (cap - 38)
    const u = k === 3 && transit ? 29 : 37 - k * 1.16,
      v = 34 - k * 0.417
    slab(g, steel, [xc, h + t * 0.5, 0], [u * 2, t, v * 2], 7.373)
    slab(g, cladding, [xc, h + t + 0.68, 0], [2 * u + 2.16, 1.49, 2 * v + 2.84], 7.933)
    for (const s of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        const z = i * 16.71
        g.face(
          i === 1 && k % 2 === 0 ? tile.grid : tile.offices,
          xc + s * (u + 0.118),
          h + t * 0.48,
          z,
          16.23,
          t * 0.887,
          s,
          0xc8c8b6,
        )
        facade(
          g,
          i === -1 && k % 2 === 1 ? tile.armour : tile.offices,
          [xc + 16.38 * i, h + t * 0.478, s * (v + 0.127)],
          15.74,
          t * 0.884,
          'z',
          s,
          cream,
        )
      }
      g.face(
        k % 2 === 0 ? tile.ribbon : tile.ice,
        xc + s * (u + 0.74),
        h + t * 0.94,
        0,
        42.618,
        k % 2 ? 0.373 : 1.479,
        s,
      )
      if (!k || k === 3) g.lamp([xc + s * (u + 1.2), h + t * 0.93, 20.37], arc, 4.737)
    }
  }
  for (const s of [-1, 1]) {
    // Service spine. Vertical guides are inset between a folded cladding
    // blade and an outward-facing strip of safety illumination.
    const side = transit ? -1 : 1
    const b = side * 23.113
    g.beam(armour, [s * 37, 23, b], [s * 31 + shift, cap + 2, b], 6.491, 12.37)
    g.beam(cladding, [s * 39, 23, b + side * 2], [s * 34 + shift, cap + 6, b + side * 2], 4.291, 9.413)
    const x0 = 42 * s,
      x1 = shift + 37 * s
    g.sheet(
      high ? tile.orange : tile.ice,
      cream,
      [
        [x1, cap, b + 1],
        [x1, cap, b - 1],
        [x0, 22, b - 1],
        [x0, 22, b + 1],
      ],
      [s, 0, 0],
    )
    g.beam(blue, [x0, 19, b - 2], [x1, cap + 3, b - 2], 1.056)
    g.beam(cladding, [s * 32, 14, -b], [s * 24 + shift, cap - 17, -b], 4.23, 6.319)
    g.box(steel, [s * 39.69, 16.341, 0], [6.819, 21.127, 54.671])
    g.face(tile.grid, s * 43.19, 16.341, 0, 53.471, 20.819, s)
    g.box(shale, [s * 38.38, 22.184, 0], [12.928, 2.817, 57.317])
    g.face(tile.ribbon, s * 44.901, 22.156, 0, 47.315, 1.132, s)
    g.lamp([s * 45.06, 21.992, -16.417], running, 3.183)
    g.lamp([shift + s * 25.06, cap + 3, 22], marker, 5.952, 1)
    if (transit) {
      for (const k of [0, 1]) {
        const y = 83 + k * 49
        slab(g, carbon, [shift * 0.46, y, 0], [88, 6.1, 83], 13)
        slab(g, zinc, [shift * 0.46, y + 3.189, 0], [91, 1.86, 85], 12.5)
        g.face(tile.ice, shift * 0.46 + s * 44.1, y - 1.45, 0, 54, 0.73, s)
      }
    }
  }
  if (high) {
    // Recess behind the crest for rooftop communications and hoist gear.
    slab(g, zinc, [shift, cap, 0], [60.712, 5.413, 64.131], 6.626)
    slab(g, steel, [shift, cap + 3.318, 0], [55.376, 1.382, 59.175], 6.072)
    for (const s of [-1, 1]) {
      g.face(tile.ribbon, shift + s * 30.468, cap - 0.198, 0, 40.661, 2.131, s)
      fan(g, shift + s * 14.267, cap + 4.013, 7.344, 6.016)
    }
  } else {
    course(
      g,
      cladding,
      a,
      [cap - 8, 31, 34, 7, shift],
      [cap + 5, 29, 26, 6, shift, 4],
      [cap + 8, 28, 19, 5, shift, 9],
    )
    for (const t of [-1, 1]) fan(g, shift + t * 11.59, cap + 8.153, -6.621, 6.742)
    if (!transit) {
      g.box(blue, [3.22, cap * 0.817, 33.861], [38, 13.471, 4.132])
      facade(g, tile.sector, [3.22, cap * 0.817, 36.03], 36.342, 11.73, 'z', 1)
    }
  }
  aerial(g, [shift, cap + 5.14, -20.774], high ? 12.718 : 22.391)
  aerial(g, [shift + 5.317, cap + 5.14, -15.724], 10.612)
}

function arcade(g: Works) {
  course(g, steel, [0, 0, 0], [-0.6, 58, 93, 13], [8, 58, 93, 13], [27, 48, 86, 11], [41, 47, 79, 9])
  slab(g, carbon, [0, 42, 0], [112, 4, 181], 14)
  slab(g, armour, [0, 44.2, 0], [115, 1.736, 185], 14)
  course(g, shale, [0, 0, 0], [45, 43, 78, 9], [57, 46, 77, 9], [74, 39, 68, 7], [83, 34, 57, 8])
  for (const s of [-1, 1]) {
    for (let j = -2; j <= 2; j++) {
      const z = j * 30.219
      g.box(blue, [s * 47.342, 19.361, z], [9.179, 22.518, 28.643])
      g.face(j % 3 === 1 ? tile.grid : tile.hangar, s * 52.014, 19.511, z, 26.81, 21.445, s)
      g.face(tile.ribbon, s * 47.719, 34.488, z, 28.521, 4.863, s)
      g.beam(zinc, [s * 57.288, 3.671, z - 14.387], [s * 49.416, 42.314, z - 14.387], 3.372, 2.85)
      g.face(tile.orange, s * 55.014, 42.172, z, 13.612, 0.424, s)
      g.lamp([s * 56.235, 41.259, z], dawn, 3.723)
      g.sheet(
        j % 3 === 0 ? tile.grid : tile.offices,
        cream,
        [
          [s * 40, 71.263, z * 0.833 - 11.6],
          [s * 40, 71.263, z * 0.833 + 11.6],
          [s * 47, 55.821, z * 0.833 + 11.6],
          [s * 47, 55.821, z * 0.833 - 11.6],
        ],
        [s, 0, 0],
      )
    }
    g.face(tile.cladding, s * 45.116, 50.167, 0, 116.372, 8.131, s)
    for (let j = -2; j <= 2; j++) {
      const x = 14.163 * j
      g.sheet(
        j % 2 ? tile.cladding : tile.grid,
        cream,
        [
          [x * 0.76 - 5.176, 74.142, s * 68.33],
          [x * 0.76 + 5.176, 74.142, s * 68.33],
          [x + 6.739, 55.263, s * 77.92],
          [x - 6.739, 55.263, s * 77.92],
        ],
        [0, 1, s],
      )
      g.beam(
        zinc,
        [x + 6.876, 55.313, s * 78.431],
        [x * 0.76 + 5.326, 74.917, s * 68.616],
        1.114,
        0.886,
      )
      g.beam(
        steel,
        [x * 0.76 + 5.326, 74.917, s * 68.616],
        [x * 0.719 + 4.627, 83.163, s * 57.8],
        1.212,
        0.856,
      )
      g.box(blue, [x, 48.893, s * 76.839], [13.931, 7.161, 5.871])
      facade(g, tile.ribbon, [x, 49.537, s * 79.864], 13.517, 2.243, 'z', s)
    }
    facade(g, tile.windows, [0, 35.274, s * 83.121], 62.619, 7.237, 'z', s)
    facade(g, tile.equipment, [0, 20.4, s * 89.771], 68.361, 16.143, 'z', s)
    for (let j = 0; j < 3; j++) fan(g, s * 16.48, 83.095, (j - 1) * 28.713, 8.739)
    handrail(g, [s * 53.617, 45.08, -70], [s * 53.617, 45.08, 70], 16)
  }
  aerial(g, [0, 81.316, -37.621], 15.618)
}

// The passenger terminal has three stacked decks and cantilevered boarding
// promenades which shade the freight docks below.
function concourse(g: Works) {
  const a: V = [0, 0, 0]
  course(g, blue, a, [-0.61, 232, 121, 39], [18, 238, 112, 43], [31, 232, 103, 52])
  slab(g, steel, [0, 31.921, 0], [521, 4, 269], 59)
  slab(g, armour, [0, 35, 0], [530, 3.587, 273], 59.2)
  course(
    g,
    shale,
    a,
    [36.356, 194, 86, 26],
    [41.124, 185, 83, 26],
    [63, 168, 59, 24],
    [68, 149, 53, 19],
  )
  slab(g, zinc, [0, 68.669, 0], [315, 3.417, 123], 24)
  slab(g, steel, [0, 71.292, 0], [310, 2.061, 118], 26)
  for (const s of [-1, 1]) {
    for (let j = -4; j <= 4; j++) {
      const x = j * 38.616
      g.box(steel, [x, 14.864, s * 110.383], [34.819, 27.14, 14.194])
      facade(g, j % 3 === 0 ? tile.hangar : tile.grid, [x, 14.828, s * 117.72], 32.813, 25.631, 'z', s)
      g.beam(armour, [x - 18.89, 2.713, s * 111.46], [x - 18.89, 31.626, s * 130.831], 4.183, 3.993)
      g.box(carbon, [x, 24.662, s * 122.169], [37.66, 2.14, 9.818])
      facade(g, tile.ice, [x, 24.55, s * 127.19], 19.391, 0.838, 'z', s)
      g.lamp([x, 24.114, s * 127.663], j % 3 ? running : arc, 4.171)
      g.sheet(
        j % 4 === 0 ? tile.grid : tile.offices,
        cream,
        [
          [x * 0.84 - 15, 61.573, s * 61.891],
          [x * 0.84 + 15, 61.573, s * 61.891],
          [x * 0.84 + 16.28, 41.721, s * 84.446],
          [x * 0.84 - 16.28, 41.721, s * 84.446],
        ],
        [0, 1, s],
      )
      g.beam(
        zinc,
        [x * 0.84 - 16.316, 64.211, s * 60.021],
        [x * 0.84 - 16.316, 41.483, s * 85.185],
        1.872,
        2.163,
      )
      if (Math.abs(j) < 4) g.roof(tile.deck, x, 36.859, s * 110.461, 37.96, 42.428, aluminium)
    }
    g.box(carbon, [0, 56.799, s * 78.136], [131.557, 13.619, 11.81])
    g.beam(cream, [-182.731, 34.511, s * 137.011], [182.731, 34.511, s * 137.011], 1.14)
    facade(g, tile.orange, [0, 35.392, s * 137.184], 303.181, 0.813, 'z', s)
    for (const t of [-1, 1]) {
      g.lamp([191 * t, 36.772, s * 136.902], dawn, 6.761)
      g.box(carbon, [207 * t, 34.166, s * 57.389], [49.616, 6.173, 50.611])
      g.roof(tile.platform, 207 * t, 37.387, s * 57.389, 48.661, 49.11)
      for (let j = 0; j < 5; j++) fan(g, 24.712 * t + t * j * 21.373, 72.338, s * 28.981, 7.794)
    }
    g.box(blue, [114 * s, 73.72, 0], [22.861, 5.123, 34.69])
    g.roof(tile.vent, 114 * s, 76.41, 0, 18.641, 32.642)
    for (let j = -3; j <= 3; j++) {
      const z = j * 13.785
      g.sheet(
        j % 2 ? tile.grid : tile.cladding,
        cream,
        [
          [s * 168.72, 63.34, z * 0.731 - 4.78],
          [s * 168.72, 63.34, z * 0.731 + 4.78],
          [s * 185.921, 41.238, z + 6.44],
          [s * 185.921, 41.238, z - 6.44],
        ],
        [s, 1, 0],
      )
      g.beam(
        zinc,
        [s * 169.137, 63.278, z * 0.731 + 5.041],
        [s * 186.147, 41.232, z + 6.633],
        1.192,
        1.333,
      )
      g.box(steel, [s * 190.741, 38.631, z], [12.86, 4.912, 13.547])
      facade(g, tile.ribbon, [s * 197.351, 39.176, z], 13.186, 1.943, 'x', s)
    }
    for (const t of [-1, 1]) {
      g.beam(blue, [s * 187, 41, t * 48], [s * 169, 64, t * 36], 2.217, 3.923)
      g.beam(armour, [s * 188, 40, t * 48], [s * 237, 40, t * 48], 1.771)
      fan(g, s * 215.81, 37.621, t * 53.12, 10.393)
      g.box(steel, [s * 225.149, 9.583, t * 51.719], [37.472, 21.362, 16.316])
      g.face(tile.equipment, s * 244, 10.337, t * 51.819, 14.212, 18.427, s)
      g.lamp([s * 245.613, 21.116, t * 51.72], arc, 4.731)
      g.beam(zinc, [s * 250, 2, t * 59], [s * 258.628, 32, t * 59], 5.631, 4.123)
    }
    g.box(blue, [s * 253, 29.627, 0], [14, 11.678, 91.125])
    truss(g, [s * 245, 12, -58], [s * 245, 12, 58], [0, 19.32, 0], 7, 1.71)
    strip(g, tile.transit, [s * 246.18, 15, -58], [s * 246.18, 15, 58], 11, [s, 0, 0])
  }
}

export function exchange(y: Yard) {
  for (const [i, row] of districts.spires.entries()) {
    const [x, z] = row,
      kind = i % 3
    const turn = (i % 4) * 2
    trackside(y, row, 'Exchange • tower ' + kind, (g) => spire(g, kind), place(row, 49, 49, 201, turn))
    if (i % 3 === 1) {
      const h = elevation(x, z) + row[4] * 0.46
      y.lights.lamp([x + row[2] * 0.89, h, z], arc, 4.16)
    }
  }
  for (const row of districts.arcades)
    trackside(y, row, 'Exchange • arcades', arcade, place(row, 61, 96, 100))
  const plans: Pose[] = districts.terminal.map(([x, z, u, v, h], i) => {
    const base = elevation(x, z)
    return [x, base, i ? z : z + 51, i ? 2 : 0, u / 281, (h - base) / 78, (i ? v : 124) / 154]
  })
  y.order('Exchange • passenger terraces', concourse, ...plans)
  // The two passenger terraces use different width, depth and height
  // factors. Fit the letters to the installed apertures of each one.
  for (const pose of plans)
    for (const s of [-1, 1]) {
      airport(y.lights, 'terrace', [0, 56.74, s * 84.238], 'z', s, 128.193, 12.957, pose)
      // The upper ledge projects to 265 m starting at y=33.2065.
      // Hang below it and in front of the 260.5 m steel fascia.
      airport(y.lights, 'wing', [s * 260.943, 28.5, 0], 'x', s, 84.773, 8.32, pose)
    }
}
