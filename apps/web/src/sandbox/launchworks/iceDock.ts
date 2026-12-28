// Frost launches between a pair of heated caissons. The throats below the
// bells exhaust along the north-south trench. Galleries cantilever over the
// line from the sheltered side, leaving the opposite side open to the field.
import { airport } from '../citykit/letterpress/airport'
import { type Works, steel, tile, carbon, aluminium, cream } from '../port/kit'
import {
  type Yard,
  type Pose,
  course,
  facade,
  handrail,
  marker,
  truss,
  slab,
  fan,
  aerial,
  arc,
} from '../port/fabrication'
import { type V, add } from '../vessel/geometry'
import { alloy as a, sides } from '../port/arcticSkin'
import { jack, line, travel, serviceCar } from './hardware'
import { carrier, flightColour } from './petrel'

const carAxis = 84.1,
  guide = carAxis + 2.86
const navy = 0x273b4a,
  ceramic = 0xced3cf,
  dark = 0x131d24
function trough(g: Works) {
  // Water-cooled chevron and three sections of sacrificial plate.
  for (const s of sides) {
    const mouth: V = [0, 0, 164 * s]
    course(g, carbon, mouth, [0, 71, 18.5, 7], [3.5, 64, 16.4, 4])
    g.roof(tile.grating, 0, 3.56, 164 * s, 121, 31.3)
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 45.5
      const path: V[] = [
        [x, 1, 153 * s],
        [x, 4.6, 104 * s],
        [x, 10, 61 * s],
        [x, 21, 25 * s],
        [x, 29.4, 0],
      ]
      for (let k = 1; k < path.length; k++) {
        const p = path[k - 1],
          q = path[k]
        const side: V = [22.73, 0, 0]
        const left: V = [-22.73, 0, 0]
        g.sheet(
          k === 1 ? tile.deck : tile.armour,
          k > 2 ? 0x524b4a : 0x847d71,
          [add(p, left), add(p, side), add(q, side), add(q, left)],
          [0, 1, s * 0.25],
        )
        if (j > 0) g.beam(carbon, add(p, left), add(q, left), 1.12, 1.68)
        g.beam(steel, add(p, left), add(p, side), 0.75, 1.15)
      }
    }
    const x = s * 99
    course(g, navy, [x, 0, 0], [0, 42, 111, 12], [9, 41, 109, 13], [23, 32.4, 95, 13], [34, 31, 82, 9])
    // Heated steam suppression duct buried in the edge of the stand.
    g.pipe(a.slate, [69 * s, 17, -93], [69 * s, 17, 93], 3.1, 10)
    for (const t of sides) {
      const z = t * 82
      facade(g, tile.grating, [x, 28.1, z + 9 * t], 39, 9, 'z', t)
      g.beam(a.zinc, [s * 122, 4, t * 94], [s * 118, 32, t * 79], 6, 9)
      g.beam(a.shadow, [s * 87, 4, t * 98], [s * 87, 35, t * 61], 9, 12)
    }
    for (const t of sides) {
      g.beam(a.armour, [s * 91, 2.14, t * 106], [s * 91, 28, t * 82], 4.6, 4.76)
      g.box(dark, [s * 98, 6, t * 107], [47, 12, 9.21])
      facade(g, tile.vent, [s * 98, 6, t * 111.67], 39, 7.88, 'z', t)
      g.box(ceramic, [s * 98, 12.71, t * 107], [48, 1.69, 10])
    }
    // The outboard deck has a continuous shadow reveal beneath the
    // metal skirt. Slots in the skirt expose individual clamp bays.
    course(g, a.slate, [x, 0, 0], [27, 29, 79, 10], [35, 39, 87, 10], [36.8, 39, 87, 10])
    slab(g, dark, [x, 37.62, 0], [75.6, 1.84, 171], 9)
    slab(g, ceramic, [x, 39.84, 0], [81, 2.93, 178], 10.2)
    g.roof(tile.deck, x, 41.36, 0, 59, 158)
    for (const t of sides) {
      g.roof(tile.checker, x + t * 32, 41.37, 0, 3.8, 146)
      g.roof(tile.orange, x + t * 32, 41.42, 57, 1.06, 17)
      for (const z of [-49, -18, 13, 44]) {
        g.face(tile.grating, x + t * 39.06, 35.34, z, 20.1, 1.82, t)
        g.face(tile.light, x + t * 40.53, 39.84, z, 14.6, 0.44, t)
        g.lamp([x + t * 40.62, 39.83, z], a.lamp, 3.7)
      }
    }
    for (const u of sides) {
      for (const [px, pz, reach] of [
        [33, 21, 12.1],
        [63, 19, 8.6],
      ]) {
        const foot: V = [s * px, 0, u * (pz + reach)]
        course(g, steel, foot, [0, 12, 14, 6], [16, 12, 13, 5], [41, 7.1, 9, 2.5], [51, 6.7, 6.3, 1.9])
        const low: V = [s * px, 49, foot[2]],
          high: V = [s * (px - 5.1), 68.3, u * (pz - 6)]
        g.beam(a.slate, low, high, 5.14, 5.63)
        g.beam(a.red, add(high, [-s * 3.55, 0, 1.96 * u]), add(high, [s * 3.4, 0, 1.96 * u]), 6.4, 6.23)
        g.pipe(dark, add(high, [-s * 4.6, 0, 4 * u]), add(high, [s * 4.6, 0, 4 * u]), 2.6, 10)
        g.pipe(aluminium, add(high, [s * 4.6, 0, 4 * u]), add(high, [s * 4.93, 0, 4 * u]), 1.55, 10)
        jack(g, [s * (px + 4), 24, foot[2] + u * 9], [s * (px + 2), 59, foot[2] - u * 8], 1.63, ceramic)
      }
      g.beam(navy, [s * 34, 36, u * 34], [s * 73, 36, u * 34], 6, 6.3)
      g.box(steel, [s * 36, 35.4, u * 68], [68, 7.3, 11.4], 0.7)
      g.roof(tile.grating, s * 36, 39.1, u * 68, 67.4, 10.6)
      // The top face is sealed over the exhaust, the bracket and
      // maintenance walk remain exposed below the apron.
      facade(g, tile.vent, [s * 36, 35.91, u * 73.77], 57.81, 4.66, 'z', u)
      facade(g, tile.orange, [s * 36, 33.04, u * 73.79], 14.73, 0.53, 'z', u)
      truss(g, [s * 8, 24, u * 66], [s * 69, 24, u * 66], [0, 8, 0], 7, 1.17, a.slate)
      for (const x of [11, 39, 68]) {
        g.beam(a.zinc, [s * x, 31, u * 67], [s * x, 38, u * 74], 1.76)
      }
      g.lamp([s * 40, 41, u * 66], arc, 4.4)
    }
  }
}

