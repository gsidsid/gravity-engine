import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { label, legend } from '../../port/legends'
import { type Car, sides, iron, alloy } from './schedule'

type Station = [z: number, x: number, y: number, halfWidth: number, halfHeight: number]

// A folded shoulder and a broad flat crown. All distances sample the
// same longitudinal dies. A service body retains the same station
// positions even when the small edge returns are below pixel size.
export function press(b: Car, paint: Coating, stations: Station[], shoulder: number) {
  b.t.loft(
    paint,
    stations.map(([z, x, y, w, h]) => [z, w, h, Math.min(w, h) * shoulder, x, y]),
    [0, 0, 0],
    [Z, X, Y],
  )
}

// A flush transfer under two narrow retainer strips. Centres are at the
// printed face, with a 1 mm reveal to the backing to avoid depth fighting.
// Retainers bridge the reveal, and the backing is bedded into the panel.
export function plate(b: Car, id: (typeof label)[keyof typeof label], p: V, w: number, h: number,
  glow: number, right: V) {
  const [u, , v] = right
  const at = (y: number, d: number): V => [p[0] - v * d, p[1] + y, p[2] + u * d]
  const axes: [V, V, V] = [right, Y, [-v, 0, u]]
  b.t.box(iron, at(0, -0.011), [w + 0.011, h + 0.008, 0.02], 0, axes)
  legend(b.t, id, p, w, h, glow, right, Y)
  for (const s of sides)
    b.t.box(alloy, at(s * (h * 0.5 + 0.001), -0.001), [w + 0.004, 0.005, 0.004], 0, axes)
}
