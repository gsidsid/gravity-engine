import { type V } from '../../vessel/geometry'
import { brake, diode } from '../../motorpool/shop'
import { type Car, sides, lamps, iron, alloy, seal } from './schedule'
import { chassis } from './running'
import { taxi, shuttle } from './passenger'
import { sweeper, tractor } from './working'
import { estate, coldChain } from './couriers'

// Each optic returns into the casting. Keep the front and stop UV masks,
// including the signed Z datum, on every prototype for the traffic shader.
export function lights(b: Car) {
  const { rig, id, model, mid, fine, t } = b
  const [x, y, f, r] = lamps[model]
  for (const s of sides)
    for (const q of sides) {
      const width = id === 0 ? 0.307 : id === 2 ? 0.332 : 0.365
      const h = (id === 0 ? 0.067 : id === 1 ? 0.127 : 0.104) * (s === 1 ? 1 : 0.83)
      const z = s === 1 ? f : r
      const n: V = [0, 0, s]
      const c = q * (x + 0.053)
      const casting = width + 0.188
      t.box(iron, [c, y, z - s * 0.061], [casting, h + 0.116, 0.104], fine ? 0.024 : 0)

      // Fractional limits relative to one headlight, mirrored at the grille.
      const lens = (a: number, d: number, lo = 0, hi = 1, indicator = false) => {
        const xx = q * (x + width * ((a + d) * 0.5 - 0.5))
        const yy = y + h * ((hi + lo) * 0.5 - 0.5)
        const w = width * (d - a), l = h * (hi - lo)
        const p: V[] = [
          [xx - w / 2, yy + l / 2, z],
          [xx + w / 2, yy + l / 2, z],
          [xx + w / 2, yy - l / 2, z],
          [xx - w / 2, yy - l / 2, z],
        ]
        rig.skin(indicator ? 0xffb143 : s > 0 ? 0xe2f5ff : 0xff3724, p, n, indicator ? 9 : s > 0 ? diode : brake)
        const out: V[] = [[0, 1, 0], [1, 0, 0], [0, -1, 0], [-1, 0, 0]]
        for (let i = 0; i < 4; i++) {
          const u = p[i], v = p[(i + 1) % 4]
          t.face([u, v, [v[0], v[1], z - s * 0.012], [u[0], u[1], z - s * 0.012]], alloy, out[i])
        }
      }
      if (!mid) lens(0, 1)
      else if (model === 0) {
        lens(0, 0.69, 0.32, 0.84)
        lens(0.72, 1)
      } else if (model === 1) {
        lens(0.04, 0.465)
        lens(0.535, 0.96)
      } else if (model === 2) {
        for (let j = 0; j < 3; j++) lens(j * 0.35, j * 0.35 + 0.3)
      } else if (model === 3) {
        lens(0, 1, 0.67, 1)
        lens(0.27, 1, 0, 0.48)
      } else if (model === 4) {
        lens(0, 0.84)
        lens(0.875, 1, -0.32, 1.25)
      } else {
        lens(0.05, 0.62, 0, 0.34)
        lens(0.05, 0.62, 0.53, 1)
        lens(0.68, 1)
      }
      lens(1 + 0.023 / width, 1 + 0.087 / width, 0.03, 0.97, true)
      if (!fine) continue
      for (const k of sides) {
        t.box(seal, [c, y + k * (h * 0.5 + 0.039), z - s * 0.016], [casting - 0.045, 0.029, 0.027], 0.007)
        t.box(b.livery, [c, y + k * (h * 0.5 + 0.04), z - s * 0.006], [casting - 0.073, 0.011, 0.018])
        const u = q * (x + width * 0.5 + 0.112)
        t.pipe(alloy, [u, y + k * h * 0.321, z - s * 0.013], [u, y + k * h * 0.321, z], 0.01, 8)
      }
    }
}

// The flight view uses the actual pressing, glazing and axle drawings.
// Each builder drops only the internals and subpixel hardware in this pass.
const bodies = [taxi, sweeper, tractor, shuttle, estate, coldChain]
export function distance(b: Car) {
  chassis(b)
  bodies[b.model](b)
  lights(b)
}
