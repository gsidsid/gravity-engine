import { mast } from '../../citykit/fabric/mast'
import { type Yard, ink, zinc, bronze, sides } from './works'
import { lamp } from './radar'

// The two stacks bear independently on the existing concourse and
// freight blocks. Every setback is concentric. The joint between them
// has a single level crossing at the express lifts.
export function range(d: Yard) {
  mast(d, -120, -5, [
    [0, 176, 111, 88],
    [176, 570, 95, 77],
    [570, 756, 83, 67],
    [756, 874, 64, 54],
  ], 'core', 3)
  mast(d, 120, -5, [
    [0, 176, 111, 88],
    [176, 418, 94, 77],
    [418, 632, 76, 65],
  ], 'shaft', 4)
  passage(d)
  watch(d, -120, -5, 874)
  cooling(d)
}

function passage(d: Yard) {
  const { box, p, lip, glass, spine, mid, fine } = d
  box(p.dark, 9, 490.45, -5, 106, 4.9, 25.2, .46)
  box(spine, 9, 497.6, -5, 104.8, 9.8, 21.8)
  box(lip, 9, 503.51, -5, 106.5, 2.22, 24.93, .32)
  for (const a of sides) {
    box(glass, 9, 497.77, -5 + a * 10.99, 99.81, 5.31, .54)
    box(p.frame, 9, 495.05, -5 + a * 11.37, 101, .89, 1.43)
    if (!mid) continue
    for (let i = -5; i <= 5; i++) {
      const x = 9 + i * 7.39
      box(lip, x, 497.68, -5 + a * 11.36, .64, 9.63, .97)
      if (fine) box(zinc, x, 497.82, -5 + a * 11.86, .167, 7.6, .177)
    }
    box(ink, 9, 504.68, -5 + a * 6.84, 104, .618, 2.57)
    box(lip, 9, 505.04, -5 + a * 6.84, 103.45, .25, 1.92)
  }
}

// Square waveguide cabinets take the place of the projecting control
// room. The beacon stays under the surveyed 930 m upper limit.
export function watch(d: Yard, x: number, z: number, roof: number) {
  const { box, hull, lip, p, mid, fine, service, glass, ice } = d
  const span = ice ? 74 : 49.6
  box(p.frame, x, roof + 1.91, z, span + 11, 4.18, 54, .39)
  box(hull, x, (roof + 891.16) / 2, z, span, 883.22 - roof, 43.2, .42)
  box(service, x, 893.96, z, 27.2, 13.72, 23.6, .32)
  box(lip, x, 906.71, z, 15.14, 12.12, 12.4, .27)
  box(p.dark, x, 916.9, z, 8.68, 8.44, 7.52, .123)
  lamp(d, [x, 921.02, z], 8.78, 1.84)
  for (const a of sides) {
    box(glass, x, 883.83, z + a * 21.64, span - 6.2, 4.81, .56)
    box(p.dark, x, 893.92, z + a * 11.84, 24.72, 10.89, .41)
    if (!mid) continue
    for (let i = -5; i <= 5; i++) {
      box(lip, x + i * (span - 9) / 10, 883.86, z + a * 21.92, .248, 5.26, .3)
      box(d.alum, x + i * 2.05, 894.02, z + a * 12.11, .92, 9.89, .267)
      if (fine) for (const h of [891.81, 896.29])
        box(zinc, x + i * 2.05, h, z + a * 12.252, 1.18, .173, .13)
    }
    for (const h of [903, 906, 909]) box(ink, x, h, z + a * 6.21, 12.66, 1.02, .47)
  }
}

function cooling(d: Yard) {
  const { box, lip, p, service, hull, mid, fine } = d
  for (const a of sides) {
    const u = 120 + a * 29
    box(p.dark, u, 633.44, -5, 34, 3.19, 64, .37)
    box(service, u, 638.49, -5, 31, 7.22, 59, .34)
    box(hull, u, 643.78, -5, 28.41, 3.51, 56.93, .29)
    for (const e of sides) {
      box(ink, u, 645.54, -5 + e * 13.56, 21.49, .72, 20.87)
      box(lip, u, 638.67, -5 + e * 29.47, 24.32, 4.26, .58)
      if (!mid) continue
      for (let i = -4; i <= 4; i++)
        box(i % 4 ? lip : bronze, u + i * 2.28, 645.97, -5 + e * 13.56, .833, .32, 20.07)
      if (fine) for (let i = -3; i <= 3; i++)
        box(ink, u + i * 3.06, 638.67, -5 + e * 29.78, 2.39, 3.14, .18)
    }
    lamp(d, [u, 645.43, -5], 8.34, 1.21)
  }
}
