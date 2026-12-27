// The walk shares a pair of buried service centres. The pressure tube
// ends on a flat, accessible face behind each foundation. Its collar,
// seat and the captive screws stay entirely on the pier side.
import { add, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Bed, blade, branch, out, sides, polar, shade, up } from './botany.ts'
import { iron, brass, dull, pipe, gasket, cloth } from './marsh.ts'
import { socketHead, tau } from '../form.ts'
import { spray } from './epiphytes.ts'

export const rail = 2.348
export const felt = metal.grit(0x39392e)
const root = metal.grit(0x7b775d)
const drytip = metal.grit(0x886e4d)

export function mistPorts(b: Bed, z: number) {
  const { g, fine } = b,
    n = fine ? 20 : 9
  for (const s of sides) {
    const p: V = [s * rail, 0.386, -1.609]
    g.pipe(pipe, p, [p[0], p[1], z], 0.087, n)
    g.band(gasket, p, 0.018, 0.097, 0.127, 0.078, 0.008, n, out)
    g.band(s === 1 ? iron : brass, p, 0.039, 0.114, 0.139, 0.083, 0.012, n, out)
    g.band(dull, p, 0.108, 0.163, 0.103, 0.081, 0.007, 8, out)
    if (!fine) continue
    for (let i = 0; i < 5; i++) {
      const t = (tau * i) / 5
      socketHead(g, add(p, [0.103 * Math.cos(t), 0.103 * Math.sin(t), 0.018]), [0, 0, -1], 0.011)
    }
  }
}

// At a liquid feed, drill a stepped needle into the distributor. A
// serrated knurl and a small nozzle remain distinct from the feed pipe.
export function emitter(b: Bed, p: V) {
  const { g, fine } = b,
    n = fine ? 13 : 7
  g.band(pipe, p, -0.102, 0.022, 0.042, 0, 0.006, n, up)
  g.band(brass, p, -0.116, -0.079, 0.051, 0, 0.006, 8, up)
  g.band(cloth, p, -0.147, -0.112, 0.031, 0, 0.004, n, up)
  if (!fine) return
  g.band(dull, p, -0.163, -0.132, 0.016, 0.005, 0.002, 9, up)
  for (let j = 0; j < 8; j++) {
    const at = add(p, polar((j * tau) / 8, 0.041, -0.067))
    g.pipe(iron, at, add(at, [0, 0.043, 0]), 0.004, 5)
  }
}

export function rosette(b: Bed, p: V, bearing: number, k: number, scale: number) {
  // Cold cultivars splay in broad fans toward the warm wall. Desert
  // specimens wrap their long leaves around the exposed root felt.
  const { fine, leaves, dust, g } = b
  const count = fine ? 19 : 11
  g.turn(
    felt,
    p,
    [
      [-0.057, 0],
      [-0.036, 0.165],
      [0.017, 0.129],
      [0.062, 0],
    ],
    fine ? 19 : 9,
    up,
  )
  for (let j = 0; j < count; j++) {
    const t = j / count
    const a = bearing + Math.sin(j * 2.39996 + 0.83 * k) * (dust ? 1.817 : 1.65)
    const seat = add(p, polar(a, 0.071 + 0.053 * Math.sin(j), 0.003))
    const reach = 0.134 + scale * (dust ? 0.163 : 0.206) + 0.083 * Math.cos(j * 4.191)
    const d = (dust ? 0.258 : 0.168) - t * (dust ? 0.463 : 0.618)
    blade(
      b,
      j === 7 ? drytip : leaves[(j % 3) + 1],
      leaves[0],
      seat,
      a,
      reach,
      d,
      0.176 * scale + 0.067 * Math.cos(5.34 * k + j),
      dust ? 0.045 : 0.072,
      dust ? 0.293 : 0.437,
    )
  }
  const roots = fine ? 13 : 4
  for (let i = 0; i < roots; i++) {
    const a = bearing + 1.464 * Math.sin(4.18 * k + 2.396 * i)
    const p0 = add(p, polar(a, 0.061, -0.019)),
      length = 0.18 + 0.293 * (0.51 + 0.47 * Math.sin(k + i * 3.421))
    const q = add(p0, polar(a, 0.107, -0.021))
    const bend = add(q, polar(a + 0.07, 0.089, -0.122))
    const end = add(bend, polar(a + 0.71, 0.037, -length))
    branch(
      b,
      shade(root, 1 + 0.193 * Math.cos(k * 5 + i)),
      fine ? 6 : 4,
      [p0, 0.014],
      [q, 0.014],
      [bend, 0.01],
      [end, 0.006],
      [add(end, polar(a - 0.412, 0.041, -0.031)), 0.002],
    )
  }
  spray(b, add(p, [0.017, 0.014, 0.015]), bearing + 0.616, scale)
  spray(b, add(p, [-0.022, 0.018, -0.053]), bearing - 0.744, scale * 0.787)
}
