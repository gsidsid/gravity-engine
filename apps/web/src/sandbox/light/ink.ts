// Ground paint as exact shapes. A bitmap that covers a runway has two or three
// pixels for each metre, less than one across a lane line. Here every line,
// ring, bar and letter keeps its true outline instead, and the shader works out
// how much of a pixel it covers. Shapes are sorted into square cells, so a pixel
// only looks at the few that can reach it.

/** A bar around x, z along a (unit), half sizes h, leaning by lean. */
export type Bar = {
  x: number; z: number; ax: number; az: number; hx: number; hy: number; lean: number
  /** Optional edge table for a manufactured stencil. The box is its
   * spatial index only. Holes in the ink leave older paint visible. */
  outline?: Float32Array
  inverted?: boolean
}

export const pressurePrint = Symbol('pressurePrint')
export type Stencil = { x: number; y: number; width: number; height: number; outline: Float32Array }
export type Press = (stamps: Stencil[], fill: (c: CanvasRenderingContext2D) => void) => void
/** Part of a ring: middle direction a, radius, half its width, half its angle. */
export type Arc = { x: number; z: number; ax: number; az: number; r: number; w: number; half: number }
export type Shape = (Bar | Arc) & { rgb: number; alpha: number }
type Point = readonly [number, number]
export type Bounds = readonly [x: number, z: number, width: number, depth: number]

/** rgb of a shape that takes paint away again. */
export const bare = -1
/** Most shapes the shader looks at for one place. */
export const most = 31
const width = 1024

const isArc = (s: Bar | Arc): s is Arc => 'r' in s

/** Where a square of half size e around x, z lies: outside, across the edge of,
 * or wholly inside a shape. Never calls something outside that is not. */
export function meets(s: Bar | Arc, x: number, z: number, e: number): 0 | 1 | 2 {
  const dx = x - s.x,
    dz = z - s.z
  if (!isArc(s)) {
    const reach = e * (Math.abs(s.ax) + Math.abs(s.az)),
      u = Math.abs(dx * s.ax + dz * s.az),
      v = Math.abs(dz * s.ax - dx * s.az)
    const lean = Math.abs(s.lean) * s.hy
    if (u > s.hx + lean + reach || v > s.hy + reach) return 0
    return !s.lean && !s.outline && u + reach <= s.hx && v + reach <= s.hy ? 2 : 1
  }
  const near = Math.hypot(Math.max(0, Math.abs(dx) - e), Math.max(0, Math.abs(dz) - e)),
    far = Math.hypot(Math.abs(dx) + e, Math.abs(dz) + e)
  if (near > s.r + s.w || far < s.r - s.w) return 0
  const ring = near >= s.r - s.w && far <= s.r + s.w
  if (s.half >= Math.PI) return ring ? 2 : 1
  const d = Math.hypot(dx, dz),
    size = e * Math.SQRT2
  if (d <= size) return 1
  const off = Math.abs(Math.atan2(s.ax * dz - s.az * dx, s.ax * dx + s.az * dz)),
    spread = Math.asin(size / d)
  if (off - spread > s.half) return 0
  return ring && off + spread <= s.half ? 2 : 1
}

