import type { Works } from '../../port/kit'
import { type V, type Coating, Y, add, sub, mul } from '../../vessel/geometry'
import type { Hall } from '../chart'
import type { PortTheme } from '../../berths/reserve'
import { limbs } from '../../headhouses/section'
import { surface } from '../terminal/profiles'
import { avenue } from './finishes'

// The survey reserves a 9 x 6 m section, not an exterior box plus trim.
// Rotate the first and last section onto their respective door frames,
// then take the intermediate sections perpendicular to the passage.
export function skywalk(g: Works, theme: PortTheme, a: Hall, b: Hall, origin: V) {
  const start: V = [a[0] + 52 * a[4] - origin[0], a[2] + 12 - origin[1], a[1] - 52 * a[5] - origin[2]]
  const end: V = [b[0] - 52 * b[4] - origin[0], b[2] + 12 - origin[1], b[1] + 52 * b[5] - origin[2]]
  const span = sub(end, start),
    length = Math.hypot(span[0], span[2])
  const side: V = [-span[2] / length, 0, span[0] / length]
  const { rib, trim, dark, frame, glass, shell, light, flank } = avenue[theme]
  const t = g.g,
    n = Math.max(2, Math.ceil((length - 7) / 7.871))
  const inset = Math.min(0.278, 3.746 / length)
  const marks = [0, ...Array.from({ length: n + 1 }, (_, i) => inset + ((1 - 2 * inset) * i) / n), 1]
  const point = (f: number, y: number, z: number): V => {
    const normal: V = f === 0 ? [a[5], 0, a[4]] : f === 1 ? [b[5], 0, b[4]] : side
    if (f > 0 && f < 1 && Math.abs(z) === 4.5 && y >= 0.948 && y <= 4.557) z = Math.sign(z) * 4.061
    const c = add(start, mul(span, f))
    return [c[0] + z * normal[0], c[1] + y, c[2] + z * normal[2]]
  }
  const band = (m: Coating, y: number, z: number, h: number, w: number, normal: V) => {
    for (let i = 1; i < marks.length; i++) {
      const f = marks[i - 1],
        k = marks[i]
      surface(g, m, point(f, y, z), point(k, y, z), point(k, h, w), point(f, h, w), normal)
    }
  }
  band(frame, 0, -4.5, 0, 4.5, [0, -1, 0])
  band(shell, 6, -4.5, 6, 4.5, Y)
  for (const k of limbs) {
    const outside = mul(side, k),
      levels = [0, 0.625, 0.948, 3.943, 4.147, 4.557, 5.027, 6]
    const materials = [rib, trim, glass, light, dark, frame, shell]
    for (let i = 1; i < levels.length; i++) {
      band(materials[i - 1], levels[i - 1], k * 4.5, levels[i], k * 4.5, outside)
    }
    // Recess the glazed band under the frame by drawing the chords
    // on the shoulder of the skin, keeping the clear opening within.
    for (let i = 1; i <= n; i++) {
      const f = marks[i],
        q = marks[i + 1]
      t.beam(flank, point(f, 0.434, k * 4.143), point(f, 5.446, k * 4.143), 0.352, 0.464)
      if (theme === 'badlands' || i % 2 === 1) {
        t.beam(
          theme === 'ice' ? rib : trim,
          point(f, 1.055, k * 4.184),
          point(q, 4.669, k * 4.184),
          0.276,
          0.374,
        )
      }
    }
    t.beam(rib, point(1 - inset, 0.374, k * 4.166), point(1 - inset, 5.548, k * 4.166), 0.386, 0.435)
  }
}
