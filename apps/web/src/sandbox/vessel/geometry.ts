import { finish } from '../view/slices'
import { bakeSlices } from './occlusion'
import { collect, order, type Ticket } from './bakery'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Material } from '@babylonjs/core/Materials/material'

export type V = [number, number, number]
export type Axes = [V, V, V]
export type Coating = readonly [number, number, number]
export const X: V = [1, 0, 0],
  Y: V = [0, 1, 0],
  Z: V = [0, 0, 1]
const basis: Axes = [X, Y, Z]
const none: V = [0, 0, 0]
export const pi = Math.PI,
  tau = pi * 2
export function add(a: V, b: V): V {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
export function mul(v: V, t: number): V {
  return [v[0] * t, v[1] * t, v[2] * t]
}
export function sub(a: V, b: V) {
  return add(a, mul(b, -1))
}
export function dot(a: V, b: V) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
export function cross(a: V, b: V): V {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
export function unit(v: V): V {
  return mul(v, 1 / Math.max(1e-12, Math.sqrt(dot(v, v))))
}
function rotate(a: Axes, x: number, y: number, z: number): V {
  return add(mul(a[0], x), add(mul(a[1], y), mul(a[2], z)))
}
export function roll(a: number): Axes {
  return [X, [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]]
}
export function tilt(a: number): Axes {
  return [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], Z]
}
export function along(a: V, b: V): Axes {
  const axis = unit(sub(b, a)),
    side = unit(cross(axis, Math.abs(axis[1]) > 0.98 ? Z : Y))
  return [axis, cross(side, axis), side]
}

// Section coordinates are axial distance, half-height, half-beam, corner chamfer and center offsets.
type Section = [number, number, number, number, number?, number?]
type Rim = [number, number]
const signs = [-1, 1]
/** Coordinates from which a bake is worth a frame of waiting. */
const large = 9000
export class Shell {
  private readonly indexedRings: boolean
  constructor(indexedRings = false) {
    this.indexedRings = indexedRings
  }
  readonly pos: number[] = []
  readonly idx: number[] = []
  readonly norm: number[] = []
  private readonly tint: number[] = []
  /** Red, green, blue and light from the sky, for each vertex. */
  get shades(): readonly number[] {
    return this.tint
  }
  private readonly finish: number[] = []
  private readonly uv: number[] = []
  /** Length, height and number of the patch a vertex belongs to, for joints
   * and fasteners in metres. Zero for trim. */
  private readonly plate: number[] = []
  private patches = 0
  /** First vertex and size of every flat face, and the vertices, centre and
   * radius of every ring, for surfaces that fit windows or plates to a wall. */
  readonly flats: [first: number, count: number][] = []
  readonly rounds: { first: number; end: number; at: V; radius: number }[] = []

  /** A vertex for an indexed curved patch. Negative UVs select undecaled
   * material. Reusing indices inside a patch keeps the normal field smooth. */
  vertex(p: V, n: V, paint: Coating, u = -1, v = -1, plate: V = none) {
    const id = this.pos.length / 3
    const [rgb, rough, kind] = paint
    this.pos.push(...p)
    this.norm.push(...n)
    this.tint.push(((rgb >> 16) & 255) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, 1)
    this.finish.push(rough, kind)
    this.uv.push(u, v)
    this.plate.push(...plate)
    return id
  }
  /** A new patch of this size. Vertices that share it share its joints. */
  sheet(length: number, height: number): V {
    return [length, height, 1 + (this.patches++ % 997)]
  }

  /** New endpoint where a cutting plane meets an indexed edge. Preserve
   * the source triangle's tint and UV space, including packed material IDs.
   * Existing vertex indices and semantic face ranges remain valid. */
  edgePoint(a: number, b: number, t: number) {
    if (t <= 0) return a
    if (t >= 1) return b
    const id = this.pos.length / 3
    const interpolate = (values: number[], stride: number) => {
      for (let i = 0; i < stride; i++) {
        const from = values[a * stride + i]
        values.push(from + (values[b * stride + i] - from) * t)
      }
    }
    interpolate(this.pos, 3)
    interpolate(this.norm, 3)
    interpolate(this.tint, 4)
    interpolate(this.finish, 2)
    interpolate(this.uv, 2)
    return id
  }

  // Input faces can be mirrored. Outward hints resolve winding once per face,
  // so all finished geometry uses Babylon's front-facing convention.
  face(p: V[], paint: Coating, out: V, ns?: V[], decal = -1) {
    const normal = cross(sub(p[1], p[0]), sub(p[2], p[0]))
    const flip = dot(normal, out) > 0
    const n = unit(flip ? normal : mul(normal, -1))
    const base = this.pos.length / 3
    this.flats.push([base, p.length])
    const kind = paint[2]
    // Untextured planar service panels carry an inset border UV. Negative
    // coordinates distinguish these surfaces from decal atlas rectangles.
    const panel =
      decal < 0 &&
      !ns &&
      p.length === 4 &&
      kind < 0.45 &&
      Math.min(Math.hypot(...sub(p[1], p[0])), Math.hypot(...sub(p[3], p[0]))) > 0.47
    const plate = panel
      ? this.sheet(Math.hypot(...sub(p[1], p[0])), Math.hypot(...sub(p[3], p[0])))
      : none
    for (let i = 0; i < p.length; i++) {
      this.vertex(
        p[i],
        ns?.[i] ?? n,
        paint,
        panel ? (i === 1 || i === 2 ? -3 : -2) : decal < 0 ? -1 : i === 1 || i === 2 ? 0.995 : 0.005,
        panel ? (i < 2 ? 0 : 1) : decal < 0 ? -1 : (decal + (i < 2 ? 0.01 : 0.99)) / 8,
        plate,
      )
      if (i >= 2) this.idx.push(base, base + (flip ? i : i - 1), base + (flip ? i - 1 : i))
    }
  }

  loft(m: Coating, sections: Section[], origin: V = [0, 0, 0], axes: Axes = basis) {
    const clipped = sections.some((s) => s[3] > 0)
    const rings = sections.map(([x, h, w, k, y = 0, z = 0]) => {
      const c = Math.min(k, h * 0.99, w * 0.99)
      const points = clipped
        ? [
            [h, w - c],
            [h - c, w],
            [-h + c, w],
            [-h, w - c],
            [-h, -w + c],
            [-h + c, -w],
            [h - c, -w],
            [h, -w + c],
          ]
        : [
            [h, w],
            [-h, w],
            [-h, -w],
            [h, -w],
          ]
      const center = add(origin, rotate(axes, x, y, z))
      return { center, points: points.map(([a, b]) => add(center, rotate(axes, 0, a, b))) }
    })
    this.face(rings[0].points, m, mul(axes[0], -1))
    this.face(rings[rings.length - 1].points, m, axes[0])
    for (let j = 1; j < rings.length; j++) {
      const a = rings[j - 1],
        b = rings[j]
      for (let i = 0; i < a.points.length; i++) {
        const k = (i + 1) % a.points.length
        const hint = sub(add(a.points[i], a.points[k]), mul(a.center, 2))
        this.face([a.points[i], a.points[k], b.points[k], b.points[i]], m, hint)
      }
    }
  }

  box(m: Coating, at: V, size: V, cut = 0, axes: Axes = basis) {
    const [a, h, w] = mul(size, 0.5)
    const b = Math.min(cut, a * 0.75, h * 0.75, w * 0.75)
    this.loft(
      m,
      b > 0
        ? [
            [-a, h - b, w - b, b * 0.42],
            [-a + b, h, w, b],
            [a - b, h, w, b],
            [a, h - b, w - b, b * 0.42],
          ]
        : [
            [-a, h, w, 0],
            [a, h, w, 0],
          ],
      at,
      axes,
    )
  }
  beam(m: Coating, a: V, b: V, h: number, w = h, bevel = 0) {
    this.box(m, mul(add(a, b), 0.5), [Math.hypot(...sub(b, a)), h, w], bevel, along(a, b))
  }

  // Revolve an axial profile around the chosen axis. Reverse the inner
  // section of a profile to build a hollow bore with inward normals.
  turn(
    m: Coating,
    at: V,
    profile: Rim[],
    steps = 24,
    axes: Axes = basis,
    start = 0,
    end = tau,
    flat = false,
  ) {
    const around = Array.from({ length: steps + 1 }, (_, i) => {
      const t = start + ((end - start) * i) / steps
      return rotate(axes, 0, Math.cos(t), Math.sin(t))
    })
    const rings = profile.map(([x, r]) =>
      around.map((radial) => add(at, add(mul(axes[0], x), mul(radial, r)))),
    )
    for (let j = 1; j < rings.length; j++) {
      const [x, r] = profile[j - 1],
        [xx, rr] = profile[j]
      const a = rings[j - 1],
        b = rings[j],
        first = this.pos.length / 3
      const normals = around.map((v) => unit(add(mul(axes[0], r - rr), mul(v, xx - x))))
      // For smooth surfaces of revolution reuse each pair of edge
      // vertices. Leave the crease at each change of axial slope intact.
      if (this.indexedRings && !flat) {
        const base = this.pos.length / 3
        for (let i = 0; i <= steps; i++) {
          this.vertex(a[i], normals[i], m)
          this.vertex(b[i], normals[i], m)
          if (!i) continue
          const f = base + (i - 1) * 2
          if (rr) this.idx.push(f, f + 1, f + 3)
          if (r) this.idx.push(f, f + 3, f + 2)
        }
        if (Math.abs(axes[0][1]) > 0.999)
          this.rounds.push({ first, end: this.pos.length / 3, at, radius: Math.max(r, rr) })
        continue
      }
      for (let i = 0; i < steps; i++) {
        const u = i + 1,
          n = normals[i],
          k = normals[u]
        if (!r) this.face([a[i], b[i], b[u]], m, n)
        else if (!rr) this.face([a[i], b[i], a[u]], m, n)
        else this.face([a[i], b[i], b[u], a[u]], m, add(n, k), flat ? undefined : [n, n, k, k])
      }
    }
    if (end - start < tau - 0.0001)
      for (const s of signs) {
        const i = s < 0 ? 0 : steps
        this.face(
          rings.map((r) => r[i]),
          m,
          mul(cross(axes[0], around[i]), s),
        )
      }
  }
  pipe(m: Coating, a: V, b: V, r: number, steps = 8, tip = r) {
    const l = Math.hypot(...sub(b, a))
    this.turn(
      m,
      a,
      [
        [0, 0],
        [0, r],
        [l, tip],
        [l, 0],
      ],
      steps,
      along(a, b),
    )
  }
  band(
    m: Coating,
    at: V,
    a: number,
    b: number,
    r: number,
    inside = 0,
    cut = 0,
    steps = 32,
    axes: Axes = basis,
  ) {
    const c = Math.min(cut, (b - a) * 0.45, (r - inside) * 0.4)
    const profile: Rim[] = c
      ? [
          [a, inside],
          [a, r - c],
          [a + c, r],
          [b - c, r],
          [b, r - c],
          [b, inside],
        ]
      : [
          [a, inside],
          [a, r],
          [b, r],
          [b, inside],
        ]
    if (inside > 0) profile.push([a, inside])
    this.turn(m, at, profile, steps, axes)
  }

  // Decal right and up are world-size vectors in the local craft frame.
  mark(row: number, at: V, right: V, up: V, m: Coating = [0, 0, 0]) {
    const p = (x: number, y: number) => add(at, add(mul(right, x * 0.5), mul(up, y * 0.5)))
    this.face([p(-1, 1), p(1, 1), p(1, -1), p(-1, -1)], m, cross(right, up), undefined, row)
  }
  /** Raw vertices, for a caller that puts them into a mesh of its own. */
  content() {
    return { pos: this.pos, norm: this.norm, tint: this.tint, finish: this.finish }
  }
  upload(name: string, parent: TransformNode, scene: Scene, mat: Material, hardware = false) {
    return finish(this.build(name, parent, scene, mat, hardware))
  }
  private baking?: Ticket
  /** Start baking on another thread, once every vertex is in place. */
  bake(hardware = false) {
    this.baking ??= order(this.pos, this.idx, this.norm, this.tint, 30, hardware ? 'srgb' : undefined)
  }
  *build(name: string, parent: TransformNode, scene: Scene, mat: Material, hardware = false) {
    if (this.pos.length > large) this.bake(hardware)
    const baked = this.baking && (yield* collect(this.baking, this.tint))
    this.baking = undefined
    const light = baked
      ? baked.light
      : yield* bakeSlices(this.pos, this.idx, this.norm, this.tint, 30, hardware ? 'srgb' : undefined)
    const mesh = new Mesh(name, scene)
    mesh.parent = parent
    mesh.setVerticesData('position', new Float32Array(this.pos))
    mesh.setVerticesData('normal', new Float32Array(this.norm))
    mesh.setVerticesData('color', new Float32Array(this.tint))
    mesh.setVerticesData('uv', new Float32Array(this.uv))
    mesh.setVerticesData('uv2', new Float32Array(this.finish))
    if (hardware) mesh.setVerticesData('plate', new Float32Array(this.plate), false, 3)
    if (light) {
      mesh.setVerticesData('bent', light.bent, false, 3)
      mesh.setVerticesData('transfer', light.transfer, false, 3)
    }
    mesh.setIndices(this.idx)
    mesh.material = mat
    return mesh
  }
}
