import { cell, quads, surveyLevel } from './tile.ts'

// The heights of every loaded ground tile, and which tile is drawn at each
// place, in one texture. Whatever grows or lies on the ground reads its height
// here, from the same triangle that is drawn there. A coarse tile far away can
// lie tens of metres from the true ground, and a plant must follow it.

const side = quads + 1
/** Tiles in one row of the texture, and rows of tiles. */
export const across = 32,
  // At 56 bytes per vertex the 160 MiB budget fits 668 complete grids.
  down = 21
export const slots = across * down
/** Cells of the finest level along one side of the whole ground. */
export const span = 2 << surveyLevel()
export const width = across * side
/** The rows below the tiles say which tile is drawn, one value per cell. */
export const below = down * side
export const height = below + span

export type Shown = { level: number; x: number; z: number; slot: number }

/** What the shader finds for each cell: nothing, or one more than the slot
 * with the level from bit 10 upwards. */
export function chart(tiles: Iterable<Shown>, out = new Float32Array(span * span), clear = true) {
  const span = Math.sqrt(out.length)
  if (clear) out.fill(0)
  for (const t of tiles) {
    if (t.slot < 0) continue
    const n = 2 ** t.level,
      x = t.x * n + span / 2,
      z = t.z * n + span / 2
    if (x >= span || x + n <= 0) continue
    for (let j = Math.max(0, z); j < Math.min(span, z + n); j++)
      out.fill(1 + t.slot + t.level * 1024, j * span + Math.max(0, x), j * span + Math.min(span, x + n))
  }
  return out
}

/** Gives each drawn tile a slot. One that was drawn before keeps its slot until
 * a new one needs it, and the slot free for longest goes first. */
export function slotting<T extends object>(count = slots) {
  const of = new Map<T, number>()
  const free = Array.from({ length: count }, (_, i) => count - 1 - i)
  return {
    of,
    /** Tiles that were given a slot now, whose heights must be written. */
    take(drawn: readonly T[]) {
      const wanted = new Set(drawn)
      // The map lists the least recently drawn first.
      const spare = [...of.keys()].filter((t) => !wanted.has(t))
      const fresh: T[] = []
      for (const t of drawn) {
        let slot = of.get(t)
        if (slot === undefined) {
          slot = free.pop()
          const old = slot === undefined ? spare.shift() : undefined
          if (old) {
            slot = of.get(old)
            of.delete(old)
          }
          if (slot === undefined) continue
          fresh.push(t)
        } else of.delete(t)
        of.set(t, slot)
      }
      return fresh
    },
    release(t: T) {
      const slot = of.get(t)
      if (slot === undefined) return
      of.delete(t)
      free.push(slot)
    },
  }
}

/** Where the heights of a slot start in the texture. */
export const corner = (slot: number): [number, number] => [
  (slot % across) * side,
  Math.floor(slot / across) * side,
]

export const footing = `
uniform highp sampler2D terrain;
float onTriangle(highp sampler2D heights,ivec2 a,vec2 f){
  float east=texelFetch(heights,a+ivec2(1,0),0).r,south=texelFetch(heights,a+ivec2(0,1),0).r;
  return f.x+f.y<=1.?texelFetch(heights,a,0).r*(1.-f.x-f.y)+east*f.x+south*f.y
    :texelFetch(heights,a+ivec2(1,1),0).r*(f.x+f.y-1.)+east*(1.-f.y)+south*(1.-f.x);
}
// Height of the ground tile drawn at a place, or the given one without tiles.
float drawnGround(vec2 at,float given){
  int span=textureSize(terrain,0).y-${below};
  if(span<=0)return given;
  ivec2 place=ivec2(floor(at/${(cell * quads).toFixed(1)}));
  ivec2 spot=place+span/2;
  if(min(spot.x,spot.y)<0||max(spot.x,spot.y)>=span)return given;
  int code=int(texelFetch(terrain,ivec2(spot.x,${below}+spot.y),0).r+.5)-1;
  if(code<0)return given;
  int level=code>>10,slot=code&1023;
  vec2 q=at/(${cell.toFixed(1)}*float(1<<level))-vec2((place>>level)*${quads});
  ivec2 a=clamp(ivec2(floor(q)),ivec2(0),ivec2(${quads - 1}));
  return onTriangle(terrain,ivec2(slot%${across},slot/${across})*${side}+a,q-vec2(a));
}
`
