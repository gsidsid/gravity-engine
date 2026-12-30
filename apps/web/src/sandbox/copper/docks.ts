import { airport } from '../citykit/letterpress/airport'
import { Works, tile, steel, aluminium, oxide, carbon, glass } from '../port/kit'
import {
  course,
  slab,
  truss,
  facade,
  handrail,
  fan,
  aerial,
  conduit,
  marker,
  running,
  armour,
  shale,
  zinc,
  type Yard,
} from '../port/fabrication'
import { brass, porcelain, ochre, scaled, ember } from './metal'
import { plates } from './plan'
import { buildings, workshops } from './halls'
import { lifts } from './rig'

// Deep shaded loading terrace, buoyant upper concourse and a stepped
// departure control room. The sun blades stand clear of the glazing.
function dispatch(g: Works) {
  course(g, shale, [0, 0, 0], [0, 55, 137, 8], [5, 55, 137, 8], [10, 45, 126, 10])
  course(g, steel, [12, 0, 0], [8, 32, 119, 5], [21, 26, 111, 6], [37, 23, 106, 6])
  for (let i = 0; i < 9; i++) {
    const z = -102.4 + 25.6 * i
    g.face(i % 4 === 1 ? tile.equipment : tile.shutter, -17.43, 17.2, z, 22.64, 12, -1, 0xb1a08a)
    g.beam(z < 0 ? brass : armour, [-44, 4, z - 10], [-20, 33, z - 10], 2.52, 3.31)
    g.beam(steel, [-34, 5, z - 10], [-19, 26, z - 10], 1.25)
    g.roof(tile.platform, -31, 10.1, z, 20, 22, 0x978f83)
    g.face(tile.light, -22, 24, z, 11, 0.35, -1)
    g.lamp([-27, 23, z], running, 3.82)
    g.lamp([-45.5, 4, z - 10], ember, 1.5)
    for (let j = 0; j < 3; j++)
      g.box(ochre, [-43.3 + j * 0.87, 5.5 + j * 1.04, z - 10], [2.95, 0.55, 3.62])
  }
  // Cantilever, blade-like cross section with inset windows and deep soffit.
  course(g, carbon, [-3, 0, 0], [28, 30, 110, 9], [36, 50, 134, 13], [39, 50, 134, 13])
  course(g, porcelain, [-3, 0, 0], [39, 52, 135, 16], [44, 52, 135, 16], [45, 44, 131, 14])
  course(g, glass, [-1, 0, 0], [43, 43, 129, 12], [58, 46, 128, 10])
  course(g, brass, [-3, 0, 0], [55, 46, 127, 11], [60, 53, 136, 15], [62, 50, 135, 14])
  for (const s of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const z = (i - 5) * 21.25
      g.face(tile.glazing, -1 + s * 46.2, 50, z, 21.25, 11.64, s, 0xbcc8ca)
      if (s > 0 || Math.abs(z) > 31)
        g.face(tile.ribbon, -3 + 52.1 * s, 40.4, z, 20.7, 1.92, s)
      for (let j = 0; j < 3; j++) {
        const zz = z - 10 + j * 7.1
        g.beam(
          i % 3 === 0 ? ochre : aluminium,
          [-1 + s * 46, 43, zz],
          [-1 + s * 53, 59, zz + 4.1],
          0.75,
          1.72,
        )
      }
      if (i % 3 === 1) {
        g.lamp([-3 + 52.6 * s, 41, z], 0x8cdaf1, 2.86)
        g.lamp([-3 + 53 * s, 59, z], running, 2.17)
      }
    }
    facade(g, tile.offices, [-2, 50, s * 130], 69, 10, 'z', s)
    for (let i = 0; i < 5; i++) {
      const z = s * (48 + 15 * i)
      g.roof(tile.equipment, -5, 62.12, z, 73, 13.6)
      fan(g, 28, 64, z, 5.53)
      g.box(shale, [15, 64, z], [10, 5, 11], 0.7)
      g.face(tile.vent, 9.93, 64, z, 9, 3.6, -1)
    }
    truss(g, [s * 28, 62, -127], [s * 28, 62, 127], [0, 3.5, 0], 35, 0.47)
    handrail(g, [-44, 62, s * 117], [39, 62, s * 117], 17)
    g.lamp([-48, 62, s * 118], marker, 3.8, 1)
    for (let i = 0; i < 3; i++)
      conduit(
        g,
        [
          [44, 12, s * (48 + i * 10)],
          [46, 36, s * (48 + i * 10)],
          [36, 41, s * (48 + i * 10)],
        ],
        1.22,
        oxide,
      )
  }
  course(g, shale, [3, 0, 1], [61, 28, 39, 5], [72, 19, 32, 7], [74, 26, 34, 7])
  slab(g, steel, [1, 78, 1], [61, 9, 79], 9)
  for (const s of [-1, 1]) {
    if (s < 0) {
      g.face(tile.glazing, -29.6, 78, -19.35, 16.3, 6.9, s)
      g.face(tile.glazing, -29.6, 78, 20.35, 18.3, 6.9, s)
    } else g.face(tile.glazing, 31.6, 78, 1, 57, 6.9, s)
    facade(g, tile.glazing, [1, 78, 1 + s * 39.6], 41, 6.9, 'z', s)
  }
  slab(g, porcelain, [1, 84, 1], [68, 4, 85], 9)
  airport(g, 'arrivals', [-55.21, 42, 0], 'x', -1, 62, 4.3)
  airport(g, 'sunforge', [-30, 78, 0], 'x', -1, 22, 6)
  aerial(g, [21, 86, 17], 15)
  g.lamp([21, 101, 17], marker, 4, 1)
}

function shed(g: Works) {
  course(g, shale, [0, 0, 0], [0, 95, 97, 7], [14, 92, 96, 7], [62, 72, 95, 8], [85, 42, 87, 5])
  for (const s of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      const z = i * 23
      g.beam(i % 3 ? armour : ochre, [s * 95, 3, z], [s * 75, 64, z], 5.32, 8.3)
      g.beam(zinc, [s * 75, 64, z], [s * 41, 88, z], 6.1, 8.3)
      g.face(tile.shutter, s * 90, 30, z, 21.92, 35, s)
      g.lamp([s * 91, 47, z], running, 3.73)
      if (s === 1) {
        g.roof(tile.rib, 0, 85.1, z, 74, 21.9)
        fan(g, 24, 88, z, 8.8)
      }
    }
    facade(g, tile.hangar, [0, 35, s * 96], 143, 60, 'z', s, 0xdbccb3)
    facade(g, tile.checker, [0, 7, s * 97], 144, 4, 'z', s)
  }
}

export function docks(y: Yard) {
  const [east] = plates.dispatch
  y.order('Copper • arrivals', dispatch, scaled(east, 58, 145, 105))
  lifts(y)
  workshops(y, shed)
  // The second overhaul lot is the enclosed shed. Its roof taper
  // reaches 93.1 m at the lower rim of the cabinet.
  const shell = scaled(plates.sheds[1], 100, 100, 100)
  for (const s of [-1, 1])
    airport(y.lights, 'mill', [0, 71, s * 94], 'z', s, 71, 7, shell)
  buildings(y)
}
