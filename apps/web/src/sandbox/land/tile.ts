import { clamp, woodland } from './field.ts'
import { soilBytes } from '../simulation/survey.ts'

export { woodland }

/** Quads along one side of a drawn tile, and metres between contact vertices. */
export const quads = 64
export const cell = 8
/** Levels -1 and -2 subsample the ship’s contact relief at 4 m and 2 m. */
export const finest = -2
export const spacing = (level: number) => 2 << (level - finest)
export const fraction = 2 ** finest
/** Four tiles of this level cover 65.536 km. */
export const top = 6
// The ports have a larger contact chart. Retain the same 8 m cells and
// grow only the two outer quadtree levels, never the occupied street.
export const surveyLevel = (port = false) => port ? 8 : top
export const surveyReach = (port = false) => port ? 131072 : 20480
const side = quads + 1
const ring = 4 * quads
/** How far a tile hangs down at its edges, in its own cells. */
export const skirt = 4.5
export const corners = side * side + ring

export type TileKey = { level: number; x: number; z: number }
/** Surface channels of one tile, ready for the graphics card. */
type TileFields = {
  /** Normal x, y, z and how far a vertex stands above its neighbours. */
  normal: Int8Array
  /** 127 on a spur or crater rim, -127 in the bed of a gully. One value per
   * vertex of the grid, for whatever is placed on the ground. */
  crest: Int8Array
  /** Per vertex: share of the range's full height, how much this is a cliff,
   * share of the ground under fallen rock, and one unused byte. */
  shape: Uint8Array
  /** Meadow, forest, riparian, steppe. */
  pasture: Uint8Array
  /** Scrub, desert, snow, stone. */
  arid: Uint8Array
  /** Moisture, bare rock, temperature from 200 to 327.5 K, tree cover. */
  climate: Uint8Array
  /** Rust red iron, paleness, grain from clay to gravel, depth of soil. */
  earth: Uint8Array
  /** Dried clay, glacier ice, blown sand, yearly mean from 200 to 327.5 K. */
  state: Uint8Array
  burnt: Uint8Array
  low: number
  high: number
}
/** Preview and older packets include the positions of the regular
 * lattice and its skirt. A worker need only send its surveyed heights. */
type FullTile = TileFields & { position: Float32Array; heights?: never; loss?: never }
type GridTile = TileFields & {
  position?: never
  heights: Float32Array
  loss: { two: number; four: number; eight: number }
}
export type TileData = FullTile | GridTile

// Max loss from dropping every other grid knot, including the diagonals.
// Both triangulations split each square from upper right to lower left.
// Their difference is linear per fine triangle, with extrema at its knots.
export function midpointLoss(h: Float32Array, step = 1) {
  const row = quads + 1
  let error = 0
  for (let j = 0; j <= quads; j += step) {
    const odd = j & step
    for (let i = odd ? 0 : step; i <= quads; i += odd ? step : 2 * step) {
      const k = j * row + i
      const d = step * (odd ? row - (i & step ? 1 : 0) : 1)
      error = Math.max(error, Math.abs(h[k] - .5 * (h[k - d] + h[k + d])))
    }
  }
  return error
}

/** Index order of the rim, once around, so that the skirt is one strip. */
function rim(k: number) {
  const e = Math.floor(k / quads),
    i = k % quads
  return e === 0 ? i : e === 1 ? i * side + quads : e === 2 ? side * side - 1 - i : (quads - i) * side
}

// One lattice for every regular tile in the scene. The Y component
// holds only the skirt offset in cells. All surveyed heights are read
// from the same texture that the vegetation and stones already use.
export function tileLattice() {
  const grid = new Float32Array(3 * corners)
  for (let i = 0; i < corners; i++) {
    const edge = i >= side * side
    const k = edge ? rim(i - side * side) : i
    grid[3 * i] = k % side
    grid[3 * i + 1] = edge ? -skirt : 0
    grid[3 * i + 2] = Math.floor(k / side)
  }
  return grid
}

/** The survey axes are irregular, but the tile lattice repeats the same
 * column and row coordinates. Search each axis just once per grid line.
 * Extra vertices introduced by excavation have individual coordinates. */
