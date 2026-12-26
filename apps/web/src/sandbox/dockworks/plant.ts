import { type Works } from '../port/kit'
import { legend, label } from '../port/legends'
import { metal, formedTube, gland, captive } from '../port/metalwork'
import { type Shell, type V, X, Y, Z } from '../vessel/geometry'
import { lamp, rail, casing, louvers, both, steel, black, iron, trim, type Stock } from './stock'

// End flanges carry an insulated bore. Bolts are on the accessible
// face, not buried in the wall or placed behind the pipe itself.
function coupling(g: Shell, c: V, r: number, fine: boolean) {
  const [x, y, z] = c
  if (!fine) {
    g.pipe(steel, [x, y - 0.251, z], [x, y + 0.25, z], r * 1.28, 8)
    g.pipe(black, [x, y - 0.056, z], [x, y + 0.065, z], r * 1.3, 8)
    return
  }
  const n = 24
  g.turn(
    steel,
    c,
    [
      [-0.341, r],
      [-0.304, r * 1.085],
      [-0.151, r * 1.085],
      [-0.14, r * 1.294],
      [-0.041, r * 1.294],
      [-0.041, r],
    ],
    n,
    [Y, Z, X],
  )
  g.turn(
    iron,
    c,
    [
      [-0.044, r * 1.23],
      [0.052, r * 1.23],
    ],
    n,
    [Y, Z, X],
  )
  g.turn(
    trim,
    c,
    [
      [0.05, r],
      [0.05, r * 1.294],
      [0.147, r * 1.294],
      [0.156, r * 1.085],
      [0.302, r * 1.085],
      [0.333, r],
    ],
    n,
    [Y, Z, X],
  )
  if (fine)
    for (let k = 0; k < 10; k++) {
      const a = k * Math.PI * 0.2,
        b = x + r * 1.17 * Math.cos(a),
        d = z + r * 1.17 * Math.sin(a)
      g.pipe(black, [b, y - 0.183, d], [b, y + 0.181, d], 0.046, 6)
      g.pipe(steel, [b, y + 0.145, d], [b, y + 0.2, d], 0.066, 6)
    }
}

// On Frost these are the heat recovery ducts of a closed-loop air plant.
// Copper's dusty atmosphere needs cyclones with a bank of exposed returns.
export function conditioning(w: Works, p: Stock, fine: boolean) {
  const g = w.g
  if (p.frost) {
    g.box(iron, [0, 4.317, 0.27], [21.769, 8.528, 0.646])
    for (const s of both) {
      const x = s * 5.377
      casing(g, p.neutral, [x, 4.482, 0.827], 10.211, 7.794, 1.091, 0.634, fine)
      louvers(g, [x, 4.836, 1.341], 8.639, 5.787, fine)
      g.box(p.shell, [x, 1.272, 1.378], [8.427, 0.782, 0.197])
      for (const a of [-1, 1]) g.box(steel, [x + a * 4.799, 4.312, 1.422], [0.184, 6.556, 0.251])
      g.box(black, [x, 8.735, 1.163], [8.784, 0.249, 1.068])
      lamp(w, [x, 8.582, 1.337], 4.372, p.wash, 2.846, fine)
    }
  } else {
    g.box(black, [0, 5.133, 0.153], [20.871, 10.255, 0.375])
    for (let i = -1; i <= 1; i++) {
      const x = i * 6.817
      g.turn(
        p.pipe,
        [x, 0.341, 1.682],
        [
          [-0.162, 0.847],
          [0.266, 0.847],
          [0.491, 1.11],
          [1.462, 1.29],
          [6.852, 1.29],
          [7.592, 1.181],
          [7.978, 0.871],
          [8.484, 0.871],
        ],
        fine ? 32 : 14,
        [Y, Z, X],
      )
      for (const h of [1.716, 6.915]) {
        g.pipe(iron, [x, h, 1.682], [x, h + 0.331, 1.682], 1.424, fine ? 32 : 14)
        g.box(black, [x, h + 0.136, 0.679], [3.024, 0.384, 1.479])
      }
      formedTube(
        g,
        p.pipe,
        [
          [x, 8.817, 1.682],
          [x, 10.599, 1.682],
          [x, 10.599, -0.534],
        ],
        0.871,
        1.231,
        fine ? 24 : 10,
      )
      g.box(p.shell, [x, 3.115, 2.988], [1.751, 0.647, 0.441], 0.083)
      legend(g, label.return, [x, 3.115, 3.218], 1.681, 0.421, 0.08)
      if (i < 1) {
        const a = x + 3.42
        g.pipe(steel, [a, 0.124, 1.339], [a, 10.875, 1.339], 0.438, 12)
        coupling(g, [a, 1.765, 1.339], 0.438, fine)
        coupling(g, [a, 9.49, 1.339], 0.438, false)
        lamp(w, [a, 6.85, 1.984], 1.883, p.wash, 3.032, fine)
      }
    }
  }
}

