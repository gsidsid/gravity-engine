import { mul, normalize, cross, sub, dot, Y, type V, type Corner } from './fabrication'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'

// Active display blank in metres, before the retaining mask is applied.
// The narrow edge chamfers in the bezel cover the corners at rest.
export const plot = {
  center: [0, -0.3832, -0.82982] as [number, number, number],
  slope: 0.147,
  halfWidth: 0.221,
  upper: 0.354,
  lower: -0.272,
}
const length = Math.hypot(1, plot.slope)
function point(side: number, y: number) {
  return new Vector3(
    plot.center[0] + side * plot.halfWidth,
    plot.center[1] + (plot.slope * y) / length,
    plot.center[2] - y / length,
  )
}
export const centerFace = {
  TL: point(-1, plot.upper),
  TR: point(1, plot.upper),
  BL: point(-1, plot.lower),
  BR: point(1, plot.lower),
}

export function secondaryFace(side: number) {
  const center: V = mul([0.445 * side, -0.355, -0.845], 0.85)
  const normal = normalize([-0.48 * side, 0.73, 0.68])
  const across = normalize(cross(Y, normal))
  const vertical = normalize(cross(normal, across))
  // Trace each boundary ray into the physical panel at the design lens.
  // The readable area survives the converging perspective at the sides.
  const toPanel = ([x, y]: Corner): Corner => {
    const tan = 2 * Math.tan(0.54)
    const ray: V = [(side * x * tan * 16) / 9, (0.5 - y) * tan, -1]
    const local = sub(mul(ray, dot(normal, center) / dot(normal, ray)), center)
    return [dot(local, across), dot(local, vertical)]
  }
  const silhouette: Corner[] = [
    [0.163, 0.77],
    [0.324, 0.77],
    [0.35, 0.797],
    [0.35, 0.975],
    [0.335, 1.003],
    [0.179, 1.003],
    [0.17, 0.961],
    [0.163, 0.83],
  ]
  return { center, normal, across, vertical, toPanel, silhouette }
}
