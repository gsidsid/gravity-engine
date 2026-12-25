import { refuge, spokeScreens } from './equipment'
import { origin, radial, tau, type Frame } from './geometry'
import {
  arcLight,
  bearing,
  cargo,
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
  pane,
  panel,
  rib,
  warm,
  type Parts,
} from './surfaces'

const pitch = tau / 24
const attachment = 0.5 * pitch

function spoke({ hull, metal, windows }: Parts, f: Frame) {
  // A sealed transfer tube runs inside each of the six box trusses.
  const axial: Frame = (x, y, z) => f(z, x, y)
  hull.band(axial, 1.26, 1.67, 15, 79, ice, 10)
  for (const side of [-1, 1]) {
    for (const depth of [-1, 1]) {
      metal.box(f, 16.78, side * 1.8, depth * 11.45, 2.46, 1.23, 2.08, graphite, machinery)
      metal.beam(f(15, 3.2 * side, 3.1 * depth), f(77, 3.2 * side, 3.1 * depth), 0.52, nickel)
      metal.beam(f(17, side * 1.8, depth * 12), f(67, side * 2.8, depth * 3.15), 0.25, rib)
    }
  }
  for (let i = 0; i < 7; i++) {
    const start = 20 + i * 7.5,
      end = start + 7.5
    const sign = i % 2 ? 1 : -1
    for (const s of [-1, 1]) {
      metal.beam(f(start, 3 * sign, s * 3), f(end, -3 * sign, s * 3), 0.46, ice)
      metal.beam(f(start, s * 3, -3 * sign), f(end, s * 3, 3 * sign), 0.34, nickel)
      metal.beam(f(start, -3, s * 3), f(start, 3, s * 3), 0.32, rib)
    }
    metal.band(axial, 1.6, 2.06, start, start + 0.76, i % 2 ? ochre : rib, 10)
  }
  for (const x of [20, 47, 71]) {
    const shoulder = x !== 47
    const width = shoulder ? 8.1 : 5.4
    hull.box(f, x, 0, 0, width, 8.6, 8.6, shoulder ? ice : graphite, panel)
    metal.box(f, x - 1.15, 0, 0, 1.05, 8.84, 8.84, shoulder ? ochre : honey, foil)
    hull.box(f, x + 1.18, 0, 0, 2.5, 9.05, 9.05, shoulder ? enamel : nickel, grille)
    windows.box(f, x + 1.72, 0, 0, 0.29, 2.6, 9.14, shoulder ? warm : cool)
  }
}

