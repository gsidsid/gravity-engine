import { clearance, clamp, lattice, smooth, type LandData } from './field.ts'

/** Quads along one side of a drawn tile, and metres between contact vertices. */
export const quads = 64
export const cell = 8
/** Four tiles of this level cover 65.536 km. */
export const top = 6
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
  low: number
  high: number
}

/** The share of a place under trees. Clearings follow slow noise, slope,
 * height and the survey, and keep off every graded site. */
export function woodland(data: Pick<LandData, 'theme' | 'seed'> & Partial<LandData>) {
  const noise = lattice(data.seed)
  const site = data as LandData
  return (x: number, z: number, h: number, up: number, wet: number, rock: number, woods: number) => {
    const suitable = smooth((up - 0.7) / 0.18) * (1 - smooth((h - 1090) / 580))
    if (!suitable || !woods) return 0
    const warp = 184 * noise(x / 289, z / 390)
    const band =
      0.43 * noise((x + warp) / 682, (z - x * 0.33) / 273) +
      0.287 * noise((x + 0.55 * warp) / 191, z / 132) +
      0.144 * noise(x / 63, z / 92) +
      0.139 * noise(z / 27, x / 46)
    const water = data.theme === 'marsh' ? smooth((h - 119.71) / 1.86) : 1
    const share = suitable * water * woods * smooth((band + 0.159 * wet - 0.112 * rock - 0.57 + 0.205 * woods) / 0.204)
    if (!share) return 0
    return share * smooth(clearance(site, x, z) / (54 + 135 * noise(x / 184, z / 143)))
  }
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

/** Unpack the ground that the contact lattice sent for one tile. */
export function decode(bytes: Uint8Array, key: TileKey, woods: ReturnType<typeof woodland>): TileData {
  const n = side * side
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.byteLength !== 12 + 24 * n || view.getUint32(0, true) !== n) throw Error('Unsupported ground tile')
  const low = view.getFloat32(4, true),
    high = view.getFloat32(8, true)
  const position = new Float32Array(3 * corners),
    normal = new Int8Array(4 * corners),
    crest = new Int8Array(n),
    pasture = new Uint8Array(4 * corners),
    arid = new Uint8Array(4 * corners),
    climate = new Uint8Array(4 * corners)
  const step = cell * 2 ** key.level
  const slopes = 12 + 4 * n,
    covers = slopes + 4 * n,
    airs = covers + 8 * n
  // Share of the range's height, scarp face, fallen rock at rest, unused.
  const shape = bytes.slice(airs + 4 * n, airs + 8 * n)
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
    for (const channel of [normal, pasture, arid, climate]) channel.copyWithin(4 * b, 4 * a, 4 * a + 4)
  }
  return { position, normal, crest, shape, pasture, arid, climate, low: low - drop, high }
}
