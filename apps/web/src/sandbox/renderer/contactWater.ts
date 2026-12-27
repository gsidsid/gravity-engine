import { below, insetColumn, insetStride, slots } from '../land/footing.ts'
import { finest, quads, spacing, type TileKey } from '../land/tile.ts'

export type PoolTile = TileKey & { shape?: Uint8Array }
type Write = (values: Float32Array, x: number, z: number, width: number, height: number) => void

// The inset tables occupy the first 13 rows. Use a spare part of the
// existing height texture. No extra sampler, allocation or survey job.
export const header = below + Math.ceil(slots / insetStride)
const side = quads + 1
const width = spacing(finest) * quads
// A 256 m contact patch can straddle at most three 128 m tiles per axis.
const span = 3, count = span * span

/** The same depth byte as the underlying mountain mesh, from its current
 * 2, 4 or 8 m triangles. The contact grid itself is nonuniform. Resampling
 * at its vertices would still cut straight edges through winding shorelines. */
export function contactWater(write: Write) {
  const pages = new Float32Array(count)
  const depths = new Float32Array(side * side)
  const loaded: (Uint8Array | undefined)[] = new Array(count)
  const next: (PoolTile | undefined)[] = new Array(count)
  let shown: readonly PoolTile[] = []
  let west = NaN, north = NaN
  let dirty = true

  function draw() {
    if (!Number.isFinite(west)) return
    next.fill(undefined)
    for (const t of shown) {
      if (!t.shape || t.level < finest || t.level > 0) continue
      const size = 1 << (t.level - finest)
      const x = t.x * size - west, z = t.z * size - north
      if (x >= span || z >= span || x + size <= 0 || z + size <= 0) continue
      for (let j = Math.max(0, z); j < Math.min(z + size, span); j++)
        for (let i = Math.max(0, x); i < Math.min(x + size, span); i++) next[i + j * span] = t
    }
    for (let i = 0; i < count; i++) {
      const tile = next[i], shape = tile?.shape
      if (loaded[i] === shape) continue
      loaded[i] = shape
      let step = 0
      if (tile && shape) {
        let wet = false
        for (let k = 0; k < depths.length; k++) {
          const byte = shape[4 * k + 3]
          if (byte) wet = true
          depths[k] = byte * (2 / 255) - .5
        }
        if (wet) {
          step = spacing(tile.level)
          write(depths, insetColumn + i * side, header + 1, side, side)
        }
      }
      if (pages[i] !== step) { pages[i] = step; dirty = true }
    }
    if (dirty) write(pages, insetColumn, header, count, 1)
    dirty = false
  }

  return {
    place(x?: number, z?: number) {
      if (x === undefined || z === undefined) {
        west = north = NaN
        loaded.fill(undefined)
        pages.fill(0)
        dirty = true
        return
      }
      const a = Math.floor(x / width), b = Math.floor(z / width)
      if (west === a && north === b) return
      west = a
      north = b
      draw()
    },
    show(tiles: readonly PoolTile[]) {
      shown = tiles
      draw()
    },
    restore() {
      loaded.fill(undefined)
      pages.fill(0)
      dirty = true
      draw()
    },
  }
}

export const contactWaterGLSL = `
uniform highp sampler2D terrain;
uniform vec4 contactBounds;
float contactDepth(vec2 p){
  vec2 at=clamp(p,contactBounds.xy,contactBounds.zw-vec2(.03125));
  ivec2 q=ivec2(floor(at/${width}.)-floor(contactBounds.xy/${width}.));
  int slot=clamp(q.x+q.y*${span},0,${count-1});
  float step_=texelFetch(terrain,ivec2(${insetColumn}+slot,${header}),0).r;
  if(step_<=0.)return -.5;
  vec2 g=p/step_-floor(at/(step_*${quads}.))*${quads}.;
  ivec2 cell=clamp(ivec2(floor(g)),ivec2(0),ivec2(${quads-1}));
  vec2 f=clamp(g-vec2(cell),vec2(0.),vec2(1.));
  ivec2 a=ivec2(${insetColumn}+slot*${side},${header+1})+cell;
  float e=texelFetch(terrain,a+ivec2(1,0),0).r,s=texelFetch(terrain,a+ivec2(0,1),0).r;
  return f.x+f.y<=1.?texelFetch(terrain,a,0).r*(1.-f.x-f.y)+e*f.x+s*f.y
    :texelFetch(terrain,a+ivec2(1,1),0).r*(f.x+f.y-1.)+e*(1.-f.y)+s*(1.-f.x);
}
`
