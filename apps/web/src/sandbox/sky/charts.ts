import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { grain, layers, side, span, stepOf, type Tile } from '../aloft/tiles.ts'

/** Destination for an orbital chart or tile. The worker supplies three words
 * per sample. The GPU consumes one word of colour and two words of half floats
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

/** Update one cell in the rolling chart. writeTexture snapshots the bytes
 * before returning, so successive tiles can share a pair of scratch arrays. */
export function tileWriter(colour: BaseTexture, relief: BaseTexture) {
  const parts = chartBuffer(side * side)
  return (queue: GPUQueue, level: number, cell: number, pixels: Uint8Array) => {
    parts.fill(pixels)
    const origin = { x: cell % span * side, y: Math.floor(cell / span) * side, z: level % layers }
    for (const [field, data] of [[colour, parts.colour], [relief, parts.relief]] as const) {
      const texture = field.getInternalTexture()?._hardwareTexture?.underlyingResource as GPUTexture | undefined
      if (!texture) throw Error('No GPU texture for ' + field.name)
      queue.writeTexture({ texture, origin }, data, { bytesPerRow: side * 4 * data.BYTES_PER_ELEMENT },
        { width: side, height: side, depthOrArrayLayers: 1 })
    }
  }
}

/** Leave cores for the flight, terrain and presentation during handover. */
export const chartWorkers = (cores: number) =>
  Math.max(1, Math.min(6, cores - (cores > 8 ? 4 : cores > 6 ? 3 : 2)))

/** Does the screen cone meet a planetary shell? The camera-relative
 * projection includes off-axis shifts and roll. Leave a rim around the
 * view for temporal jitter and the cloud filter. Directions have w = 0. */
export function shellVisible(m: ArrayLike<number>, x: number, y: number, z: number, radius: number) {
  // When the eye looks directly away, a large nearby sphere may
  // straddle every side plane but still lie entirely behind the eye.
  const front = m[3] * x + m[7] * y + m[11] * z
  if (front < 0 && front * front > radius * radius * (m[3] ** 2 + m[7] ** 2 + m[11] ** 2)) return false
  for (let i = 0; i < 2; i++) {
    for (let sign = -1; sign <= 1; sign += 2) {
      const a = 1.03 * m[3] + sign * m[i]
      const b = 1.03 * m[7] + sign * m[i + 4]
      const c = 1.03 * m[11] + sign * m[i + 8]
      const side = a * x + b * y + c * z
      if (side < 0 && side * side > radius * radius * (a * a + b * b + c * c)) return false
    }
  }
  return true
}

/** For an eye below every deck, can even the upper rim see only ground?
 * A ray rises by e*t + (1-e²)*t²/(2R). Keep its entire 240 km march
 * below the eye, as well as below the horizon used by high ice. All
 * lengths are in km. The cone is convex, so its four corners suffice. */
export function belowHorizon(fromScreen: ArrayLike<number>, height: number, radius: number) {
  const m = fromScreen
  if (!m[11]) return false // no perspective
  const dip = Math.max(Math.sqrt(2 * height / radius), 240 / (2 * radius)) + 0.001
  for (let v = -1; v <= 1; v += 2) {
    for (let u = -1; u <= 1; u += 2) {
      const x = 1.03 * (u * m[0] + v * m[4]) + m[12]
      const y = 1.03 * (u * m[1] + v * m[5]) + m[13]
      const z = 1.03 * (u * m[2] + v * m[6]) + m[14]
      const w = 1.03 * (u * m[3] + v * m[7]) + m[15]
      if (!(w > 0 && y < 0 && y * y > dip * dip * (x * x + y * y + z * z))) return false
    }
  }
  return true
}

/** A visible corner needs all four tiles around it. Keep the priority
 * order of the leading tile of each group and draw in its neighbours
 * toward the eye. Never ask for a tile absent from the original view. */
export function firstCorners<T extends Tile>(wanted: T[], at: readonly [number, number], count: number) {
  const front = new Set<T>()
  for (const tile of wanted) {
    if (front.size >= count) break
    if (front.has(tile)) continue
    const { level, x, y } = tile
    const width = side * stepOf(level)
    const east = x + Number((x + 0.5) * width < at[0])
    const south = y + Number((y + 0.5) * width < at[1])
    for (const q of wanted)
      if (q.level === level && (q.x === east || q.x === east - 1) && (q.y === south || q.y === south - 1))
        front.add(q)
  }
  return [...front, ...wanted.filter((q) => !front.has(q))]
}
