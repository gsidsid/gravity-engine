// A covered funicular connects the pressure collars on the two sides of a
// ravine. Stations are measured between the actual ends of the two shells,
// including any orientation change. Keep both end planes open at the joins.
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { limbs, zinc } from '../../headhouses/section'
import { type V, type Coating, add, sub, mul } from '../../vessel/geometry'
import { stock, surface } from '../terminal/profiles'

export function link(g: Works, theme: PortTheme, a: readonly number[], b: readonly number[]) {
  const [x, z, y, , c, s] = a
  const dx = b[0] - x,
    dz = b[1] - z
  const cosine = c * b[4] + s * b[5],
    sine = c * b[5] - s * b[4]
  const run = c * dx - s * dz - 240 * cosine,
    shift = s * dx + c * dz + 240 * sine
  const rise = b[2] - y
  const at = (f: number, h: number, q: number): V => [
    240 * (1 - f) + (run + q * sine) * f,
    h + rise * f,
    q * (1 - f) + (shift + q * cosine) * f,
  ]
  const { shell, trim, glass, flank, frame, rib, light, dark } = stock[theme]
  const edge = (m: Coating, h0: number, z0: number, h1: number, z1: number, out: V) => {
    surface(g, m, at(0, h0, z0), at(0, h1, z1), at(1, h1, z1), at(1, h0, z0), out)
  }
  const t = g.g
  edge(frame, 34, -14, 34, 14, [0, -1, 0])
  edge(shell, 57, -14, 57, 14, [0, 1, 0])
  for (const side of limbs) {
    const outside: V = [0, 0, side]
    const levels = [34, 36.8, 37.42, 49.7, 53.4, 55, 57]
    const finishes = [rib, trim, glass, dark, frame, shell]
    for (let j = 0; j < levels.length - 1; j++)
      edge(finishes[j], levels[j], 14 * side, levels[j + 1], 14 * side, outside)
    t.beam(dark, at(0.022, 34, 10 * side), at(0.978, 34, 10 * side), 3.611, 3.822)
    t.beam(trim, at(0.012, 57, 11 * side), at(0.988, 57, 11 * side), 0.853, 2.181)
    t.beam(light, at(0.018, 51.1, 14.113 * side), at(0.982, 51.1, 14.113 * side), 0.538, 0.437)
    for (let i = 0; i < 6; i++) {
      const k = 0.023 + i * 0.159,
        n = k + 0.159
      t.beam(zinc, at(k + 0.0795, 36.12, 14 * side), at(k + 0.0795, 50, 14 * side), 0.493, 0.689)
      t.beam(
        theme === 'ice' ? rib : flank,
        at(k, 36 + 17 * (i % 2), 15 * side),
        at(n, 53 - 17 * (i % 2), 15 * side),
        1.378,
        i % 2 === 0 ? 1.511 : 1.768,
      )
    }
    const lamp = at(0.5, 51.1, 14.5 * side)
    g.lamp(lamp, theme === 'alpine' ? 0xc7ecff : 0xffc083, 3.74, -1)
  }
  const truss = theme === 'badlands' ? trim : rib
  for (let j = 0; j < 4; j++) {
    const k = 0.023 + 0.318 * j
    t.beam(truss, at(k, 57, 15.41), at(k, 57, -15.41), 2.56, 2.474)
    for (const side of limbs)
      t.beam(truss, at(k, 33.3, 14.735 * side), at(k, 57.364, 14.735 * side), 2.017, 2.383)
  }
  // An underslung reaction frame gets deeper with increasing incline.
  const span = sub(at(1, 34, 0), at(0, 34, 0))
  const knee = add(at(0, 34, 0), mul(span, rise > 0 ? 0.35 : 0.65))
  knee[1] -= 5.5 + 0.146 * Math.abs(rise)
  for (const side of limbs) {
    const tip = add(knee, [0, 0, 8 * side])
    t.beam(frame, at(0.03, 34, 10 * side), tip, 2.057, 1.931)
    t.beam(frame, tip, at(0.97, 34, 10 * side), 2.171, 1.845)
    t.beam(flank, tip, [tip[0], tip[1] + 6 + 0.146 * Math.abs(rise), tip[2]], 2.74, 2.62)
  }
}
