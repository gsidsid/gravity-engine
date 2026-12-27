import { type Inlay, type Plan } from '../../frontage/inlay'
import { finish } from '../../frontage/stock'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { eaves } from './awning'
import { fill } from './surface'
import type { Footprint } from './survey'

// These keys stay inside the paving inlay. The finish transmitted to
// the mesh is the PortFace coating, including measured roughness.
export const course = { traffic: -101, polish: -102, stud: -103 }
const materials: Record<number, typeof metal.grit> = {
  [course.traffic]: metal.asphalt,
  [course.polish]: metal.wheelpath,
  [course.stud]: metal.tactile,
  [finish.nonslip]: metal.footway,
  [finish.drainage]: metal.grate,
  [finish.paint]: metal.stripe,
  [finish.extrusion]: metal.satin,
  [finish.machined]: metal.turned,
  [finish.guide]: metal.optic,
  [finish.signal]: metal.optic,
}

// Occlusion follows the actual rotated leases. The geometry is split
// on each threshold and its outer reach, so this gradient is interpolated
// by the existing ground triangles, without a shadow plane or z bias.
function visibility(x: number, z: number, lots: readonly Footprint[], u: number, v: number) {
  let k = Math.max(0, 1 - Math.min(u - Math.abs(x), v - Math.abs(z)) * 0.43) * 0.39
  for (const h of lots) {
    const a = Math.max(0, Math.abs(x - h.x) - h.u),
      b = Math.max(0, Math.abs(z - h.z) - h.v)
    const r = a * a + b * b
    if (r < 24.01) k = Math.max(k, 0.52 * (1 - Math.sqrt(r) / 4.9))
  }
  return 1 - k
}

export function lay(
  g: Works,
  d: Inlay,
  dx = 1,
  dz = 1,
  leases?: readonly Footprint[],
  u = 0,
  v = 0,
  throat = false,
  ice = false,
  dry = false,
) {
  const shelter = ice && leases ? eaves(g, leases, dx, dz) : undefined
  // Use the same roughness for each pour of the walking course. The three
  // aggregate finishes identify the actual joint pattern to both shaders.
  // Non-city footways retain the standard .728 finish.
  const paver: typeof metal.grit = (rgb = 0x909182) => [rgb, ice ? .793 : dry ? .778 : .753, 78]
  for (const { points, color, treatment, bounds } of d.cells) {
    const first = g.g.idx.length
    const shape: Plan[] = points.map(([x, z]) => [dx * x, dz * z])
    const material = leases && (treatment === finish.plate || treatment === finish.nonslip)
      ? paver : materials[treatment] ?? metal.grit
    if (!leases || material === metal.optic) {
      fill(g, shape, color, material)
      shelter?.(first, bounds)
      continue
    }
    const r = (color >> 16) & 255,
      b = color & 255,
      green = (color >> 8) & 255
    const tint = (x: number, z: number) => {
      const light = visibility(dx * x, dz * z, leases, u, v)
      return (Math.round(r * light) << 16) + (Math.round(green * light) << 8) + Math.round(b * light)
    }
    // The flared road surface forwards the same de-icing flag as
    // the traffic lanes. The adjacent outdoor terrace can hold snow.
    if (throat && points.every(([x, z]) => z <= 8.94 + ((x - u) * (8.94 - 5.72)) / 14.36 + 0.0001))
      g.heatedFloor(() => {
        fill(g, shape, tint, material)
        shelter?.(first, bounds)
      })
    else {
      fill(g, shape, tint, material)
      shelter?.(first, bounds)
    }
  }
}
