import { type V, type Coating } from '../../../vessel/geometry'
import { tile } from '../../../port/kit'
import { sweep } from '../../terminal/profiles'
import { type Yard, ink, rib, bronze, ruby, zinc, sides } from '../works'

// The stepped concrete edge returns onto the terminal at z160. Sections
// narrow below the edge to leave space for deck bearings and intake bays.
export function edge(d: Yard) {
  const { g, t, p, hull, lip, spine, alum, mid, fine, feature, glass, service, light } = d
  const profile: [number, number, Coating][] = [
    [0, 0, hull],
    [0.124, -1.42, lip],
    [1.37, -2.73, feature],
    [1.37, -4.79, rib],
    [3.02, -5.37, ink],
    [9.51, -6.46, glass],
    [9.51, -14.46, ink],
    [3.81, -15.24, spine],
    [3.81, -18.32, lip],
    [7.78, -21.94, ink],
    [15.45, -23.42, p.frame],
    [15.45, -40.21, service],
    [10.47, -46.3, spine],
    [10.47, -48, spine],
  ]
  for (const s of [-1, 0, 1]) {
    const P = (x: number, y: number, k: number): V =>
      s ? [s * (336 - k), y, 349 + x] : [x, y, 538 - k]
    const n: V = [s, 0, s ? 0 : 1]
    const at = (j: number, k: number) => {
      const [u, y] = profile[j]
      return P((s ? 189 : 336) * k - (s && k === -1 ? 0 : u * k), y, u)
    }
    for (let i = 1; i < profile.length; i++) {
      const [u, y] = profile[i - 1],
        [r, h] = profile[i]
      d.quad(profile[i - 1][2], at(i - 1, -1), at(i - 1, 1), at(i, 1), at(i, -1), [
        n[0],
        (u - r) / (y - h),
        n[2],
      ])
    }
    const count = s ? 7 : 13,
      step = (s ? 336 : 618) / count
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5 - 0.5 * count) * step
      const pier = x - step * 0.438
      const beam = (
        m: Coating,
        x: number,
        y: number,
        k: number,
        w: number,
        h: number,
        a: number,
        r = 0,
      ) => t.box(m, P(x, y, k), s ? [a, h, w] : [w, h, a], r)
      const reveal = (m: Coating, x: number, y: number, k: number, w: number, h: number) => {
        t.face(
          [
            P(x - w / 2, y - h / 2, k),
            P(x - w / 2, y + h / 2, k),
            P(x + w / 2, y + h / 2, k),
            P(x + w / 2, y - h / 2, k),
          ],
          m,
          n,
        )
      }
      // The threshold can hide the painted bar count at low angles.
      // Repeat it in the gallery facing the pilot, one or two lit slots
      // in a setback hood. The housing seats into the clerestory.
      if (!s && (i === 2 || i === 10)) {
        const centre = Math.sign(x) * 196
        const bars = x < 0 ? [0] : [-.641, .641]
        beam(ink, centre, -8.3, 6.403, 22.7, 3.286, 6.514)
        beam(lip, centre, -6.622, 6.212, 23.06, .271, 7.44)
        beam(service, centre, -9.937, 6.224, 22.84, .314, 6.885)
        for (const b of bars) {
          beam(rib, centre, -8.302+b, 3.076, 20.578, 1.107, .436)
          beam(light, centre, -8.302+b, 2.825, 19.355, .777, .127)
          if (mid) for (let k = -3; k <= 3; k++)
            beam(zinc,centre+k*2.535,-8.302+b,2.789,.085,.841,.182)
        }
        for (const q of sides) {
          beam(hull, centre+q*10.843, -8.3, 3.014, .895, 3.217, .622)
          if (fine) {
            for (const end of sides)
              t.pipe(zinc,P(centre+q*10.843,-8.3+end*1.041,2.804),
                P(centre+q*10.843,-8.3+end*1.041,2.588),.098,8)
          }
        }
      } else reveal(i % 4 === 1 ? d.fire : light, x, -8.06, 9.42, step * 0.78, 0.586)
      reveal(i % 3 === 1 ? feature : alum, x, -17.14, 3.73, step * 0.71, 0.695)
      const web = (k: number, y: number, u: number, r: number): V[] => [
        P(pier - u, y, k + r),
        P(pier + u, y, k + r),
        P(pier + u, y, k - r),
        P(pier - u, y, k - r),
      ]
      sweep(
        g,
        [web(5.28, -5.66, 2.54, 2.27), web(9.45, -22.8, 3.46, 3.02), web(13.76, -47.97, 4.01, 3.29)],
        [service, lip, spine, lip],
        p.frame,
      )
      if (i % 3 === 0) {
        reveal(ruby, x, -0.79, 0.027, 6.09, 0.487)
        g.lamp(P(x, -0.82, 0), 0xff522d, 4.8, 1)
      }
      if (!mid) continue
      const a = x + step * 0.022
      const tall = i % 3 !== 1
      const h = tall ? 12.67 : 8.515
      const w = tall ? step * 0.531 : step * 0.703
      const y = -31.663
      beam(ink, a, y, 14.971, w + 3.776, h + 2.54, 1.556, 0.54)
      beam(service, a, y, 14.176, w + 1.797, h + 1.605, 0.89)
      beam(lip, a, y + h * 0.5, 13.166, w + 2.86, 1.937, 5.32, 0.307)
      const door = (x: number, y: number): V => P(a + x * w, -32.02 + y * h, 13.66)
      g.sheet(
        tall ? tile.shutter : tile.vent,
        tall ? 0x949995 : 0x444f55,
        [door(-0.5, 0.5), door(0.5, 0.5), door(0.5, -0.5), door(-0.5, -0.5)],
        n,
      )
      reveal(d.dim, a, y + h * 0.5 - 0.697, 10.417, w * 0.658, 0.29)
      for (const q of sides) {
        const u = a + q * (w * 0.5 + 1.677)
        beam(alum, u, y, 13.203, 1.61, h + 2.258, 3.822)
        reveal(feature, u, y, 11.197, 1.08, h * 0.816)
        beam(rib, u, -11.338, 8.2, 0.74, 9.194, 4.502)
        if (tall) t.beam(spine, P(u, -38.3, 12.603), P(u + q * 1.81, -18.48, 4.811), 2.118, 1.938)
      }
      // Gallery sills, service grids, and the shadow beneath the lip.
      beam(p.frame, a, -13.89, 7.34, step * 0.753, 0.742, 5.421)
      beam(ink, a, -2.337, 1.27, step * 0.58, 1.149, 0.853)
      reveal(i % 4 ? light : d.fire, a, -2.42, 0.693, step * 0.533, 0.274)
      for (let k = 0; k < 7; k++)
        beam(zinc, a + (k - 3) * step * 0.109, -10.527, 8.883, 0.327, 7.907, 1.578)
      if (!fine) continue
      for (let j = 0; j < 4; j++) {
        const b = a + step * (j - 1.5) * 0.174
        reveal(d.sheen, b, -10.428, 9.451, step * 0.166, 3.713)
        reveal(j === 0 ? d.dim : d.fire, b, -11.538, 9.408, step * 0.139, 0.134)
      }
      for (const q of sides) {
        const offset = a + q * w * 0.42
        beam(rib, offset, y - 1.084, 13.35, 0.477, h * 0.713, 0.943)
        beam(zinc, offset, y - 1.084, 12.88, 0.224, h * 0.638, 0.05)
        for (const dh of [-1.23, 1.23]) reveal(d.fire, offset, y + dh, 12.83, 0.171, 0.236)
        const conduit = P(a + q * step * 0.405, -3.439, 1.643)
        t.pipe(bronze, conduit, P(a + q * step * 0.405, -4.774, 1.643), 0.173, 6)
      }
      for (let j = 0; j < 11; j++) {
        const b = a + (j - 5) * step * 0.069
        beam(lip, b, -12.974, 5.015, 0.077, 1.146, 0.106)
        if (j % 2 === 0) reveal(ink, b, -17.135, 3.664, 0.221, 1.058)
      }
      t.pipe(zinc, P(a - step * 0.348, -12.458, 5.015), P(a + step * 0.348, -12.458, 5.015), 0.077, 6)
      reveal(d.dim, a, -13.969, 4.594, step * 0.634, 0.099)
    }
  }
}
