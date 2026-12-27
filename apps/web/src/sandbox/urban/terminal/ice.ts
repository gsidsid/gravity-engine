// The polar station has transverse storm cells. Thick concrete returns
// shield the glazed east and west faces and carry a bank of heated vents
// above each hall. All sections are dimensioned in the YZ plane.
import { core, limbs, web, zinc, brass, seam, panel } from '../../headhouses/section'
import { tile } from '../../port/kit'
import type { V } from '../../vessel/geometry'
import { type Terminal, watch, beacon, runwayLight, spire } from './profiles'

function cell(p: Terminal, x: number, u: number, h: number) {
  const { g, detail, rib, trim, shell, glass, light, frame, flank, dark } = p
  const t = g.g
  const clear = u - 6.47
  // Under the raked lintel the bronze pressure glass cants towards the
  // apron. The foot and the head of every mullion land on the same plane.
  const pane = (f: number, k: number, d = 0): V => [x + clear * f, 55 + (h - 69) * k, 70 + 11 * k + d]
  const a = h - 14
  if (!detail) {
    web(g, dark, x, u * 2 - 0.8, [
      [46, -82],
      [47, 39],
      [62, 59],
      [a, 69],
      [h - 5, -31],
      [h - 14, -83],
    ])
    web(g, frame, x, u * 2 - 5, [
      [42, -78],
      [51, -74],
      [h + 4, -70],
      [h - 1, -84],
      [77, -94],
      [58, -92],
    ])
    web(g, glass, x, clear * 2 + 0.495, [
      [49, 27],
      [55, 70],
      [a, 81],
      [a + 3, 53],
    ])
    // A thick three-layer roof with a warm gutter beneath the snow stop.
    web(g, trim, x, clear * 2 + 2.18, [
      [a - 2.071, 68],
      [a - 0.81, 87],
      [a + 4, 85],
      [a + 4.4, 54],
    ])
    web(g, shell, x, u * 2 - 4.7, [
      [a - 0.52, 85],
      [a + 5, 91],
      [h + 3, 64],
      [h + 8, -53],
      [h - 3, -81],
      [h - 13, -71],
      [a - 2, 42],
    ])
    web(g, flank, x, u * 2 - 14, [
      [h, -6],
      [h + 6, 26],
      [h + 9, 13],
      [h + 14, -42],
      [h + 6, -49],
    ])
    t.box(dark, [x, h + 10.64, -19], [2 * clear - 5.7, 4.677, 39])
    g.roof(tile.grating, x, h + 13.061, -19, 2 * clear - 7.268, 36.8)
    for (const s of limbs) {
      const q = x + s * (u - 3.94)
      web(g, rib, q, 8.839, [
        [29, 61],
        [31, 74],
        [67, 97],
        [h - 3, 91],
        [h + 6, 76],
        [h + 4, 59],
        [69, 49],
        [41, 54],
      ])
      web(g, shell, q, 6.983, [
        [h - 6, 87],
        [h + 9, 76],
        [h + 18, -55],
        [h + 3, -85],
        [h - 11, -74],
        [h - 12, 26],
      ])
      t.beam(flank, [q, 65, 96.64], [q, h - 3, 90.42], 2.603, 5.947)
      t.beam(trim, [q, 39, 80.293], [q, 65.3, 96.914], 2.142, 5.254)
      t.beam(rib, [q, 45, -73.65], [q, h + 1, -80.173], 9.221, 8.853)
      runwayLight(p, [q, 65.42, 98.443], 3.17)
    }
    // A shield sits proud of the rear plant wall. Its lower vent and
    // pressure skirt can still be read approaching the landward side.
    web(g, flank, x, clear * 1.892, [
      [56, -91],
      [61, -97],
      [73, -97],
      [h - 6, -82],
      [h - 8, -75],
      [67, -77],
    ])
    t.box(dark, [x, 67, -96.31], [clear * 1.774, 9.312, 3.156])
    panel(g, tile.vent, x, 67, -97.991, clear * 1.689, 8.456)
    t.beam(trim, [x - clear * 0.799, 74, -95.347], [x + clear * 0.799, 74, -95.347], 2.175, 3.343)
    for (const f of [-1, -0.5, 0, 0.5, 1])
      t.beam(frame, pane(f, 0, 0.21), pane(f, 1, 0.21), 1.69, 2.236)
    t.beam(trim, pane(-1, 0.4, 0.56), pane(1, 0.4, 0.56), 1.971, 1.728)
    t.beam(light, pane(-1, 0.934, 0.44), pane(1, 0.934, 0.44), 0.559, 0.483)
    return
  }
  for (let j = 0; j < 3; j++) {
    const f = (j + 0.41) / 3
    const z = -97 + 15 * f,
      y = 73 + (h - 79) * f
    t.beam(frame, [x - clear * 0.76, y, z], [x + clear * 0.76, y, z], 1.278, 2.121)
    t.beam(zinc, [x - clear * 0.77, y + 0.694, z], [x + clear * 0.77, y + 0.694, z], 0.389, 2.319)
  }
  for (let i = 0; i < 4; i++) {
    const f = i * 0.5 - 1
    g.sheet(
      tile.orange,
      0xb47845,
      [
        pane(f + 0.036, 0.361, 0.13),
        pane(f + 0.459, 0.361, 0.13),
        pane(f + 0.459, 0.233, 0.13),
        pane(f + 0.036, 0.233, 0.13),
      ],
      [0, 0, 1],
    )
    t.beam(zinc, pane(f + 0.25, 0, 0.33), pane(f + 0.25, 1, 0.33), 0.83, 0.511)
  }
  for (const height of [0.214, 0.61, 0.75])
    t.beam(brass, pane(-1, height, 0.123), pane(1, height, 0.123), 0.433, 0.719)
  for (let i = 0; i < 8; i++) {
    const z = -36.6 + i * 4.975
    t.beam(flank, [x - clear + 3.162, h + 13.66, z], [x + clear - 3.162, h + 13.66, z], 1.481, 1.091)
  }
  for (const s of limbs) {
    const q = x + s * (u - 3.94)
    t.pipe(seam, [q, 67, 97.183], [q, h - 4, 91.06], 1.097, 8)
    t.pipe(zinc, [q + s * 1.731, 67, 97.03], [q + s * 1.731, h - 4, 91], 0.651, 8)
    for (let j = 0; j < 4; j++) {
      const f = (0.4 + j) * 0.25
      t.box(frame, [q, 67 + (h - 71) * f, 96.83 - 6.09 * f], [5.991, 1.58, 4.153])
    }
    t.box(dark, [q, 66.33, 97.173], [4.89, 2.735, 2.652])
    t.box(light, [q, 66.33, 98.544], [3.9, 0.837, 0.368])
    // Power risers run uphill behind the pressure wall, isolated in pairs.
    for (const i of limbs) {
      t.pipe(frame, [q + i * 1.8, 58, -87.4], [q + i * 1.8, 76, -94.66], 1.223, 8)
      t.pipe(flank, [q + i * 1.8, 75.11, -94.7], [q + i * 1.8, h - 3, -84.29], 1.39, 8)
    }
    t.beam(frame, [q, 72, -95], [q - 9.54 * s, h - 6, -84.4], 1.334, 1.638)
  }
}

