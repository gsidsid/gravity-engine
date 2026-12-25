import { captureGear } from './equipment'
import { origin, radial, tau, type Frame } from './geometry'
import {
  type Parts,
  bearing,
  machinery,
  placard,
  arcLight,
  cargo,
  cool,
  dark,
  designation,
  enamel,
  foil,
  gasket,
  graphite,
  grille,
  hazard,
  honey,
  ice,
  nickel,
  ochre,
  panel,
  rib,
  solar,
  warm,
} from './surfaces'

// The rotating collar ends below z=12. The docking gear, freight booms,
// antenna feeds and photovoltaic yokes all stay on the nonrotating spine.
function collar({ metal, hull, windows, flash }: Parts) {
  hull.band(origin, 4.65, 10, -40, 22, graphite, 48)
  hull.arc(origin, 0, tau, 36, [
    [9.95, 12, graphite],
    [13.6, 12, rib],
    [13.6, 13.5, ice],
    [12.9, 14.2, ice, panel],
    [12.9, 22.4, nickel],
    [11.1, 24.3, gasket],
    [11.1, 27, ice],
    [9.7, 28.5, rib],
    [9.7, 28, graphite],
  ])
  metal.band(origin, 11, 13.5, 17, 17.88, ochre)
  metal.band(origin, 11, 13.4, 21.2, 21.5, rib)
  hull.arc(origin, 0, tau, 48, [
    [4.66, 21, graphite],
    [9.55, 21, rib],
    [9.55, 27.5, nickel],
    [10.15, 27.5, ice, panel],
    [10.15, 30, graphite],
    [9.42, 30.4, nickel, machinery],
    [9.42, 34.4, rib],
    [8.7, 35, ice, bearing],
    [8.7, 36.6, rib],
    [8.32, 37.2, nickel, machinery],
    [8.32, 39.5, ice],
    [7.94, 40, enamel],
    [7.61, 40, gasket],
    [7.61, 39.68, rib],
    [5.58, 39.68, gasket],
    [5.58, 40, nickel],
    [5.12, 40, rib],
    [4.66, 39, rib, machinery],
  ])
  metal.band(origin, 8.27, 8.93, 37.12, 37.46, ochre, 48)
  metal.band(origin, 8.19, 8.56, 38.78, 39.3, rib, 48)
  metal.band(origin, 9.16, 9.86, 30.51, 31.14, nickel, 48)
  // Staged, recessed pressure doors. A dark reveal behind the illuminated
  // capture ring makes depth and closure visible during the final approach.
  hull.band(origin, 0.32, 4.75, 28.4, 29.25, gasket, 32)
  hull.box(origin, 0, 0, 28.98, 1, 1, 0.7, dark)
  for (const side of [-1, 1]) {
    hull.box(origin, side * 1.48, 0, 29.29, 2.88, 6.25, 0.18, rib, panel)
    hull.box(origin, side * 0.17, 0, 29.42, 0.22, 4.8, 0.17, ochre)
    metal.box(origin, side * 1.44, 0, 29.42, 1.35, 1.3, 0.19, gasket)
    windows.box(origin, side * 1.44, -0.24, 29.54, 0.75, 0.14, 0.06, cool)
  }
  for (const z of [30, 33.5, 37]) metal.band(origin, 4.38, 4.81, z, z + 0.28, nickel, 32)
  for (let i = 0; i < 16; i++) {
    const t = (i * tau) / 16
    const f = radial(t)
    const guide = i % 4 === 0
    const stripe = i % 2 === 1
    hull.box(f, 11.05, 0, 25.62, 0.37, 3.54, 1.7, gasket)
    for (const sign of [-1, 1])
      windows.box(f, 11.28, 0.83 * sign, 25.72, 0.18, 1.21, 0.58, stripe ? warm : cool)
    if (!stripe) {
      hull.box(f, 9.64, 0, 32.2, 1.19, 2.46, 3.98, enamel, panel)
      metal.box(f, 9.54, 0, 34.42, 1.42, 1.69, 0.73, honey, foil)
      metal.box(f, 9.14, 0, 35.65, 1, 1.33, 1.98, rib)
      for (const side of [-1, 1]) {
        metal.beam(f(9.92, side * 0.54, 34.48), f(8.47, side * 0.54, 37.23), 0.31, ice)
      }
    }
    metal.box(f, 6.6, 0, 39.78, 1.74, 2.27, 0.34, stripe ? graphite : nickel, stripe ? grille : panel)
    if (guide) {
      hull.box(f, 7.55, 0, 38.41, 3.58, 2.11, 3.1, enamel, panel)
      hull.box(f, 7.22, 0, 39.69, 2.13, 1.72, 0.64, ochre)
      hull.box(f, 6.7, 0, 40.025, 1.08, 1.62, 0.09, enamel, hazard)
      windows.box(f, 8.65, 0, 40.03, 0.52, 1.46, 0.14, arcLight)
      flash.box(f, 9.14, 0, 39.54, 0.39, 0.57, 0.65, 0xff5132)
      hull.box(f, 4.49, 0, 34.85, 0.33, 0.58, 8.82, nickel)
      windows.box(f, 4.28, 0, 34.88, 0.17, 0.25, 8.68, warm)
    } else if (!stripe) {
      hull.box(f, 7.27, 0, 39.25, 2.91, 1.49, 1.44, graphite, grille)
      metal.box(f, 6.1, 0, 39.72, 0.75, 1.13, 0.62, ochre)
      windows.box(f, 6.14, 0, 40.07, 0.42, 0.95, 0.1, warm)
    }
    for (const sign of [-1, 1]) {
      metal.box(f, 7.25, sign * 0.78, 39.97, 0.29, 0.29, 0.14, stripe ? nickel : gasket)
    }
    const color = guide ? warm : cool
    windows.arc(origin, t - 0.156, t + 0.156, 4, [
      [5.18, 39.95, color],
      [5.49, 39.95, color],
      [5.49, 40.05, color],
      [5.18, 40.05, color],
    ])
  }
}

