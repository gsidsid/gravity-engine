import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { writeTexels } from '../light/upload.ts'

/** Resurveying a plot often gives the same height or tint. Compare the
 * actual float32 payload, including signed zeros, before marking the
 * upload span. The two dust maps change independently. */
export class Plots {
  readonly data: Float32Array
  private readonly bits: Uint32Array
  private first = Infinity
  private end = 0

  constructor(count: number) {
    this.data = new Float32Array(count * 4)
    this.bits = new Uint32Array(this.data.buffer)
  }

  set(k: number, a: number, b: number, c: number, d: number) {
    const { data, bits } = this, i = k * 4
    const x = bits[i], y = bits[i + 1], z = bits[i + 2], w = bits[i + 3]
    data[i] = a
    data[i + 1] = b
    data[i + 2] = c
    data[i + 3] = d
    if (x === bits[i] && y === bits[i + 1] && z === bits[i + 2] && w === bits[i + 3]) return
    this.first = Math.min(this.first, k)
    this.end = Math.max(this.end, k + 1)
  }

  flush(texture: RawTexture) {
    if (!this.end) return false
    writeTexels(texture, this.data, this.first, this.end - this.first)
    this.first = Infinity
    this.end = 0
    return true
  }
}
