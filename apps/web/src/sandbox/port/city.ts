import { airport } from '../citykit/letterpress/airport'
import {
  cascade,
  crossing,
  dryHall,
  separator,
  skybridge,
  underpass,
  type Passage,
} from './rangeIndustry'
import { rangeOps } from './rangeOps'
import { trackside } from '../dispatch/bores'
import { type V } from '../vessel/geometry'
import { Works, carbon, steel, blue, aluminium, concrete, cream, oxide, tile } from './kit'
import {
  type Yard,
  type Pose,
  course,
  slab,
  facade,
  strip,
  truss,
  aerial,
  fan,
  handrail,
  place,
  armour,
  zinc,
  shale,
  arc,
  dawn,
  running,
  marker,
} from './fabrication'
import { districts } from './layout'

// A vertical utility spine sits proud of the glass behind the diagonal
// braces. The sloping crown houses communications and an enclosed lift.
function needle(g: Works, variant: number) {
  const a: V = [0, 0, 0]
  const copper = variant === 0,
    sign = variant === 2
  const skin = copper ? 0x897458 : sign ? 0x777f7b : 0x616869
  const h = copper ? 201 : sign ? 184 : 194
  const cutback = copper ? 13 : 6
  course(g, steel, a, [-1, 48, 47, 12], [11, 47.2, 46.2, 10], [31, 37.8, 38.6, 9], [46, 36.3, 36, 8])
  slab(g, carbon, [0, 46.35, 0], [90, 4.16, 87], 11)
  slab(g, armour, [0, 48.76, 0], [92.7, 1.89, 88.7], 12)
  course(
    g,
    blue,
    a,
    [48, 32, 35, 8],
    [h - 41, 31, 32, 7],
    [h - 9, 27, 28, 7, 3, 4],
    [h, 22, 19, 5, 7, 11],
  )
  course(g, shale, a, [2, 17, 26, 4, 22, 14], [97, 15, 23, 6, 22, 14], [h + 4, 12, 18, 4, 21, 17])
  for (const s of [-1, 1]) {
    g.beam(steel, [s * 46, 3, 31.417], [s * 37, 50, 28.217], 4.729, 4.36)
    g.beam(armour, [s * 46, 4, -31.417], [s * 37, 50, -28.217], 4.329, 4.727)
    g.face(tile.equipment, s * 43.233, 22.314, 0, 45.614, 28.571, s)
    g.face(tile.ice, s * 46.471, 48.548, 0, 56.931, 0.759, s)
    g.lamp([s * 45, 48.92, 18.261], arc, 3.537)
    // Broad diagonal ceramic blades on the top third.
    g.beam(skin, [s * 33.764, 69, 25], [s * 32.568, h - 43, 23], 4.916, 14.186)
    g.beam(skin, [s * 32.568, h - 43, 23], [s * 21.45 + 6, h - 2, -1.61], 5.183, 14.19)
    g.beam(aluminium, [s * 36.271, 57, 21.3], [s * 35.37, h - 43, 19.32], 1.061, 4.216)
    g.beam(zinc, [s * 35.37, h - 43, 19.32], [s * 24.22 + 6, h - 2, -5.22], 1.193, 4.016)
    const lit = copper ? tile.orange : tile.ice
    g.face(lit, s * 36.961, (h + 13) * 0.5, 20.187, 1.211, h - 113, s)
    for (let j = 0; j < 4; j++) {
      const y = 51 + (j * (h - 82)) / 4,
        dy = (h - 82) / 4
      g.box(steel, [s * 31, y + dy * 0.46, -4], [3.762, dy * 0.927, 43.541])
      g.face(tile.offices, s * 33.013, y + dy * 0.474, -4, 42.93, dy * 0.902, s)
      g.box(shale, [s * 31.44, y - 0.239, -3.46], [5.012, 1.671, 44.618])
      g.face(j % 2 ? lit : tile.ribbon, s * 34.057, y - 0.237, -4.34, 36.127, j % 2 ? 0.482 : 1.277, s)
      g.beam(steel, [s * 33.521, y, 12.381], [s * 33.521, y + dy, -23.161], 1.123, 1.17)
      const z = s * 34.113
      facade(g, tile.offices, [0, y + dy * 0.5, z], 47.745, dy * 0.974, 'z', s)
      facade(g, tile.ice, [0, y + 0.86, z + s * 0.173], 37.682, 0.47, 'z', s)
      if (j === 1 || j === 3) g.lamp([s * 34.87, y, 8.269], copper ? dawn : arc, 4.761)
    }
    g.box(steel, [s * 31.76, 115, -24.471], [5.84, 152.618, 11.11])
    g.face(tile.grid, s * 34.811, 118, -23.678, 8.137, 134, s)
    g.face(lit, s * 34.935, 125, -21.874, 1.349, 106, s)
    g.beam(skin, [s * 34, 146, -31], [s * 30, h + 7, -28], 7.329, 6.271)
    g.beam(aluminium, [s * 29, h + 6, -28], [s * 26, h - 11, -4], 4.11, 4.416)
    g.box(carbon, [s * 27.019, h - 16.737, -17], [10.219, 28.53, 18.263])
    g.face(tile.ribbon, s * 32.33, h - 9.638, -16.919, 16.627, 3.147, s)
    g.face(tile.grid, s * 32.273, h - 21.817, -16.919, 17.34, 16.374, s)
    g.lamp([s * 30.613, h + 8.334, -28], marker, 6.539, 1)
    g.box(steel, [s * 17.115, h + 0.68, -16], [11.552, 5.076, 22.27])
    fan(g, s * 16.631, h + 3.34, -17.96, 4.318)
  }
  g.box(steel, [0, h + 1.617, -cutback], [42.782, 6.171, 36])
  g.roof(tile.vent, 0, h + 4.863, -cutback, 21.416, 30.214)
  aerial(g, [6.7, h + 4.764, -18.481], copper ? 19.671 : 25.86)
  aerial(g, [0.87, h + 3.831, -21.437], 15.38)
  if (sign) {
    g.box(blue, [-36.369, 143.917, 0], [5.171, 20.461, 62.237])
  } else {
    truss(g, [-37, 51, -2], [-37, h - 51, -2], [0, 0, 11], 7, 1.013, steel)
  }
}

