import {
  type Works,
  coat,
  tile,
  steel,
  carbon,
  night,
  cream,
  glass,
  oxide,
  safety,
  aluminium,
  tau,
} from '../port/kit'
import {
  arc,
  armour,
  marker,
  running,
  shale,
  zinc,
  slab,
  truss,
  conduit,
  course,
  handrail,
  facade,
  type Course,
  type Yard,
} from '../port/fabrication'
import type { V } from '../vessel/geometry'
import { ochre, brass, ember, porcelain, scaled } from './metal'
import { plates } from './plan'
import { shipLift, pickup, hook, trolley } from './gantry'

// The maintenance slip is drawn in the 224 x 288 m local crane frame.
// Each loft runs along the keel (+Z). Positive section offsets lift the
// chine or move the spine to starboard, so paired shells can sweep back.
function fairing(g: Works, paint: number, x: number, y: number, ...rows: Course[]) {
  g.g.loft(
    coat(paint),
    rows,
    [x, y, 0],
    [
      [0, 0, 1],
      [1, 0, 0],
      [0, 1, 0],
    ],
  )
}
function bell(g: Works, x: number, y: number, z: number, r: number) {
  const ring = (a: number, len: number, scale: number): V => [
    x + r * Math.cos(a) * scale,
    y + r * Math.sin(a) * scale,
    z + len * r,
  ]
  g.pipe(steel, [x, y, z + 0.5 * r], [x, y, z + 2.8 * r], r * 0.83, 28, r)
  g.pipe(night, [x, y, z + 0.26 * r], [x, y, z + 0.51 * r], r * 0.87, 32, r * 0.62)
  facade(g, tile.turbine, [x, y, z + 0.254 * r], r * 1.21, r * 1.21, 'z', -1, 0x908981)
  // Separate bell petals, dark throat and a heat-stained ceramic lip.
  for (let j = 0; j < 26; j++) {
    const a = (tau * j) / 26,
      b = (tau * (j + 0.946)) / 26
    const o = ring(a, 0, 1),
      p = ring(b, 0, 1),
      q = ring(b, 0.67, 0.78),
      t = ring(a, 0.67, 0.78)
    const n: V = [Math.cos(a), Math.sin(a), 0.31]
    g.sheet(tile.rib, j % 8 ? 0x988d7b : 0xc6bea2, [o, p, q, t], n)
    g.sheet(
      tile.metal,
      0x3b3734,
      [ring(a, 0, 0.957), ring(a, 0.67, 0.738), ring(b, 0.67, 0.738), ring(b, 0, 0.957)],
      [-n[0], -n[1], -0.31],
    )
    g.beam(steel, o, t, r * 0.053)
    g.beam(j % 4 ? carbon : brass, o, p, r * 0.024)
    if (j % 2 === 0) {
      g.pipe(zinc, ring(a, 0.19, 1), ring(a, 0.92, 0.96), r * 0.05, 7)
      g.pipe(steel, ring(a, 0.92, 0.96), ring(a, 2.59, 0.994), r * 0.082, 8)
    }
  }
  for (const k of [0.9, 1.27, 2.59])
    g.pipe(k === 1.27 ? ochre : steel, [x, y, z + k * r], [x, y, z + (k + 0.14) * r], r * 1.025, 30)
}

