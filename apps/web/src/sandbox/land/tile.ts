import { clamp, woodland } from './field.ts'
import { soilBytes } from '../simulation/survey.ts'

export { woodland }

/** Quads along one side of a drawn tile, and metres between contact vertices. */
export const quads = 64
export const cell = 8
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
/** Vertex channels of one tile, ready for the graphics card. */
export type TileData = {
  /** Site metres, plain positions. The last ring hangs below the edge. */
  position: Float32Array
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

/** Index order of the rim, once around, so that the skirt is one strip. */
function rim(k: number) {
  const e = Math.floor(k / quads),
    i = k % quads
  return e === 0 ? i : e === 1 ? i * side + quads : e === 2 ? side * side - 1 - i : (quads - i) * side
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
  float ends=${(detail * quads * cell * 2).toFixed(1)}*exp2(level);
  return smoothstep(.87,1.,away/ends);
}`
/** The corners of tiles, and whether one of `others` that is coarser touches them, as
 * "level:x:z", counted in tiles of that level. While tiles load this happens far
 * closer than the distance at which they fade. */
export function besideCoarser(tiles: Iterable<TileKey>, others = tiles) {
  const drawn = new Set<string>(),
    seen = new Map<string, boolean>()
  let roof = 0
  for (const t of others) {
    drawn.add(`${t.level}:${t.x}:${t.z}`)
    roof = Math.max(roof, t.level)
  }
  for (const t of tiles)
    for (let k = 0; k < 4; k++) {
      const x = t.x + (k & 1),
        z = t.z + (k >> 1),
        name = `${t.level}:${x}:${z}`
      if (seen.has(name)) continue
      let coarse = false
      for (let q = 0; q < 4 && !coarse; q++)
        for (let up = 1; t.level + up <= roof && !coarse; up++)
          coarse = drawn.has(`${t.level + up}:${(x - (q & 1)) >> up}:${(z - (q >> 1)) >> up}`)
      seen.set(name, coarse)
    }
  return seen
}
/** Neighbours in view differ by one level at most, because a tile can only take on the
 * covers of the next coarser one. While ground loads, a fine tile can come beside one
 * that is two levels coarser. Then its parent is drawn for it, if `loaded` has that. */
export function stepped<T extends TileKey>(tiles: readonly T[], loaded: (level: number, x: number, z: number) => T | undefined) {
  const drawn = new Map<string, T>()
  let roof = 0
  for (const t of tiles) {
    drawn.set(`${t.level}:${t.x}:${t.z}`, t)
    roof = Math.max(roof, t.level)
  }
  const steep = (t: T) => {
    for (let k = 0; k < 9; k++)
      for (let up = 2; t.level + up <= roof; up++)
        if (drawn.has(`${t.level + up}:${(t.x + (k % 3) - 1) >> up}:${(t.z + Math.floor(k / 3) - 1) >> up}`)) return true
    return false
  }
  // The finest first: what takes their place can be too fine as well.
  for (let level = 0; level < roof - 1; level++)
    for (const t of [...drawn.values()]) {
      if (t.level !== level || !drawn.has(`${t.level}:${t.x}:${t.z}`) || !steep(t)) continue
      const up = loaded(level + 1, t.x >> 1, t.z >> 1)
      if (!up) continue
      for (const [name, n] of drawn) {
        const by = up.level - n.level
        if (by > 0 && n.x >> by === up.x && n.z >> by === up.z) drawn.delete(name)
      }
      drawn.set(`${up.level}:${up.x}:${up.z}`, up)
    }
  return [...drawn.values()]
}
/** Unpack the ground that the contact lattice sent for one tile. */
export function decode(bytes: Uint8Array, key: TileKey, woods: ReturnType<typeof woodland>): TileData {
  const n = side * side
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.byteLength !== 12 + (24 + soilBytes) * n || view.getUint32(0, true) !== n) throw Error('Unsupported ground tile')
  const low = view.getFloat32(4, true),
    high = view.getFloat32(8, true)
  const position = new Float32Array(3 * corners),
    normal = new Int8Array(4 * corners),
    crest = new Int8Array(n),
    pasture = new Uint8Array(4 * corners),
    arid = new Uint8Array(4 * corners),
    climate = new Uint8Array(4 * corners),
    earth = new Uint8Array(4 * corners),
    state = new Uint8Array(4 * corners),
    burnt = new Uint8Array(4 * corners)
  const step = cell * 2 ** key.level
  const slopes = 12 + 4 * n,
    covers = slopes + 4 * n,
    airs = covers + 8 * n,
    soils = airs + 8 * n
  // Share of the range's height, scarp face, fallen rock at rest, depth of still
  // water from half a metre above it to a metre and a half below.
  const shape = new Uint8Array(4 * corners)
  shape.set(bytes.subarray(airs + 4 * n, airs + 8 * n))
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const k = j * side + i
      const x = (key.x * quads + i) * step,
        z = (key.z * quads + j) * step,
        h = view.getFloat32(12 + 4 * k, true)
      position[3 * k] = x
      position[3 * k + 1] = h
      position[3 * k + 2] = z
      const nx = view.getInt8(slopes + 4 * k),
        nz = view.getInt8(slopes + 4 * k + 1)
      const up = Math.sqrt(Math.max(0, 1 - (nx * nx + nz * nz) / 16129))
      normal[4 * k] = nx
      normal[4 * k + 1] = 127 * up
      normal[4 * k + 2] = nz
      normal[4 * k + 3] = view.getInt8(slopes + 4 * k + 2)
      crest[k] = view.getInt8(slopes + 4 * k + 3)
      const c = (i: number) => bytes[covers + 8 * k + i]
      for (let i = 0; i < 4; i++) {
        pasture[4 * k + i] = c(i)
        arid[4 * k + i] = c(i + 4)
        earth[4 * k + i] = bytes[soils + soilBytes * k + i]
        state[4 * k + i] = bytes[soils + soilBytes * k + i + 4]
        burnt[4 * k + i] = bytes[soils + soilBytes * k + i + 8]
      }
      const wet = bytes[airs + 4 * k],
        rock = bytes[airs + 4 * k + 1]
      climate[4 * k] = wet
      climate[4 * k + 1] = rock
      climate[4 * k + 2] = bytes[airs + 4 * k + 2]
      const grove = clamp((0.186 * c(0) + 1.23 * c(1) + 0.72 * c(2) + 0.067 * c(4)) / 255)
      climate[4 * k + 3] = 255 * woods(x, z, h, up, wet / 255, rock / 255, grove)
    }
  // Where levels meet, an edge can stand above its neighbour's. On the most
  // broken land that is 2.7 cells for one level and 4 for two.
  const drop = step * skirt
  for (let k = 0; k < ring; k++) {
    const a = rim(k),
      b = n + k
    position.copyWithin(3 * b, 3 * a, 3 * a + 3)
    position[3 * b + 1] -= drop
    for (const channel of [normal, pasture, arid, climate, earth, state, burnt, shape]) channel.copyWithin(4 * b, 4 * a, 4 * a + 4)
  }
  return { position, normal, crest, shape, pasture, arid, climate, earth, state, burnt, low: low - drop, high }
}

export type Covers = Pick<TileData, 'normal' | 'pasture' | 'arid' | 'climate' | 'state'>
/** What the next coarser tile has at the vertices of this one: normal and crest,
 * eight covers, then its moisture, glacier ice and blown sand, and the level. Every
 * second vertex is one of that tile, the others lie between two or four. */
export function coarsened(key: TileKey, own: Covers, parent?: Covers) {
  const farNormal = new Int8Array(4 * corners),
    farPasture = new Uint8Array(4 * corners),
    farArid = new Uint8Array(4 * corners),
    farState = new Uint8Array(4 * corners)
  const east = (key.x & 1) * (quads / 2),
    south = (key.z & 1) * (quads / 2)
  const at = (j: number, i: number) => 4 * ((south + j) * side + east + i)
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const k = 4 * (j * side + i)
      const a = at(j >> 1, i >> 1),
        b = at(j >> 1, (i + 1) >> 1),
        c = at((j + 1) >> 1, i >> 1),
        d = at((j + 1) >> 1, (i + 1) >> 1)
      const far = (kind: keyof Covers, n: number) =>
        parent ? (parent[kind][a + n] + parent[kind][b + n] + parent[kind][c + n] + parent[kind][d + n] + 2) >> 2 : own[kind][k + n]
      for (let n = 0; n < 4; n++) {
        farNormal[k + n] = far('normal', n)
        farPasture[k + n] = far('pasture', n)
        farArid[k + n] = far('arid', n)
      }
      farState[k] = far('climate', 0)
      farState[k + 1] = far('state', 1)
      farState[k + 2] = far('state', 2)
      farState[k + 3] = key.level
    }
  for (let k = 0; k < ring; k++) {
    const a = 4 * rim(k),
      b = 4 * (side * side + k)
    for (const channel of [farNormal, farPasture, farArid, farState]) channel.copyWithin(b, a, a + 4)
  }
  return { farNormal, farPasture, farArid, farState }
}