function parcel(g: Works) {
  const a: V = [0, 0, 0]
  course(g, shale, a, [0, 46, 46, 7], [6, 46, 46, 7], [16, 43, 44, 6], [21, 43, 43, 7])
  slab(g, steel, [0, 21.337, 0], [96, 3.228, 95], 10)
  slab(g, zinc, [0, 23.382, 0], [97, 1.123, 96], 10)
  course(g, blue, a, [24, 37, 41, 6], [35, 34, 38, 6], [48, 28, 32, 8], [51, 26, 27, 6])
  slab(g, armour, [0, 51.122, 0], [62.821, 2.738, 69.618], 7.916)
  for (const s of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      const z = i * 24
      g.box(steel, [s * 42.776, 12, z], [6.811, 15.774, 22.331])
      g.face(i ? tile.hangar : tile.equipment, s * 46.323, 12.283, z, 21.714, 14.128, s)
      g.face(tile.orange, s * 48.642, 23.341, z, 14.615, 0.428, s)
      g.lamp([s * 48.13, 21.529, z], i === -1 ? arc : dawn, 3.479)
      g.sheet(
        i ? tile.grid : tile.armour,
        cream,
        [
          [s * 29.67, 46, z * 0.754 + 8.46],
          [s * 29.67, 46, z * 0.754 - 8.46],
          [s * 37.19, 27, z - 11.118],
          [s * 37.19, 27, z + 11.118],
        ],
        [s, 0, 0],
      )
      g.beam(armour, [s * 37.714, 25.176, z - 10.62], [s * 30, 47, z * 0.754 - 8.32], 1.272, 1.878)
      facade(g, i ? tile.equipment : tile.vent, [z, 12, s * 45.673], 22.62, 12.774, 'z', s)
    }
    g.face(tile.ribbon, s * 31.441, 51.257, 0, 51.278, 1.527, s)
    g.box(steel, [0, 37, s * 35.612], [45.681, 14.11, 7.631])
    facade(g, tile.offices, [0, 37.117, s * 39.547], 44.724, 13.792, 'z', s)
    g.beam(oxide, [-22.881, 44.912, s * 37.421], [22.881, 44.912, s * 37.421], 1.078, 1.347)
    fan(g, 13.867 * s, 52.631, 15.665, 7.812)
    fan(g, 13.867 * s, 52.712, -15.661, 7.871)
  }
  g.box(armour, [0, 57, 0], [9.551, 8.294, 55.156])
  g.roof(tile.grating, 0, 61.219, 0, 8.616, 53.341)
  g.pipe(steel, [0, 60, 17], [0, 65, 17], 2.853, 12)
  g.lamp([0, 65.118, 17], marker, 3.269, 1)
}