/** Shapes in the order they were painted, sorted into cells. */
export class Ink {
  readonly shapes: Shape[] = []
  private readonly lists: (number[] | undefined)[]
  readonly columns: number
  readonly rows: number
  readonly bounds: Bounds
  readonly cell: number
  /** A cell also lists what lies this close to it, for wide pixels. */
  readonly margin: number
  constructor(bounds: Bounds, cell = 4, margin = cell / 2) {
    this.bounds = bounds
    this.cell = cell
    this.margin = margin
    this.columns = Math.ceil(bounds[2] / cell)
    this.rows = Math.ceil(bounds[3] / cell)
    this.lists = new Array(this.columns * this.rows)
  }
  add(shape: Shape) {
    const { cell, margin, columns, rows, bounds } = this
    const r = isArc(shape) ? shape.r + shape.w : 0
    const [ex, ez] = isArc(shape)
      ? [r, r]
      : [
          (shape.hx + Math.abs(shape.lean) * shape.hy) * Math.abs(shape.ax) +
            shape.hy * Math.abs(shape.az),
          (shape.hx + Math.abs(shape.lean) * shape.hy) * Math.abs(shape.az) +
            shape.hy * Math.abs(shape.ax),
        ]
    const at = (v: number, from: number, n: number) =>
      Math.max(0, Math.min(n - 1, Math.floor((v - from) / cell)))
    const x0 = at(shape.x - ex - margin, bounds[0], columns),
      x1 = at(shape.x + ex + margin, bounds[0], columns)
    const z0 = at(shape.z - ez - margin, bounds[1], rows),
      z1 = at(shape.z + ez + margin, bounds[1], rows)
    let id = -1
    for (let j = z0; j <= z1; j++)
      for (let i = x0; i <= x1; i++) {
        const k = j * columns + i,
          list = this.lists[k]
        if (shape.rgb === bare && !list) continue
        const touch = meets(
          shape,
          bounds[0] + (i + 0.5) * cell,
          bounds[1] + (j + 0.5) * cell,
          cell / 2 + margin,
        )
        if (!touch) continue
        const hides = touch === 2 && shape.alpha >= 1
        if (hides && shape.rgb === bare) {
          this.lists[k] = undefined
          continue
        }
        if (id < 0) id = this.shapes.push(shape) - 1
        if (hides || !list) this.lists[k] = [id]
        else list.push(id)
      }
  }
  at(x: number, z: number): Shape[] {
    const i = Math.floor((x - this.bounds[0]) / this.cell),
      j = Math.floor((z - this.bounds[1]) / this.cell)
    if (i < 0 || j < 0 || i >= this.columns || j >= this.rows) return []
    return (this.lists[j * this.columns + i] ?? []).map((id) => this.shapes[id])
  }
  /** The most shapes any one cell holds. */
  get crowd() {
    return this.lists.reduce((n, list) => Math.max(n, list?.length ?? 0), 0)
  }
  /** Cells, their lists and the shapes in one table of four floats a texel. */
  pack() {
    const cells = Math.ceil(this.lists.length / 4),
      heads = new Float32Array(cells * 4),
      items: number[] = [],
      seen = new Map<string, number>()
    this.lists.forEach((list, k) => {
      if (!list?.length) return
      const kept = list.slice(-most),
        key = kept.join()
      let start = seen.get(key)
      if (start === undefined) {
        start = items.length / 4
        seen.set(key, start)
        items.push(...kept)
        while (items.length % 4) items.push(0)
      }
      heads[k] = start * 32 + kept.length
    })
    const listAt = cells,
      shapeAt = cells + items.length / 4
    // One compact edge table per unique letter, anywhere on the sheet.
    // Reuses the existing nearest-filtered float texture and shape header.
    const pointers = new Map<Float32Array, number>()
    let extent = shapeAt + this.shapes.length * 3
    for (const s of this.shapes) {
      if (isArc(s) || !s.outline || pointers.has(s.outline)) continue
      pointers.set(s.outline, extent)
      extent += s.outline.length / 4
    }
    const height = Math.max(1, Math.ceil(extent / width))
    const data = new Float32Array(width * height * 4)
    pointers.forEach((at, table) => data.set(table, at * 4))
    data.set(heads)
    data.set(items, listAt * 4)
    this.shapes.forEach((s, i) => {
      const o = (shapeAt + i * 3) * 4,
        arc = isArc(s)
      const kind = arc ? 1 : s.outline ? 3 : s.lean ? 2 : 0
      data.set(
        [
          s.x,
          s.z,
          s.ax,
          s.az,
          arc ? s.r : s.hx,
          arc ? s.w : s.hy,
          s.rgb,
          kind + 4 * Math.round(s.alpha * 255),
        ],
        o,
      )
      data[o + 8] = arc ? s.half : s.outline ? pointers.get(s.outline)! * (s.inverted ? -1 : 1) : s.lean
    })
    return { data, width, height, listAt, shapeAt }
  }
}

