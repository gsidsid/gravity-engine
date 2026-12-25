import { bakeVisibility } from '../vessel/occlusion'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Material } from '@babylonjs/core/Materials/material'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

export type Point = [number, number, number]
export type Frame = (x: number, y: number, z: number) => Point
type Section = [radius: number, z: number, color: number, tile?: number]
export const tau = 2 * Math.PI
export const origin: Frame = (x, y, z) => [x, y, z]

// A right-handed local basis. X points away from the spindle, Y along the wheel.
export function radial(angle: number): Frame {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  return (r, t, z) => [c * r - s * t, s * r + c * t, z]
}

const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
function unit(a: Point): Point {
  const l = Math.hypot(...a)
  return [a[0] / l, a[1] / l, a[2] / l]
}

const linear = new Map<number, Color3>()
function paint(color: number) {
  if (!linear.has(color)) {
    linear.set(color, Color3.FromInts(color >>> 16, (color >> 8) & 255, color & 255).toLinearSpace())
  }
  return linear.get(color)!
}

// Each batch becomes one immutable indexed mesh. No per-panel transform nodes,
// primitive builder meshes, or per-frame geometry allocations.
export class Batch {
  private readonly points: number[]
  private readonly indices: number[]
  private readonly normals: number[]
  private readonly colors: number[]
  private readonly uvs: number[]
  private readonly finish: number[]

  // Surface groups share storage in each rigid batch. Material parameters
  // are immutable per group and travel with the generated vertices.
  constructor(
    private readonly rough = 0.46,
    private readonly kind = 0.1,
    batch?: Batch,
  ) {
    this.points = batch?.points ?? []
    this.indices = batch?.indices ?? []
    this.normals = batch?.normals ?? []
    this.colors = batch?.colors ?? []
    this.uvs = batch?.uvs ?? []
    this.finish = batch?.finish ?? []
  }

  quad(a: Point, b: Point, c: Point, d: Point, tint: number, tile = 0) {
    const i = this.points.length / 3
    const n = unit(cross(sub(b, a), sub(d, a)))
    const col = paint(tint)
    this.points.push(...a, ...b, ...c, ...d)
    for (let j = 0; j < 4; j++) {
      this.normals.push(...n)
      this.colors.push(col.r, col.g, col.b, 1)
      this.finish.push(this.rough, tile === 2 ? 2 : this.kind)
    }
    const x = (tile % 4) * 0.25,
      y = Math.floor(tile / 4) * 0.25
    const lo = 0.005,
      hi = 0.245
    this.uvs.push(x + lo, y + hi, x + hi, y + hi, x + hi, y + lo, x + lo, y + lo)
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }

  box(
    f: Frame,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    color: number,
    tile = 0,
  ) {
    const x0 = x - w / 2,
      x1 = x + w / 2,
      y0 = y - h / 2,
      y1 = y + h / 2,
      z0 = z - l / 2,
      z1 = z + l / 2
    const a = f(x0, y0, z0),
      b = f(x1, y0, z0),
      c = f(x1, y1, z0),
      d = f(x0, y1, z0)
    const e = f(x0, y0, z1),
      g = f(x1, y0, z1),
      j = f(x1, y1, z1),
      k = f(x0, y1, z1)
    this.quad(e, g, j, k, color, tile)
    this.quad(b, a, d, c, color, tile)
    this.quad(g, b, c, j, color)
    this.quad(a, e, k, d, color)
    this.quad(k, j, c, d, color)
    this.quad(a, b, g, e, color)
  }

  // Thin open-ended beams terminate inside other hardware. A square section
  // catches glints even when a round strut would be subpixel on screen.
  beam(a: Point, b: Point, width: number, tint: number) {
    const axis = unit(sub(b, a))
    const s = unit(cross(axis, Math.abs(axis[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1]))
    const t = cross(axis, s)
    const corners = (v: Point) =>
      [-1, 1, 1, -1].map((u, i): Point => {
        const k = i < 2 ? -1 : 1
        return [
          v[0] + (width * (s[0] * u + t[0] * k)) / 2,
          v[1] + (width * (s[1] * u + t[1] * k)) / 2,
          v[2] + (width * (s[2] * u + t[2] * k)) / 2,
        ]
      })
    const left = corners(a),
      right = corners(b)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.quad(left[i], left[j], right[j], right[i], tint)
    }
  }

  // Extrude a section of the pressure hull around Z. Each cross-section vertex
  // gives the color and atlas tile of its *outgoing* edge, ordered CCW in (r,z).
  arc(f: Frame, start: number, stop: number, steps: number, section: Section[], caps = false) {
    function slice(angle: number) {
      const c = Math.cos(angle),
        s = Math.sin(angle)
      return section.map(([r, z]) => f(r * c, r * s, z))
    }
    const first = slice(start)
    let last = first
    for (let step = 1; step <= steps; step++) {
      const next = slice(start + ((stop - start) * step) / steps)
      for (let j = 0; j < section.length; j++) {
        const k = (j + 1) % section.length
        const [, , tint, tile] = section[j]
        this.quad(last[j], next[j], next[k], last[k], tint, tile)
      }
      last = next
    }
    if (caps) {
      // End caps are flat, convex cuts. The triangular fan shares its normal.
      for (const row of [first, last]) {
        const p = row === first ? row : row.slice().reverse()
        const n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0])))
        const col = paint(section[0][2])
        const startVertex = this.points.length / 3
        p.forEach((point, i) => {
          this.points.push(...point)
          this.normals.push(...n)
          this.colors.push(col.r, col.g, col.b, 1)
          this.uvs.push(0.125, 0.125)
          this.finish.push(this.rough, this.kind)
          if (i >= 2) this.indices.push(startVertex, startVertex + i - 1, startVertex + i)
        })
      }
    }
  }

  band(f: Frame, inner: number, outer: number, near: number, far: number, tint: number, sides = 36) {
    this.arc(f, 0, tau, sides, [
      [inner, near, tint],
      [outer, near, tint],
      [outer, far, tint],
      [inner, far, tint],
    ])
  }

  build(name: string, parent: TransformNode, material: Material) {
    if (!this.points.length) return
    const geometry = new VertexData()
    geometry.positions = new Float32Array(this.points)
    geometry.indices =
      this.points.length / 3 > 65535 ? new Uint32Array(this.indices) : new Uint16Array(this.indices)
    geometry.normals = new Float32Array(this.normals)
    const light = bakeVisibility(this.points, this.indices, this.normals, this.colors, 216, 'linear')!
    geometry.colors = new Float32Array(this.colors)
    geometry.uvs2 = new Float32Array(this.finish)
    geometry.uvs = new Float32Array(this.uvs)
    const mesh = new Mesh(name, parent.getScene())
    geometry.applyToMesh(mesh)
    mesh.setVerticesData('bent', light.bent, false, 3)
    mesh.setVerticesData('transfer', light.transfer, false, 3)
    mesh.parent = parent
    mesh.material = material
    mesh.sideOrientation = Material.CounterClockWiseSideOrientation
    mesh.isPickable = false
    mesh.receiveShadows = true
  }
}