function serviceFreighter(g: Works) {
  // Unpainted return vehicle. The paired insulated tanks break under each
  // trunnion instead of passing through the ribs. Load is borne by the keel.
  const y = 94
  fairing(
    g,
    carbon,
    0,
    y,
    [-67, 14, 12, 5],
    [-48, 18, 13, 6],
    [35, 17, 11, 6],
    [63, 12, 9, 5, 0, -1],
    [79, 4, 3, 2, 0, -4],
  )
  fairing(g, porcelain, 0, y, [-59, 16, 12, 4], [-44, 20, 15, 8], [-37, 20, 15, 8], [-27, 15, 12, 5])
  fairing(g, armour, 0, y, [13, 17, 12, 7], [43, 20, 12, 5], [71, 10, 7, 4, 0, -1], [81, 5, 3, 2, 0, -4])
  fairing(
    g,
    cream,
    0,
    y,
    [29, 18, 9, 4, 0, 3],
    [40, 19, 10, 6, 0, 4],
    [58, 13, 11, 5, 0, 4],
    [69, 9, 6, 3, 0, 3],
  )
  fairing(g, night, 0, y, [48, 12, 6, 4, 0, 10], [55, 11, 7, 3, 0, 10], [65, 9, 3, 2, 0, 8])
  fairing(g, glass, 0, y, [50, 11.6, 4, 3, 0, 12], [55, 11.8, 4.5, 2, 0, 12], [64, 8, 3, 1, 0, 10])
  for (const s of [-1, 1]) {
    const x = s * 26
    bell(g, x, y - 3, -84, 9.2)
    fairing(
      g,
      steel,
      x,
      y,
      [-59, 10, 11, 6, 0, -3],
      [-37, 13, 13, 4, 0, -1],
      [-24, 11, 11, 5],
      [-17, 8, 8, 3],
    )
    fairing(
      g,
      porcelain,
      x,
      y,
      [-61, 9, 5, 3, 0, 3],
      [-44, 13, 6, 3, 0, 6],
      [-30, 12, 6, 3, 0, 5],
      [-19, 9, 3, 2, 0, 4],
    )
    g.pipe(oxide, [x, y, -23], [x, y, 26], 8, 22)
    for (let i = 0; i < 3; i++) {
      const z = -21 + i * 15.18
      g.pipe(i === 1 && s > 0 ? ochre : porcelain, [x, y, z], [x, y, z + 14.21], 8.47, 28)
      g.pipe(steel, [x, y, z + 1], [x, y, z + 1.62], 8.66, 28)
      g.pipe(steel, [x, y, z + 12], [x, y, z + 12.62], 8.66, 28)
      g.face(i === 0 ? tile.company : tile.armour, x + s * 8.51, y, z + 6.64, 9.93, 3.4, s)
      g.beam(carbon, [s * 8, y + 13, z], [x, y + 8.1, z], 2.16, 3.32)
    }
    g.pipe(steel, [x, y, 24], [x, y, 32], 8.37, 28, 4.6)
    fairing(
      g,
      cream,
      x,
      y,
      [24, 7, 6, 3],
      [32, 7.4, 7, 3, -s * 2, 1],
      [49, 5, 4, 2, -s * 9, 0],
      [60, 2, 2, 1, -s * 14, 0],
    )
    g.face(tile.grating, s * 39.08, y - 2, -37, 9, 10, s)
    g.lamp([s * 39.1, y - 1, -38], s === 1 ? arc : marker, 3.85, 1)
    conduit(
      g,
      [
        [s * 31, y + 7, -35],
        [s * 26, y + 9, -28],
        [s * 26, y + 9, 28],
        [s * 19, y + 11, 34],
      ],
      0.6,
      brass,
    )
    for (const a of [13, 15, 17])
      g.pipe(a === 15 ? oxide : steel, [s * a, y + 10, -28], [s * a, y + 10, 22], 0.63, 9)
    // Hydraulic strongbacks, chain fall, locking links and safety rails.
    for (const z of pickup) {
      const rail = s * hook
      g.pipe(steel, [s * (trolley - 3), 211, z], [rail, 113, z], 0.64)
      g.pipe(brass, [s * (trolley - 3), 211, z + 2], [rail, 113, z + 2], 0.43)
      g.pipe(steel, [s * (trolley + 2), 211, z - 2], [rail, 113, z - 2], 0.59)
      g.pipe(armour, [s * 38, 111, z], [s * 46, 111, z], 3.76, 16)
      g.pipe(oxide, [s * 44, 111, z], [s * 47, 111, z], 2.72, 16)
      g.beam(steel, [rail, 111, z], [rail, 77, z], 2.2, 3.51)
      g.beam(brass, [rail, 101, z], [rail, 78, z], 3.15, 4.33)
      g.beam(safety, [rail, 77, z], [0, 77, z], 2.95, 6)
      g.beam(carbon, [s * 21, 78, z], [s * 9, 86, z], 2.2, 4)
      slab(g, steel, [s * (trolley - 3), 205, z], [17, 10, 11], 2)
      g.lamp([s * 45, 115, z], ember, 3.7)
      truss(g, [rail, 90, z], [s * 68, 39, z], [0, 0, 6], 8, 0.91, brass)
      g.pipe(aluminium, [rail, 90, z + 3], [s * 68, 39, z + 3], 0.98, 12)
    }
    const beam = s * 54
    truss(g, [beam, 47, -74], [beam, 47, 74], [0, 5.3, 0], 17, 0.78, oxide)
    for (const z of [-69, -7, 50]) {
      g.box(steel, [beam, 42, z], [8, 19, 11], 1.4)
      g.face(tile.equipment, s * 58.1, 42, z, 9, 10, s)
      g.lamp([s * 59, 52, z], running, 2.8)
    }
    g.box(zinc, [beam, 53, -4], [9, 1.1, 147])
    handrail(g, [s * 58, 53.6, -77], [s * 58, 53.6, 69], 44)
  }
  bell(g, 0, 94, -79, 8)
  for (let j = 0; j < 5; j++) {
    const z = -31 + j * 10.2
    g.box(shale, [0, 107, z], [23, 3, 9], 0.95)
    g.roof(j === 2 ? tile.service : tile.vent, 0, 108.58, z, 20, 8.66)
  }
  g.lamp([0, 91, 81.21], arc, 3)
}