export function tileUV(
  position: Float32Array,
  [east, south]: readonly [(x: number) => number, (z: number) => number],
) {
  const uv = new Float32Array((position.length / 3) * 2)
  for (let i = 0; i < side; i++) uv[2 * i] = east(position[3 * i])
  for (let j = 0; j < side; j++) {
    const z = south(position[3 * j * side + 2])
    for (let i = 0; i < side; i++) {
      const k = 2 * (j * side + i)
      uv[k] = uv[2 * i]
      uv[k + 1] = z
    }
  }
  for (let k = 0; k < ring; k++) {
    const a = 2 * rim(k),
      b = 2 * (side * side + k)
    uv[b] = uv[a]
    uv[b + 1] = uv[a + 1]
  }
  for (let k = corners; 3 * k < position.length; k++) {
    uv[2 * k] = east(position[3 * k])
    uv[2 * k + 1] = south(position[3 * k + 2])
  }
  return uv
}

/** One list for every tile. Each quad is split like the contact mesh, from
 * its east corner to its south corner. */
export function tileIndices() {
  const out = new Uint16Array(6 * (quads * quads + ring))
  let t = 0
  for (let j = 0; j < quads; j++)
    for (let i = 0; i < quads; i++) {
      const k = j * side + i
      out.set([k, k + 1, k + side, k + side, k + 1, k + side + 1], t)
      t += 6
    }
  for (let k = 0; k < ring; k++) {
    const next = (k + 1) % ring,
      a = rim(k),
      b = rim(next),
      c = side * side + k,
      d = side * side + next
    out.set([a, c, b, b, c, d], t)
    t += 6
  }
  return out
}

/** How much of the next coarser tile a place shows, by its distance from the
 * eye. A tile is split once it is closer than `detail` of its own widths. So the
 * rim that it shares with a coarser one is never closer than that, and there both
 * have the same covers. */
export const detail = 1.9
export const morphGLSL = `
float coarser(float level,float away){
  // The signed close levels occupy codes 9 and 10. Keep 0..8 stable.
  if(level>8.5)level=8.-level;
  float ends=${(detail * quads * cell * 2).toFixed(1)}*exp2(level);
  return smoothstep(.87,1.,away/ends);
}`
/** The corners of tiles, and whether one of `others` that is coarser touches them, as
 * "level:x:z", counted in tiles of that level. While tiles load this happens far
 * closer than the distance at which they fade. */
export function besideCoarser(tiles: Iterable<TileKey>, others = tiles, limit = top) {
  const { at } = coverage(others, limit)
  const seen = new Map<string, boolean>()
  const level = (x: number, z: number) => at(x, z)?.level ?? finest
  for (const t of tiles) {
    const size = 2 ** t.level
    for (let k = 0; k < 4; k++) {
      const i = t.x + (k & 1), j = t.z + (k >> 1), name = `${t.level}:${i}:${j}`
      if (seen.has(name)) continue
      const x = i * size, z = j * size
      const coarse = Math.max(level(x, z), level(x - fraction, z),
        level(x, z - fraction), level(x - fraction, z - fraction))
      seen.set(name, coarse > t.level)
    }
  }
  return seen
}
/** Two-level address table in contact-tile coordinates. A city has 512²
 * possible cells, but only a few small areas have fine children. The large
 * tiles cover whole blocks, so no dense per-frame city grid is necessary.
 * During balancing a parent may replace its descendants, never the reverse. */
export function coverage<T extends TileKey>(tiles: Iterable<T>, limit: number) {
  const shift = Math.min(3, limit),
    block = 1 << shift,
    mask = block - 1,
    half = 1 << limit,
    width = (2 * half) >> shift
  const broad = new Array<T>(width * width)
  const small = new Array<(T | T[])[]>(width * width)
  const address = (x: number, z: number) => ((z + half) >> shift) * width + ((x + half) >> shift)
  function at(x: number, z: number): T | undefined {
    if (x < -half || x >= half || z < -half || z >= half) return
    const i = Math.floor(x), j = Math.floor(z)
    const k = address(i, j)
    const t = broad[k] ?? small[k]?.[(j & mask) * block + (i & mask)]
    return Array.isArray(t) ? t[(Math.floor(4 * z) & 3) * 4 + (Math.floor(4 * x) & 3)] : t
  }
  function draw(t: T) {
    const x = t.level < 0 ? t.x >> -t.level : t.x << t.level
    const z = t.level < 0 ? t.z >> -t.level : t.z << t.level
    const k = address(x, z)
    if (t.level >= shift) {
      const size = 1 << (t.level - shift)
      for (let j = k; j < k + size * width; j += width) broad.fill(t, j, j + size)
    } else {
      const row = (small[k] ??= new Array<T | T[]>(block * block))
      const start = (z & mask) * block + (x & mask)
      if (t.level < 0) {
        // Allocate 16 subcells only inside an 8 m family near the lens.
        const current = row[start]
        const fine = Array.isArray(current) ? current : (row[start] = new Array<T>(16))
        const size = 1 << (t.level - finest)
        const first = ((t.z * size) & 3) * 4 + ((t.x * size) & 3)
        for (let j = first; j < first + size * 4; j += 4) fine.fill(t, j, j + size)
      } else {
        const size = 1 << t.level
        for (let j = start; j < start + size * block; j += block) row.fill(t, j, j + size)
      }
    }
  }
  for (const t of tiles) draw(t)
  return { at, draw }
}
/** A tile can inherit material channels from just its immediate parent.
 * During loading, collapse a complete branch when it would otherwise meet
 * a tile two or more levels coarser. Keep the finer cover if the parent
 * has not arrived. On fast arrivals use the full two coarse cells of the
 * 16-knot stitched shoulder until the normal neighbours catch up.
 * Revisit neighbours when a collapse exposes a new edge.
 */
