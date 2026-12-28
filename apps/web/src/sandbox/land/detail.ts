import { soilBytes } from '../simulation/survey.ts'
import { smooth, triangle, type grid, type LandData } from './field.ts'
import { axisSpace, type contactWindow } from './contact.ts'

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

function samples(source: Float64Array, coords: Float64Array, space = axisSpace(coords.length)) {
  const { indices, weights, edges, uv } = space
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
    uv[i] = (k + weights[i] + .5) / source.length
    edges[i] = Math.min((x - coords[0]) / size, (last - x) / size)
  }
  return space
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

// Only for the fully weighted interior. On the rim, interpolation must
// still use the double-precision quotient before the final Float32 store.
const fractions = Float32Array.from({ length: 256 }, (_, i) => i / 255)
function unpackSoil(bytes: Uint8Array, i: number, dst: Float32Array, k: number) {
  dst[k] = fractions[bytes[i]]
  dst[k + 1] = fractions[bytes[i + 1]]
  dst[k + 2] = fractions[bytes[i + 2]]
  dst[k + 3] = fractions[bytes[i + 3]]
}

function unpackBiome(
  values: Float32Array, i: number, dst: Float32Array, k: number,
  field: Float32Array, width: number, cell: number, x: number, z: number,
) {
  const a = values[i], b = values[i + 1], c = values[i + 2], d = values[i + 3]
  if (!Number.isFinite(a + b + c + d)) throw new RangeError('Invalid near surface coverage')
  dst[k] = interior(a, field, width, cell, x, z, 0)
  dst[k + 1] = interior(b, field, width, cell, x, z, 1)
  dst[k + 2] = interior(c, field, width, cell, x, z, 2)
  dst[k + 3] = interior(d, field, width, cell, x, z, 3)
}

// About 9 in 10 samples of a moving contact patch are inside the rim.
// Work in whole spans here. The certificate for each *individual* field
// lets us skip both decoding it and writing it back, even in mixed terrain.
function fillSpan(
  out: ReturnType<typeof buffers>, base: ReturnType<typeof grid>, width: number,
  ledger: ReturnType<typeof contactWindow>, detail: LandDetail,
  biomes: Float32Array, soils: Uint8Array, j: number, start: number, end: number,
) {
  const { position, heights, uv, climate, grass, mineral, earth, state, burnt } = out
  const { east, south, vertices } = detail
  const { xs, zs, keep } = ledger
  const z = zs.weights[j], row = zs.indices[j] * width, v = zs.uv[j], north = south[j]
  for (let i = start, k = j * east.length + i; i < end; i++, k++) {
    const x = xs.weights[i], cell = xs.indices[i] + row, a = k * 4, b = k * 8, d = k * soilBytes
    const h = vertices[a], p = vertices[a + 1], q = vertices[a + 2], r = vertices[a + 3]
    if (!Number.isFinite(h + p + q + r)) throw new RangeError('Invalid surface detail height')
    heights[k] = h
    position[3 * k] = east[i]
    position[3 * k + 1] = h
    position[3 * k + 2] = north
    uv[2 * k] = xs.uv[i]
    uv[2 * k + 1] = v
    climate[a] = interior(p, base.climate, width, cell, x, z, 0)
    climate[a + 1] = interior(q, base.climate, width, cell, x, z, 1)
    climate[a + 2] = interior(r, base.climate, width, cell, x, z, 2)
    climate[a + 3] = triangle(base.climate, width, cell, x, z, 3)
    if (!keep.pasture) unpackBiome(biomes, b, grass, a, base.grass, width, cell, x, z)
    if (!keep.arid) unpackBiome(biomes, b + 4, mineral, a, base.mineral, width, cell, x, z)
    if (!keep.earth) unpackSoil(soils, d, earth, a)
    unpackSoil(soils, d + 4, state, a)
    if (!keep.burnt) unpackSoil(soils, d + 8, burnt, a)
  }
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
  /** On the height ledger the shader needs raw heights. CPU normals and
   * plant records still use the same blended surface. */
  ledger?: ReturnType<typeof contactWindow>,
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
  const xs = samples(data.axis, east, n === 257 ? ledger?.xs : undefined),
    zs = samples(data.south ?? data.axis, south, n === 257 ? ledger?.zs : undefined)
  const out = prior?.heights.length === n * n ? prior : buffers(n)
  const { position, normal, uv, climate, grass, mineral, earth, state, burnt, indices, heights } = out
  const fixed = ledger?.check(width, base, out, nested ? biomes : undefined, soils)
  // Derive the extent from each packet. Since both axes strictly increase,
  // these contiguous spans are entirely inside smooth(... / 0.09) == 1.
  let start = 0, end = 0
  if (nested && ledger && biomes && soils) {
    while (start < n && xs.edges[start] < 0.09) start++
    end = start
    while (end < n && xs.edges[end] >= 0.09) end++
  }
  for (let j = 0; j < n; j++) {
    const span = start < end && zs.edges[j] >= 0.09
    for (let i = 0; i < n; i++) {
      if (span && i === start && ledger && biomes && soils) {
        fillSpan(out, base, width, ledger, detail, biomes, soils, j, start, end)
        i = end - 1
        continue
      }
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
      position[3 * k + 1] = ledger ? h : heights[k]
      position[3 * k + 2] = south[j]
      uv[k * 2] = xs.uv[i]
      uv[k * 2 + 1] = zs.uv[j]
      // Inside the rim only woodland cover still needs the base grid.
      // Avoid up to 23 triangle samples for every interior vertex.
      if (amount === 1 && biomes && soils) {
        const a = 4 * k, b = 8 * k, d = soilBytes * k
        climate[a] = interior(vertices[a + 1], base.climate, width, cell, x, z, 0)
        climate[a + 1] = interior(vertices[a + 2], base.climate, width, cell, x, z, 1)
        climate[a + 2] = interior(vertices[a + 3], base.climate, width, cell, x, z, 2)
        climate[a + 3] = triangle(base.climate, width, cell, x, z, 3)
        if (fixed) {
          // All cover words, including finite biome values, were checked.
          // The annual temperature and cover in state can still vary.
          for (let c = 0; c < 4; c++) state[a + c] = soils[d + c + 4] / 255
          continue
        }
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
        if (fixed && soils) {
          const kept = triangle(base.state, width, cell, x, z, c)
          state[k * 4 + c] = kept + (soils[soilBytes * k + c + 4] / 255 - kept) * amount
          continue
        }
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
  }
  for (let j = 0; j < n; j++) {
    const back = Math.max(0, j - 1), front = Math.min(n - 1, j + 1)
    const depth = south[front] - south[back]
    for (let i = 0; i < n; i++) {
      const k = j * n + i
      const left = Math.max(0, i - 1),
        right = Math.min(n - 1, i + 1)
      const a =
        (heights[j * n + left] - heights[j * n + right]) /
        (east[right] - east[left])
      const b = (heights[back * n + i] - heights[front * n + i]) / depth
      const s = 1 / Math.sqrt(1 + a * a + b * b)
      normal[3 * k] = a * s
      normal[3 * k + 1] = s
      normal[3 * k + 2] = b * s
    }
  }
  const result = { normal, position, uv, climate, grass, mineral, earth, state, burnt, indices, heights, east, south, nested }
  ledger?.done(result)
  return result
}
