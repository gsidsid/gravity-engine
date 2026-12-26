import { kestrelScan, type HullScan } from '../avionics/hullScan.ts'
import { chartPalette, type TerrainPalette } from '../avionics/terrainPalette.ts'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Triple } from '../simulation/schema'
import type { Point } from './gizmo'
import { add, clamp } from '../simulation/frames.ts'

// The sensor image is a surface scan of the actual indexed hulls, including
// refits and the independently rotating habitat. Sample area, not vertex
// density, so a fine decal or fastener never becomes a white smudge.
function sample(mesh: AbstractMesh, budget: number) {
  const points = mesh.getVerticesData('position')
  const indices = mesh.getIndices()
  if (!points?.length || !indices || indices.length < 3 || budget <= 0) return new Float32Array()
  const n = Math.floor(indices.length / 3)
  const areas = new Float64Array(n)
  let sum = 0,
    seed = 231787
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < n; i++) {
    const a = indices[3 * i] * 3,
      b = indices[3 * i + 1] * 3,
      d = indices[3 * i + 2] * 3
    const u = points[b] - points[a],
      v = points[b + 1] - points[a + 1],
      w = points[b + 2] - points[a + 2]
    const x = points[d] - points[a],
      y = points[d + 1] - points[a + 1],
      z = points[d + 2] - points[a + 2]
    sum += Math.sqrt((v * z - w * y) ** 2 + (w * x - u * z) ** 2 + (u * y - v * x) ** 2)
    areas[i] = sum
  }
  if (sum <= 0) return new Float32Array()
  const result = new Float32Array(budget * 7)
  let tri = 0
  for (let k = 0; k < budget; k++) {
    const weight = ((k + random()) * sum) / budget
    while (tri + 1 < n && areas[tri] < weight) tri++
    const a = indices[tri * 3] * 3,
      b = indices[tri * 3 + 1] * 3,
      d = indices[tri * 3 + 2] * 3
    let u = random(),
      v = random()
    if (u + v > 1) {
      u = 1 - u
      v = 1 - v
    }
    for (let j = 0; j < 3; j++)
      result[7 * k + j] = points[a + j] * (1 - u - v) + points[b + j] * u + points[d + j] * v
    result[7 * k + 3] = random()
    const dx = points[b] - points[a],
      dy = points[b + 1] - points[a + 1],
      dz = points[b + 2] - points[a + 2]
    const ex = points[d] - points[a],
      ey = points[d + 1] - points[a + 1],
      ez = points[d + 2] - points[a + 2]
    const n0 = dy * ez - dz * ey,
      n1 = dz * ex - dx * ez,
      n2 = dx * ey - dy * ex
    const length = Math.hypot(n0, n1, n2) || 1
    result[7 * k + 4] = n0 / length
    result[7 * k + 5] = n1 / length
    result[7 * k + 6] = n2 / length
  }
  return result
}

