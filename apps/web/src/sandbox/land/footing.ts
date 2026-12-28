import { cell, finest, quads, spacing, surveyLevel } from './tile.ts'

// The heights of every loaded ground tile, and which tile is drawn at each
// place, in one texture. Whatever grows or lies on the ground reads its height
// here, from the same triangle that is drawn there. A coarse tile far away can
// lie tens of metres from the true ground, and a plant must follow it.

const side = quads + 1
/** Tiles in one row of the texture, and rows of tiles. */
export const across = 32,
  // At 48 bytes per vertex the 160 MiB budget fits 780 complete grids.
  down = 25
export const slots = across * down
/** Cells of the finest level along one side of the whole ground. */
export const span = 2 << surveyLevel()
export const width = across * side
/** The rows below the tiles say which tile is drawn, one value per cell. */
export const below = down * side
export const height = below + span
// Unused columns to the right of both chart sizes accommodate one 4x4
// table per detailed parent. Keep the large map at its old resolution.
export const insetWidth = 1024
export const insetColumn = width - insetWidth
export const insetStride = insetWidth / 16

// Both survey axes have the same non-linear spacing. A recentering only
// translates them. Put the inverse map in the unused columns between
// the largest port chart and the 4x4 inset tables, once per landscape.
// Survey knots are multiples of an 8 m cell. Linear interpolation is
// exact even for a new vertex cut through a foundation or a 2 m contact.
export const axisColumn = 2 << surveyLevel(true)
export const axisWidth = 512

export function surveyAxis(east: Float64Array, south = east) {
  const n = east.length
  if (n < 2 || n !== south.length || axisColumn + axisWidth > insetColumn) return
  const extent = (east[n-1] - east[0]) / cell
  if (!Number.isInteger(extent) || extent < 1 || extent >= axisWidth * span) return
  const rows = Math.ceil((extent + 1) / axisWidth)
  const values = new Float32Array(rows * axisWidth)
  for (let i = 1, a = 0; i < n; i++) {
    const b = (east[i] - east[0]) / cell
    if (!Number.isInteger(b) || b <= a || b > extent || south[i] - south[0] !== b * cell) return
    for (let k = a; k < b; k++) values[k] = (i - .5 + (k-a)/(b-a)) / n
    a = b
  }
  values[extent] = (n - .5) / n
  return { values, extent, x: east[0], z: south[0] }
}

export const surveyAddress = `
uniform vec3 surveyGrid;
float surveyValue(int i){
  return texelFetch(terrain,ivec2(${axisColumn}+(i&${axisWidth-1}),${below}+i/${axisWidth}),0).r;
}
float surveyCoordinate(float d){
  float a=clamp(d/${cell}.0,0.,surveyGrid.z);
  int i=int(a);
  float u=surveyValue(i);
  if(a==float(i))return u;
  return mix(u,surveyValue(i+1),fract(a));
}
`

export type Shown = { level: number; x: number; z: number; slot: number }

/** Negative labels in the coarse map point to a 4x4 table of 128 m
 * squares. Its labels are ordinary atlas slots measured from level -2. */
export function insets(span: number) {
  const parents = new Map<number, number>()
  const labels = new Float32Array(Math.ceil(slots / insetStride) * insetWidth)
  function add(t: Pick<Shown, 'level' | 'x' | 'z'>, slot: number) {
    const x = (t.x >> -t.level) + span / 2, z = (t.z >> -t.level) + span / 2
    const parent = x + z * span
    let table = parents.get(parent)
    if (table === undefined) {
      table = parents.size
      parents.set(parent, table)
      labels.fill(0, table * 16, table * 16 + 16)
    }
    const level = t.level - finest, size = 1 << level
    const first = 16 * table + ((t.x * size) & 3) + ((t.z * size) & 3) * 4
    for (let i = first; i < first + size * 4; i += 4)
      labels.fill(1 + slot + level * 1024, i, i + size)
  }
  return { add, parents, labels }
}

