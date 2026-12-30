import { citadel } from '../../citykit/harbours/citadel'
import { type Yard, ink, zinc, sides } from './works'
import { lamp } from './radar'

export function range(d: Yard) {
  citadel(d)
  watch(d, -62, -7, 874)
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