export function scanner(profile: HullScan = kestrelScan, palette: TerrainPalette = chartPalette) {
  if (!Number.isFinite(profile.extentM + profile.markerM) || profile.extentM <= 0 || profile.markerM <= 0)
    throw new RangeError('Hull scan needs a positive extent and marker size')
  const samples = (mesh: AbstractMesh) => {
    const n = profile.samples(mesh)
    return Number.isFinite(n) ? clamp(Math.floor(n), 0, 65_536) : 0
  }
  const cache = new WeakMap<AbstractMesh, Float32Array>()
  const returns = new WeakMap<TransformNode, { key: string; canvas: HTMLCanvasElement }>()
  const image = new ImageData(256, 256)
  const depth = new Float32Array(65536)
  // Keep the byte scan separate from the canvas composite. One transfer per
  // object avoids dispatching tens of thousands of individual draw calls.
  function draw(
    c: CanvasRenderingContext2D,
    object: TransformNode,
    location: Triple,
    project: (v: Triple) => Point,
    radius: number,
    seconds: number,
    station = false,
    axes?: Triple[],
  ) {
    const p = project(location)
    if (!Number.isFinite(p.x + p.y + radius) || radius < 3) return
    const extent = station ? 115 : profile.extentM
    const [red, green, blue] = station ? [77, 217, 249] : palette.hull
    const unit = (axis: Triple) => {
      const q = project(add(location, axis))
      const d = project(add(location, [1, 0, 0]))
      const e = project(add(location, [0, 0, 1]))
      const k = 116 / (extent * Math.max(0.000001, Math.hypot(d.x - p.x, e.x - p.x)))
      return [(q.x - p.x) * k, (q.y - p.y) * k]
    }
    // The renderer lives in the moving horizon of the pilot. A long
    // transfer is plotted against a different tangent plane, so rotate
    // the three basis columns once, never per individual scan return.
    const [xx, xy] = unit(axes?.[0] ?? [1, 0, 0]),
      [yx, yy] = unit(axes?.[1] ?? [0, 1, 0]),
      [zx, zy] = unit(axes?.[2] ?? [0, 0, 1])
    const sweep = (seconds * 0.194) % 1
    const inv = 1 / Math.max(0.001, object.scaling.x)
    // Babylon types the shared traversal callback as Node, although
    // getChildMeshes only invokes it for descendants that are meshes.
    const nodes = object.getChildMeshes(false, (mesh) =>
      station ? mesh.name.endsWith('.hull') : mesh.isEnabled(false) && samples(mesh as AbstractMesh) > 0,
    )
    // Pan, range and waypoint edits reuse the same scan when the pilot
    // pauses. Include child transforms, since the station hub rotates
    // separately from its rim and a refit can change hull meshes.
    let plate = returns.get(object)
    if (!plate) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 256
      plate = { key: '', canvas }
      returns.set(object, plate)
    }
    const buffer = plate.canvas
    const matrices = nodes.map((mesh) => mesh.computeWorldMatrix(true).m)
    const basis = [xx, xy, yx, yy, zx, zy].map((v) => v.toFixed(7))
    const key = [
      ...basis,
      sweep,
      inv,
      object.position.x,
      object.position.y,
      object.position.z,
      ...nodes.map((mesh, i) => mesh.uniqueId + ':' + matrices[i].join(',')),
    ].join(';')
    if (plate.key !== key) {
      const raw = image.data
      raw.fill(0)
      depth.fill(-Infinity)
      for (const [index, mesh] of nodes.entries()) {
        let set = cache.get(mesh)
        if (!set) {
          set = sample(mesh, station ? 19_900 : samples(mesh))
          cache.set(mesh, set)
        }
        const m = matrices[index]
        const dx = m[12] - object.position.x,
          dy = m[13] - object.position.y,
          dz = m[14] - object.position.z
        for (let i = 0; i < set.length; i += 7) {
          const x = set[i],
            y = set[i + 1],
            z = set[i + 2]
          const a = inv * (m[0] * x + m[4] * y + m[8] * z + dx)
          const b = inv * (m[1] * x + m[5] * y + m[9] * z + dy)
          const d = inv * (m[2] * x + m[6] * y + m[10] * z + dz)
          const u = Math.round(127.5 + a * xx + b * yx + d * zx)
          const v = Math.round(127.5 + a * xy + b * yy + d * zy)
          if (u < 0 || v < 0 || u > 255 || v > 255) continue
          const id = u + 256 * v
          const t = a * (yx * zy - zx * yy) + b * (zx * xy - xx * zy) + d * (xx * yy - yx * xy)
          if (t < depth[id]) continue
          depth[id] = t
          const k = id * 4,
            pulse = clamp(1 - Math.abs(v * 0.00392 - sweep) / 0.087)
          const nx = set[i + 4],
            ny = set[i + 5],
            nz = set[i + 6]
          const lx = inv * (m[0] * nx + m[4] * ny + m[8] * nz)
          const ly = inv * (m[1] * nx + m[5] * ny + m[9] * nz)
          const lz = inv * (m[2] * nx + m[6] * ny + m[10] * nz)
          const edge =
            1 -
            clamp(
              Math.abs(lx * (yx * zy - zx * yy) + ly * (zx * xy - xx * zy) + lz * (xx * yy - yx * xy)) *
                (extent / 116) ** 2,
            )
          const exposure = clamp(0.41 * ly - 0.27 * lx + 0.12 * lz)
          const strength = 0.24 + 0.25 * set[i + 3] + 0.37 * pulse + 0.34 * edge + exposure
          raw[k] = red * strength
          raw[k + 1] = green * strength
          raw[k + 2] = blue * strength
          raw[k + 3] = 255 * (v % 3 ? 0.84 : 1)
        }
      }
      buffer.getContext('2d')!.putImageData(image, 0, 0)
      plate.key = key
    }
    c.save()
    c.translate(Math.round(p.x), Math.round(p.y))
    const r = radius * 1.12
    c.imageSmoothingEnabled = true
    c.imageSmoothingQuality = 'medium'
    c.globalCompositeOperation = 'lighter'
    // A slightly offset second sample resolves the emitter footprint at the
    // low apparent resolution of a small, distant contact.
    c.drawImage(buffer, -r, -r, 2 * r, 2 * r)
    c.globalAlpha = 0.22
    c.drawImage(buffer, 0.74 - r, -r, 2 * r, 2 * r)
    c.globalAlpha = 0.18
    c.drawImage(buffer, -r, 0.67 - r, 2 * r, 2 * r)
    c.restore()
  }
  return { draw, markerM: profile.markerM }
}
