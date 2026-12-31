import { substanceOf } from '../light/stock'
import type { Relief } from './relief'
import { surveyFace, type Elevation } from './fenestration'
import {
  type V,
  type Coating,
  Shell,
  along,
  sub,
  cross,
  dot,
  unit,
  mul,
  tau,
  Y,
} from '../vessel/geometry'

export const steel = 0x484e50,
  aluminium = 0x848783,
  concrete = 0x8b8779,
  cream = 0xcac3b3,
  oxide = 0x985333,
  safety = 0xb78948,
  carbon = 0x282e31,
  night = 0x14181a,
  glass = 0x426066,
  blue = 0x33454a
export const up = along([0, 0, 0], Y)
export type Lamp = { at: V; color: number; size: number; mode?: number }
export const tile = {
  metal: 1,
  door: 2,
  glazing: 3,
  rib: 4,
  roof: 5,
  number: 6,
  company: 7,
  shutter: 8,
  vent: 9,
  checker: 10,
  windows: 11,
  light: 12,
  workshop: 13,
  container: 14,
  service: 15,
  cladding: 16,
  armour: 17,
  offices: 18,
  ribbon: 19,
  hangar: 20,
  equipment: 21,
  grid: 22,
  deck: 23,
  platform: 24,
  sector: 25,
  terminal: 26,
  transit: 27,
  grating: 28,
  turbine: 29,
  orange: 30,
  ice: 31,
}
export const coat = (rgb: number): Coating => [rgb, 0.66, 0.8]
// Unlabelled faces say what they are made of: u is -1 minus the substance.
class Fabric extends Shell {
  override vertex(p: V, n: V, paint: Coating, u = -1, v = -1) {
    return super.vertex(p, n, paint, u === -1 ? -1 - substanceOf(paint[0]) : u, v)
  }
}
/** Only shapes and lamps, for any thread. ./upload.ts puts them into meshes. */
export class Works {
  /** Mark unlabelled equipment faces for the close-range patina and keep
   * heated machinery free of roof-scale drifts. Preserve atlas decals. */
  smallEquipment = false
  relief?: Relief
  private geometry = new Fabric(true)
  get g() {
    return this.geometry
  }
  readonly lamps: Lamp[] = []
  fittings?: { first: number; end: number; area: number }[]
  readonly faces: Elevation[] = []
  readonly uniforms: [number, number, number, number][] = []
  heated?: [number, number][]
  /** Optional secondary mapping for ordinary stock. Called once with the
   * finished vertex positions in metres and the four portFace channels.
   * The first two channels of raw material have no sheet coordinates. */
  chartStock?: (positions: ArrayLike<number>, faces: Float32Array, paint?: Float32Array) => void
  /** Local to the lift or landing inlay, so motion and instancing carry the
   * melt system along with the paving, its paint and inset guidance lamps. */
  heatedFloor(create: () => void) {
    const first = this.g.pos.length / 3
    create()
    const end = this.g.pos.length / 3
    if (end > first) (this.heated ??= []).push([first, end])
  }
  /** Use the blank part of atlas cell zero for a small local vertex mask.
   * The mask only touches the newly built member and does not require an
   * additional GPU attribute on every building in the terminal. */
  articulated(group: number, create: () => void, u = 0.09) {
    const offset = this.g.pos.length / 3
    create()
    this.uniforms.push([offset, this.g.pos.length / 3, group, u])
  }
  lamp(at: V, color = 0xffb366, size = 3, mode = 0) {
    this.lamps.push({ at, color, size, mode })
  }
  box(color: number, p: V, size: V, cut = 0) {
    this.g.box(coat(color), p, size, cut)
  }
  beam(color: number, a: V, b: V, w: number, h = w) {
    this.g.beam(coat(color), a, b, w, h)
  }
  /** A solid, non-luminous accessory over a complete surface. As with a
   * welded island, bound its projected area and protect long, fine lines. */
  fitting(paint: Coating, a: V, b: V, h: number, w = h) {
    const first = this.g.idx.length
    this.g.beam(paint, a, b, h, w)
    // Optical stock and translucent glass always keep their full draw.
    if (paint[2] === 70 || paint[2] === 75) return
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const area = Math.max(d * (h + w) + h * w, (d * d + h * h + w * w) / 9)
    if (area < 6) (this.fittings ??= []).push({ first, end: this.g.idx.length, area })
  }
  pipe(color: number, a: V, b: V, r: number, n = 8, tip = r) {
    this.g.pipe(coat(color), a, b, r, n, tip)
  }
  sheet(id: number, color: number, p: V[], toward: V, row?: number) {
    const g = this.g
    const t = cross(sub(p[1], p[0]), sub(p[2], p[0]))
    const normal = unit(dot(t, t) > 1e-8 ? t : cross(sub(p[2], p[0]), sub(p[3], p[0])))
    const reverse = dot(normal, toward) > 0
    const m = coat(color)
    const n = reverse ? normal : mul(normal, -1)
    const i = g.pos.length / 3
    if (row === undefined && surveyFace(id, p, n)) this.faces.push({ at: i, id, p, normal: n })
    const top = row === undefined ? 0.025 : row * 0.25 + 0.018
    const bottom = row === undefined ? 0.975 : row * 0.25 + 0.232
    for (let j = 0; j < 4; j++)
      g.vertex(
        p[j],
        n,
        m,
        ((id % 4) + (j === 1 || j === 2 ? 0.98 : 0.02)) / 4,
        (Math.floor(id / 4) + (j < 2 ? top : bottom)) / 8,
      )
    if (reverse) g.idx.push(i, i + 2, i + 1, i + 2, i, i + 3)
    else g.idx.push(i, i + 1, i + 2, i + 2, i + 3, i)
  }
  face(
    id: number,
    x: number,
    y: number,
    z: number,
    width: number,
    h: number,
    s: number,
    col = 0xffffff,
    row?: number,
  ) {
    const r = s * width * 0.5
    this.sheet(
      id,
      col,
      [
        [x, y + h * 0.5, z + r],
        [x, y + h * 0.5, z - r],
        [x, y - h * 0.5, z - r],
        [x, y - h * 0.5, z + r],
      ],
      [s, 0, 0],
      row,
    )
  }
  roof(id: number, x: number, y: number, z: number, w: number, d: number, color = 0xffffff) {
    this.sheet(
      id,
      color,
      [
        [x - w / 2, y, z - d / 2],
        [x + w / 2, y, z - d / 2],
        [x + w / 2, y, z + d / 2],
        [x - w / 2, y, z + d / 2],
      ],
      Y,
    )
  }
  private fitted?: { divisor: number; center: V }
  /** Fit this batch to the visibility baker. Nothing may be added afterwards. */
  fit() {
    if (this.fitted) return this.fitted
    const p = this.g.pos
    const lo: V = [Infinity, Infinity, Infinity],
      hi: V = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < p.length; i++) {
      const j = i % 3
      lo[j] = Math.min(lo[j], p[i])
      hi[j] = Math.max(hi[j], p[i])
    }
    const divisor = Math.max(this.relief ? 0.04 : 1, Math.hypot(...sub(hi, lo)) / 29.1)
    const center: V = mul([hi[0] + lo[0], hi[1] + lo[1], hi[2] + lo[2]], 0.5)
    // Metric positions return before instancing. Broad towers and fine
    // equipment retain their own AO.
    for (let i = 0; i < p.length; i++) p[i] = (p[i] - center[i % 3]) / divisor
    return (this.fitted = { divisor, center })
  }
  /** Let go of the shapes and keep the lamps. */
  clear() {
    this.geometry = new Fabric(true)
    this.fittings = undefined
    this.heated = undefined
    this.chartStock = undefined
    this.fitted = undefined
  }
}

export { tau }