export function habitat(parts: Parts) {
  refuge(parts)
  spokeScreens(parts)
  const { metal, hull, windows, flash } = parts
  metal.arc(origin, 0, tau, 48, [
    [10.05, -10.7, rib],
    [17.6, -10.7, nickel, machinery],
    [17.6, 10.7, rib],
    [10.05, 10.7, gasket],
  ])
  for (const side of [-1, 1]) {
    const z = side * 10.6
    hull.arc(origin, 0, tau, 48, [
      [12.6, z - 0.82, ice, bearing],
      [18.35, z - 0.82, nickel, cargo],
      [18.35, z + 0.82, ice, bearing],
      [12.6, z + 0.82, gasket],
    ])
    metal.band(origin, 14.7, 15.65, side * 11.5 - 0.14, side * 11.5 + 0.14, ochre, 48)
    // Two circular conduits and alternating diagonals brace the inner catwalk.
    for (const r of [68.8, 73.6])
      metal.band(origin, r, r + 0.49, side * 3 - 0.27, side * 3 + 0.27, nickel, 96)
  }
  // Continuous pressure barrier visible between the individually clad modules.
  metal.arc(origin, 0, tau, 96, [
    [78, -7, gasket],
    [90, -7, rib],
    [92, -4, graphite],
    [92, 4, rib],
    [90, 7, gasket],
    [78, 7, rib],
    [76, 4, graphite],
    [76, -4, rib],
  ])
  for (let i = 0; i < 24; i++) {
    const theta = attachment + pitch * i
    const f = radial(theta)
    const node = i % 4 === 0
    const service = i % 4 === 2
    const shell = node ? enamel : service ? nickel : ice
    const a = theta - pitch * 0.456,
      b = theta + pitch * 0.456
    const outer = node ? 95 : 93
    const lip = node ? 9.8 : 8.7
    const inset = node ? 74.2 : 75.4
    hull.arc(
      origin,
      a,
      b,
      3,
      [
        [79, -lip, shell, panel],
        [89, -lip, service ? ochre : enamel, panel],
        [outer, -4.2, shell, cargo],
        [outer, 4.2, service ? ochre : enamel, panel],
        [89, lip, shell, panel],
        [79, lip, service ? graphite : nickel, grille],
        [inset, 4.9, ice, panel],
        [inset, -4.9, nickel, grille],
      ],
      true,
    )
    for (const s of [-1, 1]) {
      const edge = theta + s * pitch * 0.403
      // Expansion seals have their own raised lock bands.
      metal.arc(
        origin,
        edge - 0.0105,
        edge + 0.0105,
        1,
        [
          [78.8, -lip - 0.35, rib],
          [89.2, -lip - 0.35, rib],
          [outer + 0.3, -4.3, rib],
          [outer + 0.3, 4.3, rib],
          [89.2, lip + 0.35, rib],
          [78.8, lip + 0.35, rib],
          [inset - 0.3, 5, rib],
          [inset - 0.3, -5, rib],
        ],
        true,
      )
      const sFace: Frame = (x, y, z) => f(x, y * s, z * s)
      // Equipment cassettes, window recesses and a continuous exterior handrail.
      hull.box(
        sFace,
        86.6,
        0,
        lip + 0.18,
        3.7,
        14.6,
        0.68,
        service ? honey : enamel,
        service ? foil : cargo,
      )
      hull.box(sFace, 81.15, 0, lip + 0.14, 3.04, 14.8, 0.73, gasket)
      for (let cabin = 0; cabin < 7; cabin++) {
        const y = (cabin - 3) * 1.97
        if ((cabin * 5 + i * 7 + (s + 1) * 2) % 11 < 3) continue
        windows.quad(
          sFace(80.56, y - 0.61, lip + 0.54),
          sFace(81.74, y - 0.61, lip + 0.54),
          sFace(81.74, y + 0.61, lip + 0.54),
          sFace(80.56, y + 0.61, lip + 0.54),
          (i + cabin) % 5 ? (i % 4 === 1 ? cool : warm) : arcLight,
          pane,
        )
      }
      if (node) {
        hull.box(sFace, 86.7, 0, lip + 0.87, 4.6, 5.9, 1.25, ochre, panel)
        windows.box(sFace, 86.7, 0, lip + 1.57, 2.7, 0.48, 0.3, warm)
      }
      const rail = 92.1
      const p = radial(a),
        q = radial(b)
      metal.beam(p(rail, 0, s * 8.3), q(rail, 0, s * 8.3), 0.34, nickel)
      for (const t of [-8, 0, 8])
        metal.beam(f(rail - 1.15, t, s * 6.3), f(rail - 0.3, t, s * 8.34), 0.26, rib)
      for (let j = 0; j < 4; j++) {
        const t = theta + pitch * (j / 4 - 0.5)
        const next = t + pitch / 4
        const near = j % 2 ? 69 : 73.7
        metal.beam(radial(t)(near, 0, 3 * s), radial(next)(142.7 - near, 0, 3 * s), 0.32, nickel)
      }
    }
    metal.box(f, outer + 0.32, 0, 0, 1.3, 12.5, 5, graphite)
    const equipment: Frame = (x, y, z) => f(z, x, y)
    hull.box(
      equipment,
      0,
      0,
      outer + 1,
      service ? 9.5 : 5,
      4.4,
      1.4,
      service ? honey : ice,
      service ? foil : panel,
    )
    for (const side of [-1, 1]) {
      metal.box(equipment, side * 4.69, 0, outer + 1.14, 2.7, 4.5, 1.03, nickel, machinery)
      if (service) metal.box(equipment, side * 2.6, 0, outer + 1.72, 0.4, 4.53, 0.25, graphite)
      if (!node) {
        metal.beam(f(69, 0, side * 3), f(75.8, 0, side * 3), 0.6, nickel)
      }
    }
    if (node) {
      spoke(parts, f)
      metal.box(f, 98, 0, 0, 2.9, 1.25, 1.25, rib)
      flash.box(f, 99.6, 0, 0, 1.03, 1.42, 1.42, 0xff5636)
    } else {
      metal.box(f, 72.9, 0, 0, 3.5, 3.1, 7.6, rib)
      hull.box(f, 72, 0, 0, 1.75, 2.52, 7.9, i % 2 ? ice : ochre)
    }
  }
}
