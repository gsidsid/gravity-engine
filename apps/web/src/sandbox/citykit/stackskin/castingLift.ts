import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Bay, type Workface, gasket, graphite, recess, zinc } from './workface'

const wash = metal.enamel(0x486465)
const hotPlate = metal.grit(0x805343)
const lagging = metal.ceramic(0x939da0)

// Foundry Walk. A captive charge lift between two separately ventilated
// furnace houses. The upper strip is the pour control floor. The three
// climates change the feed throat, lift station and side plant together.
export function castingLift(w: Workface) {
  const { f, site, extent, face, sheet, pocket, pad } = w
  const { fine, lod, copper, ice, rock, cheek, chalk, accent, paper } = site
  const back = 7.48
  const x = (f.front ? 1 : -1) * (ice ? -1.7 : copper ? 2.46 : -.76)
  const half = ice ? 8.25 : copper ? 8.93 : 10.12
  const a = x - half, b = x + half
  const base = 2.72, top = 94.95
  const lift = f.front ? (ice ? 62.7 : copper ? 45.1 : 29.24) : 13.2
  const stop = lift + (ice ? 17.76 : 12.63)
  const beam = ice ? lagging : copper ? hotPlate : wash
  pocket(extent, [-25.78, 25.78, base, top], 0, back, .69, 2.61, rock, chalk, cheek)

  face([a, b, base, top], back, gasket)
  for (const s of [-1, 1]) {
    const l = s < 0 ? -25.78 : b, r = s < 0 ? a : 25.78
    const u = l + (s < 0 ? 2.78 : 2.17), v = r - (s > 0 ? 2.78 : 2.17)
    const high = ice ? 84.73 : copper ? 86.38 : 89.22
    const floor = high - (ice ? 13.2 : copper ? 19.8 : 23.1)
    const window: Bay = [u, v, floor, high]
    pocket([l, r, base, top], window, back, back + 1.17, .29, 0, cheek, beam)
    sheet(window, back + 1.17, tile.ribbon, site.style.frame)

    // Return the two guide shoes into the crosshead. The carriage runs
    // between the mineral shutters, its back plate riding on both rails.
    const j = s < 0 ? a : b
    pad([j - .84, j + .84, base + .44, top - .68], 2.42, back, chalk, lod ? .41 : 0, rock)
    const u0 = u - .84, v0 = v + .84
    const head = floor - 3.09
    pad([u0, v0, 8.22, head], 3.31, back, beam, 1.24, rock)
    if (!lod) continue

    // An insulated traveller is fed through interlocking vertical skirts.
    // Wet ore instead washes over deep ribbed collectors. The desert
    // foundry exposes a series of refractory baffles to the crosswind.
    const n = ice ? 2 : copper ? 6 : 3
    for (let i = 0; i < n; i++) {
      if (copper) {
        const step = (head - 12.36) / n, y = 10.29 + step * i
        pad([u0 + .69, v0 - .69, y, y + step * .73], .91, 3.31, rock, .53, graphite)
        if (fine)
          pad([u0 + 1.28, v0 - 1.28, y + .49, y + .72], .75, .91, zinc)
      } else {
        const step = (v0 - u0 - 1.26) / n, start = u0 + .63 + step * i
        const end = start + step * (ice ? .826 : .532)
        pad([start, end, 10.36, head - 1.59], ice ? .73 : 1.27, 3.31,
          ice ? graphite : zinc, .29, ice ? zinc : recess)
        if (fine && ice) for (const y of [17.12, head - 9.34])
          pad([start + .11, end - .11, y, y + 1.22], .58, .73, lagging, .133)
      }
    }
    const p = j + s * .38
    pad([p - .193, p + .193, 6.8, 90.3], 2.17, 2.42, zinc)
    pad([u - .38, v + .38, high + .13, high + .98], 4.32, back, graphite, .19)
    pad([u + .44, v - .44, high + .27, high + .44], 4.22, 4.32, paper)
    if (fine) {
      for (const y of [7.3, 34.7, 58.1, 85.4]) {
        if (y < stop && y + 3.91 > lift) continue
        const s0 = j - s * .32
        pad([s0 - .221, s0 + .221, y, y + 3.91], 2.14, 2.42, cheek)
        pad([s0 - .126, s0 + .126, y + 2.52, y + 3.13], 2.08, 2.14, paper)
      }
    }
  }

  // Hoist motor and paired cables. The bottom of each cable is seated
  // against the lift roof. The throat remains dark behind the ropes.
  const cap = 88.51
  pad([a + 1.26, b - 1.26, cap, top - .57], 1.18, back, beam, 1.29, graphite)
  pad([a - .17, b + .17, lift, stop], 1.36, 2.42, accent, 1.06, zinc)
  if (!lod) return
  for (const s of [-1, 1]) {
    const cable = x + s * half * .407
    pad([cable - .143, cable + .143, stop, cap], 1.89, 2.31, zinc)
    pad([cable - 1.01, cable + 1.01, cap + .61, cap + 4.47], .69, 1.18, graphite, .47)
    if (fine)
      pad([cable - .38, cable + .38, cap + 1.27, cap + 4.12], .58, .69, rock)
  }
  const door: Bay = [a + 1.41, b - 1.41, lift + 1.34, stop - 1.29]
  pad(door, 1.12, 1.36, graphite, .41)
  for (const s of [-1, 1]) {
    const l = s < 0 ? door[0] + .51 : x + .16, r = s < 0 ? x - .16 : door[1] - .51
    pad([l, r, lift + 1.88, stop - 1.85], .76, 1.12, beam, .32)
    if (fine) {
      const rail = s < 0 ? r - .47 : l + .47
      pad([rail - .203, rail + .203, lift + 2.4, stop - 2.37], .58, .76, zinc)
      for (let i = 0; i < 3; i++) {
        const y = lift + 2.74 + i * 1.37
        pad([l + 1.21, r - 1.21, y, y + .47], .636, .76, graphite)
      }
    }
  }
  pad([x - 3.43, x + 3.43, stop - .95, stop - .644], 1.13, 1.36, paper)
}
