import { smooth, triangle, type grid, type LandData } from './field.ts'
import { cell } from './tile.ts'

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
    weights = new Float32Array(coords.length)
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
  }
  return { indices, weights }
}

// The detailed relief is the 8 m contact triangles plus small-scale rock
// and soil. Differencing their sum at 25 cm resolves the *diagonal* of
// every parent cell as a crease. Interpolate the surrounding tile's smooth
// slopes and differentiate just the extra relief. Leave heights untouched.
function reliefSlopes(
  east: Float64Array,
  south: Float64Array,
  heights: Float32Array,
  normal: Float32Array,
  around: (x: number, z: number) => number | undefined,
) {
  const n = east.length
  const west = Math.floor(east[0] / cell) - 1
  const north = Math.floor(south[0] / cell) - 1
  const size =
    Math.max(Math.floor(east[n - 1] / cell) - west, Math.floor(south[n - 1] / cell) - north) + 3
  // One ring for central differences around the 288 m landing patch.
  if (size > 40) return heights
  const field = new Float32Array(size * size * 3)
  for (let j = 0; j < size; j++) {
    const z = (north + j) * cell
    for (let i = 0; i < size; i++) {
      const x = (west + i) * cell
      let h = around(x, z)
      // A landing patch can arrive before the surrounding tiles. Estimate
      // their anchors from that same patch until the next window arrives.
      if (h === undefined) {
        const a = locate(east, x),
          b = locate(south, z)
        const u = (x - east[a]) / (east[a + 1] - east[a])
        const v = (z - south[b]) / (south[b + 1] - south[b])
        h = triangle(heights, n, a + n * b, u, v, 0, 1)
      }
      field[3 * (i + j * size)] = h
    }
  }
  for (let j = 1; j < size - 1; j++)
    for (let i = 1; i < size - 1; i++) {
      const k = 3 * (i + j * size)
      field[k + 1] = (field[k - 3] - field[k + 3]) / (2 * cell)
      field[k + 2] = (field[k - 3 * size] - field[k + 3 * size]) / (2 * cell)
    }
  const residual = new Float32Array(heights.length)
  for (let j = 0; j < n; j++) {
    const v = south[j] / cell - north,
      row = Math.floor(v)
    for (let i = 0; i < n; i++) {
      const u = east[i] / cell - west,
        col = Math.floor(u)
      const k = i + j * n,
        at = col + row * size,
        a = u - col,
        b = v - row
      residual[k] = heights[k] - triangle(field, size, at, a, b, 0, 3)
      normal[3 * k] = triangle(field, size, at, a, b, 1, 3)
      normal[3 * k + 2] = triangle(field, size, at, a, b, 2, 3)
    }
  }
  return residual
}

// Blend only the outer 18% of the patch radius. Values in the landing
// footprint stay exactly as supplied by the high-resolution contact model.
export function refine(
  data: LandData,
  base: ReturnType<typeof grid>,
  detail: LandDetail,
  /** Height of the mesh around the patch, where it is known. */
  around?: (x: number, z: number) => number | undefined,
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
    (soils && soils.length !== n * n * 8)
  )
    throw new RangeError('Invalid surface detail dimensions')
  const nested = n === 257 && east[1] - east[0] === 4 && east[129] - east[128] === 0.25
  const xs = samples(data.axis, east),
    zs = samples(data.south ?? data.axis, south)
  const position = new Float32Array(n * n * 3),
    normal = new Float32Array(n * n * 3)
  const uv = new Float32Array(n * n * 2),
    climate = new Float32Array(n * n * 4)
  const grass = new Float32Array(n * n * 4),
    mineral = new Float32Array(n * n * 4),
    earth = new Float32Array(n * n * 4),
    state = new Float32Array(n * n * 4)
  const indices = new Uint32Array(6 * (n - 1) * (n - 1))
  const heights = new Float32Array(n * n)
  let t = 0
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = i + j * n,
        x = xs.weights[i],
        z = zs.weights[j]
      const cell = xs.indices[i] + zs.indices[j] * width
      const amount = smooth(
        Math.min(
          (east[i] - east[0]) / (east[n - 1] - east[0]),
          (east[n - 1] - east[i]) / (east[n - 1] - east[0]),
          (south[j] - south[0]) / (south[n - 1] - south[0]),
          (south[n - 1] - south[j]) / (south[n - 1] - south[0]),
        ) / 0.09,
      )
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
        earth[k * 4 + c] = soils ? made + (soils[8 * k + c] / 255 - made) * amount : made
        state[k * 4 + c] = soils ? kept + (soils[8 * k + c + 4] / 255 - kept) * amount : kept
      }
      if (i + 1 < n && j + 1 < n) {
        indices[t++] = k
        indices[t++] = k + 1
        indices[t++] = k + n
        indices[t++] = k + n
        indices[t++] = k + 1
        indices[t++] = k + n + 1
      }
    }
  const relief = nested && around ? reliefSlopes(east, south, heights, normal, around) : heights
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i
      const left = Math.max(0, i - 1),
        right = Math.min(n - 1, i + 1),
        back = Math.max(0, j - 1),
        front = Math.min(n - 1, j + 1)
      const a =
        normal[3 * k] + (relief[j * n + left] - relief[j * n + right]) / (east[right] - east[left])
      const b =
        normal[3 * k + 2] +
        (relief[back * n + i] - relief[front * n + i]) / (south[front] - south[back])
      const s = 1 / Math.sqrt(1 + a * a + b * b)
      normal[3 * k] = a * s
      normal[3 * k + 1] = s
      normal[3 * k + 2] = b * s
    }
  return { normal, position, uv, climate, grass, mineral, earth, state, indices, heights, east, south, nested }
}
