import { Inlay, octagon } from '../../frontage/inlay'
import { finish } from '../../frontage/stock'
import { write } from '../../frontage/sign'
import type { Survey } from './survey'

// Cut all stripes, lights and lettering into a single partition before
// lowering it to the invert. No alpha overlays, centre bollards or lamps
// project above the landing datum, even on the largest carrier markings.
export function floor(s: Survey) {
  if (s.detail) return
  const { g, a, b, depth, theme, route } = s
  const base = theme === 'ice' ? 0x58666b : theme === 'alpine' ? 0x555859 : 0x64574e
  const pale = 0xe6dcca,
    amber = 0xdfa64e,
    light = s.lamp[0],
    seam = 0x2a3032
  const d = new Inlay(octagon(0, 0, a, b, 0), base)
  const r = b - 38
  const zone = (radius: number, color: number, m: number) =>
    d.cut(octagon(0, 0, radius, radius, radius * 0.38), color, m)
  // Two continuous access boulevards pass behind the flight line. The
  // transverse connector bends around the hot zone on both sides.
  for (const side of [-1, 1]) {
    d.stroke([side * (a - 22), -b + 30], [side * (a - 22), b - 30], 9.4, seam, finish.nonslip)
    d.stroke([-a + 30, side * (b - 22)], [a - 30, side * (b - 22)], 9.4, seam, finish.nonslip)
    d.stroke([-a + 32, side * (b - 15.79)], [a - 32, side * (b - 15.79)], 0.52, s.livery[0], finish.paint)
    for (const j of [-1, 1]) {
      d.stroke(
        [side * (a - 22.1), j * (b - 30.1)],
        [side * (a - 30.1), j * (b - 22.1)],
        9.516,
        seam,
        finish.nonslip,
      )
      d.stroke([-a + 31.4, side * (b - 22) + j * 4.13], [a - 31.4, side * (b - 22) + j * 4.13], 0.168, pale)
    }
    d.stroke([side * (r + 12), 0], [side * (a - 16), 0], 15.4, 0x474949, finish.nonslip)
    d.stroke([side * (r + 12), 0], [side * (a - 16), 0], 0.46, amber)
    // Two pairs of guidance bars lead towards the carrier mark. The
    // narrow illuminated lines are independent of layout scale.
    for (const j of [-1, 1]) {
      const z = j * r * 0.388
      d.stroke([side * r * 0.63, z], [side * (a - 54), z], 0.74, pale)
      d.stroke([side * r * 0.63, z + j * 0.97], [side * (a - 54), z + j * 0.97], 0.172, light, finish.guide)
    }
    for (let j = 0; j < 5; j++) {
      const x = side * (r + 13 + j * 3.76)
      d.stroke([x, -5.8], [x, 5.8], 1.297, pale)
    }
  }
  zone(r + 2.9, seam, finish.drainage)
  zone(r + 1.7, amber, finish.paint)
  zone(r + 1.08, base, finish.nonslip)
  zone(r, 0x323738, finish.refractory)
  zone(r - 2.29, s.livery[0], finish.paint)
  zone(r - 3.44, 0x484d4d, finish.refractory)
  zone(r * 0.724, pale, finish.paint)
  zone(r * 0.724 - 0.49, 0x464b4c, finish.refractory)
  // Broken square sights are legible from an approach at either end.
  for (const side of [-1, 1])
    for (const j of [-1, 1]) {
      const h = r * 0.388
      d.stroke([side * h, j * h], [side * h * 0.48, j * h], 1.01, pale)
      d.stroke([side * h, j * h], [side * h, j * h * 0.48], 1.01, pale)
      d.stroke([side * (r - 0.75), j * 2.7], [side * (r - 0.75), j * r * 0.43], 0.327, light, finish.guide)
    }
  for (const side of [-1, 1]) {
    d.stroke([-r * 0.36, side * (r - 0.77)], [r * 0.36, side * (r - 0.77)], 0.263, light, finish.guide)
    d.stroke([-r * 0.13, side * r * 0.819], [r * 0.13, side * r * 0.819], 0.63, amber)
  }
  write(d, route, 0, 0, Math.min(18, r * 0.238), pale)
  const pos = g.g.pos,
    start = pos.length
  g.heatedFloor(() => d.render(g))
  for (let i = start + 1; i < pos.length; i += 3) pos[i] = -depth
}
