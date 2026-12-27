import { X, Y, Z } from '../../vessel/geometry'
import { type Drawing, sides, zinc } from './drawing'
import { wing } from './crown'
import { foyer } from './foyer'

// Stone planters flank the stepped housing above the public nursery.
// The upper flats share a winter garden and sheltered service deck.
export function willow(d: Drawing) {
  wing(d, 'park', -65, 65, -52, 25.2, 0, 36)
  wing(d, 'homes', -56, 56, -47, 12, 36, 83)
  wing(d, 'homes', -43, 43, -42, 7, 83, 123)
  wing(d, 'atrium', -31, 31, -34, -1, 123, d.h, 'relay')
  for (const s of sides) {
    const a = s * 85
    wing(d, 'park', a - 19.32, a + 19.32, -39, 48, 0, 49, 'court')
    wing(d, 'atrium', s * 48 - 12, s * 48 + 12, 25.62, 43, 0, 26, 'studio')
  }
  foyer(d, 'WILLOW HALL', 'GARDENS', 'NURSERY', 34, 22, 0)
}

// Public baths open onto a broad pool deck. Tall paired steam risers
// serve the rear edge, well clear of the two low changing rooms.
export function tides(d: Drawing) {
  wing(d, 'atrium', -45, 45, -16, 24.18, 0, 31, 'baths')
  wing(d, 'vault', -68, 68, -55, -16.61, 0, 36)
  wing(d, 'atelier', -38, 38, -53, -19, 36, 63, 'studio')
  for (const s of sides) {
    const a = s * 55
    wing(d, 'pier', a - 11, a + 11, -52, -22, 36, d.h - 8.32)
    wing(d, 'park', a - 8.83, a + 8.83, -15, 51, 0, 26, 'court')
    wing(d, 'vault', s * 37 - 8.57, s * 37 + 8.57, 25.71, 48, 0, 19, 'screen')
    const y = d.h - 8.32
    // Pressure-balanced exhaust sleeves. A recessed dark bore separates the
    // insulation jacket from its machined rim at the obstruction limit.
    d.box(d.shade, a, y + 0.828, -37, 16.26, 1.736, 21.6, d.mid ? 0.31 : 0)
    for (const q of sides) {
      const z = -37 + q * 5.93
      const m = d.ice ? d.shell : d.rib
      const steps = d.fine ? 24 : d.mid ? 16 : 8
      d.t.turn(m, [a, y, z],
        [[1.532, 3.161], [7.811, 3.161], [8.32, 2.652], [8.32, 2.216], [6.601, 2.216]],
        steps, [Y, Z, X])
      d.t.turn(d.p.dark, [a, y, z], [[6.604, 2.246], [6.604, 0]], steps, [Y, Z, X])
      if (!d.mid) continue
      for (const h of [2.387, 6.713])
        d.t.turn(d.ice ? d.accent : zinc, [a, y + h, z],
          [[0, 3.133], [0, 3.364], [0.219, 3.364], [0.219, 3.134]], steps, [Y, Z, X])
      if (d.fine) for (let k = -2; k <= 2; k++) {
        const x = k * 0.667
        const r = Math.sqrt(2.259 ** 2 - x * x)
        d.box(d.rib, a + x, y + 7.978, z, 0.083, 0.14, 2 * r)
      }
    }
    d.box(d.p.frame, a, y - 0.38, -21.04, 17.65, 0.561, 2.58)
    if (!d.mid) continue
    for (let j = -2; j <= 2; j++) {
      d.box(d.rib, a + j * 3.41, y - 14, -21.763, 1.665, 26.38, 1.364, 0.356)
      d.box(d.p.dark, a + j * 3.41, y - 13.27, -21.021, 0.759, 21.325, 0.187)
    }
  }
  foyer(d, 'TIDAL BATHS', 'POOLS', 'STEAM', 27, 21, 1)
}