// Workstation next to the discharge pipes. All runs have feed and return
// paths with continuous bend radii, clipped to one common mounting rail.
export function manifold(w: Works, p: Stock, fine: boolean) {
  const g = w.g
  w.smallEquipment = true
  if (!fine) {
    g.box(p.shell, [0, 1.908, 0.31], [5.533, 3.82, 0.68])
    g.box(p.neutral, [1.101, 1.759, 0.864], [2.44, 2.661, 0.48])
    legend(g, label.regulator, [1.101, 2.367, 1.117], 1.918, 0.48, 0.76)
    g.box(iron, [1.101, 1.024, 1.102], [2.122, 0.629, 0.144])
    for (let i = 0; i < 4; i++) {
      const x = -2.22 + i * 0.549
      g.box(i === 1 ? p.accent : steel, [x, 1.913, 0.833], [i < 2 ? 0.308 : 0.177, 3.066, 0.411])
    }
    for (const y of [0.771, 2.116, 3.142]) g.box(iron, [-1.4, y, 1.04], [2.137, 0.114, 0.072])
    lamp(w, [1.101, 3.192, 1.207], 2.187, p.wash, 1.293, false)
    return
  }
  w.relief = { width: 5.62, height: 4.17, top: 1.447, bottom: -0.118 }
  casing(g, p.shell, [0, 1.925, 0.301], 5.561, 3.854, 0.671, 0.193, fine)
  for (const y of [0.771, 2.116, 3.142]) g.box(steel, [0, y, 0.648], [5.297, 0.149, 0.162])
  for (let i = 0; i < 4; i++) {
    const x = -2.22 + i * 0.549
    const r = i < 2 ? 0.156 : 0.088
    formedTube(
      g,
      i === 1 ? p.accent : steel,
      [
        [x, 0.373, 0.189],
        [x, 0.373, 0.983],
        [x, 3.534, 0.983],
        [x, 3.534, 0.189],
      ],
      r,
      0.276,
      fine ? 16 : 8,
    )
    for (const y of [0.771, 2.116, 3.142]) {
      g.box(iron, [x, y, 0.808], [r * 1.998, 0.122, 0.289])
      if (fine) gland(g, [x, y, 0.983], Y, r, 12)
      else g.pipe(iron, [x, y - 0.09, 0.983], [x, y + 0.09, 0.983], r * 1.28)
    }
  }
  const x = 1.101
  casing(g, p.neutral, [x, 1.756, 0.87], 2.44, 2.661, 0.492, 0.156, fine)
  casing(g, black, [x, 2.367, 1.149], 2.073, 0.704, 0.129, 0.076, fine)
  legend(g, label.regulator, [x, 2.367, 1.222], 1.918, 0.48, 0.76)
  legend(g, label.interlock, [x, 1.733, 1.118], 1.028, 0.259)
  for (const s of both) {
    const a = x + s * 0.679
    g.turn(
      iron,
      [a, 1.019, 1.089],
      [
        [0, 0.314],
        [0.121, 0.314],
        [0.145, 0.279],
        [0.145, 0],
      ],
      fine ? 24 : 9,
      [Z, X, Y],
    )
    g.turn(
      steel,
      [a, 1.019, 1.089],
      [
        [0.145, 0.194],
        [0.24, 0.194],
        [0.24, 0],
      ],
      fine ? 20 : 8,
      [Z, X, Y],
    )
    g.box(p.safety, [a, 1.019, 1.336], [0.116, 0.467, 0.127], 0.026)
    if (fine) {
      captive(g, [a, 1.019, 1.401], 0.073)
      for (const v of [0.575, 2.932]) captive(g, [x + s * 1.064, v, 1.117], 0.059)
    }
  }
  casing(g, iron, [x, 3.372, 1.003], 2.693, 0.277, 0.643, 0.076, fine)
  lamp(w, [x, 3.192, 1.207], 2.187, p.wash, 1.293, fine)
  if (fine) {
    for (const s of both)
      formedTube(
        g,
        metal.cord(),
        [
          [x + s * 0.774, 0.469, 0.834],
          [x + s * 0.774, 0.24, 0.834],
          [x + s * 0.774, 0.24, 0.349],
        ],
        0.077,
        0.141,
      )
    g.turn(
      iron,
      [x, 0.483, 0.833],
      [
        [0, 0.288],
        [0.352, 0.288],
      ],
      14,
      [X, Y, Z],
    )
  }
}