const unit = (x: number, z: number): Point => {
  const l = Math.hypot(x, z) || 1
  return [x / l, z / l]
}
export function bar([x, z]: Point, [u, v]: Point, w: number, from = 0, to = from): Bar {
  const [ax, az] = unit(u - x, v - z),
    l = Math.hypot(u - x, v - z)
  const s = (to - from) / 2
  return {
    x: (x + u) / 2 + ax * s,
    z: (z + v) / 2 + az * s,
    ax,
    az,
    hx: (l + from + to) / 2,
    hy: w / 2,
    lean: 0,
  }
}
export function ring([x, z]: Point, r: number, w: number, a = 0, b = 2 * Math.PI): Arc {
  const half = Math.min(Math.PI, Math.abs(b - a) / 2),
    mid = (a + b) / 2
  return { x, z, ax: Math.cos(mid), az: Math.sin(mid), r, w: w / 2, half }
}

// A stencil face built from bars and quarter rings. Lines run on a grid of 0 to
// 1, y upward. A third number rounds that corner.
type Stroke = readonly (readonly [number, number, 1?])[]
const O: Stroke = [
  [0.5, 1],
  [1, 1, 1],
  [1, 0, 1],
  [0, 0, 1],
  [0, 1, 1],
  [0.5, 1],
]
const face: Record<string, readonly [size: number, ...Stroke[]]> = {
  '0': [0.62, O],
  '1': [
    0.34,
    [
      [1, 0],
      [1, 1],
    ],
    [
      [0, 0.74],
      [1, 1],
    ],
  ],
  '2': [
    0.6,
    [
      [0, 0.72],
      [0, 1, 1],
      [1, 1, 1],
      [1, 0.52, 1],
      [0, 0.46, 1],
      [0, 0],
      [1, 0],
    ],
  ],
  '3': [
    0.6,
    [
      [0, 1],
      [1, 1, 1],
      [1, 0, 1],
      [0, 0],
    ],
    [
      [0.25, 0.52],
      [1, 0.52],
    ],
  ],
  '4': [
    0.66,
    [
      [0.72, 0],
      [0.72, 1],
    ],
    [
      [0.72, 1],
      [0, 0.3],
    ],
    [
      [0, 0.3],
      [1, 0.3],
    ],
  ],
  '5': [
    0.6,
    [
      [1, 1],
      [0, 1],
      [0, 0.56],
      [1, 0.56, 1],
      [1, 0, 1],
      [0, 0, 1],
      [0, 0.2],
    ],
  ],
  '6': [
    0.62,
    [
      [1, 0.8],
      [1, 1, 1],
      [0, 1, 1],
      [0, 0, 1],
      [1, 0, 1],
      [1, 0.56, 1],
      [0, 0.56],
    ],
  ],
  '7': [
    0.58,
    [
      [0, 1],
      [1, 1],
    ],
    [
      [1, 1],
      [0.3, 0],
    ],
  ],
  '8': [
    0.62,
    O,
    [
      [0, 0.52],
      [1, 0.52],
    ],
  ],
  '9': [
    0.62,
    [
      [0, 0.2],
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
      [0, 0.44, 1],
      [1, 0.44],
    ],
  ],
  A: [
    0.66,
    [
      [0, 0],
      [0.5, 1],
    ],
    [
      [1, 0],
      [0.5, 1],
    ],
    [
      [0.22, 0.27],
      [0.78, 0.27],
    ],
  ],
  B: [
    0.62,
    [
      [0, 0],
      [0, 1],
      [0.92, 1, 1],
      [0.92, 0.53, 1],
      [0, 0.53],
    ],
    [
      [0.5, 0.53],
      [1, 0.53, 1],
      [1, 0, 1],
      [0, 0],
    ],
  ],
  C: [
    0.62,
    [
      [1, 0.74],
      [1, 1, 1],
      [0, 1, 1],
      [0, 0, 1],
      [1, 0, 1],
      [1, 0.26],
    ],
  ],
  D: [
    0.63,
    [
      [0, 0.5],
      [0, 1],
      [1, 1, 1],
      [1, 0, 1],
      [0, 0],
      [0, 0.5],
    ],
  ],
  E: [
    0.55,
    [
      [1, 1],
      [0, 1],
      [0, 0],
      [1, 0],
    ],
    [
      [0, 0.52],
      [0.85, 0.52],
    ],
  ],
  F: [
    0.53,
    [
      [1, 1],
      [0, 1],
      [0, 0],
    ],
    [
      [0, 0.5],
      [0.85, 0.5],
    ],
  ],
  G: [
    0.64,
    [
      [1, 0.76],
      [1, 1, 1],
      [0, 1, 1],
      [0, 0, 1],
      [1, 0, 1],
      [1, 0.48],
      [0.55, 0.48],
    ],
  ],
  H: [
    0.63,
    [
      [0, 0],
      [0, 1],
    ],
    [
      [1, 0],
      [1, 1],
    ],
    [
      [0, 0.52],
      [1, 0.52],
    ],
  ],
  I: [
    0.01,
    [
      [0, 0],
      [0, 1],
    ],
  ],
  J: [
    0.5,
    [
      [1, 1],
      [1, 0, 1],
      [0, 0, 1],
      [0, 0.26],
    ],
  ],
  K: [
    0.62,
    [
      [0, 0],
      [0, 1],
    ],
    [
      [0.05, 0.42],
      [0.95, 1],
    ],
    [
      [0.4, 0.62],
      [1, 0],
    ],
  ],
  L: [
    0.52,
    [
      [0, 1],
      [0, 0],
      [1, 0],
    ],
  ],
  M: [
    0.78,
    [
      [0, 0],
      [0, 1],
    ],
    [
      [1, 0],
      [1, 1],
    ],
    [
      [0, 1],
      [0.5, 0.3],
    ],
    [
      [1, 1],
      [0.5, 0.3],
    ],
  ],
  N: [
    0.64,
    [
      [0, 0],
      [0, 1],
    ],
    [
      [1, 0],
      [1, 1],
    ],
    [
      [0, 1],
      [1, 0],
    ],
  ],
  O: [0.64, O],
  P: [
    0.6,
    [
      [0, 0],
      [0, 1],
      [1, 1, 1],
      [1, 0.45, 1],
      [0, 0.45],
    ],
  ],
  Q: [
    0.64,
    O,
    [
      [0.6, 0.3],
      [1, 0],
    ],
  ],
  R: [
    0.62,
    [
      [0, 0],
      [0, 1],
      [1, 1, 1],
      [1, 0.47, 1],
      [0, 0.47],
    ],
    [
      [0.55, 0.47],
      [1, 0],
    ],
  ],
  S: [
    0.6,
    [
      [1, 0.78],
      [1, 1, 1],
      [0, 1, 1],
      [0, 0.52, 1],
      [1, 0.52, 1],
      [1, 0, 1],
      [0, 0, 1],
      [0, 0.22],
    ],
  ],
  T: [
    0.6,
    [
      [0, 1],
      [1, 1],
    ],
    [
      [0.5, 1],
      [0.5, 0],
    ],
  ],
  U: [
    0.63,
    [
      [0, 1],
      [0, 0, 1],
      [1, 0, 1],
      [1, 1],
    ],
  ],
  V: [
    0.64,
    [
      [0, 1],
      [0.5, 0],
    ],
    [
      [1, 1],
      [0.5, 0],
    ],
  ],
  W: [
    0.9,
    [
      [0, 1],
      [0.25, 0],
    ],
    [
      [0.5, 0.9],
      [0.25, 0],
    ],
    [
      [0.5, 0.9],
      [0.75, 0],
    ],
    [
      [1, 1],
      [0.75, 0],
    ],
  ],
  X: [
    0.64,
    [
      [0, 1],
      [1, 0],
    ],
    [
      [1, 1],
      [0, 0],
    ],
  ],
  Y: [
    0.62,
    [
      [0, 1],
      [0.5, 0.45],
    ],
    [
      [1, 1],
      [0.5, 0.45],
    ],
    [
      [0.5, 0.45],
      [0.5, 0],
    ],
  ],
  Z: [
    0.58,
    [
      [0, 1],
      [1, 1],
    ],
    [
      [1, 1],
      [0, 0],
    ],
    [
      [0, 0],
      [1, 0],
    ],
  ],
  '/': [
    0.4,
    [
      [0, 0],
      [1, 1],
    ],
  ],
  '.': [
    0.05,
    [
      [0, 0],
      [0, 0.05],
    ],
  ],
  '•': [
    0.05,
    [
      [0, 0.42],
      [0, 0.58],
    ],
  ],
  '₂': [
    0.34,
    [
      [0, 0.42],
      [1, 0.42],
      [1, 0.21],
      [0, 0.21],
      [0, 0],
      [1, 0],
    ],
  ],
  '-': [
    0.35,
    [
      [0, 0.5],
      [1, 0.5],
    ],
  ],
}

