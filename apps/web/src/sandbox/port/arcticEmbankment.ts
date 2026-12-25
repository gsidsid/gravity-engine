import type { Pose, Yard } from './fabrication'
import { slab, truss, course, handrail } from './fabrication'
import { type Works, tile, coat } from './kit'
import { alloy as c, sides } from './arcticSkin'
import { frost } from './arcticPlan'
import { pockets } from './arcticLinks'
import { unit, type V } from '../vessel/geometry'
import { random } from '../land/field'

// Section of railway with a weather side and a lee side. The rock toe
// merges with the ice under the surrounding terrain. Each drift is an
// indexed patch with a smooth silhouette and a broken, wind-cut crest.
// All raised geometry lives within the railway or the station it abuts.
function bank(g: Works, id: number) {
  const rng = random(77619 + id * 371)
  const n = 46,
    w = 24,
    k = id * 6.73
  function h(u: number, v: number) {
    const z = v * 38
    const spread = 0.86 + 0.086 * Math.cos(z * 0.314 + k) + 0.041 * Math.sin(z * 0.173 - k)
    const x = (u - 0.114 * Math.cos(z * 0.177 + k)) / spread
    const body = Math.max(0, 1 - x * x)
    const crown = body * (0.78 + 0.137 * Math.sin(z * 0.083 - k) + 0.119 * Math.cos(z * 0.13 + k))
    const lip = 0.217 * Math.exp(-32 * (x - 0.21) ** 2)
    const tail = Math.min(1, Math.max(0, (1 - v * v) * 2.1))
    const teeth = 0.074 * Math.sin(x * 17.23 - z * 0.271 + k) + 0.064 * Math.sin(x * 13.94 + z * 0.31)
    return Math.max(0, Math.min(1, (1 - u * u) * 3)) * (crown + lip + teeth * body) * tail * 6.53 - 0.39
  }
  const start = g.g.pos.length / 3
  for (let j = 0; j <= n; j++) {
    const v = (j * 2) / n - 1
    for (let i = 0; i <= w; i++) {
      const u = (i * 2) / w - 1
      const delta = 0.036
      const normal = unit([
        (h(u - delta, v) - h(u + delta, v)) / (2 * delta * 22.81),
        1,
        (h(u, v - delta) - h(u, v + delta)) / (2 * delta * 38),
      ])
      const y = h(u, v) + 0.17 * (rng() - 0.5)
      const t = y > 2.761 ? 0xc4d0d9 : y > 1.82 ? 0xb1bfcb : 0x9cafc2
      const p: V = [u * 22.81, y, v * 38]
      const a = g.g.vertex(p, normal, coat(t), 0.141, -1.411)
      if (i && j) {
        const b = a - (w + 1)
        if ((a - start) % 2) g.g.idx.push(b - 1, b, a, b - 1, a, a - 1)
        else g.g.idx.push(b - 1, b, a - 1, b, a, a - 1)
      }
    }
  }
}

function head(g: Works, k: number) {
  const concrete = k === 2 ? c.zinc : c.slate
  const low = k === 2 ? 9 : 14
  const heavy = k === 0
  const roof = heavy ? 32.1 : k === 1 ? 44.33 : 28.717
  const w = heavy ? 18 : 14
  const length = 36.6
  course(
    g,
    c.armour,
    [0, 0, 0],
    [0, 21.74, length, 3.31],
    [9, 20.13, length, 4.17],
    [low, 18.48, length, 3],
    [roof - 6, w - 4, length, 3.117],
    [roof - 4, w, length, 2.19],
    [roof, w + 1, length, 2.637],
  )
  slab(g, c.shale, [0, roof + 0.537, 0], [w * 2 + 0.81, 1.137, 73.28], 2.33)
  for (const side of sides) {
    const x = (w + 0.61) * side
    const step = 18.21
    for (let j = 0; j < 4; j++) {
      const z = step * (j - 1.5)
      const slot = k === 2 ? tile.grid : heavy ? tile.windows : tile.vent
      g.face(slot, x, roof - 2.861, z, 17.91, 3.763, side)
      g.face(
        k === 1 ? tile.rib : tile.equipment,
        side * (w - 0.13),
        roof * 0.531 + 4.71,
        z,
        13.911,
        roof * 0.324,
        side,
      )
      g.beam(concrete, [19.611 * side, 6.23, z + 8.32], [x, roof - 3.97, z + 8.32], 3.27, 2.812)
      g.beam(
        c.zinc,
        [21.593 * side, 4.131, z + 8.32],
        [x + side * 0.814, roof - 3.97, z + 8.32],
        0.89,
        1.842,
      )
      g.beam(c.blue, [x, roof - 5.477, z + 8.32], [side * 8.43, 51.44, z + 8.32], 2.801, 4.71)
      if (j === 0 || j === 3) g.lamp([x + side * 1.31, roof - 3.19, z], heavy ? c.lamp : c.remote, 3.67)
    }
    if (heavy) {
      truss(
        g,
        [side * 14, roof + 1.3, -35],
        [side * 14, roof + 1.3, 35],
        [0, 8.731, 0],
        6,
        0.873,
        c.copper,
      )
      handrail(g, [side * 17, roof + 1.417, -35], [side * 17, roof + 1.417, 35], 16)
    }
    g.pipe(k === 1 ? c.blue : c.red, [side * 7, 46.21, -36.511], [side * 7, 46.21, 36.511], 1.83, 10)
    g.pipe(c.slate, [side * 10.943, 47.27, -36.511], [side * 10.943, 47.27, 36.511], 1.526, 10)
  }
}

// Wind shelter, remaining foundations and stretches of open ice alternate
// along the approach. Never put a snow berm in front of an interchange.
export function embankment(y: Yard, posts: Pose[]) {
  const { x: rx, z: rz, r } = frost.railway
  const below = new Map<number, Pose[]>()
  for (const [i, [x, , z, a = 0]] of posts.entries()) {
    const u = Math.abs(x),
      v = Math.abs(z)
    y.imprints.push([x, 0.019, z, a, 31.73, 38.83, 0.49])
    if (u > rx - r - 42 && v > rz - r - 42) continue
    const blocked = pockets.some(
      ([a, b, yaw, , , w]) =>
        Math.abs(x - a) < (Math.abs(yaw) === 1 ? w + 46 : 116) &&
        Math.abs(z - b) < (Math.abs(yaw) === 1 ? 116 : w + 46),
    )
    if (blocked) continue
    const t =
      0.5 + 0.23 * Math.cos(0.181 * i) + 0.14 * Math.sin(0.357 * i + 4.37) + 0.15 * Math.cos(3.317 * i)
    const phase = (i * 17 + 11) % 5
    y.order('Frost • scoured moraine ' + phase, (g) => bank(g, phase), [
      x,
      0,
      z,
      a,
      1,
      0.571 + 1.182 * t,
      1.09,
    ])
    if (t < 0.41) continue
    const kind = t > 0.821 ? 0 : t > 0.573 ? 2 : 1
    if (!below.has(kind)) below.set(kind, [])
    below.get(kind)!.push([x, 0, z, a, 1, 1, 1.011])
  }
  for (const [kind, poses] of below)
    y.order('Frost • wind shelter ' + kind, (g) => head(g, kind), ...poses)
}