function tower(g: Works, s: number, tall: boolean, accent: number) {
  const x = 55 * s,
    z = 86
  const top = tall ? 290 : 261
  const base: V = [x, 0, z]
  course(
    g,
    navy,
    base,
    [0, 31, 31, 7],
    [53, 28, 28, 6],
    [69, 21, 23, 5],
    [top - 34, 18, 20, 4],
    [top - 19, 22, 23, 5],
  )
  for (const k of sides) {
    // Outriggers straddle a recessed return ladder. Their tapered ends
    // flare into the underside of the observation and boarding deck.
    course(
      g,
      ceramic,
      [x + k * 18.4, 0, z],
      [56, 5.1, 25, 2.6],
      [72, 4.54, 24.4, 2.51],
      [top - 54, 3.11, 22.4, 1.4],
      [top - 24, 6.12, 26.61, 3.6, k * 1.84],
      [top - 13, 7.27, 29, 3.31, k * 3.18],
    )
    g.beam(a.slate, [x + k * 22, 57, z - 18], [x + k * 21.4, top - 48, z - 17], 3.1, 2.47)
    g.beam(accent, [x + k * 18.4, 67, z - 24.17], [x + k * 18.4, top - 49, z - 22.26], 2.63, 1.07)
    g.beam(a.slate, [x + k * 15, 58, z + 21], [x + k * 15, top - 47, z + 21], 2.61, 5.15)
    g.box(a.shadow, [x + k * 7, top * 0.52, z + 22], [3.6, top - 86, 4.41])
    g.box(a.zinc, [x + k * 7, top * 0.52, z + 24], [1.34, top - 86, 1.19])
    for (let i = 0; i < 4; i++) {
      const h = 75 + ((top - 116) * (i + 0.5)) / 4
      g.face(tile.grid, x + k * 21, h, z, 30, (top - 118) / 4, k, 0xbac7c8)
      facade(g, tile.cladding, [x + 6.81 * k, h, z - 23.4], 10.3, (top - 118) / 4, 'z', -1)
      for (const b of [-1, 1]) {
        g.box(a.armour, [x + 6.8 * k, h, z + b * 21], [11.6, (top - 117) / 4, 4.69])
      }
    }
  }
  for (const y of [83, 145, top - 48]) {
    slab(g, steel, [x, y, z], [47, 3.3, 53.4], 5.7)
    facade(g, tile.orange, [x, y, z - 26.77], 23, 0.53, 'z', -1)
    g.lamp([x, y, 59.1], a.lamp, 3.2)
  }
  // Cantilevered pilot house with two galleries separated by a heated
  // slit. A shadow line survives kilometres after the glass is subpixel.
  course(g, a.slate, base, [top - 35, 19, 17, 3], [top - 21, 29, 26, 6], [top - 18, 31, 29, 8])
  for (let j = 0; j < 2; j++) {
    const y = top - 17 + 11 * j
    slab(g, dark, [x, y + 4, z], [58, 10.2, 51], 5)
    for (const k of sides) {
      g.face(tile.ribbon, x + k * 29.051, y + 4, z, 39, 6.38, k)
      facade(g, tile.ribbon, [x, y + 4, z + k * 25.56], 47, 6.38, 'z', k)
      g.face(tile.ice, x + k * 29.06, y + 7.9, z, 37, 0.41, k)
    }
    slab(g, ceramic, [x, y + 10, z], [66, 3.2, 62], 11)
    for (const k of sides) {
      g.lamp([x + k * 32.5, y + 8.44, z], arc, 4.18)
      g.box(accent, [x + k * 32.89, y + 10, z + 7], [0.29, 3.1, 11.54])
    }
  }
  // Heaters and emergency stairs behind the service spine.
  for (let i = 0; i < 3; i++) {
    const y = 81 + i * 49
    g.box(dark, [x, y, z + 24], [10.41, 39, 4.41])
    facade(g, tile.grid, [x, y, z + 26.28], 8.3, 37.4, 'z', 1)
    g.box(steel, [x, y + 19.23, z + 24], [21, 2.84, 7.84])
    facade(g, tile.light, [x, y + 19.24, z + 28], 11.62, 0.51, 'z', 1)
  }
  const y = top + 6.1
  course(g, a.armour, base, [y - 1.4, 23, 24, 6], [y + 2.41, 19, 22, 4], [y + 4.31, 19, 22, 5])
  g.roof(tile.roof, x, y + 4.37, z, 31, 34)
  g.box(a.zinc, [x + s * 11, y + 6.03, z + 4], [9.9, 4.29, 17.3], 0.68)
  g.face(tile.vent, x + s * 16, y + 6.2, z + 4, 14.1, 2.52, s)
  aerial(g, [x + s * 11, y + 8.16, z], tall ? 20.1 : 13.12)
  for (const f of [-8, 9]) fan(g, x - 5 * s, y + 4.46, z + f, 4.32)
  g.lamp([x, y + 2, z - 27], marker, 4, 1)
  if (tall) {
    g.box(dark, [x, y - 7, z + 27], [38.1, 12, 2.89], 0.32)
    // Seat the panel below the gallery lip at top + 2.4.
    airport(g, 'boarding', [x, y - 7.97, z + 28.57], 'z', 1, 36, 7.67)
    g.box(ceramic, [x, y - 1, z + 27], [39.6, 1.27, 4.68])
  } else {
    g.pipe(dark, [x - 14, y + 6.16, z - 5], [x - 14, y + 15.1, z - 5], 1.8, 8)
    g.box(a.zinc, [x - 14, y + 14.6, z - 5], [12.17, 5.6, 8.82], 0.76)
    facade(g, tile.grid, [x - 14, y + 14.6, z - 0.53], 10.37, 3.81, 'z', 1)
  }
}
function bridge(g: Works, s: number, y: number, crew: boolean, accent: number) {
  const x = s * (crew ? 38 : 49),
    z = crew ? 14 : 31
  const head: V = [x, y, z]
  const foot: V = [s * 54, y, 72]
  // A telescoping bridge has a fixed gantry, sliding pressure sleeve,
  // glazed vestibule, and a short angled return to the hull.
  for (const b of sides) {
    const shift: V = [5.8 * b, -4.92, 0]
    truss(g, add(head, shift), add(foot, shift), [0, 9.93, 0], 5, 1.24, b === s ? a.zinc : steel)
    g.beam(a.slate, [s * 54 + b * 6, y - 25, 69], [x + b * 6, y - 5, z + 13.4], 1.8, 2.87)
  }
  g.beam(navy, head, foot, 7.08, 9.3)
  g.beam(cream, [x, y + 5.13, z], [s * 54, y + 5.13, 72], 0.89, 12.29)
  g.beam(steel, [x, y - 5.71, z], [s * 54, y - 5.71, 72], 1.56, 12.13)
  const end: V = [s * (crew ? 19.5 : 27), y, crew ? 4 : 10]
  g.pipe(dark, head, end, 5.17, 14)
  for (let j = 1; j <= 7; j++) {
    const p = (t: number): V => [head[0] + (end[0] - head[0]) * t, y, z + (end[2] - z) * t]
    g.pipe(
      j === 7 ? accent : j % 2 ? a.armour : a.slate,
      p(j * 0.12 - 0.03),
      p(j * 0.12 + 0.019),
      5.65,
      10,
    )
  }
  g.box(a.armour, head, [15.41, 15, 15.3], 1.7)
  facade(g, tile.windows, [x, y + 1, z - 7.71], 11.73, 4.62, 'z', -1)
  g.box(accent, [x, y - 5.21, z - 7.66], [12.31, 1.98, 0.26])
  g.lamp([x, y + 3.87, z - 7.79], a.lamp, 3.54)
}

