import { type V, type Coating, type Axes, Y } from '../../vessel/geometry'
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
  // The connector flange behind the optical pocket enters the pressed
  // end panel by 14 mm. The front edge and the socket have separate dies.
  let prior = ring(0, 0.045)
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
      else t.box(iron, at(0.036, 0, 0.032), [width + 0.17, h + 0.092, 0.041])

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
    if (mid) valance(b, s, z)
  }
}

// Existing bodywork carries the taxi chin intake, estate tail lift and
// reefer condenser. Leave those regions open. Build to the bumper plane
// rather than putting a grille on top of the older grille.
function valance(b: Car, s: number, z: number) {
  const { t, fine, model } = b
  const axes: Axes = [[0, 0, s], [s, 0, 0], Y]
  const at: Socket = (x, y, d = 0) => [x, y, z - s * d]
  // The end panel sits 31 mm behind the face of the lamp. All castings
  // seat on that same frame, independent of the number of working faces.
  const flange = (stock: Coating, x: number, y: number, w: number, h: number, cut: number) => {
    if (!fine) {
      t.box(stock, at(x, y, 0.026), [w, h, 0.034])
      return
    }
    t.loft(stock, [
      [-0.048, w * 0.5, h * 0.5, cut],
      [-0.016, w * 0.5, h * 0.5, cut],
      [-0.009, w * 0.5 - 0.007, h * 0.5 - 0.007, cut - 0.004],
    ], at(x, y), axes)
  }
  const window = (x: number, y: number, w: number) => {
    t.box(pane, at(x, y, 0.009), [w, 0.063, 0.015])
    for (const q of sides) {
      const k = x + q * (w / 2 - 0.037)
      t.pipe(steel, at(k, y, 0.008), at(k, y, -0.001), 0.024, 12)
      t.pipe(seal, at(k, y, 0.001), at(k, y, -0.003), 0.018, 12)
      t.pipe(pane, at(k, y, -0.002), at(k, y, -0.004), 0.012, 10)
    }
  }
  const vanes = (x: number, y: number, w: number, rows: number) => {
    if (!fine) return
    for (let j = 0; j < rows; j++) {
      const v = y + 0.033 * (j - (rows - 1) / 2)
      t.box(steel, at(x, v, 0.006), [w, 0.011, 0.019])
    }
  }
  const shield = (x: number, y: number, h: number) => {
    t.box(b.accent, at(x, y, 0.008), [0.078, h, 0.021])
    if (fine) t.box(alloy, at(x, y, -0.001), [0.047, h - 0.047, 0.006])
  }
  if (model === 0) {
    // The hire fleet carries two rangefinders, high and out of spray.
    if (s > 0) {
      flange(iron, 0, 0.611, 0.671, 0.133, 0.043)
      if (fine) window(0, 0.613, 0.488)
    } else {
      flange(iron, 0, 0.36, 1.48, 0.122, 0.049)
      vanes(0, 0.36, 0.584, 2)
      for (const q of sides) shield(0.546 * q, 0.36, 0.087)
    }
  } else if (model === 1) {
    // Flush suction screen at the front, quick-release water panel aft.
    const front = s > 0
    flange(iron, 0, 0.635, 0.706, 0.326, 0.064)
    if (front) {
      for (const q of sides) vanes(0.164 * q, 0.63, 0.235, 7)
    } else if (fine) {
      for (const q of sides) {
        const x = 0.169 * q
        t.pipe(steel, at(x, 0.637, 0.019), at(x, 0.637, 0.002), 0.092, 12)
        t.pipe(seal, at(x, 0.637, 0.005), at(x, 0.637, -0.001), 0.071, 12)
        t.box(b.accent, at(x, 0.637, -0.002), [0.083, 0.028, 0.006])
      }
    }
  } else if (model === 2) {
    // Two sacrificial shoes below the offsets of the fifth-wheel tractor.
    for (const q of sides) {
      flange(iron, q * 0.594, 0.408, 0.632, 0.169, 0.051)
      shield(q * 0.414, 0.408, 0.129)
      vanes(q * 0.661, 0.408, 0.307, 3)
    }
    if (s > 0) {
      flange(seal, 0, 0.762, 0.956, 0.374, 0.082)
      for (const q of sides) vanes(q * 0.222, 0.762, 0.367, 9)
    } else {
      flange(steel, 0, 0.621, 0.444, 0.282, 0.073)
      if (fine) {
        t.box(seal, at(0, 0.621, 0.008), [0.265, 0.17, 0.021])
        t.box(iron, at(0, 0.622, -0.001), [0.161, 0.071, 0.006])
      }
    }
  } else if (model === 3) {
    // Twin-ended coach. The array bridges the two emergency tow covers.
    flange(iron, 0, 0.62, 0.82, 0.207, 0.055)
    if (fine) window(0, 0.627, 0.572)
    flange(b.accent, 0, 0.35, 1.762, 0.148, 0.062)
    if (fine) for (const q of sides) {
      t.box(seal, at(q * 0.568, 0.349, 0.009), [0.373, 0.087, 0.017])
      t.box(steel, at(q * 0.568, 0.349, 0.001), [0.259, 0.032, 0.006])
    }
  } else if (model === 4 && s > 0) {
    // Split inlets straddle a road camera below the courier's bonnet.
    flange(iron, 0, 0.337, 1.46, 0.177, 0.054)
    for (const q of sides) vanes(0.45 * q, 0.337, 0.363, 3)
    if (fine) window(0, 0.336, 0.328)
  } else if (model === 5) {
    if (s < 0) {
      // A black footboard and tread inserts below the insulated doors.
      flange(iron, 0, 0.707, 0.912, 0.233, 0.054)
      vanes(0, 0.701, 0.771, 5)
    } else {
      for (const q of sides) {
        flange(b.accent, 0.845 * q, 0.416, 0.218, 0.192, 0.044)
        vanes(0.845 * q, 0.414, 0.139, 3)
      }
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