function citadel(p: Terminal) {
  const { g, detail, dark, rib, glass, shell, trim, light, frame, flank } = p
  const t = g.g
  if (!detail) {
    // Recessed end walls let light into the tall concourse between
    // the inclined shoulders and the two operations levels.
    core(g, 0, -13, [
      [72, 112, 59, 34, dark],
      [109, 101, 67, 29, frame],
      [173, 73, 56, 24, glass],
      [208, 68, 54, 21, trim],
      [221, 72, 59, 23, rib],
      [286, 56, 53, 17, rib, 0, -21],
      [310, 41, 34, 13, shell, 0, -26],
      [324, 24, 26, 9, flank, 0, -28],
    ])
    web(g, rib, 0, 39, [
      [282, -71],
      [310, -74],
      [344, -55],
      [338, -32],
      [316, -26],
      [292, -38],
    ])
    web(g, trim, 0, 32, [
      [329, -63],
      [341, -57],
      [348, -49],
      [343, -38],
      [335, -39],
    ])
    t.box(dark, [0, 267, 34], [92, 21, 44])
    // Glazed pressure locks stair-step down the landward elevation.
    for (let i = 0; i < 3; i++) {
      const y = 151 + i * 29,
        z = -72 - i * 0.2
      const w = 111 - i * 8
      t.box(frame, [0, y, z], [w, 14.27, 13.091])
      t.box(shell, [0, y + 8.194, z], [w + 6, 4.391, 18.277])
      t.box(trim, [0, y - 6.973, z], [w + 4, 1.834, 15.811])
      panel(g, tile.windows, 0, y, z - 6.609, w - 5.269, 11.374)
    }
    for (const k of [-0.75, -0.25, 0.25, 0.75]) {
      t.beam(shell, [97 * k, 119, 52.2], [68 * k, 186, 43.5], 5.327, 5.681)
    }
    t.beam(light, [-72, 162, 45.8], [72, 162, 45.8], 1.879, 1.514)
  } else {
    for (let j = 0; j < 6; j++) {
      const y = 126 + j * 7.984,
        z = 52 - (y - 119) * 0.151
      t.beam(frame, [-74, y, z], [74, y, z], 0.73, 1.09)
      t.beam(
        flank,
        [-48, 219 + j * 9.8, -72 - j * 2.23],
        [48, 219 + j * 9.8, -72 - j * 2.23],
        3.764,
        5.16,
      )
    }
    for (const s of limbs) {
      for (let j = 0; j < 6; j++) {
        const x = s * (2.04 + 2.36 * j)
        t.pipe(zinc, [x, 307, -75], [x, 336, -60], 0.68, 7)
      }
    }
  }
  for (const s of limbs) {
    // An outer pier is split from the main shaft. The gap is a real,
    // tapered wind slot crossed by the emergency stairs at deck height.
    if (!detail) {
      spire(
        g,
        [
          [74, s * 132, -8, 34, 64],
          [141, s * 122, -2, 28, 53],
          [233, s * 106, -16, 19, 61],
          [278, s * 79, -36, 16, 49],
          [314, s * 56, -51, 9, 32],
        ],
        shell,
        rib,
        flank,
        frame,
      )
      spire(
        g,
        [
          [105, s * 89, 47, 16, 19],
          [191, s * 85, 69, 9, 22],
          [247, s * 73, 47, 12, 23],
          [285, s * 57, 23, 7, 11],
        ],
        flank,
        rib,
        trim,
        dark,
      )
      t.beam(rib, [s * 109, 227, 14], [s * 66, 235, 14], 18.738, 24)
      t.beam(frame, [s * 94, 251, -38], [s * 47, 267, -46], 13.822, 24.441)
      t.beam(trim, [s * 105, 113, -61], [s * 87, 211, -67], 8.466, 8.139)
      t.beam(frame, [s * 61, 294, -50], [s * 27, 309, -44], 11.22, 13.287)
      t.beam(flank, [s * 111, 151, -66], [s * 101, 227, -75], 7.182, 9.7)
      t.beam(rib, [s * 101, 225, -74], [s * 56, 306, -75], 6.625, 8.162)
      t.beam(frame, [s * 145, 131, -37], [s * 125, 220, -48], 5.7, 8.88)
      t.beam(trim, [s * 125, 220, -48], [s * 86, 281, -53], 6.231, 5.58)
    } else {
      for (let j = 0; j < 6; j++) {
        const x = s * (120.98 - j * 2.288)
        t.beam(
          dark,
          [x, 147 + 13 * j, 49.11 - j * 0.822],
          [x - s * 6.014, 147 + 13 * j, 53.05 - j * 0.822],
          2.156,
          4.244,
        )
        t.beam(
          zinc,
          [x, 149 + 13 * j, 49.11 - j * 0.822],
          [x - s * 6.014, 149 + 13 * j, 53.05 - j * 0.822],
          0.661,
          4.023,
        )
      }
      t.beam(frame, [s * 109, 157, -48], [s * 89, 231, -53], 3.611, 4.265)
      t.pipe(zinc, [s * 110, 152, -58], [s * 94, 229, -61], 1.452, 9)
      for (let i = 0; i < 7; i++) {
        const z = -48 + i * 11.64
        t.beam(rib, [s * 92, 173, z], [s * 112, 221, z - 3.116], 3.08, 4.38)
      }
    }
    beacon(p, s * 11, p.height, -49, 16)
  }
  watch(p, 0, 163, 36, 119, 59, 56)
  watch(p, 0, 231, 22, 87, 67, 58)
}