function arms({ hull, metal, windows, flash }: Parts) {
  for (let i = 0; i < 4; i++) {
    const f = radial((i * tau) / 4)
    const cargoBay = i % 2 === 0
    const span = cargoBay ? 23 : 17.6
    const r = cargoBay ? 4.34 : 3.65
    const pod: Frame = (x, y, z) => f(span + x, y, z)
    hull.box(f, span / 2 + 5.45, 0, 19.1, span - 9, 5.1, 5.05, graphite, cargo)
    for (const side of [-1, 1]) {
      metal.beam(f(10, side * 5.3, 15.3), f(span, side * 2.4, 18.2), 0.92, nickel)
      metal.beam(f(11, side * 1.8, 24.7), f(span, side * 2.4, 20.8), 0.85, rib)
    }
    hull.arc(pod, 0, tau, 16, [
      [0.19, 13.8, graphite],
      [r - 0.8, 13.8, nickel],
      [r, 14.6, gasket],
      [r, 16.8, enamel, panel],
      [r, 22, ice],
      [r - 0.6, 22.6, nickel],
      [r - 0.6, 24.6, graphite],
      [r - 1.4, 25.2, rib],
      [0.19, 25.2, gasket],
    ])
    metal.band(pod, r - 0.3, r + 0.32, 15.76, 16.44, rib, 16)
    metal.band(pod, r - 0.3, r + 0.22, 21.1, 22.04, ochre, 16)
    const cover: Frame = i === 2 ? (x, y, z) => pod(-x, -y, z) : pod
    hull.box(cover, 0, 0, 25.2, 1.32 * r, 1.32 * r, 0.48, enamel, cargoBay ? designation : grille)
    if (i === 1) {
      metal.box(origin, 0, 12.75, 24.25, 10.63, 3.3, 2.04, graphite)
      hull.box(origin, 0, 12.75, 25.51, 10.49, 3.12, 0.58, enamel, placard)
      for (const s of [-1, 1])
        metal.beam(origin(s * 4.63, 12.71, 23.9), origin(s * 3, 17.42, 23), 0.68, nickel)
    }
    hull.box(pod, r + 0.3, 0, 18.57, 1.16, 4.94, 6.36, graphite, grille)
    for (const s of [-1, 1]) {
      metal.box(pod, 0, s * (r - 0.15), 18.91, 2.92, 1.08, 6.46, honey, foil)
      windows.box(pod, 0, s * (r - 0.12), 22.17, 1.69, 0.65, 0.22, warm)
    }
    if (cargoBay) {
      const adapter: Frame = (x, y, z) => pod(z, x, y + 18.85)
      metal.band(adapter, 0.45, 2.3, r + 0.62, r + 2.36, rib, 16)
      hull.band(adapter, 1.73, 2.93, r + 1.69, r + 2.4, enamel, 16)
      hull.band(adapter, 0.41, 1.73, r + 1.86, r + 2.19, gasket, 12)
      windows.band(adapter, 1.49, 1.72, r + 2.13, r + 2.28, warm, 16)
    } else {
      // A pair of shallow antenna dishes with three-legged feed supports.
      const dish: Frame = (x, y, z) => pod(z, x, 19.2 + y)
      metal.band(dish, 0.17, 1.04, 3.3, 7.35, nickel, 12)
      hull.arc(dish, 0, tau, 24, [
        [0.2, 6.68, rib],
        [2.5, 7, graphite],
        [5.1, 8.28, nickel],
        [5.1, 8.55, enamel],
        [2.55, 7.41, ice],
        [0.2, 7.22, rib],
      ])
      for (let j = 0; j < 3; j++) {
        const a = (j * tau) / 3
        metal.beam(dish(Math.cos(a) * 4.62, Math.sin(a) * 4.62, 8.4), dish(0, 0, 11.55), 0.19, nickel)
      }
      metal.box(dish, 0, 0, 11.71, 1.13, 1.13, 1.63, honey, foil)
      flash.box(dish, 0, 0, 12.79, 0.78, 0.78, 0.6, 0xff7c36)
    }
  }
}

