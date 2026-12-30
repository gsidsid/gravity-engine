// A common transfer level ties the piers to the headhouse. Its soffit
// and roof are also the two surveyed stop heights at the bridge collar.
import { airport } from '../../citykit/letterpress/airport'
import { core, limbs, panel, zinc, windows, web, seam } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { letters } from '../../frontage/sign'
import { label, legend } from '../../port/legends'
import type { V } from '../../vessel/geometry'
import { type Terminal, foil, runwayLight } from './profiles'

function collar(p: Terminal, s: number) {
  const { g, detail, glass, rib, trim, dark, frame, shell } = p
  const t = g.g
  const point = (x: number, y: number, z: number): V => [s * x, y, z]
  if (!detail) {
    // Leave the outside end open for a join, with the pressure glazing
    // inset in case this side of the pier is the last in the chain.
    t.face(
      [
        point(238.75, 35, -13.8),
        point(238.75, 35, 13.8),
        point(238.75, 56, 13.8),
        point(238.75, 56, -13.8),
      ],
      glass,
      [s, 0, 0],
    )
    for (const z of limbs) {
      const edges = [34, 36, 37, 49.7, 53.4, 55, 57]
      const mats = [rib, trim, glass, dark, frame, shell]
      for (let i = 0; i < edges.length - 1; i++) {
        const a = edges[i],
          b = edges[i + 1]
        t.face(
          [point(207, a, z * 14), point(240, a, z * 14), point(240, b, z * 14), point(207, b, z * 14)],
          mats[i],
          [0, 0, z],
        )
      }
      const y = z > 0 ? 57 : 34
      t.face([point(207, y, -14), point(240, y, -14), point(240, y, 14), point(207, y, 14)], rib, [
        0,
        z,
        0,
      ])
      t.box(shell, [s * 238.72, 45.5, z * 13.45], [2.5, 22.84, 2.55])
      t.box(frame, [s * 239.18, 45.5 + z * 10.71, 0], [1.59, 1.52, 26.51])
    }
    return
  }
  for (const z of limbs) {
    panel(g, tile.ribbon, s * 228.45, 43.51, z * 14.08, 17.64, 12.02, z)
    for (let j = 0; j < 4; j++) {
      t.beam(
        rib,
        point(219.6 + 4.54 * j, 35.55, z * 14.21),
        point(222.41 + 4.54 * j, 53.1, z * 14.21),
        0.831,
        0.522,
      )
    }
    t.box(trim, [s * 238.82, 45.5, z * 7.439], [0.471, 19.896, 0.708])
  }
}

function lobby(p: Terminal) {
  const { g, detail, role, glass, light, frame, trim, rib, flank, shell, dark } = p
  const t = g.g
  if (!detail) {
    core(g, 0, 73, [
      [0.012, 26, 12, 6, rib],
      [1.23, 25, 11, 5, frame],
      [11.6, 25, 11, 5, glass],
      [12.8, 26, 12, 5, flank],
      [16, 23, 10, 5, trim],
      [30.56, 23, 10, 5, glass],
      [34.83, 29, 14, 6, dark],
    ])
    // The lobby faces the public bridge. Keep the transit lamp matrix
    // and preserve the flight standard on the outlying berth codes.
    if (role === 1) panel(g, tile.transit, 0, 23.63, 83.123, 32.85, 12.41, 1)
    else airport(g, role === 0 ? 'concourse' : 'cargo', [0, 23.63, 83.123], 'z', 1, 32.85, 12.41, undefined, p.theme)
    panel(g, tile.glazing, 0, 7.15, 84.09, 39.64, 7.91, 1)
    t.box(seam, [0, 1.846, 84.45], [36, 3.667, 1.2])
    // A shallow shelter crosses the three pedestrian portals. Even the
    // smallest entrance stays at street scale beneath the arrival hall.
    foil(
      g,
      [
        [-35, 7, 71, 90, 1.23],
        [-18, 6, 75, 99, 2.11],
        [18, 6, 75, 99, 2.11],
        [35, 7, 71, 90, 1.23],
      ],
      shell,
      trim,
      frame,
    )
    for (const s of limbs) {
      web(g, rib, s * 29, 4, [
        [0.04, 73],
        [0.04, 81],
        [33.47, 93],
        [36.8, 88],
        [34.1, 71],
      ])
      t.beam(trim, [s * 29, 0.51, 81.06], [s * 29, 32.69, 92.58], 0.93, 1.76)
      t.box(light, [s * 10, 5.41, 95], [14, 0.368, 0.631])
      runwayLight(p, [s * 12, 4.9, 95], 3)
    }
    return
  }
  for (const x of [-13.6, -6.8, 0, 6.8, 13.6]) {
    t.box(frame, [x, 1.784, 85.096], [6.034, 3.564, 0.56])
    for (const side of limbs) {
      const q = x + side * 1.147
      panel(g, tile.door, q, 1.525, 85.39, 2.182, 2.884, 1)
      t.box(zinc, [x + side * 2.491, 1.757, 85.521], [0.206, 3.5, 0.839])
      t.box(trim, [x + side * 2.878, 1.687, 85.366], [0.14, 3.297, 0.251])
      t.box(light, [q, 3.029, 85.53], [1.867, 0.084, 0.295])
    }
    legend(
      t,
      x === 0 ? label.identity : role === 2 ? label.cargo : x < 0 ? label.baggage : label.transit,
      [x, 4.029, 84.947],
      3.85,
      0.874,
      0.67,
    )
    t.box(dark, [x, 4.063, 84.475], [4.05, 1.053, 0.912])
    for (const side of limbs) {
      t.beam(zinc, [x + side * 2.535, 4.815, 85.023], [x + side * 2.535, 5.213, 97.13], 0.298, 0.139)
      t.box(light, [x + side * 2.517, 4.834, 92.537], [0.171, 0.179, 5.165])
    }
  }
  for (const s of limbs) {
    t.box(flank, [s * 18, 2.294, 85], [1.03, 4.58, 1.751])
    t.beam(rib, [s * 18, 3.8, 85.614], [s * 18, 5.853, 97.9], 0.632, 0.784)
    for (let i = 0; i < 5; i++) {
      t.beam(
        zinc,
        [s * (18.2 + 0.32 * i), 15.939, 82.855 - 0.32 * i],
        [s * (18.2 + 0.32 * i), 30.771, 82.855 - 0.32 * i],
        0.238,
        0.159,
      )
    }
    t.box(zinc, [s * 29, 0.28, 77], [5.392, 0.549, 9.618])
    t.box(frame, [s * 29, 1.723, 77.338], [4.726, 2.604, 8.919])
    panel(g, tile.service, s * 29, 1.598, 81.905, 2.663, 1.946, 1)
    for (let i = 0; i < 5; i++) {
      t.box(zinc, [s * 29, 3.233 + i * 6.228, 82 + i * 2.241], [4.378, 0.34, 1.592])
    }
  }
}

