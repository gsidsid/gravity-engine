/**
 * Per-display theme. Raster colors are opaque sRGB bytes (0..255);
 * vector inks are CSS hexadecimal colors and may include alpha.
 * Supply a copy with only the desired properties overridden. Changing
 * colors never changes measured heights, slope limits or route checks.
 */
type RGB = readonly [red: number, green: number, blue: number]
type Ink = `#${string}`
export type TerrainPalette = Readonly<{
  shadow: RGB
  sunlit: RGB
  gentle: RGB
  water: RGB
  deck: RGB
  rooftop: RGB
  wall: RGB
  contour: RGB
  section: RGB
  hull: RGB
  elevation: Ink
  elevationHalo: Ink
  legend: Ink
  gentleChip: Ink
  gentleText: Ink
  pad: Ink
  apron: Ink
  lamps: Ink
  drift: Ink
  coast: Ink
  path: Ink
  pathHalo: Ink
  request: Ink
  trial: Ink
  hazard: Ink
  thrust: Ink
  retro: Ink
  approach: Ink
  selection: Ink
}>

export const chartPalette: TerrainPalette = {
  shadow: [10, 30, 42],
  sunlit: [46, 99, 108],
  gentle: [34, 98, 89],
  water: [16, 70, 104],
  deck: [45, 122, 102],
  rooftop: [45, 102, 129],
  wall: [23, 68, 83],
  contour: [149, 215, 191],
  section: [8, 36, 43],
  hull: [171, 217, 249],
  elevation: '#aed5c5',
  elevationHalo: '#0a2029ce',
  legend: '#a4cece',
  gentleChip: '#70bf94',
  gentleText: '#a1dbb9',
  pad: '#edca8bce',
  apron: '#9bdec5ad',
  lamps: '#dfd785cc',
  drift: '#91c1d556',
  coast: '#92edfa',
  path: '#89fadd',
  pathHalo: '#001217bf',
  request: '#b6dcea',
  trial: '#eac290',
  hazard: '#ff9477',
  thrust: '#74efd272',
  retro: '#ffb35e89',
  approach: '#baf8fb',
  selection: '#ffdba5',
}