export function stepped<T extends TileKey>(
  tiles: T[],
  loaded: (level:number,x:number,z:number)=>T | undefined,
  limit = top,
  arriving = false,
  sprint = false,
): T[] {
  if (!tiles.length) return tiles
  const { at, draw } = coverage(tiles, limit)
  // Dyadic alignment means a coarser neighbour on a side also reaches
  // its first corner. Include the four diagonals explicitly.
  function steep(t: T) {
    const n = 2 ** t.level, x = t.x * n, z = t.z * n
    // At speed a missing outer sibling must not collapse all four
    // close tiles under the eye. One extra level fits inside the
    // existing stitched shoulder. Keep the ordinary survey unchanged.
    const threshold = t.level + (arriving ? 4 : sprint && t.level < 0 ? 3 : 2)
    return (
      (at(x - fraction, z - fraction)?.level ?? finest) >= threshold ||
      (at(x, z - fraction)?.level ?? finest) >= threshold ||
      (at(x + n, z - fraction)?.level ?? finest) >= threshold ||
      (at(x - fraction, z)?.level ?? finest) >= threshold ||
      (at(x + n, z)?.level ?? finest) >= threshold ||
      (at(x - fraction, z + n)?.level ?? finest) >= threshold ||
      (at(x, z + n)?.level ?? finest) >= threshold ||
      (at(x + n, z + n)?.level ?? finest) >= threshold
    )
  }
  let drawn: Set<T> | undefined, again = true
  while (again) {
    again = false
    for (const t of drawn ?? tiles) {
      if (t.level >= limit - 1 || at(t.x * 2 ** t.level, t.z * 2 ** t.level) !== t || !steep(t)) continue
      const parent = loaded(t.level + 1, t.x >> 1, t.z >> 1)
      if (!parent) continue
      drawn ??= new Set(tiles)
      for (const piece of drawn) {
        const d = parent.level - piece.level
        if (d > 0 && piece.x >> d === parent.x && piece.z >> d === parent.z) drawn.delete(piece)
      }
      drawn.add(parent)
      draw(parent)
      again = true
    }
  }
  return drawn ? [...drawn] : tiles
}

/** Keep just the measured heights. The GPU already has a regular
 * lattice. Estimate its three coarser errors here on the same worker. */