function annex(g: Works, s: number, accent: number) {
  const x = 170 * s,
    z = -76
  // The de-icing plant is a deep cut through overhanging shear walls.
  // Clear at grade, enclosed above. The two sides handle different loads.
  for (const k of sides) {
    course(g, navy, [x, 0, z + k * 41], [0, 24, 18, 3], [21, 23, 16, 2], [31, 29, 21, 4])
    facade(g, tile.grating, [x, 12, z + k * 59], 37, 16, 'z', k)
    g.face(tile.equipment, x + s * 24, 16, z + k * 41, 18, 13, s)
    g.face(tile.vent, x + s * 23.81, 9, z + k * 41, 22.92, 14.11, s)
    g.beam(ceramic, [x + s * 25, 1.4, z + k * 30], [x + s * 29, 30.6, z + k * 30], 2.33, 3.88)
    g.box(steel, [x + s * 24, 17.37, z + k * 41], [3.55, 1.68, 22.1])
    g.face(tile.ice, x + s * 25.81, 17.47, z + k * 41, 17, 0.47, s)
    for (const j of [-1, 1]) {
      g.beam(
        a.zinc,
        [x + k * 20, 0.66, z + k * 41 + j * 10],
        [x + k * 28, 32, z + k * 41 + j * 13],
        2.18,
        4.42,
      )
    }
  }
  slab(g, dark, [x, 28.4, z], [55, 9, 118], 7)
  course(g, ceramic, [x, 0, z], [30, 28, 61, 11], [36, 32, 68, 12], [38, 32, 68, 12])
  g.face(tile.windows, x + s * 27.55, 27, z, 54, 5.3, s)
  g.face(tile.orange, x + s * 32.09, 37, z, 92, 0.48, s)
  g.roof(tile.roof, x, 38.04, z, 43, 114)
  g.roof(tile.metal, x, 38.06, z + 19, 41, 44)
  for (const j of [-1, 1]) {
    fan(g, x + 9 * j, 38.14, z - 29, 6.96)
    g.box(accent, [x + 12 * j, 25, z], [2.76, 1.14, 46])
    g.lamp([x + j * 9, 22.96, z], a.lamp, 5.47)
  }
  if (s < 0) {
    // Air intake at the western service head.
    course(
      g,
      a.armour,
      [-178, 0, 78],
      [0, 42, 52, 8],
      [15, 41, 52, 9],
      [27, 33, 46, 7],
      [54, 33, 46, 7],
    )
    for (const t of sides) {
      g.face(tile.shutter, -178 + 33.11 * t, 39, 78, 64, 17, t)
      facade(g, tile.glazing, [-178, 45, 78 + 46.11 * t], 42, 6.7, 'z', t)
      g.beam(a.zinc, [-178 + 40 * t, 0.72, 71], [-178 + 34 * t, 49, 71], 3.4, 4.29)
    }
    // The shutter is a working intake. Move the works name up onto
    // the head, clear of its runners and the west diagonal at z=71.
    airport(g, 'induction', [-211.31, 50.43, 90.5], 'x', -1, 30, 4.61)
    slab(g, ceramic, [-178, 55, 78], [74, 3, 97], 8)
    g.roof(tile.roof, -178, 56.53, 78, 59.2, 80.1)
    for (let i = 0; i < 4; i++) fan(g, -178, 56.57, 51 + 18 * i, 7.17)
  } else {
    // Heated transfer gallery towards the terminal. A return run
    // connects its covered walk to the service deck on the same level.
    g.box(steel, [115, 17, 100], [17, 11.06, 53])
    g.box(ceramic, [115, 22.31, 100], [19.1, 1.42, 53])
    g.face(tile.transit, 123.6, 18, 100, 48.86, 4.84, 1)
    g.beam(a.slate, [123, 2.22, 93], [116, 14, 108], 4, 6)
    course(
      g,
      a.armour,
      [225, 0, 125],
      [0, 17, 19, 5],
      [18, 16, 17, 5],
      [23, 17, 16, 4],
      [25, 14, 14, 2],
    )
    // Recess within the return station and terminate both wall skins
    // against the opening, including the louvred inlet on the north side.
    g.box(dark, [241.07, 8.4, 125], [1.99, 16.31, 23.82])
    for (const k of sides) {
      g.box(navy, [241.25, 8.71, 125 + k * 10.19], [2.93, 17.42, 2.31])
      g.face(tile.checker, 242.78, 6.18, 125 + k * 10.19, 1.27, 5.36, 1)
    }
    g.box(ceramic, [240.15, 17.41, 125], [5.37, 2.22, 25.4], 0.36)
    g.box(steel, [240.52, 19.91, 125], [3.08, 3.12, 26.23])
    g.box(steel, [225, 7.28, 142.79], [20.51, 11.31, 2.48])
    g.face(tile.door, 242.12, 7.49, 125, 17.4, 13.1, 1)
    g.face(tile.light, 242.14, 15.36, 125, 11.3, 0.37, 1)
    g.lamp([242.23, 15.36, 125], a.lamp, 2.61)
    g.face(tile.ice, 242.14, 19.83, 125, 22.6, 0.61, 1)
    facade(g, tile.vent, [225, 7.39, 144.1], 16.47, 7.6, 'z', 1)
    g.roof(tile.grating, 225, 25.13, 125, 20.7, 21.14)
    for (const k of [117, 168, 222]) g.box(steel, [k, 7.68, 125], [11, 15.36, 15], 0.76)
    slab(g, ceramic, [174, 17, 125], [134, 11, 24], 3)
    g.box(navy, [174, 19, 125], [132, 5, 24.3])
    for (const k of [119, 151, 183, 215])
      for (const b of sides) {
        facade(g, tile.transit, [k, 19, 125 + b * 12.19], 30.74, 3.21, 'z', b)
        g.lamp([k, 16, 125 + b * 12.22], arc, 2.81)
      }
    g.roof(tile.roof, 174, 22.57, 125, 124, 17.92)
  }
}