// South berth assembles long transfer stages upright. Towers on the rail
// withdraw in opposite directions, keeping the nozzle pit in full view.
function erectionStand(g: Works) {
  course(g, armour, [0, 0, 0], [0, 147, 177, 23], [19, 142, 174, 19], [38, 132, 153, 20])
  slab(g, steel, [0, 39, 0], [246, 6, 291], 16)
  g.roof(tile.deck, 0, 42.13, 0, 198, 249)
  const x = -19,
    z = 18
  g.pipe(carbon, [x, 40, z], [x, 55, z], 56, 48, 45)
  for (let j = 0; j < 6; j++) {
    const a = (j * tau) / 6,
      u = x + 27 * Math.cos(a),
      v = z + 27 * Math.sin(a)
    g.pipe(steel, [u, 52, v], [u, 80, v], 13, 24, 7.4)
    g.pipe(ochre, [u, 60, v], [u, 63, v], 12, 24)
    g.pipe(steel, [u, 79, v], [u, 89, v], 8, 24, 12)
  }
  const widths = [43, 44, 42, 39, 33, 32, 32, 31, 27, 17, 8, 3]
  const floors = [79, 101, 105, 131, 139, 230, 242, 301, 309, 324, 336, 339]
  for (let i = 1; i < widths.length; i++) {
    const a = floors[i - 1],
      b = floors[i]
    const ca = [
      armour,
      steel,
      night,
      shale,
      safety,
      porcelain,
      steel,
      cream,
      oxide,
      porcelain,
      zinc,
      steel,
    ]
    g.pipe(ca[i], [x, a, z], [x, b, z], widths[i - 1], 48, widths[i])
  }
  for (let j = 0; j < 26; j++) {
    const a = (tau * j) / 26
    const at = (r: number, h: number): V => [x + r * Math.cos(a), h, z + r * Math.sin(a)]
    g.beam(steel, at(43.5, 81), at(40, 129), 2.3, 5)
    g.beam(armour, at(33, 144), at(32.5, 228), 1.26, 1)
    if (j % 4 === 1) {
      conduit(g, [at(48, 99), at(40, 144), at(36, 238), at(33, 307), at(22, 322)], 1.57, brass)
      g.lamp(at(34, 236), running, 3.8)
    }
    if (j % 2 === 0) {
      const b = (tau * (j + 1.94)) / 26
      g.sheet(
        j % 8 === 0 ? tile.company : tile.cladding,
        0xdddbcb,
        [
          at(32, 275),
          [x + 32 * Math.cos(b), 275, z + 32 * Math.sin(b)],
          [x + 32 * Math.cos(b), 253, z + 32 * Math.sin(b)],
          at(32, 253),
        ],
        [Math.cos(a), 0, Math.sin(a)],
      )
    }
  }
  for (const [i, [u, h, v]] of [
    [81, 369, 0],
    [-98, 261, -69],
    [-85, 186, 99],
  ].entries()) {
    slab(g, carbon, [u, 57, v], [56, 39, 57], 7)
    const dz = i ? -13 : 18
    for (const s of [-1, 1]) {
      truss(
        g,
        [u + s * 14, 75, v - dz],
        [u + s * 14, h, v - dz],
        [0, 0, 2 * dz],
        Math.floor(h / 17),
        3.5,
        steel,
      )
      truss(
        g,
        [u - 14, 75, v + s * dz],
        [u - 14, h, v + s * dz],
        [28, 0, 0],
        Math.floor(h / 17),
        2,
        brass,
      )
      g.pipe(ochre, [u + s * 18, 50, v], [u + s * 18, h - 7, v], 2.72, 16)
    }
    for (let j = 79; j < h; j += 39) {
      slab(g, j % 2 ? steel : brass, [u, j, v], [40, 6, 48], 4)
      g.face(tile.glazing, u + 20.1, j, v, 35, 4, 1)
      g.lamp([u + 21, j + 2, v], j % 2 ? running : arc, 4)
      if (j > 112 && j < 302) {
        const p: V = [u, j + 3, v],
          q: V = [x + (u - x) * 0.432, j + 3, z + (v - z) * 0.432]
        truss(g, p, q, [0, 8.2, 0], 7, 1.36, oxide)
        g.pipe(carbon, [u, j + 12, v], [q[0], j + 12, q[2]], 1.53, 12)
        g.lamp(q, ember, 4)
      }
    }
    g.lamp([u, h + 0.6, v], marker, 6, 1)
  }
  truss(g, [81, 359, 0], [-48, 359, 0], [0, 9, 0], 19, 2.2, oxide)
  g.pipe(steel, [81, 369, 0], [81, 384, 0], 1.6, 10, 0.32)
  g.lamp([81, 384, 0], marker, 4, 1)
}

