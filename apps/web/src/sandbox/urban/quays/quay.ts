import type { PortTheme } from '../../berths/reserve'
import { limbs, core, web, panel, zinc, seam } from '../../headhouses/section'
import { tile, type Works } from '../../port/kit'
import { type V, type Coating } from '../../vessel/geometry'
import { stock, spire, surface } from '../terminal/profiles'

// A sheer line follows the lot boundary at deck level. Below it, three
// courses retreat in steps to the cliff piers. Leave the top open for the
// fitted landing surface. All elevations reference the quay datum.
export function fascia(g: Works, theme: PortTheme, detail: boolean) {
  const t = g.g
  const { shell, flank, rib, frame, trim, glass, dark, light } = stock[theme]
  if (!detail) {
    const ring = (w: number, y: number, d: number, cut: number): V[] => [
      [-w + cut, y, 102 - d],
      [w - cut, y, 102 - d],
      [w, y, 102 - d + cut],
      [w, y, 102 + d - cut],
      [w - cut, y, 102 + d],
      [-w + cut, y, 102 + d],
      [-w, y, 102 + d - cut],
      [-w, y, 102 - d + cut],
    ]
    let last: V[] = []
    const course = (m: Coating, w: number, y: number, d: number, cut: number) => {
      const row = ring(w, y, d, cut)
      if (!last.length) t.face(row, m, [0, -1, 0])
      else
        for (let i = 0; i < 8; i++) {
          const j = (i + 1) % 8
          const out: V = [row[i][0] + row[j][0], 0, row[i][2] + row[j][2] - 204]
          if (!cut && i % 2) t.face([last[i], last[j], row[i]], m, out)
          else surface(g, m, last[i], last[j], row[j], row[i], out)
        }
      last = row
    }
    course(frame, 218, -31, 169, 31)
    course(flank, 232, -26, 187, 27)
    course(rib, 243, -21, 197, 24)
    course(trim, 244, -19, 198, 24)
    course(dark, 240, -17.8, 194, 23)
    course(glass, 240, -10, 194, 23)
    course(frame, 245, -9.1, 199, 22)
    course(shell, 250, -5, 202, 19)
    course(trim, 251, -3.57, 203, 18)
    course(frame, 250, -2.43, 202, 14)
    course(flank, 253, -1.44, 205, 7)
    course(shell, 253, 0, 205, 0)
    // The last transverse girder closes the vault heads into the slab.
    web(g, frame, 0, 439.283, [
      [-32.172, 245],
      [-32.172, 294.52],
      [-22.89, 297.183],
      [-20.142, 256],
    ])
    t.box(trim, [0, -29.034, 295.27], [434.23, 1.728, 1.462])
    t.box(rib, [0, -30.468, 295.279], [437.77, 1.28, 2.442])
  }
  for (const s of limbs) {
    if (!detail) {
      t.box(frame, [s * 115, -13.94, 296.71], [202, 7.21, 2.863])
      panel(g, tile.ribbon, s * 115, -13.917, 298.247, 199.6, 6.688, 1)
      t.box(trim, [s * 119, -19.874, 300.156], [194, 0.979, 0.753])
      for (let j = 0; j < 6; j++) {
        const x = s * (14 + j * 39)
        t.beam(rib, [x, -22, 297], [x + s * 6, -7, 301], 3.829, 3.697)
        t.box(light, [x, -5.433, 303.465], [10.919, 0.741, 1.437])
      }
      for (let j = 0; j < 7; j++) {
        const z = -53 + j * 52
        t.beam(flank, [s * 241, -19, z], [s * 246, -8, z + 9], 5.178, 5.022)
        t.box(light, [s * 249.58, -5.329, z], [1.121, 0.83, 13.544])
      }
      for (const x of [58, 148]) {
        panel(g, tile.vent, s * x, -13.955, -92.184, 83, 7.32)
      }
    } else {
      for (let j = 0; j < 11; j++) {
        const x = s * (14.221 + j * 19.646)
        t.box(frame, [x, -14.237, 298.31], [1.191, 10.237, 3.049])
        t.beam(zinc, [x, -16.91, 299], [x + s * 6, -10.716, 299], 0.738, 0.792)
      }
      for (const y of [-3.092, -7.24]) {
        const z = y === -3.092 ? 304.52 : 302.465
        t.beam(dark, [s * 1.463, y, z], [s * 229.871, y, z], 0.81, 1.138)
        t.beam(
          zinc,
          [s * 1.462, y + 0.281, z + 0.444],
          [s * 229.872, y + 0.281, z + 0.444],
          0.319,
          0.671,
        )
      }
      for (let j = 0; j < 13; j++) {
        const z = -64 + j * 27.2
        t.beam(zinc, [s * 245, -8.42, z], [s * 241, -19.886, z - 3.2], 1.227, 1.303)
      }
    }
  }
}

// The masonry vault has a true hollow throat, so daylight can reach the
// face of a mountain between adjacent piers. Horizontal and vertical spans
// are independent; only the supporting structure is stretched with depth.
function vault(g: Works, theme: PortTheme, mid: number) {
  const { shell, trim, rib, frame, dark } = stock[theme]
  const path =
    theme === 'alpine'
      ? [
          [-49, -73],
          [-38, -46],
          [-19, -25],
          [0, -18],
          [19, -25],
          [38, -46],
          [49, -73],
        ]
      : theme === 'ice'
        ? [
            [-49, -54],
            [-33, -21],
            [-21, -15],
            [21, -15],
            [33, -21],
            [49, -54],
          ]
        : [
            [-49, -70],
            [-25, -28],
            [0, -17],
            [25, -28],
            [49, -70],
          ]
  const at = (i: number, back: boolean, cap: boolean): V => {
    const [x, y] = path[i]
    return [mid + x, cap ? 0 : y, back ? 244 : 294.27 + y * 0.137]
  }
  const t = g.g
  for (let j = 1; j < path.length; j++) {
    const a = at(j - 1, false, false),
      b = at(j, false, false)
    const ribbon = (v: V): V => [v[0], v[1] + 6.441, v[2] + 0.882]
    t.face([a, b, ribbon(b), ribbon(a)], theme === 'ice' ? shell : trim, [0, 0, 1])
    t.face([ribbon(a), ribbon(b), at(j, false, true), at(j - 1, false, true)], rib, [0, 0, 1])
    t.face([a, at(j - 1, true, false), at(j, true, false), b], frame, [0, -1, 0])
    t.face(
      [at(j - 1, true, false), at(j - 1, true, true), at(j, true, true), at(j, true, false)],
      dark,
      [0, 0, -1],
    )
  }
}

