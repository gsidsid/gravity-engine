import { type Works } from '../port/kit'
import { metal, formedTube, press } from '../port/metalwork'
import { label, legend } from '../port/legends'
import { type Shell, Y, X, Z } from '../vessel/geometry'
import { casing, lamp, rail, louvers, both, steel, black, iron, tread, trim, type Stock } from './stock'
import { rise } from '../berths/operations'

// The first 3.8 m of this assembly form the working gallery, the last
// 1.05 m is occupied only by the short retractable truck bridge.
export const rim = 3.77,
  bridge = 4.78
export function bridgePlate(w: Works, p: Stock) {
  const g = w.g
  g.loft(
    iron,
    [
      [-1.55, 0.165, 8.12, 0.061],
      [0.781, 0.165, 8.12, 0.061],
      [1, 0.082, 8.12, 0.048, 0.042],
    ],
    [0, -0.187, -1],
    [Z, Y, [-1, 0, 0]],
  )
  g.loft(
    tread,
    [
      [-2.55, 0.03, 8.08, 0.011],
      [-0.28, 0.03, 8.08, 0.011],
      [0, 0.015, 8.08, 0.011, -0.024],
    ],
    [0, -0.031, 0],
    [Z, Y, [-1, 0, 0]],
  )
  for (const s of both) {
    g.box(p.safety, [s * 7.86, 0.001, -0.651], [0.195, 0.006, 0.732])
    for (const u of [4.184, 4.804]) g.box(black, [s * u, 0.001, -0.652], [0.102, 0.004, 0.737])
  }
}

// Continuous structural chord. Top is always the same height as the
// corresponding lift surface. Vehicle crossings never acquire a rail.
export function sill(w: Works, p: Stock, fine: boolean) {
  const g = w.g
  g.box(iron, [0, -0.894, 1.45], [102.92, 1.52, 4.589])
  g.box(black, [0, -0.819, 3.663], [102.92, 1.218, 0.319])
  g.box(steel, [0, -1.433, 3.694], [102.92, 0.131, 0.402])
  g.box(p.walls, [0, -0.738, 3.805], [102.92, 0.803, 0.108])
  w.heatedFloor(() => g.box(tread, [0, -0.088, 0.559], [102.97, 0.176, 3.304]))
  // Leave the centre 16.26 m clear for the slide.
  for (const s of both) {
    const x = 29.802 * s
    w.heatedFloor(() => {
      g.box(tread, [x, -0.088, 2.99], [43.328, 0.176, 1.56])
      g.box(steel, [x, -0.104, 3.783], [43.328, 0.185, 0.076])
      g.box(p.safety, [x, 0.004, 3.154], [43.328, 0.01, 0.098])
      g.box(p.safety, [s * 8.291, 0.004, 2.641], [0.278, 0.009, 1.709])
    })
    rail(g, [s * 8.471, 0, 3.54], [s * 51.274, 0, 3.54], fine, p.safety)
    g.box(p.accent, [s * 8.326, 0.729, 3.411], [0.275, 1.455, 0.461], 0.039)
    g.box(metal.optic(p.signal), [s * 8.326, 1.466, 3.411], [0.222, 0.141, 0.398])
    if (fine)
      for (let i = 0; i < 3; i++) {
        const b = s * (9.868 + i * 4.431)
        g.box(steel, [b, -0.739, 3.875], [0.092, 0.908, 0.067])
        g.box(trim, [b, -0.433, 3.913], [0.056, 0.051, 0.009])
      }
  }
}

export function floorFoot(w: Works, p: Stock, fine: boolean) {
  const g = w.g
  g.box(iron, [0, -0.385, 1.35], [102.92, 0.598, 4.681])
  g.box(tread, [0, -0.056, 1.35], [102.92, 0.112, 4.67])
  g.box(p.accent, [0, -0.106, 3.711], [102.92, 0.17, 0.058])
  for (const s of both) {
    g.box(p.safety, [s * 29.648, 0.005, 3.37], [43.354, 0.012, 0.154])
    if (fine) g.box(black, [s * 29.648, 0.005, 3.167], [43.354, 0.01, 0.024])
  }
}

