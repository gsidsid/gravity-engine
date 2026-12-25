import { Shell, type Coating, pi } from '../vessel/geometry'
import { flightPaint as p } from '../vessel/finish'
import { type Skin, pressure, skin, region, trace, outward } from '../vessel/skin'
import { defaultHull, pressureBody, ramp, mix } from '../vessel/shape'

// A removable ablative overshoe follows the pressure fairing. All of this
// surface lies ahead of the editable loft and actuator sockets. Its forward
// support remains at x=12.66 m in the shock model.
export function entryShield() {
  const g = new Shell(true)
  const tile: Coating = [0x372c21, 0.79, 7]
  const fixed = pressureBody(defaultHull)
  for (const s of [-1, 1]) {
    const body = pressure(fixed, s)
    const guard: Skin = (u, v, d = 0) => {
      const a = pi * v
      const x = 10.994 - 0.722 * Math.sin(a) ** 2 - 0.996 * ramp(1.777, 2.621, a)
      return body(mix(x, 11.377, u), a, 0.054 + 0.093 * ramp(0, 0.44, u) + d)
    }
    const cap: Skin = (u, v, d = 0) => {
      const end = guard(1, v, d)
      const theta = mix(0.437, pi * 0.5, u)
      const r = Math.cos(theta) / Math.cos(0.437)
      return [12.66 - (1.283 * (1 - Math.sin(theta))) / (1 - Math.sin(0.437)), end[1] * r, end[2] * r]
    }
    for (let i = 0; i < 8; i++) {
      const a = i / 8,
        b = (i + 1) / 8
      const n = outward(s, pi * (a + b) * 0.5)
      skin(g, p.graphite, region(guard, [0, 0.086, a, b]), n, 2, 5)
      skin(g, p.steel, region(guard, [0.086, 0.108, a, b]), n, 1, 5)
      skin(g, tile, region(guard, [0.108, 1, a, b]), n, 11, 5)
      skin(g, tile, region(cap, [0, 1, a, b]), [0.74, n[1], n[2]], 23, 5)
      // Carbon-carbon nose petals are individually demountable.
      trace(g, p.graphite, (u) => cap(u * 0.729, a, 0.004), 0.011, 19, 5)
      trace(g, p.carbon, (v) => cap(0.727, mix(a, b, v), 0.006), 0.012, 6, 5)
      if (i === 3 || i === 5) {
        const lip = region(cap, [0.019, 0.123, a + 0.031, b - 0.031])
        skin(g, p.carbon, lip, n, 6, 4, { depth: 0.009 })
        trace(g, p.zinc, (u) => lip(0.23, 0.098 + 0.811 * u, 0.026), 0.016, 6)
      }
      skin(g, p.carbon, (u, v) => guard(0, mix(a, b, u), -0.141 * v), [-1, 0, 0], 5, 1)
      trace(g, i === 4 ? p.bronze : p.tungsten, (v) => guard(0.062, mix(a, b, v), 0.017), 0.022, 6)
      for (const t of [0.17, 0.81]) {
        trace(g, p.nickel, (v) => guard(0.072, mix(a, b, t + v * 0.046), 0.039), 0.019, 2, 6)
      }
    }
  }
  return g
}
