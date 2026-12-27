// The passenger gangway pivots over a service road. Vehicles are kept to
// the outer kerbs, with a clear straight route from the doors to the pad.
import type { PortTheme } from '../../berths/reserve'
import { core, limbs, panel, web, zinc, seam } from '../../headhouses/section'
import { type Works, tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import type { V } from '../../vessel/geometry'
import { stock, spire, sweep } from '../terminal/profiles'

export function gate(g: Works, theme: PortTheme, fine: boolean) {
  const { shell, rib, trim, frame, glass, light, dark, flank } = stock[theme]
  const t = g.g
  if (!fine) {
    // Chute starts at the upper concourse, sloped down to the gate tower.
    const row = (z: number, y: number, w: number): V[] => [
      [-w + 2, y + 7, z],
      [w - 2, y + 7, z],
      [w, y + 5.42, z],
      [w, y - 3.52, z],
      [w - 2, y - 6, z],
      [-w + 2, y - 6, z],
      [-w, y - 3.52, z],
      [-w, y + 5.42, z],
    ]
    sweep(
      g,
      [row(68, 43.717, 10), row(88, 40, 10.783), row(98, 35.252, 9.691), row(122, 24.37, 9.212)],
      [shell, rib, glass, trim, dark, trim, glass, rib],
      frame,
    )
    core(g, 0, 122, [
      [0, 13.11, 12.3, 3.21, rib],
      [1.771, 11.7, 11.77, 3.23, frame],
      [13.624, 11.7, 11.77, 3.23, dark],
      [16.281, 15.131, 14.312, 6.34, flank],
      [18.307, 15.142, 14.841, 5.708, trim],
      [19.247, 13.366, 12.247, 6.081, frame],
      [26.972, 13.123, 12.424, 5.272, glass],
      [28.601, 15.484, 15.678, 6.631, shell],
      [31.19, 13.269, 14.173, 5.989, shell],
      [32.102, 10.63, 12.31, 5.331, flank],
    ])
    panel(g, tile.glazing, 0, 9.88, 133.863, 15.384, 7.13, 1)
    panel(g, tile.door, 0, 2.059, 133.873, 6.821, 3.849, 1)
    t.box(frame, [0, 4.981, 135.382], [15.821, 1.189, 6.453])
    t.box(light, [0, 4.488, 137.659], [9.31, 0.527, 0.615])
    g.lamp([0, 4.368, 138.28], theme === 'alpine' ? 0xbcedf1 : 0xffdda6, 1.87, -1)
    for (const s of limbs) {
      t.beam(flank, [s * 9.927, 33.34, 84], [s * 8.931, 19, 121], 2.036, 2.067)
      t.beam(rib, [s * 12.47, 8, 120], [s * 15.071, 17, 119], 3.471, 4.286)
      t.box(light, [s * 5.211, 17.513, 136.836], [5.276, 0.516, 0.537])
    }
    return
  }
  for (const s of limbs) {
    for (let i = 0; i < 5; i++) {
      const z = 89 + i * 6.389,
        y = 39.5 - i * 2.992
      t.beam(
        frame,
        [s * (10.49 - i * 0.306), y + 4, z],
        [s * (10.221 - i * 0.269), y - 4.2, z + 3.646],
        1.029,
        0.967,
      )
      t.beam(
        zinc,
        [s * (10.249 - i * 0.254), y + 3.987, z],
        [s * (10.249 - i * 0.254), y - 4.201, z - 1.744],
        0.512,
        0.558,
      )
    }
    for (let j = 0; j < 3; j++) {
      const x = s * (1.073 + 2.452 * j)
      t.beam(zinc, [x, 19.036, 134.38], [x, 27.264, 134.571], 0.578, 0.728)
    }
    t.box(trim, [s * 4.77, 2.247, 133.983], [1.177, 4.39, 1.785])
    t.box(zinc, [s * 7.2, 4.232, 136.67], [0.46, 0.527, 3.189])
    t.beam(frame, [s * 7.2, 0.35, 133.709], [s * 7.2, 4.731, 136.619], 0.668, 0.644)
    g.face(tile.vent, s * 11.803, 7.84, 122, 13.52, 9.371, s)
    t.box(dark, [s * 4.22, 32.326, 122], [4.165, 1.368, 9.356])
    g.roof(tile.grating, s * 4.22, 33.074, 122, 3.86, 8.736)
  }
  legend(t, label.transit, [0, 5.034, 138.672], 4.287, 0.996, 0.38)
}

// Ground service heads occupy the outer margin behind the stand, clear
// of the three approach cylinders. The fuel line runs below the apron.
export function service(g: Works, theme: PortTheme, fine: boolean) {
  const { rib, frame, trim, dark, shell, light, flank } = stock[theme]
  const t = g.g
  if (!fine) {
    core(g, 0, 0, [
      [0, 7.33, 7.55, 1.33, rib],
      [1.17, 7.459, 7.331, 1.347, frame],
      [1.376, 6.802, 6.312, 1.424, flank],
      [6.113, 6.802, 6.312, 1.424, dark],
      [6.764, 7.342, 6.998, 1.823, trim],
      [7.489, 6.323, 5.849, 1.674, shell],
    ])
    panel(g, tile.equipment, 0, 3.637, 6.411, 10.323, 4.151, 1)
    for (const s of limbs) {
      web(g, rib, s * 5.811, 2.654, [
        [6.344, -5.37],
        [7.12, 5.839],
        [11.552, 4.637],
        [15, -4.34],
        [14, -5.96],
      ])
      t.beam(trim, [s * 5.811, 11.427, 4.412], [s * 5.811, 14.731, -4.86], 0.761, 1.465)
      t.box(light, [s * 5.811, 11.017, 4.838], [1.627, 0.541, 0.736])
      g.lamp([s * 5.811, 11.032, 5.351], 0xffdb99, 1.71, -1)
    }
    spire(
      g,
      [
        [7, 0, -0.658, 3, 4.533],
        [9, 0, -1.238, 3.371, 4.147],
        [12.676, 0, -2.21, 1.978, 1.96],
      ],
      flank,
      frame,
      dark,
    )
    return
  }
  for (const s of limbs) {
    g.face(tile.vent, s * 6.914, 3.62, 0, 9.191, 3.455, s)
    t.box(frame, [s * 4.413, 3.346, 6.412], [1.561, 4.244, 0.975])
    t.pipe(zinc, [s * 4.417, 1.165, 6.77], [s * 4.417, 5.823, 6.77], 0.297, 8)
    for (let i = 0; i < 4; i++) {
      const z = -3.211 + i * 1.311
      t.pipe(seam, [s * 1.89, 10.621, z], [s * 5.267, 9.93, z], 0.27, 7)
    }
  }
  legend(t, label.pressure, [0, 3.951, 6.58], 4.47, 1.1)
}