function bracing(g: Works, s: number, accent: number, fine: boolean) {
  const x = s * 55
  const top = s > 0 ? 290 : 261
  for (const k of sides) {
    const a: V = [x + s * 24, 54, 86 + 14 * k],
      b: V = [x + s * 24, top - 34, 86 + 14 * k]
    g.beam(aluminium, a, b, 1.76, 2.3)
    // The car's bogies straddle the rail faces at a 10.44 metre gauge.
    // Carry the rails on cantilevers outside the boarding floor edges.
    const railZ = 86 + k * 5.22
    g.beam(steel, [guide * s, 54, railZ], [guide * s, top - 34, railZ], 0.91, 1.2)
    for (let i = 0; i <= 7; i++) {
      const y = 54 + ((top - 88) * i) / 7
      g.box(navy, [79.1 * s, y, railZ], [16.33, 1.39, 0.87])
      if (fine) g.beam(aluminium, [s * 74, y + 4.46, railZ], [s * 83, y, railZ], 0.57, 0.61)
    }
    if (!fine) continue
    for (let j = 0; j < 15; j++) {
      const y = 59 + ((top - 103) * j) / 14
      g.box(steel, [x + s * 22.61, y, 86 + 14 * k], [4.61, 0.83, 1.22])
      g.face(tile.checker, x + s * 24.96, y, 86 + 14 * k, 1.35, 0.78, s)
    }
    const u = s * 29
    line(
      g,
      [
        [x + k * 7, 48, 62],
        [x + k * 7, 67, 51],
        [x + k * 7, 91, 54],
        [x + k * 7, top - 46, 54],
        [x + k * 7, top - 38, 64],
      ],
      1.41,
      k === s ? steel : accent,
      8,
    )
    line(
      g,
      [
        [u + k * 1.94, 41, 104],
        [u + k * 1.94, 62, 98],
        [u + k * 1.94, 134, 98],
        [u + k * 1.94, 161, 94],
        [u + k * 1.94, 184, 98],
        [u + k * 1.94, top - 47, 98],
        [u + k * 1.94, top - 37, 94],
      ],
      1.04,
      carbon,
      8,
    )
    for (let j = 0; j < 6; j++) {
      const y = 76 + 25 * j
      g.box(steel, [u + k * 1.94, y, 98], [3, 1.1, 3.1])
      g.beam(steel, [u + k * 1.94, y, 98], [x, y, 98], 2.2, 1.1)
    }
  }
  for (const y of [54, top - 34]) {
    g.box(dark, [carAxis * s, y, 86], [10.6, 2.34, 13.82], 0.32)
    g.face(tile.checker, s * (carAxis + 5.36), y, 86, 9.64, 1.15, s)
  }
  if (!fine) return
  const y = top + 5.79
  handrail(g, [x + s * 25, y, 70], [x + s * 25, y, 102], 13)
  for (const k of sides) {
    handrail(g, [x - 18, y, 86 + k * 25], [x + 18, y, 86 + k * 25], 14)
    line(
      g,
      [
        [73 * s, 17, k * 73],
        [81 * s, 24, k * 82],
        [90 * s, 36, k * 91],
        [108 * s, 36, k * 109],
        [117 * s, 22, k * 118],
        [123 * s, 6, k * 124],
        [123 * s, 1, k * 124],
      ],
      1.54,
      steel,
      8,
    )
    g.box(a.shadow, [123 * s, 3, k * 124], [6, 6, 6])
  }
  for (let j = 0; j < 5; j++) {
    const z = (j - 2) * 31
    const xx = 129 * s
    g.box(a.slate, [xx, 42.04, z], [5, 1.76, 26], 0.53)
    g.roof(tile.vent, xx, 42.99, z, 4.04, 22.38)
    g.face(tile.checker, xx + s * 2.55, 42.11, z, 21, 1.07, s)
  }
  handrail(g, [138 * s, 41.38, -68], [138 * s, 41.38, 68], 33)
  for (let i = 0; i < 9; i++) {
    const z = (i - 4) * 14.8
    g.box(a.zinc, [70 * s, 43.21, z], [3.71, 3.71, 7.6], 0.6)
    g.face(tile.grating, 72 * s, 43.51, z, 6.06, 1.63, s)
  }
}
// The two service decks accept interchangeable loads. An open baggage
// rack has no sun panels. An occupied one has a sealed pressure shroud.
// Both sit on the same rails and stay inside the heated deck markings.
function dispatch(g: Works, s: number, seed: number, fine: boolean) {
  const x = 117 * s
  for (let j = 0; j < 4; j++) {
    const z = -54 + 30 * j
    const role = (seed >>> ((s < 0 ? 13 : 1) + j * 3)) & 3
    g.box(steel, [x, 41.78, z], [9.31, 0.89, 21.41])
    g.roof(tile.grating, x, 42.26, z, 8.89, 19.73)
    if (!role) continue
    const top = role === 1 ? 44.5 : role === 2 ? 47.22 : 49.34
    const height = top - 42.24
    const tint = role === 1 ? a.red : role === 2 ? a.slate : a.zinc
    g.box(tint, [x, 42.24 + height / 2, z], [8.57, height, 18.59], 0.41)
    for (const k of sides) {
      g.face(
        role === 3 ? tile.equipment : tile.container,
        x + k * 4.36,
        42.24 + height * 0.5,
        z,
        17.64,
        height * 0.73,
        k,
      )
      if (!fine) continue
      for (const b of sides)
        g.beam(navy, [x + 4.14 * k, 42.27, z + b * 8.57], [x + 4.14 * k, top + 0.3, z + b * 8.57], 0.44)
      facade(g, tile.checker, [x, 42.84, z + k * 9.34], 6.24, 0.53, 'z', k)
    }
    if (fine) {
      g.roof(role === 1 ? tile.armour : tile.roof, x, top + 0.04, z, 7.73, 17.29)
      for (const f of [-5, 0, 5])
        g.beam(steel, [x - 4.34, top + 0.13, z + f], [x + 4.34, top + 0.13, z + f], 0.25)
    }
  }
}

