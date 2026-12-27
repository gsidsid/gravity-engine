import { mast } from '../../citykit/fabric/mast'
import { type Yard, ink, zinc, sides } from './works'
import { lamp } from './radar'
import { watch } from './range'

// Equal polar abutments carry two independent upright buildings. The
// starboard one rises above the windward partner. Each smaller storey
// rests entirely on its predecessor.
export function shelf(d: Yard) {
  mast(d, 119, -3, [
    [0, 212, 112, 89],
    [212, 582, 103, 82],
    [582, 762, 87, 72],
    [762, 877, 76, 63],
  ], 'core', 4)
  mast(d, -119, -3, [
    [0, 212, 112, 89],
    [212, 582, 103, 82],
    [582, 734, 86, 72],
  ], 'shaft', 8)
  heatTrunk(d)
  watch(d, 119, -3, 877)
  deicers(d)
}

// Insulated heat main directly between the lift shafts. Two removable
// lids on a level bed leave an open return path underneath.
function heatTrunk(d: Yard) {
  const { box, lip, alum, p, mid, fine } = d
  box(p.dark, 0, 524, -3, 72, 8.95, 20, .368)
  box(lip, 0, 529.314, -3, 71.86, 1.86, 19.48, .2)
  for (const a of sides) {
    box(alum, 0, 524.31, -3 + a * 9.96, 70.58, 5.7, .84, .106)
    box(p.frame, 0, 530.37, -3 + a * 4.91, 70.02, .64, 7.53)
    if (!mid) continue
    for (let i = -3; i <= 3; i++) {
      const x = i * 6.45
      box(lip, x, 524.23, -3 + a * 10.37, .56, 6.67, .28)
      box(ink, x, 530.77, -3 + a * 4.91, .37, .24, 7.66)
      if (fine) box(zinc, x, 524.14, -3 + a * 10.51, .17, 4.42, .13)
    }
  }
}

function deicers(d: Yard) {
  const { box, p, lip, hull, mid, fine } = d
  for (const a of sides) {
    const z = -3 + a * 28
    box(p.dark, -119, 735.81, z, 94, 3.84, 31.67, .511)
    box(lip, -119, 740.58, z, 91, 6.04, 29.26, .43)
    box(hull, -119, 745.52, z, 88.4, 4.19, 26.45, .398)
    for (const h of sides) {
      const x = -119 + h * 21.4
      box(p.frame, x, 747.66, z, 39.1, .82, 19.26)
      box(d.service, x, 740.74, z + a * 14.59, 38.05, 3.76, .48)
      if (!mid) continue
      for (let j = -5; j <= 5; j++) {
        box(j % 5 ? lip : d.feature, x + j * 3.36, 748.13, z, 1.7, .27, 18.42)
        if (fine) box(ink, x + j * 3.36, 740.66, z + a * 14.88, 2.15, 3.2, .21)
      }
    }
    lamp(d, [-119, 747.51, z], 6.57, 1.29)
  }
}