function checkpoint(p: Terminal) {
  const { g, detail, light, frame, trim, rib, shell } = p
  const t = g.g
  for (const s of limbs) {
    const x = s * 161
    if (!detail) {
      spire(
        g,
        [
          [67, x, -27, 27, 46],
          [109, x, -38, 19, 36],
          [136, x + s * 6, -53, 10, 24],
        ],
        rib,
        shell,
        trim,
      )
      t.beam(frame, [x - s * 13, 93, -39], [s * 124, 114, 26], 7.04, 8.15)
    } else {
      for (let j = 0; j < 4; j++) {
        t.beam(
          frame,
          [x + s * 9, 110 + j * 6, -73 + j * 0.15],
          [x - s * 8, 110 + j * 6, -73 + j * 0.15],
          2.326,
          6.852,
        )
      }
    }
    beacon(p, x + s * 6, p.height, -53, 16)
  }
  if (!detail) {
    t.box(frame, [0, 112, 64], [136, 5, 12])
    t.box(light, [0, 112, 70.134], [102, 0.906, 0.415])
  }
  watch(p, 0, 98, 39, 71, 49, 37)
}

function lock(p: Terminal) {
  const { g, detail, dark, glass, trim, frame, rib, flank, shell, light } = p
  const t = g.g
  for (const s of limbs) {
    const x = 128 * s
    if (!detail) {
      spire(
        g,
        [
          [68, x + s * 18, -9, 59, 73],
          [143, x, 3, 39, 72],
          [178, x, -13, 34, 66],
          [199, x - s * 7, -32, 24, 49],
          [215, x - s * 14, -49, 16, 32],
        ],
        rib,
        shell,
        trim,
        frame,
      )
      web(g, dark, x, 43, [
        [103, 52],
        [144, 72],
        [168, 53],
        [163, 36],
        [124, 32],
      ])
      t.beam(flank, [x, 123, 63], [x, 147, 79], 3.581, 26.194)
      t.beam(trim, [x, 146, 78], [x, 162, 66], 2.142, 26.432)
      t.beam(shell, [x - s * 7, 143, 16], [s * 61, 169, 23], 15.788, 21.882)
      t.beam(frame, [x - s * 7, 147, -46], [s * 44, 170, -25], 13.172, 15.584)
      t.beam(frame, [s * 71, 140, 42], [s * 71, 108, 68], 5, 5)
    } else {
      for (const k of limbs) {
        t.pipe(zinc, [x + 13 * k, 131, 73], [x + 13 * k, 145, 81], 1.267, 9)
        t.box(light, [x + 13 * k, 144.687, 81.183], [1.692, 0.932, 0.451])
        t.beam(flank, [s * 71 + k * 4, 143, 42], [s * 71 + k * 4, 107, 66], 1.71, 1.82)
      }
      for (let i = 0; i < 7; i++) {
        const z = -67 + i * 9.34
        t.beam(frame, [x - s * 25, 168, z], [x - s * 33, 183, z], 2.133, 2.236)
      }
    }
    beacon(p, x - s * 14, p.height, -47, 15)
  }
  if (!detail) {
    core(g, 0, -8, [
      [138, 108, 32, 12, dark],
      [141, 119, 51, 19, frame],
      [152, 121, 52, 15, glass],
      [160, 111, 53, 13, shell],
    ])
    t.box(light, [0, 146.711, 43.69], [153, 1.061, 0.931])
  }
  watch(p, 0, 145, 6, 83, 54, 45)
}

