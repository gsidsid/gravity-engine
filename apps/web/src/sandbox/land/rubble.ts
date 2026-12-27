import { clearance, type LandData } from './field.ts'

// Loose rock comes in square tiles, as triangles that Rust made from the same
// stones for every caller. apps/worker/src/planet/stones.rs holds the format.

/** Side of the finest tile in metres. */
export const side = 8
/** Tiles of this level are 512 m wide. */
export const top = 6
/** Width of the smallest stone in a tile of level 0. Each level doubles it. */
export const least = 0.12
/** A tile gives way to four finer ones closer than this many of its sides:
 * the most, and the least that a slope full of stones is drawn with. */
export const split = [1.8, 0.4] as const
// In crates/environment/src/planet/rubble.rs the largest width is 0.8
// times the first pitch. A 512 m tile excludes even that width, so the
// first useful requests are for its 256 m children.
export const largest = 9 * 0.8
export const coarsest = Math.min(top, Math.floor(Math.log2(largest / least)))
/** A stone sinks away when it looks smaller than this, width over distance.
 * The tile that leaves it out is never closer, so no stone ever pops. */
export const smallest = (split: number) => least / (side * split)
/** Keep an eight-pixel silhouette. Limit extremely narrow lenses, and
 * preserve the original one-tile coverage on small canvases. */
export const splitFor = (pixel: number) =>
  pixel > 0 ? Math.max(1, Math.min(split[0], smallest(1) / (8 * pixel))) : 1
/** Numbers per stone. */
export const row = 24
/** Bytes per vertex. */
export const stride = 16

export type RubbleKey = { level: number; x: number; z: number }
export type RubbleData = {
  /** East, up and south of the point that stones are measured from. */
  origin: [number, number, number]
  low: number
  high: number
  /** Per stone, in fours: centre and half the box; rotation; key, rock and
   * width; ground normal, ground height, step to the broad ground; snow and
   * moisture, and two that are free for the renderer; half sides of the box. */
  stones: Float32Array
  /** Place in the box (3 x i16), stone (u16), normal (3 x i8), side of the
   * box it is painted on (u8), colour and roughness (4 x u8). */
  vertices: Uint8Array
  indices: Uint32Array
  /** First index and number of indices of each stone. */
  ranges: Uint32Array
  /** The first of the indices belong to stones wide enough to cast a shade. */
  casting: number
}

/** Unpack a tile and leave out the stones that `clear` refuses. */
export function unpackRubble(
  bytes: Uint8Array,
  clear?: (x: number, z: number, width: number) => boolean,
): RubbleData {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const n = view.getUint32(0, true),
    faces = view.getUint32(4, true),
    count = view.getUint32(8, true)
  const at = 48,
    shape = at + count * row * 4,
    list = shape + n * stride
  if (bytes.byteLength !== list + faces * 4) throw Error('Unsupported stone tile')
  const origin: [number, number, number] = [0, 1, 2].map((i) =>
    view.getFloat64(24 + 8 * i, true),
  ) as never
  // ground_stones has already copied the packet out of WASM. Only a filter
  // compacts the indices, and a subview must not transfer any adjacent data.
  const packet = !clear && bytes.byteLength === bytes.buffer.byteLength ? bytes : new Uint8Array(bytes)
  const stones = new Float32Array(packet.buffer, at, count * row),
    vertices = new Uint8Array(packet.buffer, shape, n * stride),
    all = new Uint32Array(packet.buffer, list, faces)
  const ranges = new Uint32Array(2 * count)
  const cast = view.getUint32(20, true)
  let kept = 0,
    casting = 0
  for (let k = 0; k < count; k++) {
    const s = k * row,
      first = stones[s + 18],
      size = stones[s + 19]
    if (clear && !clear(origin[0] + stones[s], origin[2] + stones[s + 2], stones[s + 11])) continue
    if (kept !== first) all.copyWithin(kept, first, first + size)
    ranges[2 * k] = kept
    ranges[2 * k + 1] = size
    kept += size
    if (first < cast) casting = kept
  }
  return {
    origin,
    low: view.getFloat32(12, true),
    high: view.getFloat32(16, true),
    stones,
    vertices,
    // The worker transfers this allocation once for stones, vertices and
    // indices. The compacted tail is unused and need not be copied.
    indices: all.subarray(0, kept),
    ranges,
    casting,
  }
}

/** Keeps stones off every graded site and road. */
export const offSite = (data: Pick<LandData, 'theme' | 'seed'> & Partial<LandData>) =>
  data.port || data.town
    ? (x: number, z: number, width: number) => clearance(data as LandData, x, z) > width
    : undefined

/** The Rust packet is sorted by width. Omit whole invisible tails before
 * submitting vertices, including gaps where roads removed a stone. */
export function stonePrefix(data: RubbleData, width: number) {
  const { stones, ranges } = data
  let lo = 0,
    hi = stones.length / row
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (stones[row * mid + 11] < width) hi = mid
    else lo = mid + 1
  }
  for (let i = 2 * lo - 2; i >= 0; i -= 2) if (ranges[i + 1]) return ranges[i] + ranges[i + 1]
  return 0
}