/** Letters that fill a box: its middle, and half its width and height as
 * vectors, the second one toward the tops of the letters. */
export function letters(text: string, [cx, cz]: Point, right: Point, up: Point): (Bar | Arc)[] {
  const W = 2 * Math.hypot(...right),
    H = 2 * Math.hypot(...up)
  const signs = [...text.toUpperCase().replaceAll('–', '-')].map((c) => face[c] ?? [0.12]),
    gap = 0.13
  const heavy = 0.19
  let natural = -gap
  for (const [size] of signs) natural += size + heavy * 0.9 + gap
  const fit = W / (natural * H),
    t = H * heavy * Math.min(1.1, Math.max(0.55, fit))
  const r = unit(...right),
    u = unit(...up)
  const out: (Bar | Arc)[] = []
  let x = -W / 2
  for (const [size, ...strokes] of signs) {
    const full = (size + heavy * 0.9) * H * fit,
      wide = Math.max(0, full - t),
      tall = H - t
    const place = (a: number, b: number): Point => {
      const e = x + t / 2 + a * wide,
        f = b * tall - tall / 2
      return [cx + r[0] * e + u[0] * f, cz + r[1] * e + u[1] * f]
    }
    const turn = Math.min(0.46 * wide, 0.24 * tall)
    for (const stroke of strokes) {
      const n = stroke.length
      const closed = n > 2 && stroke[0][0] === stroke[n - 1][0] && stroke[0][1] === stroke[n - 1][1]
      for (let i = 1; i < n; i++) {
        const a = stroke[i - 1],
          b = stroke[i]
        const p = place(a[0], a[1]),
          q = place(b[0], b[1])
        const across = Math.abs(b[0] - a[0]) * wide,
          rise = (b[1] - a[1]) * tall
        if (across > 1e-6 && Math.abs(rise) > 0.12 * across) {
          // Slanted strokes are cut level at both ends.
          const edge = (v: number) => (v === 0 || v === 1 ? t / 2 : 0)
          const top = Math.max(a[1], b[1]),
            low = Math.min(a[1], b[1])
          const lift = (edge(top) - edge(low)) / 2,
            slope = ((b[0] - a[0]) * wide) / rise
          const mx = (p[0] + q[0]) / 2 + (u[0] + r[0] * slope) * lift,
            mz = (p[1] + q[1]) / 2 + (u[1] + r[1] * slope) * lift
          // Bars lean against the axis a quarter turn on from their own.
          const side = Math.sign(r[0] * u[1] - r[1] * u[0]) || 1
          out.push({
            x: mx,
            z: mz,
            ax: r[0],
            az: r[1],
            hx: (t / 2) * Math.hypot(1, slope),
            hy: Math.abs(rise) / 2 + (edge(top) + edge(low)) / 2,
            lean: slope * side,
          })
          continue
        }
        const end = (k: number, other: number) => {
          if (stroke[k][2]) return -turn
          const free = !closed && (k === 0 || k === n - 1)
          if (!free) return closed && (k === 0 || k === n - 1) ? 0 : t / 2
          const [ex, ey] = stroke[k],
            level = Math.abs(rise) < 1e-6
          void other
          return level ? (ex === 0 || ex === 1 ? t / 2 : 0) : ey === 0 || ey === 1 ? t / 2 : 0
        }
        const from = end(i - 1, i),
          to = end(i, i - 1)
        if (Math.hypot(q[0] - p[0], q[1] - p[1]) + from + to > 1e-4) out.push(bar(p, q, t, from, to))
        if (b[2] && i + 1 < n) {
          const c = place(stroke[i + 1][0], stroke[i + 1][1])
          const back = unit(p[0] - q[0], p[1] - q[1]),
            on = unit(c[0] - q[0], c[1] - q[1])
          const middle: Point = [q[0] + (back[0] + on[0]) * turn, q[1] + (back[1] + on[1]) * turn]
          const [ax, az] = unit(q[0] - middle[0], q[1] - middle[1])
          out.push({ x: middle[0], z: middle[1], ax, az, r: turn, w: t / 2, half: Math.PI / 4 })
        }
      }
    }
    x += full + gap * H * fit
  }
  return out
}

