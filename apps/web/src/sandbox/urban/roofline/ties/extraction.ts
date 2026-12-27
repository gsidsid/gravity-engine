import { type District, seal, zinc, bronze, signs } from '../../commons/district'
import { type V, type Axes, X, Y, Z, tau } from '../../../vessel/geometry'
import type { Frame } from './survey'

const up: Axes = [Y, Z, X]

// Fire shutters on the humid links and discharge fans above the
// noisy ones. Only their intake well is open. The downstand returns
// into its own narrow plenum, safely above the passage ceiling.
export function extraction(d: District, b: Frame) {
  const { t, p, ice, dry, fine } = d
  const { at, width, depth } = b
  const wheel = fine ? 18 : 8
  const base = 0.084
  const c = at(0.5, 0.5, 0)
  const r = Math.min(1.873, width * 0.318, depth * 0.329)
  const bore = r * 0.736
  const cap = ice ? p.shell : dry ? bronze : zinc
  t.face(b.quad(0, 1, 0, 1, base), d.shadow, Y)
  t.turn(
    cap,
    c,
    [
      [base - 0.016, r],
      [0.313, r * 0.911],
      [0.341, bore],
    ],
    wheel,
    up,
  )
  t.turn(
    seal,
    c,
    [
      [0.341, bore],
      [0.113, bore],
      [0.113, 0],
    ],
    wheel,
    up,
  )
  // The safety cross is in the longitudinal frame of this particular
  // passage. Its ends are seated in the aluminium section.
  const x = at(1, 0.5, 0),
    len = Math.hypot(x[0] - c[0], x[2] - c[2])
  const u = (x[0] - c[0]) / len,
    v = (x[2] - c[2]) / len
  const point = (l: number, z: number, h: number): V => [
    c[0] + u * l - v * z,
    c[1] + h,
    c[2] + v * l + u * z,
  ]
  t.beam(p.frame, point(-r * 0.869, 0, 0.358), point(r * 0.869, 0, 0.358), 0.098, 0.142)
  t.beam(d.accent, point(0, -r * 0.872, 0.385), point(0, r * 0.872, 0.385), 0.091, 0.121)
  if (!fine) return
  t.pipe(p.rib, point(0, 0, 0.099), point(0, 0, 0.27), bore * 0.226, 12, bore * 0.187)
  const number = ice ? 9 : 7
  for (let j = 0; j < number; j++) {
    const theta = (tau * j) / number
    const leaf = (f: number, angle: number, h: number) =>
      point(f * Math.cos(theta + angle), f * Math.sin(theta + angle), h)
    t.face(
      [
        leaf(bore * 0.17, 0.03, 0.152),
        leaf(bore * 0.93, 0.11, 0.174),
        leaf(bore * 0.94, 0.411, 0.274),
        leaf(bore * 0.143, 0.574, 0.245),
      ],
      zinc,
      Y,
    )
  }
  const ribs = Math.min(6, Math.max(2, Math.floor(bore / 0.177)))
  for (let i = 1; i <= ribs; i++)
    for (const sign of signs) {
      const a = (bore * sign * i) / (ribs + 1)
      const l = Math.sqrt((r * 0.827) ** 2 - a * a)
      t.beam(p.flank, point(a, -l, 0.341), point(a, l, 0.341), 0.079, 0.048)
    }
  for (let j = 0; j < 8; j++) {
    const k = (j * tau) / 8 + 0.221
    const at = (h: number) => point(r * 0.843 * Math.cos(k), r * 0.843 * Math.sin(k), h)
    t.pipe(ice ? bronze : p.frame, at(0.309), at(0.363), 0.053, 6)
  }
}
