import { soilBytes } from '../simulation/survey.ts'
import { smooth, triangle, type grid, type LandData } from './field.ts'

export type LandDetail = {
  east: Float64Array
  south: Float64Array
  vertices: Float32Array
  biomes?: Float32Array
  soils?: Uint8Array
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

function samples(source: Float64Array, coords: Float64Array) {
  const indices = new Uint16Array(coords.length),
    weights = new Float32Array(coords.length),
    edges = new Float64Array(coords.length)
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
    indices[i] = k
    weights[i] = (x - source[k]) / (source[k + 1] - source[k])
    edges[i] = Math.min((x - coords[0]) / size, (last - x) / size)
  }
  return { indices, weights, edges }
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
    normal: new Float32Array(n * n * 3),
    uv: new Float32Array(n * n * 2),
    climate: new Float32Array(n * n * 4),
    grass: new Float32Array(n * n * 4),
    mineral: new Float32Array(n * n * 4),
    earth: new Float32Array(n * n * 4),
    state: new Float32Array(n * n * 4),
    burnt: new Float32Array(n * n * 4),
    heights: new Float32Array(n * n),
    indices,
  }
}

// Where the high-resolution weight reaches one, the old sum
// coarse + (value - coarse) rounds back to the input Float32. Very small
// fractions can lose bits to cancellation against the base (0–1 coverage,
// or temperature in kelvin). Keep the exact interpolation in that case.
function interior(
  value: number, field: Float32Array, width: number, cell: number,
  x: number, z: number, c: number,
) {
  if (value === 0) return 0
  if (Math.abs(value) >= 0.00001) return value
  const coarse = triangle(field, width, cell, x, z, c)
  return coarse + (value - coarse)
}

// Blend only the outer 18% of the patch radius. Values in the landing
// footprint stay exactly as supplied by the high-resolution contact model.
export function refine(
  data: LandData,
  base: ReturnType<typeof grid>,
  detail: LandDetail,
  /** Height of the mesh around the patch, where it is known. */
  around?: (x: number, z: number) => number | undefined,
  /** An exclusively owned contact mesh whose old samples are no longer needed. */
  prior?: ReturnType<typeof buffers>,
) {
  const { east, south, vertices, biomes, soils } = detail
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
  const xs = samples(data.axis, east),
    zs = samples(data.south ?? data.axis, south)
  const { position, normal, uv, climate, grass, mineral, earth, state, burnt, indices, heights } =
    prior?.heights.length === n * n ? prior : buffers(n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = i + j * n,
        x = xs.weights[i],
        z = zs.weights[j]
      const cell = xs.indices[i] + zs.indices[j] * width
      const amount = smooth(Math.min(xs.edges[i], zs.edges[j]) / 0.09)
      const h = vertices[k * 4]
      const low =
        amount === 1
          ? h
          : around
            ? (around(east[i], south[j]) ?? h)
            : triangle(data.vertices, width, cell, x, z, 0)
      if (!Number.isFinite(h + vertices[k * 4 + 1] + vertices[k * 4 + 2] + vertices[k * 4 + 3]))
        throw new RangeError('Invalid surface detail height')
      heights[k] = amount === 1 ? h : low + amount * (h - low)
      position[3 * k] = east[i]
      position[3 * k + 1] = heights[k]
      position[3 * k + 2] = south[j]
      uv[k * 2] = (xs.indices[i] + x + 0.5) / width
      uv[k * 2 + 1] = (zs.indices[j] + z + 0.5) / width
      // Inside the rim only woodland cover still needs the base grid.
      // Avoid up to 23 triangle samples for every interior vertex.
      if (amount === 1 && biomes && soils) {
        const a = 4 * k, b = 8 * k, d = soilBytes * k
        climate[a] = interior(vertices[a + 1], base.climate, width, cell, x, z, 0)
        climate[a + 1] = interior(vertices[a + 2], base.climate, width, cell, x, z, 1)
        climate[a + 2] = interior(vertices[a + 3], base.climate, width, cell, x, z, 2)
        climate[a + 3] = triangle(base.climate, width, cell, x, z, 3)
        for (let c = 0; c < 4; c++) {
          const g = biomes[b + c], m = biomes[b + c + 4]
          if (!Number.isFinite(g + m)) throw new RangeError('Invalid near surface coverage')
          grass[a + c] = interior(g, base.grass, width, cell, x, z, c)
          mineral[a + c] = interior(m, base.mineral, width, cell, x, z, c)
          earth[a + c] = soils[d + c] / 255
          state[a + c] = soils[d + c + 4] / 255
          burnt[a + c] = soils[d + c + 8] / 255
        }
        continue
      }
      for (let c = 0; c < 4; c++) {
        const coarse = triangle(base.climate, width, cell, x, z, c)
        climate[k * 4 + c] = c === 3 ? coarse : coarse + (vertices[k * 4 + c + 1] - coarse) * amount
        if (biomes && !Number.isFinite(biomes[8 * k + c] + biomes[8 * k + c + 4]))
          throw new RangeError('Invalid near surface coverage')
        const green = triangle(base.grass, width, cell, x, z, c)
        const hard = triangle(base.mineral, width, cell, x, z, c)
        grass[k * 4 + c] = biomes ? green + (biomes[8 * k + c] - green) * amount : green
        mineral[k * 4 + c] = biomes ? hard + (biomes[8 * k + c + 4] - hard) * amount : hard
        const made = triangle(base.earth, width, cell, x, z, c)
        const kept = triangle(base.state, width, cell, x, z, c)
        earth[k * 4 + c] = soils ? made + (soils[soilBytes * k + c] / 255 - made) * amount : made
        state[k * 4 + c] = soils ? kept + (soils[soilBytes * k + c + 4] / 255 - kept) * amount : kept
        const fired = triangle(base.burnt, width, cell, x, z, c)
        burnt[k * 4 + c] = soils ? fired + (soils[soilBytes * k + c + 8] / 255 - fired) * amount : fired
      }
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i
      const left = Math.max(0, i - 1),
        right = Math.min(n - 1, i + 1),
        back = Math.max(0, j - 1),
        front = Math.min(n - 1, j + 1)
      const a =
        (position[3 * (j * n + left) + 1] - position[3 * (j * n + right) + 1]) /
        (east[right] - east[left])
      const b =
        (position[3 * (back * n + i) + 1] - position[3 * (front * n + i) + 1]) /
        (south[front] - south[back])
      const s = 1 / Math.sqrt(1 + a * a + b * b)
      normal[3 * k] = a * s
      normal[3 * k + 1] = s
      normal[3 * k + 2] = b * s
    }
  return { normal, position, uv, climate, grass, mineral, earth, state, burnt, indices, heights, east, south, nested }
}
