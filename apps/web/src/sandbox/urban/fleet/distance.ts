import { fascia } from '../../citykit/mobility/roadFascia'
import { type V, type Coating } from '../../vessel/geometry'
import { brake, diode } from '../../motorpool/shop'
import { type Car, sides, lamps, iron, alloy, seal, pane, steel } from './schedule'
import { chassis } from './running'
import { taxi, shuttle } from './passenger'
import { sweeper, tractor } from './working'
import { estate, coldChain } from './couriers'

// Outward distance from the registration point, vertical offset, return
// into the bumper. The reflector is 14 mm deep. Emitters terminate at
// the measured spill plane, 5 mm inside the surveyed vehicle length.
type Socket = (u: number, h: number, depth?: number) => V
function cartridge(b: Car, p: Socket, q: number, s: number, width: number, height: number) {
  const { t, fine, model } = b
  const rearEstate = model === 4 && s < 0
  const top = height / 2 + (model === 4 ? 0.066 : 0.049)
  const bottom = rearEstate ? -0.061 : -height / 2 - 0.048
  const ci = [0.023, 0.036, 0.025, 0.012, 0.028, 0.017][model]
  const co = [0.042, 0.021, 0.037, 0.049, 0.017, 0.032][model]
  const ring = (inset: number, depth: number) => {
    const u = -width * 0.5 - 0.049 + inset, v = width * 0.5 + 0.121 - inset
    const a = bottom + inset, d = top - inset
    const i = Math.max(0.006, ci - inset / 2), k = Math.max(0.006, co - inset / 2)
    return [
      p(u+i, a, depth), p(v-k, a, depth), p(v, a+k, depth), p(v, d-k, depth),
      p(v-k, d, depth), p(u+i, d, depth), p(u, d-i, depth), p(u, a+i, depth),
    ]
  }
  // The connector flange behind the optical pocket enters the recessed
  // end panel by 11 mm. The front edge and the socket have separate dies.
  let prior = ring(0, 0.169)
  t.face(prior, iron, [0, 0, -s])
  const seam = (inset: number, depth: number, stock: Coating) => {
    const next = ring(inset, depth)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      const a = prior[i], d = prior[j]
      const hint: V = inset ? [0, 0, s] : [q * (d[1] - a[1]), q * (a[0] - d[0]), 0]
      t.face([a, d, next[j], next[i]], stock, hint)
    }
    prior = next
  }
  if (fine) {
    seam(0, 0.007, seal)
    seam(0.007, 0, steel)
    seam(0.012, 0, b.theme === 'ice' ? b.livery : iron)
    seam(0.016, 0.004, alloy)
    seam(0.021, 0.014, seal)
  } else seam(0.012, 0.014, iron)
  t.face(prior, pane, [0, 0, s])
}

// In the flight drawing a lamp and its indicator share one backing.
// On approach the branches resolve independently. Keep the UV circuit
// IDs identical to the service stock so braking and turns stay in sync.
export function lights(b: Car) {
  const { rig, id, model, mid, fine, t } = b
  const [x, y, f, r] = lamps[model]
  for (const s of sides) {
    const z = s === 1 ? f : r
    const n: V = [0, 0, s]
    const width = id === 0 ? 0.307 : id === 2 ? 0.332 : 0.365
    const h = (id === 0 ? 0.067 : id === 1 ? 0.127 : 0.104) * (s === 1 ? 1 : 0.83)
    for (const q of sides) {
      // The tractor's outboard rear posts carry the trailer buffers.
      // Tuck the indicator inside the post, retaining the inboard datum.
      const tuck = s < 0 && model === 2 && mid ? 0.709 : 1
      const at: Socket = (u, v, d = 0) => [q * (x + (u > 0 ? u * tuck : u)), y + v, z - s * d]
      if (mid) cartridge(b, at, q, s, width, h)
      else t.box(iron, at(0.036, 0, 0.089), [width + 0.17, h + 0.092, 0.156])

      // Fractional limits relative to one headlight, mirrored at the grille.
      const lens = (a: number, d: number, lo = 0, hi = 1, indicator = false) => {
        const l = width * (a - 0.5), u = width * (d - 0.5)
        const v = h * (lo - 0.5), w = h * (hi - 0.5)
        const p: V[] = [
          at(l, w), at(u, w), at(u, v), at(l, v),
        ]
        rig.skin(indicator ? 0xffb143 : s > 0 ? 0xe2f5ff : 0xff3724, p, n, indicator ? 9 : s > 0 ? diode : brake)
        const out: V[] = [[0, 1, 0], [q, 0, 0], [0, -1, 0], [-q, 0, 0]]
        for (let i = 0; i < 4; i++) {
          const u = p[i], v = p[(i + 1) % 4]
          t.face([u, v, [v[0], v[1], z - s * 0.016], [u[0], u[1], z - s * 0.016]], alloy, out[i])
        }
      }
      if (!mid) lens(0, 1)
      else if (model === 0) {
        lens(0, 0.69, s > 0 ? 0.32 : 0.64, 0.89)
        if (fine && s < 0) lens(0.39, 0.69, 0.08, 0.31)
        lens(0.72, 1)
      } else if (model === 1) {
        for (const a of [0.04, 0.535]) {
          lens(a, a + 0.425, 0, fine ? 0.72 : 1)
          if (fine) lens(a + 0.021, a + 0.404, 0.81, 1)
        }
      } else if (model === 2) {
        for (let j = 0; j < 3; j++) {
          const u = j * 0.35
          lens(u, u + 0.3, fine ? 0.21 : 0, 1)
          if (fine) lens(u + 0.01, u + 0.29, -0.041, 0.127)
        }
      } else if (model === 3) {
        lens(0, 1, 0.67, 1)
        if (fine) for (let j = 0; j < 4; j++) lens(0.27 + j * 0.19, 0.427 + j * 0.19, 0, 0.48)
        else lens(0.27, 1, 0, 0.48)
      } else if (model === 4) {
        lens(0, 0.84, s > 0 ? 0.06 : 0.67, 1)
        if (fine && s < 0) lens(0.14, 0.84, 0.02, 0.33)
        lens(0.875, 1, s > 0 ? -0.24 : -0.08, 1.25)
      } else {
        lens(0.05, 0.62, 0, 0.34)
        lens(0.05, 0.62, 0.53, 1)
        lens(0.68, 1)
      }
      if (fine) for (let j = 0; j < 2; j++) {
        const u = 1 + (0.021 + 0.034 * j) / width
        lens(u, u + 0.025 / width, 0.07, 0.93, true)
      }
      else lens(1 + 0.023 / width, 1 + 0.081 / width, 0.03, 0.97, true)
      if (!fine) continue
      for (const u of [-width * 0.5 + 0.014, width * 0.5 + 0.032]) {
        const v = h * 0.5 + 0.015
        t.pipe(steel, at(u, v, 0.017), at(u, v, 0.005), 0.008, 8)
        t.pipe(iron, at(u, v, 0.006), at(u, v, 0.003), 0.004, 6)
      }
    }
    fascia(b, s)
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