export const inkGLSL = String.raw`
vec4 inkTexel(int i){return texelFetch(inkMap,ivec2(i%1024,i/1024),0);}
// Share of a pixel w wide, x from the middle of a stripe 2h wide, that it covers.
float inkBox(float x,float h,float w){
  w=max(w,1e-4);return clamp((clamp(x+.5*w,-h,h)-clamp(x-.5*w,-h,h))/w,0.,1.);
}
float inkHash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float inkNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(inkHash(i),inkHash(i+vec2(1.,0.)),f.x),mix(inkHash(i+vec2(0.,1.)),inkHash(i+1.),f.x),f.y);
}
// Integrate the winding of a stamped letter over the pixel footprint.
// At each height a rising edge contributes the ink to its left, a falling
// edge removes it. Horizontal edges have zero height. This also resolves
// the narrow counter of a numeral without internal triangle boundaries.
float inkArea(float x){float t=clamp(x,0.,1.);return max(x-1.,0.)+.5*t*t;}
float inkOutline(int slot,vec2 p,vec2 w){
  if(any(greaterThan(abs(p),1.+.5*w)))return 0.;
  float offset=inkTexel(slot).x;
  p.y*=sign(offset);
  int first=int(abs(offset));
  w=max(w,vec2(.00001));
  vec2 low=p-.5*w,high=p+.5*w;
  ivec2 band=ivec2(clamp((vec2(low.y,high.y)+1.)*4.,0.,7.));
  int a=band.x,b=band.y+1;
  int begin=first+int(inkTexel(first+(a>>2))[a&3]);
  int end=first+int(inkTexel(first+(b>>2))[b&3]);
  float sum=0.;
  for(int j=begin;j<end;j++){
    vec4 e=inkTexel(j);
    float y0=max(low.y,min(e.y,e.w)),y1=min(high.y,max(e.y,e.w));
    if(y1<=y0)continue;
    vec2 x=(e.x-low.x+(vec2(y0,y1)-e.y)*((e.z-e.x)/(e.w-e.y)))/w.x;
    float area=0.;
    if(min(x.x,x.y)>=1.)area=1.;
    else if(max(x.x,x.y)>0.){
      area=abs(x.y-x.x)<.0001?clamp(.5*(x.x+x.y),0.,1.):(inkArea(x.y)-inkArea(x.x))/(x.y-x.x);
    }
    sum+=area*(y1-y0)*sign(e.w-e.y);
  }
  return clamp(sum/w.y,0.,1.);
}
// Paint over p, in linear light and already multiplied by its cover.
vec4 inkSample(vec2 p,vec2 dx,vec2 dy){
  vec4 acc=vec4(0.);
  ivec2 size=ivec2(inkGrid.zw),c=ivec2(floor((p-inkGrid.xy)/inkPlace.z));
  if(c.x<0||c.y<0||c.x>=size.x||c.y>=size.y)return acc;
  int i=c.y*size.x+c.x;float head=inkTexel(i>>2)[i&3];
  if(head<.5)return acc;
  int n=int(mod(head,32.)),at=int(inkPlace.x)+int(head/32.);
  vec4 ids=vec4(0.);
  for(int k=0;k<n;k++){
    if((k&3)==0)ids=inkTexel(at+(k>>2));
    int s=int(inkPlace.y)+int(ids[k&3])*3;
    vec4 a=inkTexel(s),b=inkTexel(s+1);
    int flags=int(b.w+.5),kind=flags&3;
    vec2 q=p-a.xy;float cover;
    if(kind==1){
      float r=length(q),half_=inkTexel(s+2).x;vec2 o=q/max(r,1e-4);
      cover=inkBox(r-b.x,b.y,length(vec2(dot(dx,o),dot(dy,o))));
      if(half_<3.1415){
        vec2 t=vec2(-o.y,o.x);
        cover*=inkBox(atan(a.z*q.y-a.w*q.x,dot(a.zw,q))*b.x,half_*b.x,length(vec2(dot(dx,t),dot(dy,t))));
      }
    }else{
      vec2 t=vec2(-a.w,a.z),l=vec2(dot(q,a.zw),dot(q,t));
      vec2 u=vec2(dot(dx,a.zw),dot(dy,a.zw)),v=vec2(dot(dx,t),dot(dy,t));
      if(kind==2){float lean=inkTexel(s+2).x;l.x-=lean*l.y;u-=lean*v;}
      if(kind==3)cover=inkOutline(s+2,l/b.xy,vec2(length(u),length(v))/b.xy);
      else cover=inkBox(l.x,b.x,length(u))*inkBox(l.y,b.y,length(v));
    }
    cover*=float(flags>>2)/255.;
    acc*=1.-cover;
    if(b.z>=0.){
      int rgb=int(b.z);
      acc+=cover*vec4(pow(vec3(rgb>>16,(rgb>>8)&255,rgb&255)/255.,vec3(2.2)),1.);
    }
  }
  return acc;
}
// Long pixels near the horizon take several samples along their length. The
// small picture takes over once a pixel is wider than most lines.
vec4 inkFor(vec2 p,vec2 uv,bool painted){
  vec2 dx=dFdx(p),dy=dFdy(p);
  #ifdef CITY_COVER
    // A street draw mixes glazing, explicit stock and printed artwork.
    // Keep the footprint in uniform flow, including the far mip gradient.
    vec2 ux=dFdx(uv),uy=dFdy(uv);
    if(!painted)return vec4(0.);
  #endif
  float lx=length(dx),ly=length(dy),longer=max(lx,ly),area=abs(dx.x*dy.y-dx.y*dy.x);
  float slim=area/max(longer,1e-5);
  float away=max(smoothstep(.7,1.4,slim),smoothstep(24.,32.,longer));
  vec4 near=vec4(0.),far=vec4(0.);
  if(away>0.){
    #ifdef CITY_COVER
      far=textureGrad(inkFar,uv,ux,uy);
    #else
      far=texture2D(inkFar,uv);
    #endif
    far.rgb=far.a*pow(far.rgb/max(far.a,.004),vec3(2.2));
  }
  if(away<1.){
    float n=clamp(ceil(longer/(2.*inkPlace.w)),1.,8.);
    vec2 step_=lx>ly?dx:dy;
    vec2 sx=lx>ly?dx/n:dx,sy=lx>ly?dy:dy/n;
    for(float k=0.;k<n;k++)near+=inkSample(p+step_*((k+.5)/n-.5),sx,sy);
    near/=n;
  }
  return mix(near,far,away);
}
vec4 inkPaint(vec2 p,vec2 uv){return inkFor(p,uv,true);}
// Traffic and frost take flakes out of a coat, with hard edges.
float inkWear(vec2 p,float px){
  float broad=inkNoise(p*.21+3.7),fine=.6*inkNoise(p*9.3)+.4*inkNoise(p*29.);
  float limit=.17+.2*broad*broad;
  float keep=clamp((fine-limit)/max(.02,px*6.)+.5,0.,1.);
  return mix(keep,.95-.12*broad*broad,smoothstep(.02,.09,px));
}
`
