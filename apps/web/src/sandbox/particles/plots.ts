import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { writeTexels } from '../light/upload.ts'

// RawTexture switches RGBA32F to nearest on devices without float32-filterable.
// The four-metre ground plots still need a continuous height under the dust.
export const plotDefines = (engine: AbstractEngine) =>
  engine.getCaps().textureFloatLinearFiltering ? [] : ['#define DUST_PLOT_FETCH']

/** The solver, cloud and swept ground share the same repeating site map. */
export const plotGLSL = (map: 'landMap' | 'toneMap' | 'land') => `
vec4 read_${map}(vec2 uv){
#ifdef DUST_PLOT_FETCH
  ivec2 size=textureSize(${map},0);
  vec2 at=fract(uv)*vec2(size)-.5,f=fract(at);
  ivec2 a=ivec2(floor(at)),b=a+1;
  // A footprint can cross either edge even when uv is inside [0,1).
  a=mix(a,size-1,lessThan(a,ivec2(0)));
  b=mix(b,ivec2(0),greaterThanEqual(b,size));
  return mix(mix(texelFetch(${map},a,0),texelFetch(${map},ivec2(b.x,a.y),0),f.x),
             mix(texelFetch(${map},ivec2(a.x,b.y),0),texelFetch(${map},b,0),f.x),f.y);
#else
  return textureLod(${map},uv,0.);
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
