import { X, Y, type Axes, type Coating, type Shell, type V } from '../vessel/geometry'
import type { District } from '../simulation/sites'

export type Role = District['kind']
export type Region = 'alpine' | 'ice' | 'badlands'
export type Stage = 'mass' | 'fittings' | 'motion' | 'services'
export type Drawing = {
  // The same design dimensions are used to construct all detail bands.
  variant: number
  gauge: number
  bays: number
  offset: number
}
export type Builder = (g: Shell, main: boolean, design: Drawing) => void
export type Catalog = Record<Role, readonly { name: string; build: Builder; motion?: boolean }[]>

// Split seeds once per style, never inside visibility updates. Changing a
// drawing cannot reshuffle neighbouring sites or change any other role.
const salts = {
  habitat: 0xfeaa33ab,
  cargo: 0x59d796af,
  yards: 0xca217813,
  power: 0xe001f8e3,
  array: 0x264a926d,
  plant: 0x0789a183,
}
export function drawing(seed: number, role: Role, variant: number): Drawing {
  let state = seed ^ salts[role] ^ Math.imul(variant + 1, 0x7feb352d)
  function unit() {
    state = (state + 0x9e3779b9) | 0
    let x = state
    x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
    x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296
  }
  return {
    variant,
    gauge: 0.83 + 0.17 * unit(),
    bays: 4 + Math.floor(unit() * 3),
    offset: unit() * 2 - 1,
  }
}

export const up: Axes = [Y, X, [0, 0, -1]]
export const sides = [-1, 1]
export const origin: V = [0, 0, 0]
// Material families map to the cladding shader. 10 is a jointed snow
// shell, 11 is rammed earth and 12 is a perforated sun screen.
export const steel: Coating = [0x69757b, 0.44, 0],
  graphite: Coating = [0x273235, 0.62, 3],
  glass: Coating = [0x284452, 0.18, 1],
  white: Coating = [0xd9dfdb, 0.34, 0],
  vermilion: Coating = [0xe05425, 0.46, 0],
  marking: Coating = [0xffffff, 0.59, 5],
  nav: Coating = [0xff3211, 0.54, 6],
  lantern: Coating = [0xffbb73, 0.6, 7],
  utility: Coating = [0x596566, 0.48, 9],
  cells: Coating = [0x22405c, 0.29, 4],
  insulated: Coating = [0xdfe6e5, 0.53, 10],
  loam: Coating = [0xc0845a, 0.84, 11],
  limestone: Coating = [0xe7c49b, 0.74, 11],
  patina: Coating = [0x3e7975, 0.45, 12],
  brass: Coating = [0xc7904c, 0.31, 12]

export function plinth(g: Shell, top: number, trim: Coating, bevel: number) {
  g.loft(
    utility,
    [
      [0, 9.6, 9.6, bevel],
      [top - 0.2, 9.6, 9.6, bevel],
    ],
    origin,
    up,
  )
  g.loft(
    trim,
    [
      [top - 0.2, 9.78, 9.78, bevel],
      [top, 9.78, 9.78, bevel],
    ],
    origin,
    up,
  )
}

// Polygonal and rectangular banks can be stacked without internal caps.
// The ring seam is carried by the outer faces alone, including the eaves.
export function belt(g: Shell, skin: Coating, center: V, y: number, h: number, radius: number, n = 12) {
  g.turn(
    skin,
    center,
    [
      [y, radius],
      [y + h, radius],
    ],
    n,
    up,
  )
}
export function rim(g: Shell, skin: Coating, x: number, z: number, y: number, w: number, d: number) {
  for (const s of sides) {
    g.box(skin, [x, y, z + s * d], [w * 2, 0.11, 0.083])
    g.box(skin, [x + s * w, y, z], [0.083, 0.11, d * 2])
  }
}
export function truss(
  g: Shell,
  finish: Coating,
  a: V,
  b: V,
  height: number,
  bays: number,
  span = 0.115,
) {
  const at = (i: number, dy: number): V => [
    a[0] + ((b[0] - a[0]) * i) / bays,
    a[1] + ((b[1] - a[1]) * i) / bays + dy,
    a[2] + ((b[2] - a[2]) * i) / bays,
  ]
  g.beam(finish, a, b, span)
  g.beam(finish, at(0, height), at(bays, height), span)
  for (let i = 0; i < bays; i++)
    g.beam(finish, at(i, i % 2 ? height : 0), at(i + 1, i % 2 ? 0 : height), span * 0.71)
}

// An access headhouse. Short risers, a shaded inlet, sheaves and a
// protected perimeter make the crown read at low elevation and in plan.
export function roofPlant(g: Shell, at: V, trim: Coating, ribs: number) {
  const [x, y, z] = at
  g.box(graphite, [x, y + 0.22, z], [4.3, 0.46, 2.72])
  g.box(trim, [x - 1.35, y + 0.51, z], [1.48, 0.47, 2.81])
  g.box(steel, [x + 0.76, y + 0.5, z], [2.66, 0.1, 2.53])
  for (let j = 0; j < ribs; j++)
    g.box(graphite, [x - 0.44 + ((j + 0.5) * 2.4) / ribs, y + 0.658, z], [1.54 / ribs, 0.23, 2.26])
  g.box(lantern, [x - 1.32, y + 0.54, z - 1.409], [1.17, 0.091, 0.042])
  rim(g, steel, x, z, y + 0.28, 2.38, 1.66)
  for (const s of sides)
    for (const t of sides) g.box(steel, [x + s * 2.38, y + 0.125, z + t * 1.66], [0.067, 0.31, 0.067])
}