/** What the shader finds for each cell: nothing, or one more than the slot
 * with the level from bit 10 upwards. */
export function chart(tiles: Iterable<Shown>, out = new Float32Array(span * span), clear = true) {
  const span = Math.sqrt(out.length)
  if (clear) out.fill(0)
  for (const t of tiles) {
    if (t.slot < 0 || t.level < 0) continue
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

/** Height envelope of the live atlas under a 256 m contact patch. Use
 * the same signed labels, inset page and slot codes as drawnGround.
 * A source tile can be in the middle of a geomorph. Its current uploaded
 * heights matter here, not its original survey or its final target. */
export function contactAtlas(map: Float32Array, fine: ReturnType<typeof insets>) {
  type Source = { level: number; x: number; z: number; heights: Float32Array }
  const owners = new Array<Source | undefined>(slots)
  const lows = new Float32Array(slots), highs = new Float32Array(slots)
  const span = Math.sqrt(map.length), size = spacing(finest) * quads
  // A geomorph can rewrite an array in place. Invalidate on every upload,
  // regardless of its identity. Only scan a slot when a probe needs it.
  function update(slot: number, tile?: Source) {
    owners[slot] = tile
    lows[slot] = Infinity
  }
  function range(west: number, north: number) {
    const left = Math.floor(west / size), back = Math.floor(north / size)
    let low = Infinity, high = -Infinity
    // Include the right and front edges. Vertices exactly on a tile edge
    // use the page on its positive side, even if only one point hits it.
    for (let j = back; j <= back + 2; j++) for (let i = left; i <= left + 2; i++) {
      const x = (i >> 2) + span / 2, z = (j >> 2) + span / 2
      if (x < 0 || z < 0 || x >= span || z >= span) return
      const k = x + z * span
      let label = map[k], base = 0
      if (label < 0) {
        base = finest
        const page = -1 - label
        if (fine.parents.get(k) !== page) return
        label = fine.labels[16 * page + (i & 3) + 4 * (j & 3)]
      }
      if (!(label > 0) || !Number.isInteger(label)) return
      const slot = (label - 1) & 1023, level = ((label - 1) >> 10) + base
      const tile = owners[slot], shift = level - finest
      if (!tile || tile.level !== level || tile.x !== (i >> shift) || tile.z !== (j >> shift)) return
      if (lows[slot] === Infinity) {
        const h = tile.heights
        if (h.length < side * side) return
        let a = Infinity, b = -Infinity
        for (let n = 0; n < side * side; n++) {
          a = Math.min(a, h[n])
          b = Math.max(b, h[n])
        }
        if (!Number.isFinite(a + b)) return
        lows[slot] = a
        highs[slot] = b
      }
      low = Math.min(low, lows[slot])
      high = Math.max(high, highs[slot])
    }
    return { low, high }
  }
  return { update, range }
}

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
  int label=int(texelFetch(terrain,ivec2(spot.x,${below}+spot.y),0).r);
  float cell=${cell.toFixed(1)};
  if(label<0){
    int page=-1-label;
    place=ivec2(floor(at/${(spacing(finest) * quads).toFixed(1)}));
    int i=16*(page%${insetStride})+(place.x&3)+4*(place.y&3);
    label=int(texelFetch(terrain,ivec2(${insetColumn}+i,${below}+page/${insetStride}),0).r);
    cell=${spacing(finest).toFixed(1)};
  }
  if(label==0)return given;
  int code=label-1;
  int level=code>>10,slot=code&1023;
  vec2 q=at/(cell*float(1<<level))-vec2((place>>level)*${quads});
  ivec2 a=clamp(ivec2(floor(q)),ivec2(0),ivec2(${quads - 1}));
  return onTriangle(terrain,ivec2(slot%${across},slot/${across})*${side}+a,q-vec2(a));
}
`
