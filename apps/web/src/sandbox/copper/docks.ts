import { Works, tile, steel, night, aluminium, oxide, carbon, glass } from '../port/kit'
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
import type { V } from '../vessel/geometry'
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
    g.face(tile.glazing, 1 + s * 30.6, 78, 1, 57, 6.9, s)
    facade(g, tile.glazing, [1, 78, 1 + s * 39.6], 41, 6.9, 'z', s)
  }
  slab(g, porcelain, [1, 84, 1], [68, 4, 85], 9)
  g.face(tile.terminal, -55.21, 42, 0, 62, 4.3, -1)
  g.face(tile.company, -30, 78, 0, 22, 6, -1)
  aerial(g, [21, 86, 17], 15)
  g.lamp([21, 101, 17], marker, 4, 1)
}

function shipLift(g: Works) {
  // Raked slip, serrated trussed roof, side-mounted launch hooks and a
  // tracked transfer platform recessed into the service plinth.
  course(g, shale, [0, 0, 0], [0, 107, 138, 16], [16, 105, 137, 15], [28, 81, 124, 14])
  slab(g, night, [0, 29, 0], [151, 4, 234], 14)
  g.roof(tile.deck, 0, 31.12, 0, 132, 202, 0xaca197)
  for (const s of [-1, 1]) {
    g.beam(oxide, [s * 59, 34, -101], [s * 59, 34, 101], 4.2, 5)
    for (let i = -7; i <= 7; i++) {
      g.box(armour, [s * 58, 33, 14 * i], [24, 4, 7], 0.82)
      g.lamp([s * 68, 36, 14 * i], running, 2.8)
    }
    for (const t of [-1, 1]) {
      const a: V = [s * 86, 11, t * 104],
        b: V = [s * 48, 187, t * 80]
      truss(g, a, b, [s * 12, 0, t * 14], 18, 2.72)
      const pivot: V = [s * 54, 163, t * 86]
      g.pipe(steel, pivot, [s * 32, 104, t * 86], 4.5, 12, 2.77)
      g.beam(ochre, [s * 82, 14, t * 70], pivot, 8, 15)
      g.beam(porcelain, a, b, 11.5, 14.2)
      g.beam(steel, [s * 89, 16, t * 56], [s * 71, 94, t * 85], 3.3)
      g.beam(oxide, pivot, [s * 6, 183, t * 83], 6, 13)
      g.beam(steel, [s * 88, 12, t * 114], [s * 27, 219, t * 87], 2.4)
      truss(g, [s * 49, 183, t * 82], [s * 22, 218, t * 86], [0, 0, 12 * t], 6, 2.1, brass)
      g.beam(carbon, [s * 52, 187, t * 82], [s * 22, 218, t * 86], 11.3)
      g.lamp([s * 22, 219, t * 86], marker, 5, 1)
      g.lamp([s * 48, 148, t * 86], running, 6)
    }
    truss(g, [s * 20, 216, -94], [s * 20, 216, 94], [0, 9, 0], 25, 1.83, oxide)
    for (let j = -4; j <= 4; j++) {
      const z = j * 19.8
      g.box(brass, [s * 32, 211, z], [28, 7, 18.3])
      g.roof(tile.rib, s * 32, 214.6, z, 27, 17.9)
      g.beam(aluminium, [s * 24, 221, z], [s * 55, 184, z], 3.32)
      g.lamp([s * 32, 202, z], 0xffb268, 3.95)
    }
    g.box(zinc, [s * 48, 181, 0], [11, 15, 184])
    for (let i = -3; i <= 3; i++) g.face(tile.offices, s * 53.61, 181, 25 * i, 25, 10, s)
    truss(g, [s * 58, 168, -91], [s * 58, 168, 91], [0, 13, 0], 14, 1.75)
  }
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
      g.roof(tile.rib, 0, 85.1, z, 74, 21.9)
      if (s === 1) fan(g, 24, 88, z, 8.8)
    }
    facade(g, tile.hangar, [0, 35, s * 96], 143, 60, 'z', s, 0xdbccb3)
    facade(g, tile.checker, [0, 7, s * 97], 144, 4, 'z', s)
    facade(g, tile.company, [0, 71, s * 93], 71, 7, 'z', s)
  }
}

export function docks(y: Yard) {
  const [east] = plates.dispatch
  y.order('Copper • arrivals', dispatch, scaled(east, 58, 145, 105))
  lifts(y, shipLift)
  workshops(y, shed)
  buildings(y)
}