// Glazed observation room overlooking the central exchange. Real bench
// surfaces, suspended ceiling battens and rear walls behind a separate lens.
export const officeY = 10.515
export function windowGlass(w: Works) {
  const g = w.g
  const z = 2.654
  g.face(
    [
      [-13.67, 0.969, z],
      [13.67, 0.969, z],
      [13.67, 3.601, z],
      [-13.67, 3.601, z],
    ],
    metal.clear(),
    Z,
  )
}

export function control(w: Works, p: Stock, fine: boolean) {
  const g = w.g
  const outer = p.frost ? p.coat : p.shell
  g.box(iron, [0, -0.141, 1.614], [30.62, 0.282, 4.324])
  g.box(black, [0, 1.904, 0.317], [28.987, 3.818, 0.689])
  g.box(p.neutral, [0, 2.044, 0.66], [27.675, 3.107, 0.132])
  casing(g, outer, [0, 0.424, 1.43], 29.8, 1.218, 3.516, 0.313, fine)
  casing(g, p.walls, [0, 0.815, 3.128], 28.372, 0.354, 0.323, 0.136, fine)
  g.box(black, [0, 1.048, 1.488], [28.354, 0.098, 2.75])
  g.box(steel, [0, 0.94, 2.611], [27.981, 0.214, 0.302])
  // Occupied offices have deep baffles, cable troughs and illuminated
  // service cabinets on the back wall. Keep the forward sightline open.
  for (const x of [-10.89, -5.41, 6.817, 11.481]) {
    g.box(iron, [x, 2.136, 0.853], [2.088, 2.251, 0.406])
    g.box(p.shell, [x, 2.132, 1.089], [1.899, 1.923, 0.068])
    g.box(metal.optic(p.signal), [x, 2.876, 1.133], [1.592, 0.056, 0.028])
    if (fine)
      for (const k of both) {
        g.box(steel, [x + 0.616 * k, 1.987, 1.166], [0.112, 0.785, 0.089])
        g.box(black, [x, 2.139 + 0.183 * k, 1.127], [0.763, 0.117, 0.052])
      }
  }
  g.box(iron, [0, 3.653, 1.536], [29.129, 0.443, 3.202])
  casing(g, outer, [0, 4.42, 1.66], 31.427, 1.354, 4.229, 0.528, fine)
  g.box(p.accent, [0, 4.104, 3.744], [30.44, 0.123, 0.068])
  for (const s of both) {
    g.box(p.shell, [s * 14.337, 2.272, 1.487], [1.46, 3.048, 3.35], 0.159)
    // The observation room ends in an inclined load spreader.
    g.beam(outer, [s * 14.76, 0.18, 1.648], [s * 17.8, 5.69, 1.648], 1.665, 3.74)
    g.beam(black, [s * 14.84, 0.18, 3.492], [s * 17.889, 5.69, 3.492], 0.602, 0.153)
    if (fine) g.beam(trim, [s * 14.844, 0.177, 3.573], [s * 17.895, 5.691, 3.573], 0.105, 0.025)
  }
  for (let k = -4; k <= 4; k++) {
    const x = k * 3.018
    const color = k === -3 || k === 2 ? 0xffe6c5 : p.wash
    g.box(metal.optic(color), [x, 3.26, 1.197], [2.18, 0.096, 0.631])
    g.box(metal.optic(color), [x, 3.297, 2.173], [2.399, 0.101, 0.117])
    if ([-3, 0, 3].includes(k)) w.lamp([x, 3.122, 2.197], color, 1.831, -1.44)
    if (k === -1 || k === 3) {
      g.box(iron, [x, 1.497, 1.309], [1.79, 0.851, 0.896])
      g.box(p.neutral, [x, 1.949, 1.352], [1.799, 0.078, 0.987])
      g.box(black, [x, 2.226, 1.619], [1.409, 0.732, 0.147])
      g.box(metal.optic(p.signal), [x, 2.15, 1.698], [0.992, 0.054, 0.018])
      if (fine) legend(g, label.regulator, [x, 2.33, 1.704], 0.925, 0.239, 0.384)
    }
  }
  for (let j = -9; j <= 9; j++) {
    const x = j * 1.509
    const thick = j % 6 === 3 || j % 6 === -3
    g.box(black, [x, 2.179, 2.612], [thick ? 0.291 : 0.087, 2.633, 0.211])
    if (fine || thick) g.box(steel, [x, 2.179, 2.723], [thick ? 0.215 : 0.066, 2.633, 0.071])
  }
  g.box(iron, [0, 2.938, 2.625], [27.66, 0.095, 0.074])
  g.box(trim, [0, 2.926, 2.679], [27.66, 0.031, 0.044])
}