export function transfer(p: Terminal) {
  const { g, detail, role, theme, rib, trim, shell, dark, flank, frame, light } = p
  const t = g.g,
    cargo = role === 2
  if (!detail) {
    core(g, 0, 0, [
      [0, 207, 68, 28, frame],
      [2.68, 205, 66, 26, rib],
      [28.83, 205, 66, 26, dark],
      [31.6, 209, 71, 26, flank],
      [34, 213, 73, 27, trim],
      [37.53, 218, 77, 26, shell],
      [39.8, 215, 72, 26, frame],
      [51.81, 215, 72, 26, windows(tile.offices, tile.ribbon, tile.glazing, dark)],
      [53, 217, 74, 25, dark],
      [56.68, 221, 79, 26, shell],
      [58.11, 218, 76, 25, flank],
    ])
    for (const s of limbs) {
      t.box(light, [s * 109, 33.11, 72.7], [145, 0.69, 0.628])
      panel(g, tile.vent, s * 17, 24.411, -66.119, 19, 6.12)
      for (const side of limbs) {
        const id = cargo ? tile.hangar : side > 0 ? tile.glazing : tile.shutter
        for (let i = 0; i < 2; i++) {
          const x = s * (70 + i * 72)
          t.box(frame, [x, 14.364, side * 66.481], [58.67, 28.705, 2.552])
          panel(g, id, x, 14.475, side * 67.84, 56.66, 27.94, side)
        }
        for (let i = 0; i < 3; i++) {
          const x = s * (35 + i * 72)
          web(
            g,
            i === 1 ? flank : rib,
            x,
            cargo ? 7 : 4.8,
            [
              [0.022, 62],
              [0.022, 77],
              [34.43, 86],
              [38, 73],
              [35.4, 65],
            ].map(([h, z]): [number, number] => [h, z * side]),
          )
          t.beam(trim, [x, 1.18, side * 77.166], [x, 33.11, side * 85.551], 0.706, cargo ? 4 : 2.655)
          t.beam(
            rib,
            [x, 36.85, side * 75.12],
            [x + s * (i === 2 ? -5 : 5), 54.2, side * 76.4],
            3.07,
            3.7,
          )
        }
      }
      panel(g, tile.service, s * 19, 12.81, -66.16, 21, 19)
      // The ends of each mezzanine have a pair of inclined corbels
      // carrying the emergency landings below the link.
      for (const z of limbs) {
        t.beam(frame, [s * 203, 15, z * 24], [s * 219, 36.785, z * 18], 4.162, 4.991)
        t.beam(flank, [s * 204, 22, z * 32], [s * 211, 33.6, z * 19], 3.438, 4.072)
      }
      for (const x of [70, 142]) {
        const y = cargo ? 31 : 22.1
        web(g, theme === 'alpine' ? shell : flank, s * x, 64, [
          [y - 2, 65],
          [y - 1.1, 86],
          [y - 0.12, 89],
          [y + 1.6, 74],
          [y + 1, 65],
        ])
        runwayLight(p, [s * x, y - 1.44, 86.15], 4.16)
      }
    }
  } else {
    for (const s of limbs) {
      // A projecting fascia over each destination doubles as the lower
      // chord of the walkway. The hangars use the same datum for doors.
      for (const [i, x] of [70, 142].entries()) {
        const y = cargo ? 28.776 : 19.916
        t.box(dark, [s * x, y, 86.938], [16.91, 3.185, 1.268])
        letters(
          g,
          (cargo ? 'C' : role === 1 ? 'B' : 'A') + (s < 0 ? 1 - i : i + 2),
          [s * x, y, 87.645],
          [1, 0, 0],
          [0, -1, 0],
          2.201,
          0xf2e4be,
          true,
          'flight',
        )
        t.box(light, [s * (x + 5.8), y + 0.416, 87.637], [3.022, 0.248, 0.376])
        t.box(trim, [s * (x + 5.8), y - 0.445, 87.637], [3.022, 0.84, 0.373])
        t.box(frame, [s * x, y + 1.3, 84.422], [16.038, 0.478, 6.349])
        for (const k of limbs) {
          const q = s * x + k * 23.71
          t.beam(frame, [q, y - 3, 67.822], [q, y + 0.464, 86.63], 1.161, 0.859)
          t.beam(zinc, [q, y - 2, 70.311], [q, y + 0.889, 78], 0.718, 0.423)
          if (cargo) {
            t.box(frame, [q, 1.737, 68.426], [2.852, 3.157, 1.464])
            panel(g, tile.door, q, 1.623, 69.192, 1.862, 2.593, 1)
          } else {
            t.box(rib, [q, 1.944, 68.77], [3.146, 3.713, 2.177])
            panel(g, tile.service, q, 1.613, 69.94, 1.87, 2.719, 1)
          }
        }
      }
      for (const side of limbs) {
        t.box(frame, [s * 111, 46.13, side * 72.91], [147, 0.54, 1.246])
        for (let i = 0; i < 10; i++) {
          const x = s * (39.95 + 14.43 * i)
          t.beam(zinc, [x, 38.222, side * 74], [x - 3 * s, 53.7, side * 74], 1.11, 0.674)
          t.beam(frame, [x, 40.01, side * 72.81], [x + 2.67 * s, 53.68, side * 72.81], 0.738, 0.479)
        }
        for (const x of [70, 142]) {
          const y = side > 0 ? (cargo ? 29.4 : 20.8) : 28.31
          if (side < 0 || cargo) {
            t.box(dark, [s * x, y - 1.4, side * 68.386], [58.341, 3.71, 1.013])
            t.box(trim, [s * x, y - 0.73, side * 68.913], [56.79, 1.165, 0.247])
            for (const j of limbs) {
              t.box(frame, [s * x + j * 28.707, 13.832, side * 68.404], [2.022, 27.56, 2.968])
              t.box(trim, [s * x + j * 27.34, 13.133, side * 68.539], [1.631, 22.771, 1.31])
              t.box(light, [s * x + j * 26.901, 13.074, side * 69.22], [0.349, 21.335, 0.291])
            }
          } else {
            for (let j = -2.5; j <= 2.5; j++) {
              const at = s * x + j * 10.322
              t.beam(rib, [at, 0.169, 68.087], [at, y, 70.222], 1.34, 1.492)
              t.beam(frame, [at, 6.071, 68.882], [at, 7.26, 80.859], 0.49, 0.423)
            }
            web(g, flank, s * x, 53.101, [
              [6.433, 67],
              [6.974, 82.55],
              [7.612, 82.72],
              [7.939, 67],
            ])
            panel(g, tile.door, s * x, 1.657, 68.361, 6.086, 3.186, 1)
          }
          if (side > 0) {
            for (const j of [-2, -1, 0, 1, 2]) {
              const at = s * x + 12.489 * j
              t.beam(frame, [at, y - 0.577, 68.447], [at, y + 0.139, 86.19], 0.993, 1.138)
              t.box(light, [at + 3.931, y + (cargo ? 0.429 : 0.145), 84.184], [6.689, 0.406, 0.841])
            }
          }
        }
      }
      for (const z of [-29, 0, 29]) {
        t.box(dark, [205.18 * s, 9.654, z], [2.026, 2.827, 21.643])
        t.box(rib, [205.84 * s, 9.923, z], [2.784, 0.914, 21.417])
        t.box(light, [206.243 * s, 8.881, z], [0.282, 0.79, 5.122])
        g.face(tile.vent, 205.12 * s, 18.86, z, 19.64, 14.85, s)
        g.face(tile.service, 205.11 * s, 5.747, z, 10.31, 6.457, s)
      }
    }
  }
  lobby(p)
  for (const s of limbs) collar(p, s)
}
