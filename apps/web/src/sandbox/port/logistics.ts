import { airport } from '../citykit/letterpress/airport'
import { serviceCircuits, streetOccupied } from './traffic'
import { outfit, type Station } from './groundOps'
import { type V, tau } from '../vessel/geometry'
import { Works, coat, up, carbon, steel, blue, aluminium, concrete, oxide, safety, tile } from './kit'
import {
  type Yard,
  type Pose,
  terraces,
  slab,
  course,
  facade,
  truss,
  handrail,
  aerial,
  fan,
  running,
  dawn,
  arc,
  armour,
  zinc,
  shale,
} from './fabrication'
import { districts, transferQuays } from './layout'
import { random } from '../land/field'

function packed(g: Works) {
  // A bonded customs row holds intermodal freight at one- to four-high.
  const tint = [0x8a6747, blue, 0x947b61, oxide, steel, aluminium]
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const x = i * 3.046,
        z = j * 13.433
      const m = tint[(i * 5 + j * 3 + 13) % tint.length]
      const y = 1.379
      g.box(m, [x, y, z], [2.739, 2.778, 12.415])
      if (i) g.face(tile.container, x + 1.387 * i, y, z, 12.329, 2.658, i, m)
      if (j) facade(g, tile.service, [x, y, z + j * 6.231], 2.64, 2.527, 'z', j, m)
      g.roof(tile.rib, x, 2.81, z, 2.709, 12.364, m)
    }
  g.roof(tile.grating, 5.821, 0.021, 0, 1.229, 41.14)
}

function quayCrane(g: Works) {
  for (const s of [-1, 1]) {
    const x = s * 24.531
    g.box(steel, [x, 0.36, 0], [1.712, 0.721, 103.217])
    g.box(armour, [x, 0.821, -8.1], [3.462, 1.413, 26.13])
    for (const t of [-1, 1]) {
      const foot: V = [x, 1.014, -8.1 + t * 11.025]
      g.beam(oxide, foot, [x, 28.974, -8.1 + t * 3.261], 1.651, 2.916)
      g.beam(shale, foot, [x, 16, -8.1 - t * 2.414], 0.812)
      g.beam(armour, [x, 9.761, -8.1 + t * 8.66], [x * 0.59, 28.861, -8.1 + t * 3.33], 0.792)
      g.box(steel, foot, [3.912, 2.741, 5.986])
      g.face(tile.checker, x + s * 2.039, 1.683, foot[2], 5.61, 1.27, s)
    }
    const z = -8.1 + s * 3.661
    truss(g, [-36, 29, z], [32, 29, z], [0, 3.92, 0], 14, 1.143, oxide)
    g.box(safety, [-2, 33.27, z], [69.16, 0.718, 2.431])
    handrail(g, [-36, 33.63, z + s * 1.167], [32, 33.63, z + s * 1.167], 16)
    g.lamp([-35.826, 34.752, z], dawn, 4.111)
    g.lamp([32.027, 34.752, z], running, 3.954)
    g.beam(steel, [13, 33.284, -8.1 + s * 2.88], [13, 19.74, -8.1 + s * 5.69], 0.114)
  }
  g.box(armour, [13, 34.661, -8.1], [5.316, 1.964, 10.34])
  g.box(safety, [13, 19.06, -8.1], [2.991, 1.431, 12.387])
  g.box(blue, [-32.27, 28.313, -8.1], [5.73, 5.04, 7.479])
  g.face(tile.windows, -35.217, 28.721, -8.1, 6.947, 3.713, -1)
  g.box(steel, [-32.27, 25.623, -8.1], [6.561, 0.42, 8.316])
  g.lamp([-34.651, 25.311, -9], running, 4.187)
}