// Two different structural systems above the service levels. Frost
// carries the bridge on insulated knee brackets. Copper uses exposed
// tied frames and the thermal expansion legs of the furnace loop.
export function crown(w: Works, p: Stock, end: boolean, fine: boolean) {
  const g = w.g
  const a = end ? 60.393 : 51.221
  if (end) {
    casing(g, p.shell, [0, 66.4, 1.18], 38.77, 30.499, 2.488, 2.921, fine)
    press(
      g,
      iron,
      [0, 66.4, 2.372],
      [
        [-0.11, 38.788, 30.514, 2.931],
        [0.19, 38.788, 30.514, 2.931],
        [0.19, 37.663, 29.39, 2.368, steel],
        [0.106, 37.521, 29.221, 2.311, black],
        [0.016, 37.521, 29.221, 2.311],
      ],
      fine ? 5 : 2,
    )
    for (const s of both) {
      lamp(w, [s * 8.9, 80.321, 2.95], 14.423, p.wash, 5.51, fine)
      for (const x of [20.82, 57.93]) g.box(iron, [s * x, 68.79, 0.72], [1.607, 43.543, 2.12], 0.128)
      louvers(g, [s * 39.44, 70.586, 0.646], 29.33, 13.011, false)
      for (const y of [61.89, 79.611]) g.box(steel, [s * 39.44, y, 0.972], [31, 1.097, 1.811])
      for (const n of [-1, 1]) {
        const x = s * (39.44 + 16.3 * n)
        g.beam(p.walls, [x, 52.421, 2.021], [x, 83.535, 2.021], 1.354, 2.039)
        g.beam(p.accent, [x, 54.611, 3.018], [x, 72.5, 3.018], 0.343, 0.16)
      }
    }
  } else {
    g.box(iron, [0, 66.118, 0.167], [99.107, 31.11, 1.017])
    if (p.frost) skybridge(w, p, fine)
    else
      for (let j = -1; j <= 1; j++) {
        const x = j * 32.477
        for (const s of both) {
          const a = x + s * 13.441
          g.beam(p.coat, [x, 52.875, 2.014], [a, 80.461, 2.014], 1.476, 3.006)
          g.beam(p.accent, [x, 52.875, 3.508], [a, 80.461, 3.508], 0.461, 0.147)
          lamp(w, [a, 79.762, 3.184], 3.889, 0xff9f58, 3.638, fine)
        }
        louvers(g, [x, 67.441, 0.707], 24.732, 17.339, false)
        g.box(iron, [x, 52.041, 1.792], [31.704, 1.747, 3.609])
        g.box(p.neutral, [x, 52.635, 3.618], [31.481, 0.388, 0.106])
        for (const s of both) {
          const a = x + s * 13.441
          g.box(iron, [a, 81.211, 1.636], [5.78, 2.098, 3.82])
          g.box(p.shell, [a, 81.126, 3.481], [5.187, 1.754, 0.535])
          g.box(steel, [a, 81.258, 3.768], [3.978, 0.282, 0.079])
        }
      }
  }
  // Coping rail sits entirely below the translating roof beams.
  g.box(black, [0, 84.255, 1.588], [2 * a, 0.482, 3.984])
  g.box(steel, [0, 84.44, 3.562], [2 * a, 0.218, 0.137])
  if (fine) rail(g, [-a + 0.146, 84.496, 3.224], [a - 0.146, 84.496, 3.224], false, p.safety)
  for (const s of both) {
    g.box(iron, [s * (a * 0.493), 85.835, 0.485], [a - 0.264, 3.865, 1.183])
    for (const y of [85.452, 86.434, 87.417])
      g.box(p.frost ? p.neutral : p.walls, [s * a * 0.508, y, 1.178], [a - 0.598, 0.551, 1.095])
  }
  if (!end)
    for (const s of both) {
      if (fine)
        formedTube(
          g,
          p.pipe,
          [
            [s * 47.372, 89.443, -0.455],
            [s * 47.372, 89.443, 1.638],
            [s * 4.311, 89.443, 1.638],
            [s * 4.311, 89.443, -0.455],
          ],
          0.536,
          1.102,
          fine ? 20 : 10,
        )
      else g.box(p.pipe, [s * 25.84, 89.443, 1.638], [43.06, 1.07, 1.07])
      if (fine)
        for (const a of [7.8, 21.618, 36.438, 44.611])
          g.pipe(iron, [s * a, 89.443, 1.638], [s * (a + 0.62), 89.443, 1.638], 0.703, 12)
    }
}