// Return ducts on the exposed end bays sit over the bridge. The
// wind baffle has an open bottom so it cannot foul a train below.
function baffle(p: Terminal, s: number, h: number) {
  const { g, detail, rib, trim, flank, light, dark, shell } = p
  const t = g.g,
    x = 210 * s
  if (!detail) {
    const width = h - 66
    web(g, rib, x, 6.173, [
      [58, -56],
      [62, 49],
      [h - 19, 43],
      [h - 7, -45],
      [h - 9, -62],
    ])
    t.box(dark, [s * 213.316, 64.4 + 0.251 * width, -7], [2.385, 0.547 * width, 86.652])
    g.face(tile.grid, s * 214.591, 64.4 + 0.251 * width, -7, 84.251, 0.49 * width, s)
    t.beam(shell, [x, 66, 42], [x, h - 16, 44], 7.11, 11.21)
    t.beam(flank, [x, 59, -57], [x, h - 8, -56], 9.811, 11.914)
    t.beam(trim, [s * 212, 65 + 0.534 * width, -51], [s * 212, 65 + 0.534 * width, 36], 2.835, 8.013)
    runwayLight(p, [s * 216.3, 63, 43], 3.681)
  } else {
    for (let j = 0; j < 7; j++) {
      const z = 34 - 13.22 * j
      t.beam(flank, [s * 215, 60, z - 2.683], [s * 215, 65 + 0.547 * (h - 66), z], 1.792, 1.277)
    }
    t.box(light, [s * 215.686, 67, 42], [0.625, 4.754, 1.522])
  }
}

export function ice(p: Terminal) {
  // A short bay at each end keeps the connector and its exits clear.
  const heights = [
    [141, 119, 99],
    [103, 116, 93],
    [92, 127, 106],
  ][p.role]
  for (const s of limbs)
    for (const [i, x] of [35, 105, 175].entries()) {
      cell(p, x * s, 34.29, heights[i])
    }
  for (const s of limbs) baffle(p, s, heights[2])
  if (p.role === 0) citadel(p)
  else if (p.role === 1) checkpoint(p)
  else lock(p)
}
