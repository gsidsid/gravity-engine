import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { writeTexels } from '../light/upload.ts'

// RawTexture switches RGBA32F to nearest on devices without float32-filterable.
// The four-metre ground plots still need a continuous height under the dust.
export const plotDefines = (engine: AbstractEngine) =>
  engine.getCaps().textureFloatLinearFiltering ? [] : ['#define DUST_PLOT_FETCH']

/** RGBA32F plots wrap at the map seam. Native filtering is an optional
 * WebGPU feature, so implement that same footprint with four loads when
 * only nearest sampling is available. */
export const plotSampling = /* wgsl */ `
fn plotAt(plots: texture_2d<f32>, linear: sampler, uv: vec2f) -> vec4f {
#ifdef DUST_PLOT_FETCH
  let size = vec2i(textureDimensions(plots));
  let at = fract(uv)*vec2f(size)-.5;
  let f = fract(at);
  let lo = vec2i(floor(at));
  let a = select(lo,size-1,lo<vec2i(0));
  let b = select(lo+1,vec2i(0),lo+1>=size);
  let south = mix(textureLoad(plots,a,0),textureLoad(plots,vec2i(b.x,a.y),0),f.x);
  let north = mix(textureLoad(plots,vec2i(a.x,b.y),0),textureLoad(plots,b,0),f.x);
  return mix(south,north,f.y);
#else
  return textureSampleLevel(plots,linear,uv,0.);
#endif
}
`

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