function junction(g: Works, road?: Passage) {
  for (const s of [-1, 1]) {
    const a: V = [s * 27, 0, 0]
    if (road) underpass(g, carbon, a[0], 18, 46, road)
    const foot = road ? road.clear / 12 : 0
    course(
      g,
      carbon,
      a,
      [12 * foot, 18 + foot, 47 - 3 * foot, 7 + 2 * foot],
      [12, 19, 44, 9],
      [36, 14, 39, 6],
      [77, 12, 32, 6],
      [85, 14, 31, 6],
    )
    g.box(blue, [s * 40, 52, 0], [5.173, 39, 48.416])
    g.face(tile.offices, s * 42.711, 51.83, 0, 47.267, 36.281, s)
    for (const t of [-1, 1]) {
      g.beam(zinc, [45 * s, 7, 39 * t], [40 * s, 78, 27 * t], 4.116, 4.873)
      g.lamp([45 * s, 17, 39 * t], running, 3.416)
      const b = t * 18.291
      g.box(armour, [s * 41.19, 33, b], [9.673, 27.74, 11.977])
      g.face(tile.equipment, s * 46.184, 33.743, b, 11.394, 26.371, s)
    }
    g.box(steel, [s * 37.148, 69, 0], [19.201, 4.471, 61.517])
    g.face(tile.ribbon, s * 46.904, 68.821, 0, 56.34, 2.278, s)
    handrail(g, [s * 46.481, 71.334, -30], [s * 46.481, 71.334, 30], 14)
    strip(g, tile.ice, [s * 41, 85.73, -26], [s * 41, 85.73, 26], 1.123, [s, 0, 0])
    facade(g, tile.transit, [0, 86.338, s * 34.414], 63.71, 7.913, 'z', s)
  }
  slab(g, steel, [0, 83.214, 0], [93.411, 9.677, 73.111], 7)
  slab(g, zinc, [0, 88.677, 0], [94.517, 1.649, 76.133], 8)
  slab(g, concrete, [0, 92, 0], [76, 6, 59], 5.32)
  g.roof(tile.vent, 0, 95.16, 0, 62.381, 47.217)
  g.lamp([41.16, 89.661, 28.67], marker, 4.273, 1)
}

// Regional roads leave three gates through a building. Each span is the
// strip kept open, in chart metres across the road. The lanes swing by up
// to 7 m before the far wall, so a span is not centred on its gate.
// Keep these spans in sync with flight contact in settlement/port_contact.rs.
// Siting and approach planning still reserve the whole plot.
const headroom = 7.3
const interchangeRoads = new Map([
  [districts.stations[7], [51.8, 67.5]],
  [districts.stations[8], [823.5, 848.3]],
])
const hallRoads = new Map([[districts.parcel[12], [-470.9, -447.7]]])

export function city(y: Yard) {
  rangeOps(y)

  // Freeze each survey plot's role. Paired systems share a physical
  // clearance, but their inspection side faces the relevant service road.
  const process = new Set([2, 7, 8, 11, 12, 16, 20, 21, 24])
  const joined = new Set([1, 4, 9, 13, 15, 17, 22, 27])
  for (const [i, f] of districts.needle.entries()) {
    const turn = (f[0] < 0 ? 0 : 2) + (i % 3 === 1 ? 2 : 0)
    const p = place(f, 49, 49, 229, turn)
    if (process.has(i)) y.order('Dispatch • gas separators', separator, p)
    else if (joined.has(i)) trackside(y, f, 'Dispatch • lift bridges', skybridge, p)
    else {
      y.order('Dispatch • riser ' + (i % 3), (g) => needle(g, i % 3), p)
      // Bridge the change in direction of the broad ceramic fin at
      // y=141. Its outer edge projects 0.8 m past the blue cabinet.
      if (i % 3 === 2)
        airport(y.lights, 'riser', [-40.307, 144.389, 0], 'x', -1, 59.881, 16.273, p)
    }
  }
  for (const [i, f] of districts.parcel.entries()) {
    // The long vault always runs down the longer span. Rotating the plot
    // swaps the two scale components in the local construction frame.
    const [x, z, u, v] = f
    const sideways = u > v
    const p = place(f, 49, 49, 67, (sideways ? 1 : 0) + (i % 3 === 0 ? 2 : 0))
    if (sideways) {
      p[4] = v / 49
      p[6] = u / 49
    }
    const road = hallRoads.get(f)
    if (road) {
      // This hall lies across its road, so the long axis is chart X.
      const flip = p[3] === 3 ? -1 : 1
      const [a, b] = road.map((k) => (flip * (k - x) * 49) / u).sort((a, b) => a - b)
      const passage = { from: a, to: b, clear: headroom / p[5]! }
      y.order('Dispatch • dry assembly underpass ' + i, (g) => dryHall(g, passage), p)
    } else if (Math.max(u, v) > 1.46 * Math.min(u, v))
      trackside(y, f, 'Dispatch • dry assembly halls', dryHall, p)
    else if (i % 3 === 0 || (Math.abs(z - 200) < 420 && Math.abs(x) > 550))
      trackside(y, f, 'Dispatch • condenser banks', cascade, p)
    else y.order('Dispatch • service towers', parcel, p)
  }
  for (const [i, [x, z, u, v, h]] of districts.stations.entries()) {
    const p: Pose = [x, 0, z, 0, u / 49, h / 97, v / 49]
    if (i % 4 === 1 || i % 4 === 2) trackside(y, districts.stations[i], 'Dispatch • rail crossings', crossing, p)
    else {
      const road = interchangeRoads.get(districts.stations[i])
      if (!road) {
        trackside(y, districts.stations[i], 'Dispatch • interchanges', junction, p)
        continue
      }
      const [from, to] = road.map((k) => ((k - z) * 49) / v)
      const passage = { from, to, clear: (headroom * 97) / h }
      trackside(y, districts.stations[i], 'Dispatch • interchange underpass ' + i, (g) => junction(g, passage), p)
    }
  }
}
