import type { Works } from '../../port/kit'
import { metal, formedTube } from '../../port/metalwork'
import { platformFit } from './railshop'
import { core } from '../../headhouses/section'
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { type Section, web, edge } from './sections'
import { lane } from './cableway'

const steel = metal.turned(0x858e96)
const concrete = metal.grit(0x655e58),
  basalt = metal.grit(0x494648)
const sides = [-1, 1]

// Full-height retaining piles are socketed below the terrain. The split
// reveals the inspection runner and webs tying the two blades together.
export function rock(g: Works, s: Section, lod: number) {
  const t = g.g
  if (!lod) {
    t.box(concrete, [0, -0.5, 0], [6.86, 1, 4.1])
    return
  }
  for (const side of sides) {
    const x = side * 2.38
    t.loft(
      s.theme === 'ice' ? edge : concrete,
      [
        [-1, 2.54, 1.764, 0.32],
        [-0.099, 2.295, 1.298, 0.273],
        [-0.02, 2.395, 1.406, 0.322],
        [0, 1.91, 1.005, 0.303],
      ],
      [x, 0, 0],
      [Y, Z, X],
    )
    t.box(web, [side * 3.672, -0.433, 0], [0.254, 0.85, 1.87])
    t.box(s.trim, [side * 3.835, -0.208, 0], [0.09, 0.334, 0.431])
  }
  t.box(basalt, [0, -0.51, 0], [4.24, 0.968, 2.12])
  for (let i = 0; i < 18; i++) t.box(s.frame, [0, -0.038 - i * 0.051, 0], [3.37, 0.004, 3.48])
  if (lod > 1) {
    for (const j of [-0.68, 0, 0.68]) t.pipe(steel, [j, -0.87, -1.453], [j, -0.026, -1.453], 0.107, 12)
    for (const j of [-0.84, 0.84]) t.box(web, [j, -0.48, 1.254], [0.14, 0.897, 0.516])
  }
}

// Standard sections end in vertical planes. Their placement shears the
// axis of travel to match each chord without cracking the cable at a joint.
export function strand(g: Works, s: Section, lod: number) {
  const t = g.g
  for (const side of sides) {
    const x = side * lane
    const cable = (at: number, y: number, r: number, m: Coating, k: number) => {
      const point = (a: number, z: number): V => [at + r * Math.cos(a), y + r * Math.sin(a), z]
      for (let i = 0; i < k; i++) {
        const a = (i * Math.PI * 2) / k,
          b = ((i + 1) * Math.PI * 2) / k
        t.face([point(a, -50), point(b, -50), point(b, 50), point(a, 50)], m, [
          Math.cos((a + b) * 0.5),
          Math.sin((a + b) * 0.5),
          0,
        ])
      }
    }
    if (!lod) cable(x, 0, 0.152, web, 4)
    else {
      for (const sign of sides) cable(x + sign * 0.327, 0, 0.078, steel, lod === 1 ? 5 : 10)
      cable(x, 0.297, 0.061, s.frame, lod === 1 ? 5 : 10)
    }
  }
}

