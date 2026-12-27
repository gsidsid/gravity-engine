import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Workface, type Bay, graphite, zinc, recess } from './workface'

const basalt = metal.grit(0x454a4a)
const bronze = metal.satin(0x997153)
const jade = metal.enamel(0x37625b)
const blue = metal.enamel(0x375563)

// Embassy. The two load-bearing piers run uninterrupted from the transfer
// slab to the office block. The hall itself sits a full structural bay
// behind the weather line, with narrower reading rooms at either end.
export function civicPortico(w: Workface) {
  const { site, extent, pocket, pad, sheet, surround } = w
  const { rock, chalk, cheek, copper, ice, paper, lod, fine, style } = site
  const back = 6.94
  const base = 2.61, top = 42.43, edge = 28.34
  const aisle = copper ? 14.76 : ice ? 9.94 : 12.36
  const width = ice ? 6.17 : copper ? 3.32 : 4.21
  const dye = ice ? blue : copper ? bronze : jade
  pocket(extent, [-edge, edge, base, top], 0, back, .846, 3.54, rock, chalk, basalt)
  for (const s of [-1, 1]) {
    const outer = s * (aisle + width)
    const l = s < 0 ? -edge : outer, r = s < 0 ? outer : edge
    const a = s < 0 ? outer : aisle, b = s < 0 ? -aisle : outer
    const y = ice ? 10.68 : copper ? 9.91 : 11.32
    const h = y + (ice ? 21.6 : copper ? 14.4 : 25.2)
    const slot: Bay = [l + 1.66, r - 1.66, y, h]
    pocket([l, r, base, top], slot, back, back + 1.06, .32, 0, cheek, dye)
    sheet(slot, back + 1.06, tile.glazing, style.frame)

    // The pilasters replace the wall at the bearing, leaving the reveals
    // on either side in shadow. Their foot and head bear on the pocket.
    const nose = ice ? 1.34 : .99
    pad([a, b, base, top], nose, back, chalk, 0, rock)
    if (!lod) continue
    const joint = s < 0 ? a + width * .31 : b - width * .31
    const chase = ice ? .81 : copper ? .25 : .37
    pad([joint - chase, joint + chase, base + .47, top - .43], nose - .21, nose, dye, .167)
    pad([joint - .074, joint + .074, y + 1.32, h - 2.74], nose - .27, nose - .21,
      ice ? paper : zinc)
    if (fine) {
      // Clamped stone courses on the aisle side have replaceable shoes.
      const edge = s < 0 ? b - .35 : a + .35
      for (const floor of [base + 1.3, 17.432, 33.737]) {
        pad([edge - .194, edge + .194, floor, floor + 3.12], nose - .117, nose, cheek, .089)
        pad([edge - .109, edge + .109, floor + .372, floor + .533], nose - .154, nose - .117, zinc)
      }
    }
    if (copper) {
      // Deep ventilated ceramic shutters protect only the side reading
      // rooms. Their air gaps end at the solid masonry beside each jamb.
      for (const x of [l + .71, r - .71])
        pad([x - .334, x + .334, y - 1.12, h + 4.62], 2.31, back, chalk, .28, bronze)
    } else if (ice) {
      pad([l + .62, r - .62, h + .39, h + 4.11], 3.76, back, blue, .624)
      pad([l + 1.61, r - 1.61, h + .67, h + .897], 3.55, 3.76, paper)
    }
  }

  const hall: Bay = [-aisle, aisle, base, top]
  if (ice) {
    // A pair of individually sealed light wells flank the insulated
    // return duct. Emergency light can still reach the refuge via either.
    for (const s of [-1, 1]) {
      const a = s < 0 ? -aisle : 0, b = s < 0 ? 0 : aisle
      const bay: Bay = [a + 1.67, b - 1.67, 9.36, 34.56]
      pocket([a, b, base, top], bay, back, back + 1.47, .47, 0, blue, zinc)
      sheet(bay, back + 1.47, tile.glazing, 0x939ea1)
    }
    pad([-1.29, 1.29, base, top], 2.51, back, graphite, 0, zinc)
    pad([-aisle + .27, aisle - .27, 35.53, 40.74], 1.52, 2.51, blue, .91, rock)
    if (!lod) return
    for (const s of [-1, 1]) {
      const x = s * 4.97
      pad([x - 2.23, x + 2.23, 36.97, 39.76], 1.22, 1.52, recess, .348)
      pad([x - 1.86, x + 1.86, 37.32, 37.63], 1.09, 1.22, paper)
    }
    if (fine) for (let k = 0; k < 4; k++) {
      const y = 5.71 + k * 7.2
      pad([-.71, .71, y, y + 5.31], 2.32, 2.51, zinc, .203)
    }
    return
  }

  // One unobstructed public elevation. In the dry city the main public
  // room sits under a broad shield of vertical bronze solar collectors.
  // The wet city instead opens the upper gallery to a sheltered loggia.
  const bottom = copper ? 11.43 : 16.12
  const high = bottom + (copper ? 10.8 : 18)
  const publicRoom: Bay = [1.37 - aisle, aisle - 1.37, bottom, high]
  surround(hall, publicRoom, back, graphite, copper ? basalt : jade)
  sheet(publicRoom, back, tile.glazing, copper ? 0x978679 : 0x809589)
  if (copper) {
    for (let k = -2; k <= 2; k++) {
      const x = k * 5.39
      pad([x - 1.68, x + 1.68, high + 1.29, top - .86], 1.54, back, bronze, .754, graphite)
      if (lod)
        pad([x - .81, x + .81, high + 2.73, top - 1.97], 1.18, 1.54, cheek, .34)
      if (fine) for (const s of [-1, 1])
        pad([x + s * .54 - .09, x + s * .54 + .09, high + 3.89, top - 3.21], .92, 1.18, zinc)
    }
    pad([1 - aisle, aisle - 1, 5.62, 10.32], 2.83, back, rock, .784)
  } else {
    const window: Bay = [2.21 - aisle, aisle - 2.21, 6.76, 13.36]
    const ledge: Bay = [.38 - aisle, aisle - .38, 5.67, 14.76]
    surround(ledge, window, 2.27, zinc, jade)
    sheet(window, 2.27, tile.ribbon, 0x81968a)
    // Close the occupied bridge against the dry wall behind. The backing
    // of the portico here is solely opaque, with no buried row of rooms.
    const [l, r, a, b] = ledge
    for (const x of [l, r]) {
      const y = x < 0 ? x - .34 : x
      pad([y, y + .34, a, b], 2.27, back, graphite)
    }
    pad([l, r, b, bottom - .076], 1.38, back, chalk, 0, jade)
    pad([l, r, a - .79, a], 2.02, back, graphite)
    if (lod) {
      pad([l + 1.41, r - 1.41, b + .17, b + .314], 1.224, 1.38, paper)
      for (const x of [-8.19, 0, 8.19])
        pad([x - .38, x + .38, high + .51, top - .66], 2.36, back, zinc, .23)
    }
  }
}
