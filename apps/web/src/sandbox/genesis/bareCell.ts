import { sowing, type LandData } from '../land/field.ts'
import { grain } from '../simulation/survey.ts'
import { barren, block, channels, ink } from './pasture.ts'

export function soilOf(theme: LandData['theme']) {
  switch (theme) {
    case 'dune': return [0.42, 0.28, 0.16]
    case 'badlands': return [0.3, 0.15, 0.085]
    case 'ice': return [0.18, 0.18, 0.18]
    default: return [0.13, 0.09, 0.055]
  }
}

type Cell = { pixels?: Uint8Array }

/** A successful answer guarantees no grass, even after the next terrain
 * refinement. Only a second proof can replace a chart square. The chart
 * colours the ground below the camera and in the vessel's reflection cube. */
export function bareCells(data: LandData, roots: (x: number, z: number, side: number) => boolean) {
  const seat = data.seat
  if (!seat?.cover || !data.globe || !data.biomes) return
  const { cover, step } = seat
  const n = Math.sqrt(seat.heights.length), mid = (n - 1) / 2
  const [east, south] = data.at ?? [0, 0]
  if (!Number.isSafeInteger(mid) || n < 3 || cover.length !== n * n * grain ||
      step !== 16 || !Number.isSafeInteger(east) || !Number.isSafeInteger(south)) return
  const axis = data.axis, down = data.south ?? axis
  const world = sowing(data) >>> 0
  const tone = Float32Array.from(soilOf(data.theme))
  const cells = new Map<number, Cell | null>()
  const colours = new Map<number, Uint8Array>()
  const bounds = new Float32Array(2 * channels)
  // Allow for rounding to Float32 in habitat and subsequent interpolation.
  const margin = 1e-6
  function inspect(i: number, j: number): Cell | null {
    const x = east + (i - mid) * step, z = south + (j - mid) * step
    let cool = Infinity, hot = -Infinity, damp = Infinity, wet = -Infinity
    let fresh = Infinity, dry = -Infinity, bankLow = Infinity, bankHigh = 0, living = 0, timber = 0
    // reading.ts interpolates triangles on these vertices. Bound each
    // linear combination there before combining unlike factors.
    for (const a of [i, i + 1]) for (const b of [j, j + 1]) {
      const k = (a + b * n) * grain
      const climate = 200 + 0.5 * cover[k + 2]
      const water = cover[k] / 255, bank = cover[k + 6] / 255
      const arid = (cover[k + 9] + 0.6 * cover[k + 8]) / 255
      cool = Math.min(cool, climate)
      hot = Math.max(hot, climate)
      damp = Math.min(damp, water)
      wet = Math.max(wet, water)
      fresh = Math.min(fresh, arid)
      dry = Math.max(dry, arid)
      bankHigh = Math.max(bankHigh, bank)
      bankLow = Math.min(bankLow, bank)
      timber = Math.max(timber, cover[k + 5] / 255 + 0.12 * bank)
      living = Math.max(living, (cover[k + 4] + cover[k + 5] + cover[k + 6] +
        0.6 * cover[k + 7] + 0.35 * cover[k + 8]) / 255)
    }
    const unit = (v: number) => Math.min(1, Math.max(0, v))
    const low = unit((0.02 + 1.1 * damp + 0.12 * bankLow) * (1 - 0.72 * unit(dry))) - margin
    const high = unit((0.02 + 1.1 * wet + 0.12 * bankHigh) * (1 - 0.72 * unit(fresh))) + margin
    bounds[1] = high
    bounds[2] = 1
    // All other soil factors in habitat are in [0,1]. This also covers
    // roads, tides, mounds, finer height data and changing frost.
    bounds[3] = 0.7 * unit((living - 0.05) / 0.4) * (1 - 0.85 * unit(fresh)) + margin
    bounds[8] = cool - 0.0001
    bounds[channels + 8] = hot + 0.0001
    if (!barren(world, bounds, false)) return null
    // woodland returns zero for wooded cover below .03. A trunk from an
    // adjacent cell can still supply litter. Preserve the full leaf halo.
    if (timber >= 0.03 - margin || !barren(world, bounds, true) || roots(x, z, step)) return {}
    const rgb = tone.map(v => ink(v * (1 - 0.38 * high) - margin))
    if (!tone.every((v, k) => rgb[k] === ink(v * (1 - 0.38 * low) + margin))) return {}
    const key = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
    let pixels = colours.get(key)
    if (!pixels) {
      pixels = new Uint8Array(block * block * 4)
      const rgba = [rgb[0], rgb[1], rgb[2], 128]
      for (let q = 0; q < pixels.length; q += 4) pixels.set(rgba, q)
      colours.set(key, pixels)
    }
    return { pixels }
  }
  return (x: number, z: number, side: number) => {
    if (!(side > 0 && side <= step) || !Number.isSafeInteger(x) || !Number.isSafeInteger(z) ||
        x < axis[0] || z < down[0] || x + side > axis[axis.length - 1] || z + side > down[down.length - 1]) return
    const i = Math.floor((x - east) / step) + mid, j = Math.floor((z - south) / step) + mid
    if (i < 0 || j < 0 || i >= n - 2 || j >= n - 2 ||
        x + side > east + (i + 1 - mid) * step || z + side > south + (j + 1 - mid) * step) return
    const key = i + n * j
    let cell = cells.get(key)
    if (cell === undefined) {
      if (cells.size >= 4096) cells.clear()
      cells.set(key, cell = inspect(i, j))
    }
    return cell
  }
}