// Platform floor is 6.20 m below the bearing track. Between the beams
// the cabin has a 3.34 m clear section and docks on the centre island.
// +Z faces out across the valley. No beam projects into the car envelope.
export function station(g: Works, s: Section, lod: number) {
  const t = g.g,
    { theme, skin, frame, pane, glow, trim } = s
  const eave = theme === 'ice' ? 4.18 : theme === 'alpine' ? 3.2 : 2.7
  if (!lod) {
    t.box(frame, [0, -6.87, 0], [8.94, 1.34, 11.79])
    t.box(skin, [0, (eave - 7.28) * 0.5, -4.45], [8.64, eave + 5.28, 2.908])
    t.box(skin, [0, eave - 1.14, 0], [9, 2.28, 11.95])
    for (const k of sides) {
      t.box(pane, [4.128 * k, -3, 0.54], [0.63, 6.51, 10.53])
      t.box(web, [k * lane, 0.077, 3.5], [0.46, 0.342, 13])
    }
    return
  }
  const fine = lod === 2
  g.heatedFloor(() => {
    core(g, 0, 0, [
      [-7.72, 3.707, 4.88, 0.55, web],
      [-7.444, 4.317, 5.66, 0.628, frame],
      [-7.098, 4.51, 5.908, 0.71, skin],
      [-6.921, 4.51, 5.908, 0.71, trim],
      [-6.86, 4.28, 5.681, 0.492, frame],
      [-6.2, 4.425, 5.743, 0.412, concrete],
    ])
    platformFit(g, s, fine)
    for (const side of sides) {
      // Side galleries enclose the curb and support the cantilevered drive.
      const x = side * 4.123
      t.box(skin, [side * 4.184, -5.517, 0.61], [0.496, 1.55, 9.312], 0.07)
      t.box(trim, [side * 4.366, -4.697, 0.633], [0.208, 0.248, 9.385])
      for (const z of [-3.816, 0.564, 4.954]) {
        t.box(frame, [x, -2.601, z], [0.412, 7.46, 0.342], 0.058)
        t.box(skin, [x + side * 0.175, -2.58, z], [0.168, 6.94, 0.273])
      }
      t.beam(frame, [side * 3.48, -12.737, -1.02], [side * 3.48, -7.395, 4.88], 0.412, 0.46, 0.053)
      t.box(trim, [side * 3.48, -7.405, 4.823], [0.728, 0.449, 0.578])
      t.box(glow, [side * 3.404, -6.507, 5.727], [0.75, 0.151, 0.074])
      // The return carriage runs out onto the unsupported span at +10 m.
      for (const k of sides)
        t.pipe(steel, [lane * side + k * 0.327, 0, -3.27], [lane * side + k * 0.327, 0, 10], 0.078, 10)
      t.pipe(frame, [lane * side, 0.297, -3.28], [lane * side, 0.297, 10], 0.061, 8)
      t.box(frame, [lane * side, 1.196, 3.122], [1.246, 0.586, 13.584], 0.061)
      for (const z of [2.43, 8.639]) {
        t.box(steel, [lane * side, 0.773, z], [0.746, 0.424, 0.35])
        t.box(trim, [lane * side, 0.583, z], [1.12, 0.17, 0.478])
      }
      if (fine) {
        const p = side * 4.375
        formedTube(
          t,
          steel,
          [
            [p, -5.424, -5.602],
            [p, -4.326, -5.602],
            [p, -4.326, -4.234],
            [p, 0.38, -4.234],
          ],
          0.097,
          0.254,
          12,
        )
        for (const z of [-5.573, -4.224]) {
          t.box(frame, [side * 4.284, -4.61, z], [0.446, 0.262, 0.309], 0.026)
          t.box(skin, [side * 4.263, -2.643, z], [0.324, 4.63, 0.064])
        }
        for (const z of [-2.752, 4.123]) {
          t.box(glow, [side * 3.784, -1.734, z], [0.095, 4.4, 0.067])
          for (const y of [-3.732, 0.26]) t.box(frame, [side * 3.954, y, z], [0.502, 0.092, 0.14])
        }
      }
    }
  })
  // Three protection systems engineered for drifting snow, rain or dust.
  core(g, 0, 0, [
    [0.891, 4.278, 5.7, 0.424, web],
    [1.385, 4.513, 5.94, 0.555, frame],
    [1.533, 4.513, 5.94, 0.555, trim],
    [eave, 4.118, 4.97, 0.612, skin],
  ])
  if (theme === 'ice') {
    for (const j of sides) {
      t.beam(skin, [j * 4.318, 3.121, 0], [j * 0.116, 5.892, 0], 0.295, 10.35, 0.058)
      t.box(trim, [j * 4.08, 3.104, 0], [0.415, 0.57, 10.471])
    }
    t.box(frame, [0, 5.935, 0], [0.578, 0.426, 10.511], 0.068)
  } else if (theme === 'badlands') {
    for (const j of sides) {
      t.box(frame, [j * 1.883, 3.127, -1.185], [3.404, 1.028, 5.937], 0.137)
      for (let i = 0; i < 8; i++) t.box(trim, [j * 1.883, 3.678, -3.74 + i * 0.73], [3.279, 0.185, 0.48])
      t.beam(skin, [j * 3.427, 2.617, 3.293], [j * 3.427, 2.432, 8.383], 0.145, 1.512, 0.031)
      t.beam(frame, [j * 3.427, 1.528, 5.107], [j * 3.427, 2.301, 8.13], 0.158, 0.24)
    }
  } else {
    core(g, 0, -0.72, [
      [3.072, 3.538, 3.94, 0.68, frame],
      [3.72, 3.366, 3.761, 0.62, pane],
      [4.04, 3.629, 3.99, 0.716, trim],
      [4.11, 3.611, 3.902, 0.709, skin],
    ])
    for (const j of sides) t.box(glow, [j * 2.339, 3.704, 3.09], [0.968, 0.058, 0.086])
  }
}
