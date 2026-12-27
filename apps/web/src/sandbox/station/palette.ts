import { Batch } from './geometry'

export const panel = 1,
  foil = 2,
  grille = 3,
  solar = 4,
  hazard = 5,
  designation = 6,
  cargo = 7
export const pane = 8,
  bearing = 9,
  placard = 10,
  machinery = 11
export const ice = 0xd8dace,
  enamel = 0xe8e5da,
  nickel = 0x9aa4a4,
  rib = 0x596164,
  graphite = 0x242f40
export const gasket = 0x111927,
  dark = 0x040810,
  ochre = 0xb76b32,
  honey = 0xd8a456
export const warm = 0xffdaa2,
  cool = 0xb9e1ec,
  arcLight = 0xfafeff

export function batches() {
  const hull = new Batch()
  return {
    hull,
    metal: new Batch(0.36, 0.72, hull),
    cells: new Batch(0.24, 3.25, hull),
    windows: new Batch(0.3, 4, hull),
    flash: new Batch(0.3, 6, hull),
  }
}
export type Parts = ReturnType<typeof batches>