function thermal(g: Works, s: number, tall: boolean) {
  const x = s * 55
  const top = tall ? 290 : 261
  // Separate guide brackets and paired pressure loops at either end
  // of each personnel transfer passage.
  for (const [y, z] of [
    [tall ? 254 : 214, 14],
    [tall ? 143 : 105, 31],
  ]) {
    const end = s * (z === 14 ? 38 : 49)
    const q: V = [end, y, z]
    g.roof(tile.equipment, end, y + 7.57, z, 10.1, 11.46)
    for (const k of sides) {
      const a: V = [x + k * 5.42, y - 7, 60],
        b: V = [end + k * 5.42, y - 8, z + 4.62]
      line(g, [a, add(a, [-s * 2, -4, -8]), add(b, [s * 2, -3.5, 9]), b], 0.71, carbon)
      g.pipe(steel, add(q, [k * 3.4, -7, 0]), add(q, [k * 3.4, -11, 0]), 1.06, 8)
      g.box(navy, [end + s * 7.41, y, z + 4.07 * k], [0.86, 12.31, 2.14], 0.22)
      g.face(tile.checker, end + s * 7.9, y - 2, z + 4.07 * k, 1.81, 6.77, s)
    }
    g.beam(steel, [x, y + 6, 63], [end, y + 6, z + 4], 0.84, 1.67)
    g.beam(cream, [x, y + 6.8, 63], [end, y + 6.8, z + 4], 0.16, 0.48)
    const pivot: V = [x, y + 7.91, 59]
    g.box(dark, pivot, [18.63, 4.71, 5.38])
    facade(g, tile.vent, [x, y + 8.16, 56.26], 16.62, 3.13, 'z', -1)
  }
  // Recessed observation deck. Fine mullions stop at the inner face of
  // the two continuous coping stones so they do not puncture the roof.
  for (let j = 0; j < 2; j++) {
    const y = top - 13 + 11 * j
    for (const k of sides) {
      for (const i of [-2, -1, 0, 1, 2]) {
        g.box(steel, [x + k * 29.26, y, 8 * i + 86], [0.67, 8.51, 0.43])
        g.box(steel, [x + 9 * i, y, 86 + k * 25.81], [0.53, 8.51, 0.83])
      }
      g.box(a.shadow, [x + k * 29.28, y - 3.3, 86], [1.63, 0.6, 41.38])
      g.box(a.zinc, [x + k * 30.22, y + 3.48, 86], [2.52, 0.37, 42.71])
      g.face(tile.ice, x + k * 29.86, y + 2.77, 86, 36, 0.144, k)
    }
  }
  for (const t of sides) {
    const z = t * 81
    for (let j = 0; j < 3; j++) {
      const u = s * (84 + 12 * j)
      const start: V = [u, 5, z + t * 25],
        end: V = [u, 29, z]
      g.beam(a.slate, start, end, 2.9, 2.66)
      g.beam(a.zinc, [u, 13, z + t * 25], [u, 28, z + t * 8], 0.39, 0.58)
    }
    handrail(g, [s * 10, 39.16, t * 72.8], [s * 64, 39.16, t * 72.8], 13)
    const foot = s * 40
    const anchor: V = [foot, 31, t * 34]
    const clamp: V = [s * 29, 60, t * 19]
    for (const k of sides) {
      line(
        g,
        [
          add(anchor, [1.42 * k, 0, 0]),
          [s * 48, 37, t * (31 + k * 1.3)],
          [s * 47, 47, t * (25 + k * 1.3)],
          add(clamp, [1.4 * k, 0, 0]),
        ],
        0.62,
        k < 0 ? navy : a.red,
      )
    }
    g.box(dark, [foot, 35, t * 36], [8.42, 11.61, 6.32])
    facade(g, tile.equipment, [foot, 35, t * 39.27], 6.86, 8.5, 'z', t)
    const base = s * 170
    for (const k of sides) {
      g.box(a.shadow, [base + 10.5 * k, 12, -76 + 39 * t], [8.51, 20, 7.72])
      g.beam(
        a.zinc,
        [base + 10.5 * k, 20, -76 + 39 * t],
        [base + 16.4 * k, 26, -76 + 21 * t],
        1.47,
        2.62,
      )
    }
    g.box(steel, [base, 34, -76 + 61.1 * t], [42, 3.67, 6])
    facade(g, tile.grating, [base, 34, -76 + 64.19 * t], 35, 2.19, 'z', t)
    facade(g, tile.light, [base, 36.1, -76 + 64.23 * t], 19.36, 0.33, 'z', t)
  }
}

