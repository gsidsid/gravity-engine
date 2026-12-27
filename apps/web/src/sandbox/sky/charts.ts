import { grain } from '../aloft/tiles.ts'

/** Destination for an orbital chart or tile. The worker supplies three words
 * per sample. WebGL consumes one word of colour and two words of half floats
 * separately. Split each strip directly into place as it arrives. */
export function chartBuffer(samples: number) {
  const rgba = new Uint32Array(samples)
  const slopes = new Uint32Array(2 * samples)
  return {
    colour: new Uint8Array(rgba.buffer),
    relief: new Uint16Array(slopes.buffer),
    fill(bytes: Uint8Array, offset = 0) {
      const n = bytes.length / grain
      const words = new Uint32Array(bytes.buffer, bytes.byteOffset, 3 * n)
      for (let i = 0; i < n; i++) {
        const to = i + offset
        rgba[to] = words[3 * i]
        slopes[2 * to] = words[3 * i + 1]
        slopes[2 * to + 1] = words[3 * i + 2]
      }
    },
  }
}

/** Leave cores for the flight, terrain and presentation during handover. */
export const chartWorkers = (cores: number) =>
  Math.max(1, Math.min(8, cores - (cores > 8 ? 4 : cores > 6 ? 3 : 2)))