function backbone({ metal, hull, windows }: Parts) {
  metal.band(origin, 8, 13.7, -34, -12.2, rib, 32)
  hull.band(origin, 9, 14.35, -29.4, -27.1, ice, 32)
  metal.band(origin, 7, 10.7, -42, -31, rib, 32)
  hull.band(origin, 1.5, 8.5, -44.6, -39.5, ice, 32)
  for (let i = 0; i < 8; i++) {
    const f = radial((i * tau) / 8)
    const tank: Frame = (x, y, z) => f(12.4 + x, y, z)
    hull.arc(tank, 0, tau, 12, [
      [0.4, -45, gasket],
      [1.6, -44.8, nickel],
      [3.2, -43, ice],
      [3.2, -33.75, honey, foil],
      [2.07, -32.1, rib],
      [0.4, -32.1, gasket],
    ])
    for (const z of [-42, -37]) metal.band(tank, 3, 3.48, z, z + 0.94, graphite, 12)
    const panelFace: Frame = (x, y, z) => f(z, x, y)
    metal.box(panelFace, 0, -21.28, 14.04, 6, 11.5, 2.86, i % 2 ? honey : nickel, i % 2 ? foil : grille)
    if (i % 2) {
      const engine: Frame = (x, y, z) => f(6.35 + x, y, z)
      metal.arc(engine, 0, tau, 16, [
        [0.4, -44, gasket],
        [0.4, -47, dark],
        [2.62, -51.64, nickel],
        [2.92, -51.64, rib],
        [1.66, -47.75, graphite],
        [2.65, -46, nickel],
        [2.65, -44, graphite],
      ])
      metal.band(engine, 2.39, 2.79, -46.45, -45.42, honey, 16)
      windows.box(f, 10.31, 0, -42.05, 1.55, 1.25, 0.5, warm)
    }
  }
  hull.band(origin, 0.63, 3, -49.7, -41, graphite, 16)
  hull.box(origin, 0, 0, -48.6, 1.6, 1.6, 0.79, rib)
}

function arrays({ metal, hull, cells, flash }: Parts) {
  // Split wings rotate about the fixed truss. The small cant exposes the
  // underside, hinges and wiring from an oblique docking approach.
  for (const s of [-1, 1]) {
    const pitch = -0.27,
      c = Math.cos(pitch),
      t = Math.sin(pitch)
    const f: Frame = (x, y, z) => [x * s, y * s * c - z * t, -27 + y * s * t + z * c]
    for (const sign of [-1, 1]) {
      metal.beam(f(12, 1.68 * sign, 0), f(82, 1.68 * sign, 0), 0.63, nickel)
      metal.beam(f(13, 0, 1.44 * sign), f(82, 0, 1.44 * sign), 0.54, nickel)
      metal.beam(f(7, sign * 9.8, 4.91), f(33, 1.66 * sign, 0), 0.52, rib)
    }
    for (let i = 0; i < 13; i++) {
      const x = 15 + i * 5,
        y = i % 2 ? 1.66 : -1.66
      metal.beam(f(x, y, 0), f(x + 5, -y, 0), 0.37, ice)
      metal.beam(f(x, 0, -y), f(x + 5, 0, y), 0.34, rib)
    }
    for (const x of [20.34, 51.5, 81]) {
      hull.box(f, x, 0, 0, 2.98, 4.84, 4.84, ice, panel)
      metal.box(f, x - 0.45, 0, 0, 0.67, 5.03, 5.03, ochre)
    }
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const x = 28 + i * 11.45,
          y = sign * 16.78
        const height = i === 4 ? 20.5 : 26
        const offset = y - ((26 - height) * sign) / 2
        metal.box(f, x, offset, 0, 11.16, height, 0.6, 0x9a8262)
        cells.box(f, x, offset, 0, 10.6, height - 0.54, 0.79, 0xffffff, solar)
        metal.beam(f(x, sign * 1.43, 0), f(x, sign * 5.5, 0), 0.88, rib)
        metal.beam(f(x, sign * 3.5, -0.57), f(x, sign * (3.5 + height), -0.57), 0.52, nickel)
        for (const edge of [-1, 1]) {
          metal.beam(f(x, sign * 3, -0.67), f(x + edge * 5.2, sign * 10, -0.67), 0.32, nickel)
        }
      }
    }
    flash.box(f, 82.95, 0, 0, 1.22, 1.27, 1.27, 0xff5821)
  }
}

export function dockyard(parts: Parts) {
  backbone(parts)
  arrays(parts)
  collar(parts)
  arms(parts)
  captureGear(parts)
}
