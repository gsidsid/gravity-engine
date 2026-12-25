import { origin, radial, tau, type Frame } from './geometry'
import {
  type Parts,
  arcLight,
  cool,
  enamel,
  foil,
  gasket,
  graphite,
  grille,
  honey,
  ice,
  machinery,
  nickel,
  ochre,
  panel,
  rib,
  warm,
} from './surfaces'

// Six shielded lifeboat berths alternate with the fixed spokes on the ring.
// They rotate with the habitat. Nothing crosses the fixed array plane at z=-27.
export function refuge({ hull, metal, windows }: Parts) {
  for (let i = 0; i < 6; i++) {
    const angle = tau * (i / 6 + 5 / 48)
    const f = radial(angle)
    for (const side of [-1, 1]) {
      const signed: Frame = (x, y, z) => f(x, y * side, z * side)
      // The recessed pressure capsule is secured by low-profile release bands.
      const capsule: Frame = (x, y, z) => signed(86.7 + x, y, 10.023 + z)
      hull.arc(capsule, 0, tau, 12, [
        [0.15, -0.82, gasket],
        [3.21, -0.71, graphite],
        [3.38, 0.06, rib],
        [3.38, 1.29, enamel, panel],
        [2.945, 1.78, ice],
        [2.22, 2.39, ochre],
        [1.83, 2.39, nickel],
        [1.83, 2.14, rib],
        [0.15, 2.14, gasket],
      ])
      metal.band(capsule, 3.196, 3.453, 0.24, 0.56, nickel, 12)
      hull.box(capsule, 0, 0, 2.201, 2.19, 2.26, 0.16, graphite, grille)
      windows.box(capsule, 0, 0.486, 2.318, 1.801, 0.153, 0.064, warm)
      for (const t of [-1, 1]) {
        metal.box(signed, 86.67, t * 4.21, 9.637, 4.35, 1.42, 2.21, honey, foil)
        metal.beam(signed(83.44, t * 5.74, 8.94), signed(88.69, t * 4.29, 10.926), 0.37, nickel)
        hull.box(signed, 87.56, t * 6.399, 9.612, 2.79, 2.331, 2.062, graphite, machinery)
      }
      // The run of lit windows is interrupted by a protected transfer porch.
      hull.box(signed, 79.872, 0, 10.23, 2.66, 5.1, 2.21, gasket)
      hull.box(signed, 79.872, 0, 11.295, 2.29, 4.718, 0.48, ice, panel)
      windows.box(signed, 79.872, 0, 11.58, 0.334, 3.176, 0.19, cool)
    }
    // Two half-buried cylindrical pressurant reservoirs, with exposed insulation.
    for (const t of [-1, 1]) {
      const cylinder: Frame = (x, y, z) => f(95.29 + x, t * 5.54 + y, z)
      metal.arc(cylinder, 0, tau, 12, [
        [0.12, -6.28, nickel],
        [1.741, -5.291, ice],
        [2.059, -4.402, honey, foil],
        [2.059, 4.402, ice],
        [1.741, 5.291, nickel],
        [0.12, 6.28, rib],
      ])
      for (const z of [-3.833, 3.47]) metal.band(cylinder, 2, 2.234, z, z + 0.548, rib, 12)
      metal.box(f, 94.65, t * 5.54, 0, 2.11, 4.775, 1.41, graphite)
    }
  }
}

// Layer the docking machinery outside the 4.28 m clear radius. Armoured
// tensioners and exposed copper hoses break up the concentric silhouette.
export function captureGear({ hull, metal, windows }: Parts) {
  for (let i = 0; i < 8; i++) {
    const f = radial(((i + 0.5) * tau) / 8)
    hull.box(f, 10.213, 0, 31.81, 2.19, 2.79, 5.83, graphite, machinery)
    metal.box(f, 11.234, 0, 31.14, 0.764, 2.53, 4.501, honey, foil)
    hull.box(f, 10.923, 0, 33.497, 1.02, 2.477, 1.13, ice, panel)
    metal.box(f, 10.938, 0, 34.104, 0.82, 1.879, 0.164, gasket)
    windows.box(f, 10.927, 0, 34.204, 0.234, 1.364, 0.116, i % 2 ? arcLight : warm)
    for (const side of [-1, 1]) {
      const arm = f(10.746, side * 1.454, 33.746)
      metal.beam(f(11.44, side * 1.454, 27.65), arm, 0.246, nickel)
      metal.beam(arm, f(8.627, side * 0.623, 38.114), 0.254, ochre)
      metal.beam(f(11.063, side * 1.916, 29.547), f(10.12, side * 1.916, 34.734), 0.299, rib)
    }
    const t = ((i + 0.5) * tau) / 8
    metal.arc(origin, t - 0.252, t + 0.252, 6, [
      [11.499, 28.288, rib],
      [11.833, 28.288, nickel],
      [11.833, 28.779, rib],
      [11.499, 28.779, gasket],
    ])
  }
  for (let i = 0; i < 32; i++) {
    const t = (i * tau) / 32
    const f = radial(t)
    metal.box(f, 5.904, 0, 39.89, 0.379, 0.352, 0.249, i % 4 === 0 ? ochre : rib)
    if (i % 2) {
      metal.beam(f(7.219, 0, 39.921), f(7.394, 0.269, 40.031), 0.134, nickel)
      if (i % 8 !== 1) continue
      windows.box(f, 5.988, 0, 40.048, 0.24, 0.203, 0.117, arcLight)
    }
  }
}

// Shallow thermal screens and paired coolant feeds live on the winch side
// of each spoke. Retain the open triangulated sections closer to the hub.
export function spokeScreens({ metal, hull, windows }: Parts) {
  for (let i = 0; i < 6; i++) {
    const f = radial(tau * (i / 6 + 1 / 48))
    for (const s of [-1, 1]) {
      metal.beam(f(23.2, 3.37 * s, 3.271), f(69, 3.37 * s, 3.271), 0.222, ochre)
      metal.beam(f(23.2, 3.31 * s, -3.35), f(69, 3.31 * s, -3.35), 0.187, nickel)
      metal.box(f, 52.4, 3.33 * s, 3.261, 7.17, 2.62, 1.59, graphite, machinery)
      metal.box(f, 57.75, 3.33 * s, 3.261, 2.891, 2.571, 1.37, honey, foil)
      for (const x of [48.91, 55.97, 59.27]) hull.box(f, x, s * 3.33, 3.559, 0.472, 3.03, 1.609, ice)
      windows.box(f, 52.4, 3.54 * s, 4.12, 4.732, 0.154, 0.08, warm)
      metal.box(f, 68.4, 4.062 * s, 0, 7.419, 3.732, 6.21, graphite, grille)
      hull.box(f, 68.799, 4.062 * s, 0.117, 5.386, 3.953, 6.685, ice, panel)
      metal.box(f, 68.435, 5.711 * s, 0.21, 3.661, 1.42, 6.829, graphite, machinery)
    }
  }
}