export function footing(g: Works, theme: PortTheme) {
  const t = g.g
  const { rib, flank, glass, trim, frame, shell, dark } = stock[theme]
  core(g, 0, 91, [
    [-96, 232, 164, 21, rib],
    [-68, 219, 151, 24, frame],
    [-27, 216, 149, 27, dark],
    [-14, 223, 156, 32, flank],
    [0.5, 229, 160, 27, rib],
  ])
  // The gaps behind the arches carry utility galleries, above the part
  // of the piers most likely to be buried. Avoid surveying window
  // inserts here, because the depth of the mortar courses is variable.
  for (const x of [-168, -56, 56, 168]) {
    vault(g, theme, x)
    if (theme === 'alpine') {
      t.box(flank, [x, -38, 247], [65.783, 10.876, 17.051])
      t.box(glass, [x, -37.737, 255.613], [62.74, 6.334, 1.592])
      t.box(shell, [x, -33.432, 254], [70.261, 2.643, 10.73])
      for (const k of limbs) {
        t.beam(rib, [x + k * 29, -58, 242], [x + k * 15, -41, 254], 5.577, 4.093)
        t.beam(trim, [x + k * 12, -42, 255], [x + k * 18, -33, 255], 2.47, 3.615)
      }
    } else if (theme === 'ice') {
      web(g, rib, x, 54.8, [
        [-62, 229],
        [-55, 261],
        [-26, 257],
        [-23, 230],
      ])
      t.box(frame, [x, -42, 259], [48.922, 20.241, 5.693])
      t.box(trim, [x, -43, 261], [49.479, 3.672, 3.943])
      for (const k of limbs) {
        t.beam(flank, [x + k * 19, -58, 257], [x + k * 23, -28, 259], 6.883, 8.194)
      }
    } else {
      // A split recovery manifold links the adjoining evaporator pits.
      t.box(dark, [x, -43, 241], [47.3, 35.552, 11.913])
      for (const k of limbs) {
        t.pipe(
          k === 1 ? flank : frame,
          [x - 49, -41 + k * 4.82, 263],
          [x + 49, -41 + k * 4.82, 263],
          3.822,
          6,
        )
        t.beam(trim, [x + k * 25, -28, 243], [x + k * 25, -49, 265], 4.32, 6.779)
        t.beam(rib, [x + k * 25, -49, 265], [x + k * 25, -53, 238], 5.717, 4.166)
      }
    }
  }
  for (const x of [-224, -112, 0, 112, 224]) {
    const s = Math.sign(x)
    if (theme === 'ice') {
      spire(
        g,
        [
          [-95.56, x, 254, 24, 35],
          [-68, x, 259, 21, 33],
          [-31, x, 268, 16, 29],
          [1.42, x, 267, 23, 31],
        ],
        rib,
        flank,
        shell,
        frame,
      )
      t.beam(trim, [x, -71, 291], [x, -19, 297], 4.03, 5.818)
    } else if (theme === 'alpine') {
      spire(
        g,
        [
          [-95.56, x, 268, 24, 31],
          [-73, x, 268, 15, 25],
          [-51, x, 269, 12, 20],
          [-16, x, 273, 15, 23],
          [1, x, 265, 24, 28],
        ],
        shell,
        rib,
        trim,
        frame,
      )
      t.beam(flank, [x, -94, 262], [x, -7, 239], 9.74, 13.1)
    } else {
      spire(
        g,
        [
          [-95.56, x, 251, 23, 36],
          [-72, x, 259, 21, 32],
          [-56, x, 263, 16, 29],
          [1, x, 268, 21, 29],
        ],
        frame,
        rib,
        flank,
        dark,
      )
      t.beam(trim, [x, -72, 292], [x, -8, 296], 3.369, 7.168)
      t.beam(shell, [x, -74, 236], [x, -6, 273], 10.517, 17.298)
    }
    if (Math.abs(x) !== 224) continue
    for (const z of [-30, 63, 153]) {
      web(g, frame, s * 224, 26.966, [
        [-95.431, z - 16],
        [-33, z - 11],
        [-1, z + 15],
        [-1, z + 32],
        [-95.431, z + 24],
      ])
      t.beam(flank, [s * 236, -96 + 5, z + 7], [s * 236, -1, z + 21], 9.919, 12.07)
      t.beam(trim, [s * 240, -76, z + 9], [s * 240, -17, z + 18], 4.71, 7.221)
    }
  }
  for (const s of limbs) {
    t.box(dark, [s * 111, -5, 251], [194, 8.16, 12.248])
    t.box(glass, [s * 111, -4.663, 257.231], [189, 5.749, 1.716])
    for (let j = 0; j < 4; j++) {
      const x = s * (27 + j * 49)
      t.beam(seam, [x, -1, 252], [x + s * 13, -22, 240], 4.72, 8.744)
    }
  }
}