// Dark fly towers and shuttered sound locks sit behind the bronze
// auditorium. Its narrower upper volume houses two rehearsal galleries.
export function lyre(d: Drawing) {
  wing(d, 'vault', -58, 58, -60, 30, 0, 54)
  wing(d, 'atelier', -47, 47, -56, 19, 54, 85)
  wing(d, 'atrium', -27, 27, -51, 14, 85, 109, 'screen')
  for (const s of sides) {
    const a = 76 * s
    wing(d, 'pier', a - 16.84, a + 16.84, -54, 17, 0, d.h - 6.51)
    // Motor and sheave housings above the fly rails. Three drums in
    // independent guides are accessible from either side of each cap.
    const y = d.h - 6.51
    d.box(d.shade, a, y + 0.647, -18.5, 24.781, 1.376, 59.14, d.mid ? 0.197 : 0)
    for (const q of sides) {
      const x = a + q * 10.36
      d.box(d.rib, x, y + 3.828, -18.5, 2.973, 5.364, 57.372, d.mid ? 0.276 : 0)
      d.box(d.accent, x, y + 4.171, 10.211, 2.236, 2.848, 0.811)
    }
    for (const z of [-37.61, -18.5, 0.61]) {
      d.box(d.p.frame, a, y + 3.391, z, 18.437, 4.532, 12.241, d.mid ? 0.493 : 0)
      if (!d.mid) continue
      for (const q of sides) {
        d.box(d.rib, a + q * 6.66, y + 5.734, z, 2.423, 0.433, 11.841, 0.176)
        d.box(d.accent, a + q * 6.66, y + 5.99, z, 0.831, 0.291, 11.463)
      }
      for (let k = -3; k <= 3; k++)
        d.box(zinc, a, y + 5.792, z + k * 1.376, 8.941, 0.385, 0.446)
    }
    wing(d, 'span', s * 44.5 - 20.5, s * 44.5 + 20.5, -41, -15, 93, 102)
    wing(d, 'atrium', s * 64 - 25, s * 64 + 25, 31, 57, 0, 28, 'court')
    // Lift channels and counterweight rails are seated against solid end piers.
    for (const sign of sides) {
      const x = a + sign * 12.29
      d.box(d.shade, x, 65, 16.39, 4.75, 122, 1.91)
      d.box(d.accent, x, 65, 17.345, 3.751, 118, 0.49)
      if (d.mid) d.box(d.rib, x, 65, 17.526, 0.718, 113, 0.563)
    }
  }
  foyer(d, 'LYRE OPERA', 'TICKETS', 'STAGE', 36, 27, 3)
}

// Paired council chambers overlook the public forum from either side
// of the central archive. Members enter the chambers on two high walks.
export function assembly(d: Drawing) {
  wing(d, 'atrium', -55, 55, -58, 31.13, 0, 43)
  wing(d, 'exchange', -48, 48, -53, 20, 43, 103)
  wing(d, 'exchange', -41, 41, -49, 16, 103, 174)
  wing(d, 'vault', -32, 32, -44, 11, 174, 199)
  wing(d, 'exchange', -26, 26, -39, 6, 199, d.h, 'relay')
  for (const s of sides) {
    const x = 85 * s
    wing(d, 'park', x - 27, x + 27, -51, 55, 0, 32)
    wing(d, 'vault', x - 24, x + 24, -47, 38, 32, 64)
    wing(d, 'exchange', x - 22, x + 22, -45, 24, 64, 97, 'court')
    wing(d, 'span', s * 55 - 11, s * 55 + 11, -28, -8, 73, 85)
    // One double-height row behind the paired council banners on each side.
    for (const sign of sides) {
      const a = x + sign * 14.72
      d.box(d.accent, a, 49, 36.924, 5.9, 24.6, 2.905)
      d.box(d.shell, a, 49.331, 38.351, 0.697, 23.083, 0.342)
      if (d.mid) d.box(d.signal, a, 59.29, 38.507, 3.7, 0.141, 0.281)
    }
  }
  foyer(d, 'ASSEMBLY', 'PUBLIC', 'COUNCIL', 44, 28, 2)
}