export function polarLaunch(yard: Yard, x: number, z: number, seed: number) {
  const accent = flightColour(seed)
  carrier(yard, x, z, accent)
  const origin: Pose = [x, 0, z]
  yard.order('Frost • wet trench and clamps', trough, origin)
  yard.order(
    'Frost • de-icing and boarding',
    (g) => {
      for (const s of sides) {
        tower(g, s, s > 0, accent)
        annex(g, s, accent)
        bridge(g, s, s > 0 ? 254 : 214, true, accent)
        bridge(g, s, s > 0 ? 143 : 105, false, accent)
      }
    },
    origin,
  )
  const services = 'Frost • gallery rails and heat lines'
  yard.order(
    services,
    (g) => {
      for (const s of sides) {
        bracing(g, s, accent, false)
        dispatch(g, s, seed, false)
      }
    },
    origin,
  )
  yard.detail(
    services,
    (g) => {
      for (const s of sides) {
        bracing(g, s, accent, true)
        dispatch(g, s, seed, true)
        thermal(g, s, s > 0)
      }
    },
    604,
  )
  const name = 'Frost • access cars'
  yard.motion(
    name,
    (g) => serviceCar(g, accent),
    ...sides.map((s) => (t: number): Pose => [
      x + s * carAxis,
      62 + (s > 0 ? 187 : 160) * travel(t, 96 + s * 11, ((seed % 23) + s * 8) / 24),
      z + 86,
      s > 0 ? 1 : -1,
    ]),
  )
  yard.imprints.push([x, 0.15, z, 0, 208, 172, 0.42])
  for (const s of sides) {
    yard.imprints.push([x + s * 165, 0.16, z - 73, 0, 48, 92, 0.53])
  }
}
