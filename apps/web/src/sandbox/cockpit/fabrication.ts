import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import {
  Shell,
  X,
  Y,
  Z,
  add,
  mul,
  sub,
  dot,
  cross,
  unit as normalize,
  type V,
  type Axes,
  type Coating,
} from '../vessel/geometry'
import { shellMesh } from '../vessel/upload'
import { bakeUnits, finish as p, type coatings } from './materials'

export { X, Y, Z, add, mul, sub, cross, dot, normalize, p, type V, type Coating }
export const sides = [-1, 1]
export type Corner = [number, number]

// One basis for panels, hardware and the light sources mounted on them.
// A panel's third axis points out of its face. Units are metres throughout.
export class Panel {
  readonly spindle: Axes
  constructor(
    readonly bed: Bed,
    readonly origin: V,
    readonly axes: Axes = [X, Y, Z],
  ) {
    this.spindle = [axes[2], axes[0], axes[1]]
  }
  at(x: number, y: number, z: number): V {
    const [u, v, w] = this.axes
    return add(add(this.origin, mul(u, x)), add(mul(v, y), mul(w, z)))
  }
  box(coat: Coating, x: number, y: number, z: number, w: number, h: number, d: number, cut = 0) {
    this.bed.g.box(coat, this.at(x, y, z), [w, h, d], cut, this.axes)
  }
  disc(
    coat: Coating,
    x: number,
    y: number,
    z: number,
    r: number,
    d: number,
    bore = 0,
    cut = 0,
    n = 16,
  ) {
    this.bed.g.band(coat, this.at(x, y, z), 0, d, r, bore, cut, n, this.spindle)
  }
  bolt(x: number, y: number, z: number, r: number) {
    this.disc(p.recess, x, y, z, r * 1.35, r * 0.18, 0, 0, 10)
    this.disc(p.gunmetal, x, y, z + r * 0.16, r, 0.33 * r, 0, 0.12 * r, 10)
    this.disc(p.seal, x, y, z + r * 0.48, r * 0.56, r * 0.045, 0, 0, 6)
  }
}

// Rounded normals across the short planar chamfers cut by Shell. The
// planar land retains its own normal and the edge carries a continuous
// highlight. Work only on the newly added primitive, so a neighbouring
// gasket or screw never shares smoothing with the panel it touches.
class Machined extends Shell {
  private blend(i: number, x: number, y: number, z: number) {
    const n = this.norm
    const scale = 0.79 / Math.max(1e-9, Math.hypot(x, y, z))
    x = x * scale + n[i] * 0.21
    y = y * scale + n[i + 1] * 0.21
    z = z * scale + n[i + 2] * 0.21
    const inv = 1 / Math.max(1e-9, Math.hypot(x, y, z))
    n[i] = x * inv
    n[i + 1] = y * inv
    n[i + 2] = z * inv
  }

  override box(paint: Coating, at: V, size: V, cut = 0, axes: Axes = [X, Y, Z]) {
    const start = this.pos.length
    super.box(paint, at, size, cut, axes)
    if (cut <= 0) return
    const r = Math.min(cut, 0.375 * Math.min(...size))
    const half = size.map((v) => v * 0.5 - r)
    for (let i = start; i < this.pos.length; i += 3) {
      const x = this.pos[i] - at[0],
        y = this.pos[i + 1] - at[1],
        z = this.pos[i + 2] - at[2]
      let u = 0,
        v = 0,
        w = 0
      for (let j = 0; j < 3; j++) {
        const axis = axes[j]
        const local = x * axis[0] + y * axis[1] + z * axis[2]
        const distance = Math.sign(local) * Math.max(0, Math.abs(local) - half[j])
        u += distance * axis[0]
        v += distance * axis[1]
        w += distance * axis[2]
      }
      this.blend(i, u, v, w)
    }
  }

  override band(
    paint: Coating,
    at: V,
    a: number,
    b: number,
    r: number,
    bore = 0,
    cut = 0,
    steps = 32,
    axes: Axes = [X, Y, Z],
  ) {
    const start = this.pos.length
    super.band(paint, at, a, b, r, bore, cut, steps, axes)
    if (cut <= 0) return
    const c = Math.min(cut, (b - a) * 0.45, (r - bore) * 0.4)
    const [dx, dy, dz] = axes[0]
    for (let i = start; i < this.pos.length; i += 3) {
      const x = this.pos[i] - at[0],
        y = this.pos[i + 1] - at[1],
        z = this.pos[i + 2] - at[2]
      const axial = x * dx + y * dy + z * dz
      const rad = Math.hypot(x - axial * dx, y - axial * dy, z - axial * dz)
      if (rad < r - c - 1e-7) continue
      const outward = Math.max(0, rad - r + c) / rad
      const end = axial - Math.max(a + c, Math.min(b - c, axial)) - axial * outward
      this.blend(i, outward * x + end * dx, outward * y + end * dy, outward * z + end * dz)
    }
  }
}

export type Lamp = { at: V; size: number; coat: Coating }
type Pane = [V, V, V, V]
export class Bed {
  readonly g = new Machined()
  readonly panes: Pane[] = []
  readonly lamps: Lamp[] = [];

  // Pack the entire assembly into one opaque and one glazed draw.
  // Visibility is baked once, never in the render loop.
  *upload(scene: Scene, parent: TransformNode, coats: ReturnType<typeof coatings>) {
    for (let i = 0; i < this.g.pos.length; i++) this.g.pos[i] *= bakeUnits
    const solid = yield* shellMesh(this.g, 'Pressure frame and console', parent, scene, coats.shell, 'bounce')
    solid.scaling.setAll(1 / bakeUnits)
    solid.isPickable = false
    const windows = new Mesh('Pressure glazing', scene)
    windows.parent = parent
    windows.isPickable = false
    // Transparent forward glass is behind the projected maneuver plate.
    // Draw it before the normal deferred transparent queue, so that the
    // glass reflection also shows through a partially lifted plate.
    windows.alphaIndex = Number.MAX_SAFE_INTEGER
    windows.setVerticesData('position', new Float32Array(this.panes.flat(2)))
    windows.setVerticesData(
      'normal',
      new Float32Array(
        this.panes.flatMap((q) => {
          const n = normalize(cross(sub(q[1], q[0]), sub(q[3], q[0])))
          return [...n, ...n, ...n, ...n]
        }),
      ),
    )
    windows.setVerticesData('uv', new Float32Array(this.panes.flatMap(() => [0, 0, 1, 0, 1, 1, 0, 1])))
    windows.setIndices(this.panes.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => 4 * i + k)))
    windows.material = coats.pane
    coats.illuminate(this.lamps)
    return [solid, windows]
  }
}