// A single riser and its bends, repeated by the survey only where a
// gallery can be disconnected by the maintenance crew.
export function risers(w: Works, p: Stock, fine: boolean, short: boolean) {
  const g = w.g
  const height = short ? 14.672 : 29.717
  g.box(black, [0, height * 0.5, 0.047], [9.814, height, 0.531])
  for (const side of both) {
    const x = side * 2.571
    const y0 = 1.786,
      y1 = height - 1.536
    const r = p.frost ? 0.752 : 0.533
    const jacket = side < 0 ? p.pipe : p.frost ? p.neutral : p.accent
    if (fine)
      formedTube(
        g,
        jacket,
        [
          [x, y0, -0.21],
          [x, y0, 1.88],
          [x, y1, 1.88],
          [x, y1, -0.21],
        ],
        r,
        1.223,
        24,
      )
    else {
      g.pipe(jacket, [x, y0, 1.88], [x, y1, 1.88], r, 8)
      for (const y of [y0, y1]) g.pipe(jacket, [x, y, 0.24], [x, y, 1.892], r, 8)
    }
    for (const y of [3.677, y1 - 1.886]) {
      g.box(iron, [x, y, 0.806], [r * 2.841, 0.46, 1.124])
      coupling(g, [x, y, 1.88], r, fine)
    }
    const a = x - side * 1.559
    if (fine) g.pipe(steel, [a, 0.049, 0.896], [a, height - 0.048, 0.896], 0.163, 16)
    else g.box(steel, [a, height / 2, 0.896], [0.326, height, 0.326])
    g.box(iron, [a, height - 0.114, 0.632], [0.701, 0.382, 0.951])
    g.box(iron, [a, 0.186, 0.632], [0.684, 0.362, 0.924])
    if (fine)
      for (const y of [2.311, 7.286, height - 2.017]) {
        g.pipe(black, [a, y - 0.18, 0.896], [a, y + 0.185, 0.896], 0.269, 9)
        g.box(steel, [a, y, 0.511], [0.314, 0.138, 0.611])
      }
  }
  g.box(iron, [0, 5.926, 2.445], [8.753, 0.867, 0.535])
  g.box(steel, [0, 5.908, 2.713], [8.141, 0.613, 0.072])
  for (const s of both) {
    g.box(iron, [s * 4.216, 5.86, 1.414], [0.335, 0.777, 2.717])
    lamp(w, [s * 2.699, 5.472, 2.58], 2.761, p.wash, 1.764, fine)
  }
  legend(g, label.return, [0, 5.923, 2.757], 2.311, 0.579, 0.286)
}

export function header(w: Works, p: Stock, high: boolean, fine: boolean) {
  const g = w.g
  for (const s of both) {
    const z = p.frost ? 1.262 : 1.68
    const y = high ? 16.265 : 25.171
    for (let k = 0; k < 2; k++) {
      const yy = y + k * 0.776
      if (fine)
        formedTube(
          g,
          k === 0 ? p.pipe : iron,
          [
            [s * 33.942, yy, -0.428],
            [s * 33.942, yy, z],
            [s * 19.764, yy, z],
            [s * 19.764, yy, -0.428],
          ],
          0.31,
          0.72,
          16,
        )
      else g.box(k === 0 ? p.pipe : iron, [s * 26.853, yy, z], [14.18, 0.633, 0.621])
      if (fine)
        for (const x of [21.617, 30.227]) {
          g.pipe(black, [s * (x - 0.183), yy, z], [s * (x + 0.183), yy, z], 0.377, 8)
          g.box(steel, [s * x, yy, 0.614], [0.211, 0.286, 1.291])
        }
    }
    if (!high) {
      louvers(g, [s * 27.216, 18.126, 0.24], 14.016, 6.637, fine)
      lamp(w, [s * 27.216, 21.515, 0.997], 7.224, p.wash, 3.974, fine)
    }
  }
  if (!high) {
    g.box(iron, [0, 29.165, 0.557], [91.398, 0.78, 1.98])
    g.box(steel, [0, 29.283, 2.124], [91.398, 0.348, 1.855])
    rail(g, [-45.177, 29.563, 2.746], [45.177, 29.563, 2.746], fine, p.safety)
    for (const x of [-32, -14, 14, 32]) {
      g.beam(black, [x, 27.086, 0.276], [x, 28.994, 2.774], 0.276, 0.254)
      lamp(w, [x, 28.641, 2.283], 5.631, p.wash, 3.297, fine)
    }
  }
}