function wharf(g: Works) {
  const a: V = [0, 0, 0]
  course(g, shale, a, [-0.08, 46, 42, 7], [4.114, 46, 42, 7], [16, 41, 38, 6], [20.819, 41, 39, 6])
  slab(g, steel, [0, 21.273, 0], [94.215, 2.961, 82.689], 7.186)
  slab(g, armour, [0, 23.437, 0], [96.681, 1.47, 83.617], 7.618)
  course(g, blue, [10, 0, 0], [24, 29, 34, 7], [30, 28, 33, 6], [34, 19, 31, 5])
  g.box(steel, [8, 32, 0], [53.886, 8.417, 51.298])
  for (const s of [-1, 1]) {
    g.face(tile.grid, 42.14, 12.344, s * 15.516, 29.672, 14.141, 1)
    g.face(tile.hangar, -44.334, 10.121, 16.729 * s, 28.714, 17.372, -1)
    g.box(steel, [-41.61, 10.15, s * 16.714], [5.362, 18.19, 29.134])
    g.beam(zinc, [-47.817, 1.216, 31.671 * s], [-44.188, 22.43, 31.671 * s], 2.327, 2.373)
    g.face(tile.ribbon, -46.723, 21.577, 16.729 * s, 28.671, 1.227, -1)
    g.face(tile.orange, -48.479, 23.421, 18.114 * s, 12.382, 0.341, -1)
    g.lamp([-47.07, 20.12, s * 14.13], arc, 3.257)
    facade(g, tile.equipment, [0, 13, s * 40.87], 60.416, 11.17, 'z', s)
    g.beam(steel, [-31.73, 5, s * 41.814], [-31.73, 19.527, s * 39.21], 1.812, 2.672)
    g.face(tile.offices, -19.22, 32.474, s * 12, 23.13, 6.143, -1)
    fan(g, 22.53, 36.219, s * 15.13, 5.37)
  }
  g.box(blue, [-28.517, 28.273, 0], [18.482, 3.661, 50.14])
  g.roof(tile.vent, -27.62, 30.168, 0, 14.271, 47.916)
  g.roof(tile.deck, 1.872, 36.241, 0, 33.11, 44.818, 0xaaaa9e)
  g.face(tile.light, -48.418, 23.233, 0, 8.291, 0.47, -1)
  aerial(g, [8.114, 36, 3.917], 10.321)
}

function thermalStation(g: Works) {
  course(g, steel, [0, 0, 0], [-0.1, 37, 44, 9], [8, 34, 41, 7], [14, 35, 40, 8])
  slab(g, armour, [0, 15, 0], [76, 3, 86], 8)
  for (let i = -1; i <= 1; i++) {
    const z = i * 24.41
    g.face(tile.grid, -35.817, 10.543, z, 21.115, 9.441, -1)
    g.face(tile.ribbon, -38.171, 14.541, z, 23.314, 1.121, -1)
    const a: V = [-6.16, 0, z]
    g.g.turn(
      coat(concrete),
      a,
      [
        [15.817, 10.616],
        [20.331, 11.213],
        [25.41, 9.31],
        [32.23, 8.63],
        [38, 9.228],
      ],
      22,
      up,
    )
    g.g.band(coat(steel), a, 37.933, 39.483, 9.742, 7.913, 0.137, 22, up)
    g.g.band(coat(oxide), a, 33.147, 34.013, 9.148, 8.813, 0, 22, up)
    g.g.band(coat(carbon), a, 37.317, 37.919, 8.651, 0, 0, 22, up)
    for (let j = 0; j < 8; j++) {
      const t = (tau * j) / 8,
        u = Math.cos(t),
        v = Math.sin(t)
      g.beam(
        zinc,
        [a[0] + 11.261 * u, 19.816, z + 11.261 * v],
        [a[0] + 9.17 * u, 37.116, z + 9.17 * v],
        0.482,
      )
    }
    g.lamp([a[0] - 8.911, 39.573, z], running, 3.23)
    fan(g, 19.378, 16.51, z, 7.927)
  }
  g.pipe(blue, [-22, 19, -34], [-22, 19, 34], 2.148)
  g.pipe(oxide, [-26, 18.12, -34], [-26, 18.12, 34], 1.208)
  g.box(armour, [-27.617, 22.121, 0], [10, 7.486, 31.881])
  g.face(tile.equipment, -32.817, 21.617, 0, 30.916, 6.617, -1)
}

function rack(g: Works) {
  g.box(steel, [0, 1.373, 0], [16.171, 2.818, 21.183])
  g.face(tile.grid, -8.117, 1.664, 0, 20.191, 1.816, -1)
  for (const t of [-1, 1]) {
    g.roof(tile.turbine, 0, 2.812, t * 5.172, 9.232, 9.116)
    g.box(armour, [t * 6.782, 2.716, 0], [2.573, 1.361, 21.718])
  }
  g.lamp([-7.181, 3.014, 8.11], dawn, 2.63)
}

function parking(g: Works) {
  g.roof(tile.platform, 0, 0.084, 0, 33.711, 39.441, 0xbebbb1)
  for (const t of [-1, 1]) {
    g.box(steel, [-15.718, 0.337, t * 18.912], [1.69, 0.718, 1.062])
    g.lamp([-15.718, 0.837, t * 18.912], arc, 2.063)
  }
}

