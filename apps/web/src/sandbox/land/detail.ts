import { soilBytes } from '../simulation/survey.ts'
import type { ContactPacket } from './contactPacket.ts'
import { smooth, triangle, type LandData } from './field.ts'

export type LandDetail = {
  east: Float64Array
  south: Float64Array
  vertices: Float32Array
  biomes?: Float32Array
  soils?: Uint8Array
  prepared?: ContactPacket
}

export function locate(axis: Float64Array, x: number) {
  let a = 0,
    b = axis.length - 1
  while (b - a > 1) {
    const c = (a + b) >> 1
    if (axis[c] <= x) a = c
    else b = c
  }
  return a
}

function samples(source: Float64Array, coords: Float64Array, axis: Float32Array, offset: number, edges: Float64Array) {
  const last = coords[coords.length - 1], size = last - coords[0]
  for (let i = 0; i < coords.length; i++) {
    const x = coords[i]
    if (
      !Number.isFinite(x) ||
      (i > 0 && x <= coords[i - 1]) ||
      x < source[0] ||
      x > source[source.length - 1]
    )
      throw new RangeError('Near surface must increase within the base grid')
    const k = locate(source, x)
    const at = offset + 5 * i
    axis[at] = k
    axis[at+1] = (x - source[k]) / (source[k + 1] - source[k])
    axis[at+2] = (k + axis[at+1] + .5) / source.length
    axis[at+3] = coords[Math.min(coords.length - 1, i + 1)] - coords[Math.max(0, i - 1)]
    const edge = Math.min((x - coords[0]) / size, (last - x) / size)
    axis[at+4] = edges[i] = edge >= .09 ? 1 : smooth(edge / .09)
  }
}

function buffers(n: number) {
  const indices = new Uint32Array(6 * (n - 1) * (n - 1))
  let t = 0
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const k = j * n + i
      indices[t++] = k
      indices[t++] = k + 1
      indices[t++] = k + n
      indices[t++] = k + n
      indices[t++] = k + 1
      indices[t++] = k + n + 1
    }
  return {
    position: new Float32Array(n * n * 3),
    heights: new Float32Array(n * n),
    axis: new Float32Array(4 + n * 10),
    horizontal: new Float64Array(n), vertical: new Float64Array(n),
    indices,
  }
}

/** Elevation, contact and clipping are CPU consumers. Keep their exact
 * Float32 samples, including the Float64 rim interpolation. The material
 * kernel reads the original worker packet and these same axis records. */
export function refine(
  data: LandData, detail: LandDetail,
  around?: (x: number, z: number) => number | undefined,
  prior?: ReturnType<typeof buffers>, raw = false,
) {
  const { east, south, vertices, biomes, soils, prepared } = detail
  if (prepared) detail.prepared = undefined
  const n = east.length,
    width = data.axis.length
  if (
    n < 3 ||
    n > 513 ||
    south.length !== n ||
    vertices.length !== n * n * 4 ||
    (biomes && biomes.length !== n * n * 8) ||
    (soils && soils.length !== n * n * soilBytes)
  )
    throw new RangeError('Invalid surface detail dimensions')
  const nested = n === 257 && east[1] - east[0] === 4 && east[129] - east[128] === 0.25
  const out = prior?.heights.length === n * n ? prior : buffers(n)
  const { position, heights, axis, horizontal, vertical } = out
  axis[0] = n
  axis[1] = width
  axis[2] = biomes ? 1 : 0
  axis[3] = soils ? 1 : 0
  samples(data.axis, east, axis, 4, horizontal)
  samples(data.south ?? data.axis, south, axis, 4 + 5*n, vertical)
  for (let j = 0, k = 0; j < n; j++) {
    const z = 4 + 5*(n+j)
    for (let i = 0; i < n; i++, k++) {
      const x = 4 + 5*i, a = 4*k, b = 8*k
      const h = vertices[a]
      if (!Number.isFinite(h + vertices[a+1] + vertices[a+2] + vertices[a+3]))
        throw new RangeError('Invalid surface detail height')
      if (biomes && !Number.isFinite(biomes[b] + biomes[b+1] + biomes[b+2] + biomes[b+3] +
        biomes[b+4] + biomes[b+5] + biomes[b+6] + biomes[b+7]))
        throw new RangeError('Invalid near surface coverage')
      const amount = Math.min(horizontal[i], vertical[j])
      if (amount === 1) heights[k] = h
      else {
        const low = around ? (around(east[i], south[j]) ?? h)
          : triangle(data.vertices, width, axis[x]+axis[z]*width, axis[x+1], axis[z+1], 0)
        heights[k] = low + amount * (h - low)
      }
      position[3*k] = east[i]
      position[3*k+1] = raw ? h : heights[k]
      position[3*k+2] = south[j]
    }
  }
  // Only the fresh views transferred together can use this material.
  // Keep validation and all height sampling on the original survey.
  const material = prepared && prepared.east === east && prepared.south === south &&
    prepared.vertices === vertices && prepared.biomes === biomes && prepared.soils === soils ?
    prepared.material : undefined
  return { ...out, east, south, nested, detail, material }
}

export type ContactGrid = ReturnType<typeof refine>

/** Keep only grid storage across a gap in support. A packet and its axis
 * views retain the entire survey, and excavation owns different indices. */
export function spareDetail(detail: ContactGrid | undefined, indices: ArrayLike<number> | null) {
  if (!detail || detail.indices !== indices) return
  const { position, heights, axis, horizontal, vertical } = detail
  return { position, heights, axis, horizontal, vertical, indices: detail.indices }
}