export function arch(g: Shell, p: Stock, fine: boolean, high: boolean) {
  // The two landing slabs take a structural return from the web. This
  // keeps all supports clear of the circulation space beside the lock.
  for (const side of both) {
    const x = side * 48.461
    const length = high ? 18.022 : rise - 0.884
    g.loft(
      p.frost ? p.neutral : p.walls,
      [
        [0, 1.81, 1.71, 0.35],
        [2.182, 1.81, 1.71, 0.35],
        [6.946, 1.171, 0.633, 0.275, 0, 0.899],
        [length - 5.688, 1.171, 0.633, 0.275, 0, 0.899],
        [length - 0.542, 2.29, 1.776, 0.475],
        [length, 2.29, 1.776, 0.475],
      ],
      [x, 0, 1.341],
      [Y, X, [0, 0, -1]],
    )
    g.box(p.shell, [x, length * 0.48, 1.09], [1.576, length - 0.749, 0.145])
    g.box(p.accent, [x, 1.121, 3.067], [1.271, 1.915, 0.092])
    if (fine)
      for (const k of both)
        g.box(trim, [x + 0.59 * k, length * 0.471, 1.174], [0.056, length - 11, 0.018])
  }
}

function skybridge(w: Works, p: Stock, fine: boolean) {
  const g = w.g
  // Frost’s observation gallery in a continuous thermally isolated
  // saddle. The inclined underside opens the sightline to the lower pit.
  g.loft(
    p.neutral,
    [
      [51.166, 39.531, 0.73, 0.414],
      [54.784, 42.386, 0.802, 0.438],
      [58.776, 46.582, 1.83, 0.584, 0, -1.073],
      [59.689, 46.582, 1.83, 0.584, 0, -1.073],
    ],
    [0, 0, 0.78],
    [Y, X, [0, 0, -1]],
  )
  g.box(black, [0, 60.81, 1.527], [91.834, 2.761, 3.376])
  casing(g, p.coat, [0, 61.557, 1.767], 93.954, 1.43, 3.819, 0.614, fine)
  g.box(p.shell, [0, 61.74, 3.662], [91.572, 0.683, 0.127])
  for (const s of both) {
    g.box(p.accent, [s * 35.486, 61.784, 3.754], [17.215, 0.38, 0.117])
    g.box(steel, [s * 33.776, 56.133, 1.878], [10.803, 0.123, 0.181])
  }
  // One uninterrupted dark reveal is shared by the lit watch rooms.
  g.box(black, [0, 64.715, 0.935], [90.778, 5.78, 0.873])
  g.box(steel, [0, 62.508, 1.722], [90.69, 0.533, 2.795])
  g.box(iron, [0, 67.024, 2.1], [90.818, 0.487, 2.62])
  for (let j = -6; j <= 6; j++) {
    const x = j * 6.871
    g.box(p.walls, [x, 64.902, 1.458], [6.606, 3.763, 0.266])
    if (j !== -3 && j !== 1 && j !== 5) {
      g.box(metal.optic(j % 3 === 0 ? 0xffdc94 : p.wash), [x, 66.241, 1.738], [5.047, 0.208, 0.445])
      g.box(black, [x - 1.36, 63.837, 1.934], [2.47, 2.032, 1.121])
      g.box(metal.optic(0x63cadc), [x - 1.311, 64.621, 2.503], [1.55, 0.115, 0.051])
    }
    for (const s of both) {
      g.box(iron, [x + s * 3.385, 64.739, 2.288], [0.283, 4.434, 1.163])
      g.box(steel, [x + s * 3.379, 64.739, 3.111], [0.176, 4.317, 0.243])
      if (fine) g.box(iron, [x + s * 1.683, 64.776, 3.097], [0.088, 4.069, 0.124])
    }
    g.box(black, [x, 64.723, 3.096], [0.119, 4.121, 0.163])
  }
  g.box(steel, [0, 65.83, 3.174], [89.744, 0.14, 0.142])
  g.loft(
    p.coat,
    [
      [67.077, 46.874, 1.877, 0.764],
      [68.888, 46.443, 1.871, 0.764],
      [71.714, 39.77, 0.93, 0.596, 0, 0.947],
      [73.336, 38.449, 0.93, 0.596, 0, 0.947],
    ],
    [0, 0, 1.896],
    [Y, X, [0, 0, -1]],
  )
  g.box(black, [0, 68.024, 3.769], [89.661, 0.511, 0.136])
  for (const s of both) {
    const x = 46.542 * s
    g.box(p.shell, [x, 64.083, 1.477], [3.982, 9.96, 3.742], 0.424)
    g.box(p.neutral, [x, 64.157, 3.413], [1.784, 8.711, 0.556], 0.133)
    g.box(p.accent, [x, 63.577, 3.683], [0.557, 5.266, 0.142])
    for (const a of [8.731, 26.239, 41.888]) {
      lamp(w, [a * s, 60.173, 3.268], a > 40 ? 6.27 : 12.419, 0xffdea2, 4.117, fine)
      if (a > 20) w.lamp([a * s, 60.084, 3.647], 0xffca82, 2.25)
    }
    for (const y of [74.712, 76.288, 77.886]) {
      if (fine)
        formedTube(
          g,
          y === 76.288 ? p.accent : p.pipe,
          [
            [s * 3.442, y, -0.211],
            [s * 3.442, y, 1.346],
            [s * 42.012, y, 1.346],
            [s * 42.012, y, -0.211],
          ],
          0.387,
          0.837,
          fine ? 14 : 8,
        )
      else g.box(y === 76.288 ? p.accent : p.pipe, [s * 22.727, y, 1.346], [38.57, 0.758, 0.758])
      if (fine)
        for (const a of [6.411, 18.764, 33.462, 39.181])
          g.pipe(iron, [s * a, y, 1.346], [s * (a + 0.447), y, 1.346], 0.484, 8)
    }
  }
  g.box(iron, [0, 80.558, 1.342], [91.487, 1.62, 3.113])
  g.box(p.neutral, [0, 80.559, 2.976], [91.563, 0.65, 0.261])
}
export function skyGlass(w: Works) {
  const g = w.g,
    z = 3.042
  g.face(
    [
      [-44.587, 62.659, z],
      [44.587, 62.659, z],
      [44.587, 66.865, z],
      [-44.587, 66.865, z],
    ],
    metal.clear(),
    Z,
  )
}