export function gridTile(bytes: Uint8Array, key: TileKey, woods: ReturnType<typeof woodland>): GridTile {
  const n = side * side
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.byteLength !== 12 + (24 + soilBytes) * n || view.getUint32(0, true) !== n)
    throw Error('Unsupported ground tile')
  const low = view.getFloat32(4, true),
    high = view.getFloat32(8, true)
  // One transferable, already laid out for one immutable GPU upload.
  // Keep independent typed views so signed slopes, cuts and morphs
  // use exactly the original representation.
  const span = 4 * corners, fields = new ArrayBuffer(8 * span)
  const heights = new Float32Array(n),
    normal = new Int8Array(fields, 0, span),
    crest = new Int8Array(n),
    climate = new Uint8Array(fields, span, span),
    pasture = new Uint8Array(fields, 2 * span, span),
    arid = new Uint8Array(fields, 3 * span, span),
    earth = new Uint8Array(fields, 4 * span, span),
    state = new Uint8Array(fields, 5 * span, span),
    burnt = new Uint8Array(fields, 7 * span, span)
  const step = spacing(key.level)
  const slopes = 12 + 4 * n,
    covers = slopes + 4 * n,
    airs = covers + 8 * n,
    soils = airs + 8 * n
  // Share of the range's height, scarp face, fallen rock at rest, depth of still
  // water from half a metre above it to a metre and a half below.
  const shape = new Uint8Array(fields, 6 * span, span)
  shape.set(bytes.subarray(airs + 4 * n, airs + 8 * n))
  // Five four-byte fields already arrive in GPU order. Move whole
  // words without interpreting them or allocating per-vertex closures.
  const packed = words(bytes), meadow = words(pasture), dry = words(arid)
  const soil = words(earth), water = words(state), fire = words(burnt)
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const k = j * side + i
      const x = (key.x * quads + i) * step,
        z = (key.z * quads + j) * step,
        h = view.getFloat32(12 + 4 * k, true)
      heights[k] = h
      const nx = view.getInt8(slopes + 4 * k),
        nz = view.getInt8(slopes + 4 * k + 1)
      const up = Math.sqrt(Math.max(0, 1 - (nx * nx + nz * nz) / 16129))
      normal[4 * k] = nx
      normal[4 * k + 1] = 127 * up
      normal[4 * k + 2] = nz
      normal[4 * k + 3] = view.getInt8(slopes + 4 * k + 2)
      crest[k] = view.getInt8(slopes + 4 * k + 3)
      const cover = covers + 8 * k, dirt = (soils + soilBytes * k) >> 2
      meadow[k] = packed[cover >> 2]
      dry[k] = packed[(cover >> 2) + 1]
      soil[k] = packed[dirt]
      water[k] = packed[dirt + 1]
      fire[k] = packed[dirt + 2]
      const wet = bytes[airs + 4 * k],
        rock = bytes[airs + 4 * k + 1]
      climate[4 * k] = wet
      climate[4 * k + 1] = rock
      climate[4 * k + 2] = bytes[airs + 4 * k + 2]
      const grove = clamp((0.186 * bytes[cover] + 1.23 * bytes[cover + 1] +
        0.72 * bytes[cover + 2] + 0.067 * bytes[cover + 4]) / 255)
      climate[4 * k + 3] = 255 * woods(x, z, h, up, wet / 255, rock / 255, grove)
    }
  const two = midpointLoss(heights), four = two + midpointLoss(heights, 2)
  const loss = { two, four, eight: four + midpointLoss(heights, 4) }
  return rimmed(step, { heights, loss, normal, crest, shape, pasture, arid, climate, earth, state, burnt, low, high })
}

/** A cut, explicit UV projection or a mesh without the shared lattice
 * still needs the exact XYZ columns, including the lowered skirt. */
export function tilePositions(key: TileKey, data: TileData) {
  if (data.position) return data.position
  const step = spacing(key.level), position = new Float32Array(3 * corners)
  for (let i = 0; i < corners; i++) {
    const edge = i >= side * side, k = edge ? rim(i - side * side) : i
    position[3 * i] = (key.x * quads + k % side) * step
    position[3 * i + 1] = data.heights[k] - (edge ? step * skirt : 0)
    position[3 * i + 2] = (key.z * quads + Math.floor(k / side)) * step
  }
  return position
}

/** Full geometry for tools reading the contact packet directly. */
export function decode(bytes: Uint8Array, key: TileKey, woods: ReturnType<typeof woodland>): FullTile {
  const data = gridTile(bytes, key, woods)
  const { heights, loss, ...channels } = data
  return { ...channels, position: tilePositions(key, data) }
}

/** Both the streamed and initial survey grids share the same skirt. */
export function rimmed<T extends TileData>(step: number, tile: T): T {
  const { position, normal, pasture, arid, climate, earth, state, burnt, shape } = tile
  // Where levels meet, an edge can stand above its neighbour's. On the most
  // broken land that is 2.7 cells for one level and 4 for two.
  const drop = step * skirt
  for (let k = 0; k < ring; k++) {
    const a = rim(k),
      b = side * side + k
    if (position) {
      position.copyWithin(3 * b, 3 * a, 3 * a + 3)
      position[3 * b + 1] -= drop
    }
    for (const channel of [normal, pasture, arid, climate, earth, state, burnt, shape])
      channel.copyWithin(4 * b, 4 * a, 4 * a + 4)
  }
  tile.low -= drop
  return tile
}

export type Covers = Pick<TileData, 'normal' | 'pasture' | 'arid' | 'climate' | 'state'>