function quayManifest() {
  const stack: Pose[] = [],
    cranes: Pose[] = [],
    bays: Pose[] = [],
    utilities: Pose[] = [],
    access: Pose[] = [],
    power: Pose[] = []
  for (const [i, [x, z, u, v, h]] of transferQuays.entries()) {
    const a = Math.min(12, h * 0.19)
    const side = Math.sign(x)
    const end = i % 2 ? 1 : -1
    bays.push([x, a, z + end * (v - 65), side < 0 ? 2 : 0, u / 57, (h - a) / 49, 1.19])
    if (i === 0 || i === 3 || i === 4 || i === 7) {
      power.push([x, a, z - end * (v - 57), side < 0 ? 2 : 0, u / 48, (h - a) / 52, 1.05])
    } else {
      cranes.push([x, a, z - end * (v - 70), side < 0 ? 2 : 0, 1.317, (h - a) / 42, 1.18])
      for (let row = -2; row <= 2; row++)
        for (let k = 0; k < 2 + ((row * row) % 3); k++) {
          for (const v1 of [-1, 1])
            stack.push([x + row * 10.014, a + k * 2.83, z - end * (v - 70) + v1 * 21.571, 0])
        }
    }
    for (let j = -2; j <= 2; j++) access.push([x + j * 21, a + 0.14, z, 0, 0.477, 0.7, 0.863])
  }
  const equipment: Station[] = []
  const rng = random(433)
  const occupied = [
    ...districts.needle,
    ...districts.parcel,
    ...districts.stations,
    ...districts.spires,
    ...districts.arcades,
    ...districts.launch,
    ...districts.gate,
    ...districts.terminal,
    ...districts.links,
  ]
  for (const [x, z, u, v, h] of terraces) {
    const n = Math.max(1, Math.floor((u * 1.71) / 41)),
      m = Math.max(1, Math.floor((v * 1.71) / 49))
    for (let j = 0; j < n; j++)
      for (let i = 0; i < m; i++) {
        const a = x + ((j + 0.5 - n * 0.5) * 1.713 * u) / n,
          b = z + ((i + 0.5 - m * 0.5) * 1.716 * v) / m
        if (
          occupied.some(([xx, zz, rx, rz]) => Math.abs(a - xx) < rx + 18 && Math.abs(b - zz) < rz + 21)
        )
          continue
        if (rng() < 0.14) {
          utilities.push([a, h - 4.893, b, 0])
        } else if ((i + j) % 4 === 1) {
          for (let k = -1; k <= 1; k++)
            if (rng() < 0.83)
              stack.push([a + k * 9.672, h - 4.893, b, 0, 1, 0.81 + rng() * 0.712, 0.992])
        } else if (rng() < 0.52) {
          access.push([a, h - 4.927, b, 0])
          const k = i * 13 + j * 7
          const mode = k % 4,
            y = h - 4.797
          equipment.push([(['pump', 'cargo', 'work', 'lift'] as const)[mode], a - 3, y, b, 0, mode])
          if (k % 3 !== 2) equipment.push(['crew', a + 1, y, b - 4, -0.581, k])
          if (k % 5 === 2) equipment.push(['gate', a, y, b + 9, 2, k + 1])
          if (k % 4 === 1) equipment.push(['cargo', a + 5, y, b, 0, k + 2])
        }
      }
  }
  // Evaluate the final positions, after lateral offsets and row stacking.
  // Avoid changing the random sequence in neighbouring yards if one
  // container fouls a lane. The low grating is wider than the steel boxes.
  const roads = serviceCircuits()
  const clear = stack.filter(
    ([x, y, z, , sx = 1, sy = 1, sz = 1]) =>
      !streetOccupied(roads, x, y, z, 4.47 * sx, 19.69 * sz, 2.81 * sy),
  )
  // Include the outer bollards of the stand, which can reach farther
  // into a bend than the parked truck at its centre.
  const stands = access.filter(
    ([x, y, z, , sx = 1, sy = 1, sz = 1]) =>
      !streetOccupied(roads, x, y, z, 16.87 * sx, 19.74 * sz, 0.83 * sy),
  )
  return { equipment, cranes, clear, bays, utilities, access: stands, power }
}

/** Deterministic locations of handling equipment, for trackside camera clearance.
 * Return a fresh plan to keep external queries independent of scene lifetime. */
export function quayStations(): readonly Readonly<Station>[] {
  return quayManifest().equipment
}

export function logistics(y: Yard) {
  const { equipment, cranes, clear, bays, utilities, access, power } = quayManifest()
  outfit(y, 'range', equipment)
  y.order('Quay • cargo gantries', quayCrane, ...cranes)
  y.order('Quay • mobile pallet stacks', packed, ...clear)
  y.order('Quay • transfer sheds', wharf, ...bays)
  for (const cradle of bays)
    airport(y.lights, 'manifest', [-37.949, 28.30, 0], 'x', -1, 26.481, 3.331, cradle)
  y.order('Quay • condenser skids', rack, ...utilities)
  y.order('Quay • stands', parking, ...access)
  y.order('Quay • heat recovery', thermalStation, ...power)
  return power
}
