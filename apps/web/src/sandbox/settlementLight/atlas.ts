import type { District } from '../simulation/sites'

// The road survey owns a 256-wide RGBA32F texture. Its first 256 rows
// already use RG. Reuse BA at 160 m per cell to address sparse lists of
// light-space tiles out to ±20.48 km. No additional terrain sampler.
export const bins = 256
export const cell = 160
export const reach = 2600
const record = 6
const sampleBudget = 2_560_000

export type Tile = {
  district: District
  index: number
  frame: number
  edge: number
  sky: number
  height: number
}
export type Atlas = {
  pixels: Float32Array
  tiles: Tile[]
  start: number
  end: number
  detail: number
}

// Transfer the CPU backing array once from the land to the district
// renderer. Distinct charts never reuse the previous survey's offsets.
const sheets = new WeakMap<readonly District[], Atlas>()
export function takeSheet(plan: readonly District[]) {
  const sheet = sheets.get(plan)
  sheets.delete(plan)
  return sheet
}

export function settlementAtlas(districts: readonly District[], roadTexels = 0) {
  const tiles: Tile[] = []
  let samples = 0
  let records = 0
  for (let index = 0; index < districts.length && index < 128; index++) {
    const d = districts[index]
    if (
      !Number.isFinite(d.x + d.z + d.base) ||
      !(d.halfX > 0 && d.halfX <= 1024 && d.halfZ > 0 && d.halfZ <= 1024) ||
      !d.blocks?.length ||
      d.blocks.length > 64
    )
      continue
    let height = 0
    for (const b of d.blocks) height = Math.max(height, b[4])
    if (!(height > 1 && height < 10000)) continue
    // Tall towers and wide courts need more projected area than a
    // single antenna. Four-pixel rows keep 2x2 quads in one RGBA record.
    const span = 2 * Math.max(d.halfX, d.halfZ)
    const edge = Math.min(376, Math.max(100, (span + 0.6 * height) / 2.48))
    const sky = Math.min(152, (span + 192) / 6.8)
    samples += edge * edge + sky * sky
    records += (Math.ceil((span + reach + 192) / cell) + 1) ** 2
    tiles.push({ district: d, index, frame: 0, edge, sky, height })
  }
  // Reserve one extra depth plane for the nearest airfield neighbourhood.
  // Keep the entire guide below WebGL 2's minimum 2048-row limit, even
  // for expanded editions. Complex road surveys take precedence.
  const texelLimit = bins * (2048 - bins) - roadTexels
  const spare = texelLimit - records - tiles.length * record
  const budget = Math.min(sampleBudget, Math.floor(spare * 0.8) * 8)
  if (budget < tiles.length * 128 || !tiles.length)
    return { texels: 0, write(_pixels: Float32Array, _at: number) {} }
  const shrink = Math.min(1, Math.sqrt(budget / Math.max(1, samples)))
  const side = (n: number) => Math.max(8, Math.floor((n * shrink) / 4) * 4)
  let texels = 0
  for (const tile of tiles) {
    tile.edge = side(tile.edge)
    tile.sky = side(tile.sky)
    tile.frame = texels
    texels += record + (tile.edge ** 2 + tile.sky ** 2) / 8
  }
  const start = texels
  texels += records
  const end = texels
  if (texels > texelLimit) return { texels: 0, write(_pixels: Float32Array, _at: number) {} }
  const need = Math.min(896, Math.max(...tiles.map((t) => t.edge * 4)))
  const detail = Math.floor(Math.min(need, Math.sqrt(Math.max(0, texelLimit - texels) * 8)) / 4) * 4
  texels += detail ** 2 / 8
  return {
    texels,
    write(pixels: Float32Array, at: number) {
      if (!Number.isInteger(at) || at < bins * bins || (at + texels) * 4 > pixels.length)
        throw new RangeError('Missing space for settlement lighting')
      sheets.set(districts, {
        pixels,
        tiles: tiles.map((tile) => ({ ...tile, frame: tile.frame + at })),
        start: start + at,
        end: end + at,
        detail,
      })
    },
  }
}

export type Direction = { x: number; y: number; z: number }

// A street intersection can receive several districts' shadows. Bin
// the extrusion of each parcel opposite the sun, including its shoulders.
// Outside the narrow receiving strip no depth samples are touched.
export function receivers(sheet: Atlas, sun: Direction) {
  const { pixels, tiles, start, end } = sheet
  const groups = new Map<number, number[]>()
  const bucket = (x: number) => Math.floor(x / cell + bins / 2)
  for (const { district: d, frame } of tiles) {
    const x = -sun.x * reach,
      z = -sun.z * reach
    const hx = d.halfX + 96,
      hz = d.halfZ + 96
    const a = Math.max(0, bucket(d.x - hx + Math.min(0, x)))
    const b = Math.min(bins - 1, bucket(d.x + hx + Math.max(0, x)))
    const c = Math.max(0, bucket(d.z - hz + Math.min(0, z)))
    const e = Math.min(bins - 1, bucket(d.z + hz + Math.max(0, z)))
    const width = Math.abs(x) * (hz + cell / 2) + Math.abs(z) * (hx + cell / 2)
    for (let j = c; j <= e; j++) {
      const dz = (j - bins / 2 + 0.5) * cell - d.z
      for (let i = a; i <= b; i++) {
        const dx = (i - bins / 2 + 0.5) * cell - d.x
        if (Math.abs(dx * z - dz * x) > width) continue
        const key = i + j * bins
        let list = groups.get(key)
        if (!list) groups.set(key, (list = []))
        list.push(frame)
      }
    }
  }
  for (let h = 2; h < 4 * bins * bins; h += 4) pixels[h] = pixels[h + 1] = 0
  let offset = start
  for (const [key, list] of groups) {
    pixels[key * 4 + 2] = offset
    pixels[key * 4 + 3] = list.length
    // Cache the chart anchor with the pointer. Only receivers inside the
    // light frustum need the full transform and the depth quads.
    for (const frame of list) {
      const from = frame * 4
      pixels.set([pixels[from], pixels[from + 1], pixels[from + 2], frame], 4 * offset++)
    }
  }
  if (offset > end) throw new RangeError('Settlement light list overflow')
  pixels.fill(0, offset * 4, end * 4)
}

// Two 12-bit nonnegative integers fit exactly in the significand of a
// 32-bit float, including on devices that canonicalise NaNs. A texture
// record holds two adjacent 2x2 quads, RGBA ordered NW, NE, SW, SE.
export function quads(pixels: Float32Array, at: number, size: number, data: Float32Array) {
  let k = at * 4
  for (let y = 0; y < size; y += 2) {
    for (let i = y * size; i < (y + 1) * size; i += 4) {
      for (let j = i; j <= i + size; j += size) {
        pixels[k++] = Math.round(data[j]) + Math.round(data[j + 2]) * 4096
        pixels[k++] = Math.round(data[j + 1]) + Math.round(data[j + 3]) * 4096
      }
    }
  }
}
