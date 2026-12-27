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
 * the most, for a lens that brings far things close, and the least that a slope
 * full of stones is drawn with. */
export const split = [2.5, 0.4] as const
/** The same for stones with triangles down to this width over distance. */
export const splitFor = (seen: number) => Math.min(split[0], Math.max(split[1], least / (side * seen)))
/** A stone sinks away when it looks smaller than this, width over distance.
 * The tile that leaves it out is never closer, so no stone ever pops. */
export const smallest = (split: number) => least / (side * split)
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
  clear: (x: number, z: number, width: number) => boolean = () => true,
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
  const copy = bytes.slice(at)
  const stones = new Float32Array(copy.buffer, 0, count * row),
    vertices = new Uint8Array(copy.buffer, count * row * 4, n * stride),
    all = new Uint32Array(copy.buffer, list - at, faces)
  const ranges = new Uint32Array(2 * count)
  const cast = view.getUint32(20, true)
  let kept = 0,
    casting = 0
  for (let k = 0; k < count; k++) {
    const s = k * row,
      first = stones[s + 18],
      size = stones[s + 19]
    if (!clear(origin[0] + stones[s], origin[2] + stones[s + 2], stones[s + 11])) continue
    all.copyWithin(kept, first, first + size)
    ranges.set([kept, size], 2 * k)
    kept += size
    if (first < cast) casting = kept
  }
  return {
    origin,
    low: view.getFloat32(12, true),
    high: view.getFloat32(16, true),
    stones,
    vertices,
    indices: all.slice(0, kept),
    ranges,
    casting,
  }
}

/** Keeps stones off every graded site and road. */
export const offSite = (data: Pick<LandData, 'theme' | 'seed'> & Partial<LandData>) =>
  data.port || data.town
    ? (x: number, z: number, width: number) => clearance(data as LandData, x, z) > width
    : undefined