function words(bytes: Uint8Array | Int8Array) {
  if (bytes.byteOffset % 4) bytes = Uint8Array.from(bytes)
  return new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength >> 2)
}
// Each sum fits in ten bits. Keep alternate channels a byte apart
// to round all four exactly, with no cross-byte carry. XOR shifts
// signed normals into 0..255 and back, including ties around zero.
function average(p: Uint32Array, a: number, b: number, c: number, d: number, bias: number) {
  const mask = 0x00ff00ff
  const A = p[a] ^ bias, B = p[b] ^ bias, C = p[c] ^ bias, D = p[d] ^ bias
  const lo = (A & mask) + (B & mask) + (C & mask) + (D & mask) + 0x20002
  const hi = ((A >>> 8) & mask) + ((B >>> 8) & mask) + ((C >>> 8) & mask) + ((D >>> 8) & mask) + 0x20002
  return ((lo >>> 2 & mask) | (hi >>> 2 & mask) << 8) ^ bias
}

// Along an edge the four samples repeat the same two endpoints.
// OR minus half the differing bits gives their mean rounded up.
// Each byte of the OR is at least that large, so no borrow crosses
// a lane. Bias signed normals exactly as in the four-way case.
function half(x: number, y: number, bias: number) {
  const a = x ^ bias, b = y ^ bias
  return ((a | b) - (((a ^ b) >>> 1) & 0x7f7f7f7f)) ^ bias
}
/** What the next coarser tile has at the vertices of this one: normal and crest,
 * eight covers, then its moisture, glacier ice and blown sand, and the level. Every
 * second vertex is one of that tile, the others lie between two or four. */
export function coarsened(key: TileKey, own: Covers, parent?: Covers) {
  // Roots, early arrivals and excavated tiles use their own attributes.
  // Excavation changes the vertex count, so use the actual channel length.
  const span = own.state.length
  const fields = parent ? new ArrayBuffer(4 * span) : undefined
  const farState = fields ? new Uint8Array(fields, 3 * span, span) : new Uint8Array(span)
  const code = key.level < 0 ? 8 - key.level : key.level
  if (!parent) {
    for (let k = 0; k < farState.length; k += 4) {
      farState[k] = own.climate[k]
      farState[k + 1] = own.state[k + 1]
      farState[k + 2] = own.state[k + 2]
      farState[k + 3] = code
    }
    return { farNormal: own.normal, farPasture: own.pasture, farArid: own.arid, farState }
  }
  const farNormal = new Int8Array(fields!, 0, span),
    farPasture = new Uint8Array(fields!, span, span),
    farArid = new Uint8Array(fields!, 2 * span, span)
  const normal = words(parent.normal), pasture = words(parent.pasture), arid = words(parent.arid)
  const slope = words(farNormal), meadow = words(farPasture), dry = words(farArid)
  const { climate, state } = parent
  const offset = ((key.x & 1) + (key.z & 1) * side) * quads / 2
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
    const q = j * side + i
    const a = offset + (i >> 1) + (j >> 1) * side,
      b = a + (i & 1), c = a + (j & 1) * side, d = c + (i & 1)
    const k = q * 4
    if (a === d) {
      slope[q] = normal[a]
      meadow[q] = pasture[a]
      dry[q] = arid[a]
      farState[k] = climate[4 * a]
      farState[k + 1] = state[4 * a + 1]
      farState[k + 2] = state[4 * a + 2]
      farState[k + 3] = code
      continue
    }
    if (a === b || a === c) {
      slope[q] = half(normal[a], normal[d], 0x80808080)
      meadow[q] = half(pasture[a], pasture[d], 0)
      dry[q] = half(arid[a], arid[d], 0)
      farState[k] = (climate[4*a] + climate[4*d] + 1) >> 1
      farState[k + 1] = (state[4*a + 1] + state[4*d + 1] + 1) >> 1
      farState[k + 2] = (state[4*a + 2] + state[4*d + 2] + 1) >> 1
      farState[k + 3] = code
      continue
    }
    slope[q] = average(normal, a, b, c, d, 0x80808080)
    meadow[q] = average(pasture, a, b, c, d, 0)
    dry[q] = average(arid, a, b, c, d, 0)
    farState[k] = (climate[4*a] + climate[4*b] + climate[4*c] + climate[4*d] + 2) >> 2
    for (let n = 1; n <= 2; n++)
      farState[k + n] = (state[4*a + n] + state[4*b + n] + state[4*c + n] + state[4*d + n] + 2) >> 2
    farState[k + 3] = code
  }
  // The skirt repeats the finished boundary, including its corners.
  const surface = words(farState)
  for (let q = side * side; q < corners; q++) {
    const i = rim(q - side * side)
    slope[q] = slope[i]
    meadow[q] = meadow[i]
    dry[q] = dry[i]
    surface[q] = surface[i]
  }
  return { farNormal, farPasture, farArid, farState }
}