// An unroofed breaker's yard. One ring is intact and two are incomplete.
// Material removed from the kerf is racked at the other end of the slip.
function breaker(g: Works) {
  course(g, shale, [0, 0, 0], [0, 170, 191, 35], [18, 161, 182, 22], [41, 145, 164, 14])
  slab(g, armour, [0, 43, 0], [280, 5, 324], 15)
  for (const s of [-1, 1]) {
    truss(g, [117 * s, 47, -154], [117 * s, 47, 154], [0, 10, 0], 33, 2.32)
    g.pipe(brass, [95 * s, 51, -149], [95 * s, 51, 146], 2.6, 13)
    for (let j = 0; j < 7; j++) {
      g.roof(tile.platform, s * 47, 45.71, -128 + j * 42, 83, 39, 0x8c7762)
      g.lamp([s * 115, 59, -135 + j * 43], running, 3.67)
    }
    const v = s < 0 ? 45 : -96,
      h = s < 0 ? 259 : 193
    slab(g, brass, [s * 121, 62, v], [42, 24, 72], 6)
    truss(g, [s * 121, 66, v - 19], [s * 102, h, v - 14], [0, 0, 28], 18, 3.62, steel)
    g.pipe(oxide, [s * 134, 48, v], [s * 102, h, v], 6.2, 16, 4)
    g.beam(armour, [s * 74, 54, v], [s * 112, 186, v], 5.27, 9.43)
    truss(g, [s * 137, h - 15, v], [-s * 47, h + 28, v], [0, 17, 0], 22, 2.61, brass)
    g.pipe(steel, [s * 102, h, v], [s * 102, h + 50, v], 3.1, 10, 2)
    g.pipe(carbon, [s * 102, h + 50, v], [-s * 47, h + 44, v], 1.8)
    for (let i = -1; i <= 1; i += 2)
      g.pipe(carbon, [s * 22, h + 13, v + i * 5], [s * 22, 126, v + i * 5], 0.83)
    slab(g, safety, [s * 22, 126, v], [17, 6, 19], 2.1)
    g.lamp([s * 102, h + 50, v], marker, 5.8, 1)
    g.lamp([-s * 47, h + 45, v], marker, 5.8, 1)
  }
  for (let k = 0; k < 3; k++) {
    for (let j = 0; j < 32 - 6 * k; j++) {
      const a = (j * tau) / 32 + Math.PI / 2,
        b = a + tau / 32
      const p = (t: number, r: number, z: number): V => [
        Math.cos(t) * r,
        123 + Math.sin(t) * r,
        k * 34 + z,
      ]
      for (const z of [-15, 15]) g.beam(steel, p(a, 71, z), p(b, 71, z), 5.4, 6)
      g.beam(carbon, p(a, 71, -16), p(a, 71, 16), 3.63)
      if (j % 7 === 0) g.lamp(p(a, 75, 0), running, 3.16)
      if ((j + 3 * k) % 7 < 2 * k) continue
      const skin = [p(a, 74, -14), p(b, 74, -14), p(b, 74, 14), p(a, 74, 14)]
      g.sheet(j % 4 ? tile.armour : tile.grating, j % 5 ? 0xc5bdab : 0x99613d, skin, [
        Math.cos(a),
        Math.sin(a),
        0,
      ])
      g.sheet(tile.rib, 0x7f776b, skin, [-Math.cos(a), -Math.sin(a), 0])
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = -61 + i * 26
    for (let j = 0; j < 3 + (i % 3); j++) {
      const y = 56 + j * 16
      g.pipe(j % 2 ? porcelain : steel, [x, y, -141], [x, y, -45], 7.6, 22)
      for (const z of [-132, -62]) g.pipe(oxide, [x, y, z - 1], [x, y, z + 1], 8, 22)
    }
  }
}

export function lifts(y: Yard) {
  const [shop, ignition, salvage] = plates.lift
  const name = 'Copper • suspended bulk hauler'
  const slip = (g: Works, fine = false) => {
    shipLift(g, fine)
    serviceFreighter(g)
  }
  y.order(name, slip, scaled(shop, 112, 144, 235))
  y.detail(name, (g) => slip(g, true), 330)
  y.order('Copper • propellant stand', erectionStand, scaled(ignition, 156, 187, 386))
  y.order('Copper • salvage torus', breaker, scaled(salvage, 178, 199, 313))
}
