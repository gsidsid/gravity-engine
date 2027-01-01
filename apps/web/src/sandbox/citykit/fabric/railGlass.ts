import type { Works } from '../../port/kit'

// R1 and F2 use separate transforms for the two sliding plugs and the car.
// A point on a plug stays in its own closed-door datum. The real opening
// (including its grab rails and floor lamps) is cut through the body mesh.
// Use the high end of the negative-V laminate band, above the apron fleet.
// One affine coordinate pair per plane survives triangulation and clipping.
const frontSum = 3.208 + 10.599 + .041 * Math.SQRT2

export function indexRailGlass(work: Works, start: number, ice: boolean) {
  const { pos, norm, uv } = work.g.content()
  for (let i = start; i * 3 < pos.length; i++) {
    const v = uv[2 * i + 1]
    if (v > -10 || v < -11) continue
    const u = uv[2 * i]
    if (Math.abs(u) > .211 || Math.abs(u) < .017) continue
    const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2]
    const side = Math.abs(x)
    const zone =
      u < 0 && Math.abs(side - 2.474) < .0001 ? 0 :
      Math.abs(side - 2.506) < .0001 ? 1 :
      Math.abs(side - 1.631) < .0001 ? 2 :
      Math.abs(side - 2.406) < .0001 ? 3 :
      norm[3 * i + 2] > .704 && Math.abs(y + z - frontSum) < .0001 ? 4 : -1
    if (zone < 0) continue
    const hand = zone === 4 ? x : norm[3 * i]
    const slot = zone * 2 + (hand < 0 ? 0 : 1)
    const along = .5 + (zone === 4 ? x / 4.2 : z / 24)
    uv[2 * i] = .96875 + (slot + .0625 + .875 * along) / 512
    uv[2 * i + 1] = -10 - (ice ? .5 : 0) - .0625 - .375 * ((y - 1.9) / 2.3)
  }
}
